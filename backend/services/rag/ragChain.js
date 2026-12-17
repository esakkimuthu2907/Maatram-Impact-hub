// backend/services/rag/ragChain.js
// LangChain.js + ChatGroq RAG Chain with contextual follow-up query rewriting and strict PDF grounding

const { ChatGroq } = require("@langchain/groq");
const { ChatPromptTemplate, MessagesPlaceholder } = require("@langchain/core/prompts");
const { HumanMessage, AIMessage } = require("@langchain/core/messages");
const { StringOutputParser } = require("@langchain/core/output_parsers");

const PRIMARY_GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
const FALLBACK_GROQ_MODEL = process.env.GROQ_FALLBACK_MODEL || "llama-3.1-8b-instant";
const SIMILARITY_THRESHOLD = 0.28;

function getGroqClient(modelName = PRIMARY_GROQ_MODEL) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || apiKey.includes("Dummy") || apiKey.includes("your_key")) {
    return null;
  }
  return new ChatGroq({
    apiKey,
    model: modelName,
    temperature: 0.2,
    maxTokens: 900,
    maxRetries: 0,
  });
}

function buildLangChainHistory(conversationHistory = []) {
  const recent = Array.isArray(conversationHistory) ? conversationHistory.slice(-8) : [];
  const msgs = [];
  for (const turn of recent) {
    const content = String(turn?.content || "").trim();
    if (!content) continue;
    if (turn.role === "user") {
      msgs.push(new HumanMessage(content));
    } else {
      msgs.push(new AIMessage(content));
    }
  }
  return msgs;
}

/**
 * Rewrites a follow-up question (e.g. "What should I wear for it?") into a standalone
 * retrieval query using recent ephemeral conversation history so vector search finds
 * the exact right PDF chunks.
 */
async function buildContextualRetrievalQuery(query, conversationHistory = []) {
  const cleanQuery = String(query || "").trim();
  const recent = Array.isArray(conversationHistory) ? conversationHistory.slice(-4) : [];
  if (recent.length === 0) return cleanQuery;

  // Quick heuristic: if the query already has rich specific terms and no pronoun ambiguity,
  // we can still enrich lightly or rewrite via fast Groq model.
  const llm = getGroqClient(FALLBACK_GROQ_MODEL);
  if (!llm) {
    const lastUser = [...recent].reverse().find(m => m.role === "user")?.content || "";
    return lastUser ? `${lastUser} ${cleanQuery}` : cleanQuery;
  }

  try {
    const rewritePrompt = ChatPromptTemplate.fromMessages([
      [
        "system",
        "Given the chat history and the latest user question, rewrite the latest question into a concise standalone search query for retrieving relevant sections from Maatram Foundation PDF guides. If it is already standalone, return it unchanged. Output ONLY the search query.",
      ],
      new MessagesPlaceholder("history"),
      ["human", "{question}"],
    ]);
    const chain = rewritePrompt.pipe(llm).pipe(new StringOutputParser());
    const rewritten = await chain.invoke({
      history: buildLangChainHistory(recent),
      question: cleanQuery,
    });
    return rewritten?.trim() || cleanQuery;
  } catch {
    return cleanQuery;
  }
}

