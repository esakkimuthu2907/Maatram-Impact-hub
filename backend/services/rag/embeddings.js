// backend/services/rag/embeddings.js
// Pure-JS LangChain-compatible Embeddings using @huggingface/transformers (Xenova/all-MiniLM-L6-v2)

const { Embeddings } = require("@langchain/core/embeddings");

const DEFAULT_MODEL = process.env.EMBEDDING_MODEL || "Xenova/all-MiniLM-L6-v2";

let extractorPromise = null;

async function getExtractor() {
  if (!extractorPromise) {
    extractorPromise = (async () => {
      const { pipeline } = await import("@huggingface/transformers");
      return pipeline("feature-extraction", DEFAULT_MODEL);
    })();
  }
  return extractorPromise;
}

class LocalTransformersEmbeddings extends Embeddings {
  constructor(fields = {}) {
    super(fields);
    this.modelName = fields.modelName || DEFAULT_MODEL;
  }

  async embedDocuments(texts) {
    if (!Array.isArray(texts) || texts.length === 0) return [];
    const extractor = await getExtractor();
    const vectors = [];
    // Process in small batches to keep memory steady
    const batchSize = 16;
    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize).map(t => String(t || "").trim() || " ");
      const output = await extractor(batch, { pooling: "mean", normalize: true });
      const dim = output.dims[output.dims.length - 1];
      const data = output.data;
      for (let b = 0; b < batch.length; b++) {
        const start = b * dim;
        vectors.push(Array.from(data.slice(start, start + dim)));
      }
    }
    return vectors;
  }

  async embedQuery(text) {
    const extractor = await getExtractor();
    const output = await extractor(String(text || "").trim() || " ", {
      pooling: "mean",
      normalize: true,
    });
    return Array.from(output.data);
  }
}

module.exports = {
  LocalTransformersEmbeddings,
  EMBEDDING_MODEL: DEFAULT_MODEL,
};
