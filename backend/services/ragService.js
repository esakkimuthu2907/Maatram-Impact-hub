// backend/services/ragService.js
// Vector RAG Service for Maatram Impact Hub
// Stack: LangChain.js + @huggingface/transformers (all-MiniLM-L6-v2) + ChromaDB (with local vector fallback) + Groq LLM

const fs = require("fs");
const path = require("path");
const { loadAllKnowledgeBasePdfs, extractPdfPages } = require("./rag/pdfProcessor");
const {
  buildOrLoadVectorStore,
  similaritySearch,
  clearVectorCache,
  getVectorStoreStatus,
} = require("./rag/vectorStore");
const {
  buildContextualRetrievalQuery,
  generateRagAnswer,
  PRIMARY_GROQ_MODEL,
} = require("./rag/ragChain");

const KB_DIR = process.env.VERCEL
  ? "/tmp/knowledge_base"
  : path.join(__dirname, "../data/knowledge_base");

let initPromise = null;

async function ensureVectorStoreLoaded() {
  if (!initPromise) {
    initPromise = buildIndex(false).catch(err => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

async function buildIndex(force = false) {
  try {
    if (!fs.existsSync(KB_DIR)) {
      fs.mkdirSync(KB_DIR, { recursive: true });
    }
  } catch (err) {
    console.warn("RAG KB_DIR notice:", err.message);
  }

  if (force) {
    initPromise = null;
    clearVectorCache(KB_DIR);
  }

  // Try loading cached vector store when not forcing a rebuild
  if (!force) {
    const status = getVectorStoreStatus(KB_DIR);
    if (status.built && status.chunks > 0) {
      const loaded = await buildOrLoadVectorStore({
        documents: [],
        fileCount: status.files,
        kbDir: KB_DIR,
        force: false,
      });
      if (loaded.chunks > 0) return loaded;
    }
  }

  console.log("[RAG] Extracting & chunking PDFs with LangChain RecursiveCharacterTextSplitter...");
  const { documents, fileCount } = await loadAllKnowledgeBasePdfs(KB_DIR, {
    chunkSize: 800,
    chunkOverlap: 150,
  });

  const result = await buildOrLoadVectorStore({
    documents,
    fileCount,
    kbDir: KB_DIR,
    force: true,
  });

  initPromise = Promise.resolve(result);
  return result;
}

async function retrieveRelevantChunks(query, topK = 5, conversationHistory = []) {
  await ensureVectorStoreLoaded();
  const searchQuery = await buildContextualRetrievalQuery(query, conversationHistory);
  return similaritySearch(searchQuery, topK);
}

async function generateResponse({
  query,
  context,
  maatramId,
  userProfile,
  conversationHistory = [],
}) {
  return generateRagAnswer({
    query,
    retrievedChunks: context,
    maatramId,
    userProfile,
    conversationHistory,
  });
}

async function extractPdfText(filePath) {
  const pages = await extractPdfPages(filePath);
  return pages.map(p => p.text).join("\n\n");
}

function listDocuments() {
  if (!fs.existsSync(KB_DIR)) return [];
  const files = fs.readdirSync(KB_DIR).filter(f => f.toLowerCase().endsWith(".pdf"));
  return files.map(f => {
    const stat = fs.statSync(path.join(KB_DIR, f));
    return {
      filename: f,
      size: stat.size,
      uploadedAt: stat.mtime.toISOString(),
    };
  });
}

function deleteDocument(filename) {
  const filePath = path.join(KB_DIR, filename);
  if (!fs.existsSync(filePath)) throw new Error("Document not found");
  fs.unlinkSync(filePath);
  initPromise = null;
  clearVectorCache(KB_DIR);
}

function getIndexStatus() {
  return {
    ...getVectorStoreStatus(KB_DIR),
    llmProvider: "groq",
    llmModel: PRIMARY_GROQ_MODEL,
  };
}

module.exports = {
  buildIndex,
  retrieveRelevantChunks,
  generateResponse,
  listDocuments,
  deleteDocument,
  getIndexStatus,
  extractPdfText,
};
