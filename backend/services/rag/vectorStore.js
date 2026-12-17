// backend/services/rag/vectorStore.js
// Vector Database abstraction: Primary = ChromaDB (via @langchain/community/vectorstores/chroma),
// Resilient Fallback = Pure-JS Cosine Vector Store (when no local ChromaDB HTTP server is running).
// NOTE: Stores ONLY PDF document embeddings and metadata. NEVER stores chat history.

const fs = require("fs");
const path = require("path");
const { Document } = require("@langchain/core/documents");
const { Chroma } = require("@langchain/community/vectorstores/chroma");
const { ChromaClient } = require("chromadb");
const { LocalTransformersEmbeddings, EMBEDDING_MODEL } = require("./embeddings");

const COLLECTION_NAME = process.env.CHROMA_COLLECTION || "maatram_pdf_knowledge";
const CHROMA_URL = process.env.CHROMA_URL || "http://localhost:8000";

let activeStore = null;
let activeBackend = null; // "chromadb" | "local-vector-store"
let embeddingsInstance = null;

function getEmbeddings() {
  if (!embeddingsInstance) {
    embeddingsInstance = new LocalTransformersEmbeddings();
  }
  return embeddingsInstance;
}

function cosineSim(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const va = a[i] || 0;
    const vb = b[i] || 0;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

async function isChromaReachable() {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${CHROMA_URL.replace(/\/$/, "")}/api/v2/heartbeat`, {
      signal: controller.signal,
    }).catch(() => null);
    clearTimeout(timeout);
    if (res && res.ok) return true;

    const resV1 = await fetch(`${CHROMA_URL.replace(/\/$/, "")}/api/v1/heartbeat`, {
      signal: AbortSignal.timeout(1200),
    }).catch(() => null);
    return !!(resV1 && resV1.ok);
  } catch {
    return false;
  }
}

class LocalJsonVectorStore {
  constructor(embeddings, storePath) {
    this.embeddings = embeddings;
    this.storePath = storePath;
    this.records = [];
    this.builtAt = null;
    this.fileCount = 0;
  }

  loadFromDisk() {
    if (!fs.existsSync(this.storePath)) return false;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.storePath, "utf8"));
      if (Array.isArray(parsed.records) && parsed.records.length > 0) {
        this.records = parsed.records;
        this.builtAt = parsed.builtAt || null;
        this.fileCount = parsed.fileCount || 0;
        return true;
      }
    } catch (err) {
      console.warn("[RAG:VectorStore] Failed to parse local vector store:", err.message);
    }
    return false;
  }

  async addDocuments(docs, fileCount = 0) {
    const texts = docs.map(d => d.pageContent);
    const vectors = await this.embeddings.embedDocuments(texts);
    this.records = docs.map((d, i) => ({
      id: d.metadata?.chunkId || `doc_${i}`,
      content: d.pageContent,
      metadata: d.metadata || {},
      embedding: vectors[i],
    }));
    this.builtAt = new Date().toISOString();
    this.fileCount = fileCount;
    const dir = path.dirname(this.storePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      this.storePath,
      JSON.stringify(
        {
          embeddingModel: EMBEDDING_MODEL,
          builtAt: this.builtAt,
          fileCount: this.fileCount,
          chunkCount: this.records.length,
          records: this.records,
        },
        null,
        2
      )
    );
  }

  async similaritySearchWithScore(query, k = 5) {
    if (this.records.length === 0) return [];
    const queryVec = await this.embeddings.embedQuery(query);
    const scored = this.records.map(rec => ({
      doc: new Document({ pageContent: rec.content, metadata: rec.metadata }),
      score: cosineSim(queryVec, rec.embedding),
    }));
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, k).map(item => [item.doc, item.score]);
  }
}

async function buildOrLoadVectorStore({ documents = [], fileCount = 0, kbDir, force = false }) {
  const embeddings = getEmbeddings();
  const localStorePath = path.join(kbDir, "vector_store.json");
  const metaPath = path.join(kbDir, "vector_meta.json");

  const chromaUp = await isChromaReachable();

  if (chromaUp) {
    try {
      const client = new ChromaClient({ path: CHROMA_URL });
      if (force) {
        try {
          await client.deleteCollection({ name: COLLECTION_NAME });
        } catch (_) {}
      }

      if (!force) {
        try {
          const existing = await Chroma.fromExistingCollection(embeddings, {
            collectionName: COLLECTION_NAME,
            url: CHROMA_URL,
          });
          activeStore = existing;
          activeBackend = "chromadb";
          return {
            success: true,
            backend: "chromadb",
            source: "cache",
            chunks: existing ? (fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, "utf8")).chunks : documents.length) : 0,
            files: fileCount,
          };
        } catch (_) {}
      }

      if (documents.length > 0) {
        activeStore = await Chroma.fromDocuments(documents, embeddings, {
          collectionName: COLLECTION_NAME,
          url: CHROMA_URL,
        });
        activeBackend = "chromadb";
        const meta = {
          backend: "chromadb",
          collectionName: COLLECTION_NAME,
          embeddingModel: EMBEDDING_MODEL,
          chunks: documents.length,
          files: fileCount,
          builtAt: new Date().toISOString(),
        };
        fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
        console.log(`[RAG:ChromaDB] Indexed ${documents.length} chunks into collection "${COLLECTION_NAME}"`);
        return { success: true, backend: "chromadb", source: "built", chunks: documents.length, files: fileCount };
      }
    } catch (err) {
      console.warn("[RAG:ChromaDB] Connection/indexing error, falling back to local vector store:", err.message);
    }
  }

  // Fallback: Pure-JS Cosine Vector Store (same 384-dim all-MiniLM-L6-v2 embeddings)
  const localStore = new LocalJsonVectorStore(embeddings, localStorePath);
  if (!force && localStore.loadFromDisk()) {
    activeStore = localStore;
    activeBackend = "local-vector-store";
    return {
      success: true,
      backend: "local-vector-store",
      source: "cache",
      chunks: localStore.records.length,
      files: localStore.fileCount,
    };
  }

  if (documents.length > 0) {
    await localStore.addDocuments(documents, fileCount);
  }
  activeStore = localStore;
  activeBackend = "local-vector-store";

  const meta = {
    backend: "local-vector-store",
    collectionName: COLLECTION_NAME,
    embeddingModel: EMBEDDING_MODEL,
    chunks: documents.length,
    files: fileCount,
    builtAt: new Date().toISOString(),
  };
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
  console.log(`[RAG:LocalVector] Indexed ${documents.length} chunks from ${fileCount} PDFs.`);
  return {
    success: true,
    backend: "local-vector-store",
    source: "built",
    chunks: documents.length,
    files: fileCount,
  };
}

function lexicalOverlapBoost(query, text) {
  const stop = new Set(["what", "when", "where", "which", "who", "whom", "whose", "why", "how", "is", "are", "was", "were", "the", "a", "an", "and", "or", "for", "to", "in", "on", "of", "with", "do", "does", "did", "can", "could", "should", "would", "it", "this", "that", "my", "me", "i", "we", "you", "about", "tell", "give", "please"]);
  const qTokens = String(query || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(w => w.length > 2 && !stop.has(w));
  if (qTokens.length === 0) return 0;
  const hay = String(text || "").toLowerCase();
  let hits = 0;
  for (const t of qTokens) {
    if (hay.includes(t)) hits += 1;
  }
  return hits / qTokens.length;
}

async function similaritySearch(query, topK = 5) {
  if (!activeStore) return [];
  const candidateK = Math.max(topK * 3, 12);
  const results = await activeStore.similaritySearchWithScore(query, candidateK);
  const reranked = results.map(([doc, rawScore]) => {
    const semanticScore =
      activeBackend === "chromadb"
        ? Math.max(0, 1 - Number(rawScore || 0))
        : Number(rawScore || 0);
    const titleAndText = `${doc.metadata?.sourceLabel || ""} ${doc.pageContent || ""}`;
    const lexicalBoost = lexicalOverlapBoost(query, titleAndText);
    const score = 0.78 * semanticScore + 0.22 * lexicalBoost;
    return {
      id: doc.metadata?.chunkId || "",
      source: doc.metadata?.source || "PDF",
      sourceLabel: doc.metadata?.sourceLabel || doc.metadata?.source || "PDF",
      page: doc.metadata?.page || 1,
      content: doc.pageContent,
      semanticScore,
      score,
    };
  });
  reranked.sort((a, b) => b.score - a.score);
  return reranked.slice(0, topK);
}

function clearVectorCache(kbDir) {
  activeStore = null;
  activeBackend = null;
  const localStorePath = path.join(kbDir, "vector_store.json");
  const metaPath = path.join(kbDir, "vector_meta.json");
  if (fs.existsSync(localStorePath)) fs.unlinkSync(localStorePath);
  if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
}

function getVectorStoreStatus(kbDir) {
  const metaPath = path.join(kbDir, "vector_meta.json");
  if (fs.existsSync(metaPath)) {
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
      return {
        built: true,
        backend: activeBackend || meta.backend || "local-vector-store",
        chromaUrl: CHROMA_URL,
        collectionName: COLLECTION_NAME,
        embeddingModel: meta.embeddingModel || EMBEDDING_MODEL,
        chunks: meta.chunks || 0,
        files: meta.files || 0,
        builtAt: meta.builtAt || null,
      };
    } catch (_) {}
  }
  return {
    built: false,
    backend: activeBackend || "uninitialized",
    chromaUrl: CHROMA_URL,
    collectionName: COLLECTION_NAME,
    embeddingModel: EMBEDDING_MODEL,
    chunks: 0,
    files: 0,
    builtAt: null,
  };
}

module.exports = {
  buildOrLoadVectorStore,
  similaritySearch,
  clearVectorCache,
  getVectorStoreStatus,
};