function buildSmartExtractiveAnswer(query, relevant = []) {
  const stop = new Set(["what", "when", "where", "which", "who", "whom", "whose", "why", "how", "is", "are", "was", "were", "the", "a", "an", "and", "or", "for", "to", "in", "on", "of", "with", "do", "does", "did", "can", "could", "should", "would", "it", "this", "that", "my", "me", "i", "we", "you", "about", "tell", "give", "please"]);
  const qWords = String(query || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(w => w.length > 2 && !stop.has(w));

  const candidates = [];
  relevant.slice(0, 3).forEach((chunk, chunkIdx) => {
    const lines = String(chunk.content || "")
      .replace(/\n+/g, "\n")
      .split(/(?<=[.!?])\s+|\n+/)
      .map(s => s.trim())
      .filter(
        s =>
          s.length >= 30 &&
          !/^[a-z]/.test(s) && // skip mid-sentence fragments
          !/\bPage\s+\d+$/i.test(s) && // skip PDF running headers
          !s.endsWith("?") // skip FAQ question headings
      );

    lines.forEach((line, lineIdx) => {
      const lower = line.toLowerCase();
      let hits = 0;
      for (const w of qWords) {
        if (lower.includes(w)) hits += 1;
      }
      const rankScore = hits * 2 + (3 - chunkIdx) * 0.5 - lineIdx * 0.02;
      candidates.push({
        line,
        sourceLabel: chunk.sourceLabel,
        page: chunk.page || 1,
        rankScore,
      });
    });
  });

  candidates.sort((a, b) => b.rankScore - a.rankScore);
  const picked = [];
  const seen = new Set();
  for (const c of candidates) {
    const norm = c.line.toLowerCase().slice(0, 60);
    if (seen.has(norm)) continue;
    seen.add(norm);
    picked.push(c);
    if (picked.length >= 5) break;
  }

  if (picked.length === 0) {
    const top = relevant[0];
    return `From **${top.sourceLabel}** (Page ${top.page || 1}):\n\n${top.content.slice(0, 500)}`;
  }

  const primarySource = picked[0];
  const bullets = picked.map(p => `• ${p.line}`).join("\n");
  return `Based on **${primarySource.sourceLabel}** (Page ${primarySource.page}):\n\n${bullets}`;
}

async function generateRagAnswer({
  query,
  retrievedChunks = [],
  maatramId = null,
  userProfile = null,
  conversationHistory = [],
}) {
  const relevant = retrievedChunks.filter(
    c => (c.semanticScore ?? c.score) >= SIMILARITY_THRESHOLD || c.score >= 0.34
  );

  const sources = [];
  const seenSources = new Set();
  for (const c of relevant.slice(0, 4)) {
    const key = `${c.sourceLabel}|p${c.page || 1}`;
    if (!seenSources.has(key)) {
      seenSources.add(key);
      sources.push({
        label: `${c.sourceLabel} (p. ${c.page || 1})`,
        source: c.source,
        page: c.page || 1,
        score: Number((c.score || 0).toFixed(3)),
      });
    }
  }

  // If retrieval found nothing relevant at all, clearly inform the user instead of hallucinating
  if (relevant.length === 0) {
    return {
      text: "I couldn't find information about that in the uploaded Maatram Foundation PDF documents. Please ask a question related to the School Visit Guide, Panel Interview Guidelines, or Transport & Food Guidelines, or contact the Maatram Foundation admin team for further help.",
      sources: [],
    };
  }

  const contextText = relevant
    .map(
      (c, i) =>
        `[Excerpt ${i + 1} | Document: ${c.sourceLabel} | Page: ${c.page || 1} | Similarity: ${(c.score * 100).toFixed(0)}%]\n${c.content}`
    )
    .join("\n\n---\n\n");

  const userInfo = userProfile
    ? `Active Volunteer: ${userProfile.fullName || "Volunteer"} (Maatram ID: ${maatramId || userProfile.applicationId || "N/A"}, Role: ${userProfile.role || "student"})`
    : maatramId
      ? `Active Volunteer Maatram ID: ${maatramId}`
      : "";

  const systemPrompt = `You are the Maatram Foundation PDF Doubt Clarification Assistant.
${userInfo ? userInfo + "\n" : ""}
STRICT GROUNDING RULES:
1. Answer the user's question using ONLY the PDF CONTEXT EXCERPTS provided below and the active conversation history.
2. Explain your answer in simple, clear, easy-to-understand language (use short paragraphs or bullet points when helpful).
3. If the answer is NOT present in the provided PDF CONTEXT EXCERPTS, do NOT guess or invent details. Clearly say: "This information is not available in the provided PDF documents."
4. Support contextual follow-up questions naturally based on the active chat history.

PDF CONTEXT EXCERPTS:
${contextText}`;

  const prompt = ChatPromptTemplate.fromMessages([
    ["system", systemPrompt],
    new MessagesPlaceholder("history"),
    ["human", "{question}"],
  ]);

  const historyMessages = buildLangChainHistory(conversationHistory);

  // Try primary Groq model, then fallback Groq model
  for (const modelName of [PRIMARY_GROQ_MODEL, FALLBACK_GROQ_MODEL]) {
    const llm = getGroqClient(modelName);
    if (!llm) break;
    try {
      const chain = prompt.pipe(llm).pipe(new StringOutputParser());
      const text = await chain.invoke({
        history: historyMessages,
        question: query,
      });
      if (text && text.trim()) {
        return { text: text.trim(), sources };
      }
    } catch (err) {
      console.warn(`[RAG:Groq:${modelName}] failed:`, err.message);
    }
  }

  // Gemini fallback if GROQ_API_KEY is missing/expired and GEMINI_API_KEY is configured
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey && !geminiKey.includes("your_key")) {
    try {
      const { GoogleGenerativeAI } = require("@google/generative-ai");
      const genAI = new GoogleGenerativeAI(geminiKey);
      const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
      const geminiRes = await model.generateContent(`${systemPrompt}\n\nUser Question: ${query}`);
      const gText = geminiRes?.response?.text?.();
      if (gText && gText.trim()) {
        return { text: gText.trim(), sources };
      }
    } catch (err) {
      console.warn("[RAG:Gemini] fallback failed:", err.message);
    }
  }

  // Smart sentence-level extractive fallback if LLM API key is unavailable/expired
  return {
    text: buildSmartExtractiveAnswer(query, relevant),
    sources,
  };
}

module.exports = {
  buildContextualRetrievalQuery,
  generateRagAnswer,
  PRIMARY_GROQ_MODEL,
};
