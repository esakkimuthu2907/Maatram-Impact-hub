// backend/services/rag/llmProvider.js
// Unified LLM caller supporting OpenAI, Groq (LangChain), and Gemini with length control.

const { ChatGroq } = require("@langchain/groq");
const { ChatPromptTemplate, MessagesPlaceholder } = require("@langchain/core/prompts");
const { HumanMessage, AIMessage } = require("@langchain/core/messages");
const { StringOutputParser } = require("@langchain/core/output_parsers");

const PRIMARY_GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
const FALLBACK_GROQ_MODEL = process.env.GROQ_FALLBACK_MODEL || "llama-3.1-8b-instant";
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

function detectResponseLength(query = "") {
  const q = String(query || "").toLowerCase();
  if (/\b(short|brief|quick|summary|summarize|one line|2 lines|concise|tldr)\b/.test(q)) {
    return "short";
  }
  if (/\b(detail|detailed|elaborate|full|complete|everything|comprehensive|explain in depth|large|long)\b/.test(q)) {
    return "large";
  }
  return "medium";
}

function getLengthInstruction(mode) {
  if (mode === "short") return "Keep the answer SHORT (2-4 concise sentences or a compact summary).";
  if (mode === "large") return "Provide a DETAILED, well-structured answer covering all relevant fields and context.";
  return "Provide a clear, MEDIUM-length answer (concise paragraphs, bullet points, or a clean Markdown table where appropriate).";
}

function buildLangChainHistory(conversationHistory = [], limit = 6) {
  const recent = Array.isArray(conversationHistory) ? conversationHistory.slice(-limit) : [];
  const msgs = [];
  for (const turn of recent) {
    const content = String(turn?.content || "").trim();
    if (!content) continue;
    msgs.push(turn.role === "user" ? new HumanMessage(content) : new AIMessage(content));
  }
  return msgs;
}

async function callOpenAI({ systemPrompt, query, conversationHistory = [], maxTokens = 1400 }) {
  const apiKey = (process.env.OPENAI_API_KEY || "").trim();
  if (!apiKey || apiKey.includes("your_key")) return null;

  const historyMsgs = (Array.isArray(conversationHistory) ? conversationHistory.slice(-6) : [])
    .filter((m) => m && String(m.content || "").trim())
    .map((m) => ({
      role: m.role === "user" ? "user" : "assistant",
      content: String(m.content).trim(),
    }));

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      temperature: 0.15,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        ...historyMsgs,
        { role: "user", content: query },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenAI ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  return data?.choices?.[0]?.message?.content?.trim() || null;
}

async function callGroq({ systemPrompt, query, conversationHistory = [], maxTokens = 1400 }) {
  const apiKey = (process.env.GROQ_API_KEY || "").trim();
  if (!apiKey || apiKey.includes("Dummy") || apiKey.includes("your_key")) return null;

  const prompt = ChatPromptTemplate.fromMessages([
    ["system", systemPrompt],
    new MessagesPlaceholder("history"),
    ["human", "{question}"],
  ]);
  const history = buildLangChainHistory(conversationHistory);

  for (const modelName of [PRIMARY_GROQ_MODEL, FALLBACK_GROQ_MODEL]) {
    try {
      const llm = new ChatGroq({
        apiKey,
        model: modelName,
        temperature: 0.15,
        maxTokens,
        maxRetries: 0,
      });
      const chain = prompt.pipe(llm).pipe(new StringOutputParser());
      const text = await chain.invoke({ history, question: query });
      if (text && text.trim()) return { text: text.trim(), provider: `groq:${modelName}` };
    } catch (err) {
      console.warn(`[LLM:Groq:${modelName}] failed:`, err.message);
    }
  }
  return null;
}

async function callGemini({ systemPrompt, query }) {
  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!geminiKey || geminiKey.includes("your_key")) return null;
  const { GoogleGenerativeAI } = require("@google/generative-ai");
  const genAI = new GoogleGenerativeAI(geminiKey);
  const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
  const res = await model.generateContent(`${systemPrompt}\n\nUser Question: ${query}`);
  const text = res?.response?.text?.()?.trim();
  return text ? { text, provider: "gemini-2.0-flash" } : null;
}

async function generateWithAvailableLLM({ systemPrompt, query, conversationHistory = [], maxTokens = 1400 }) {
  // 1. Try OpenAI first if configured
  try {
    const oaText = await callOpenAI({ systemPrompt, query, conversationHistory, maxTokens });
    if (oaText) return { text: oaText, provider: `openai:${OPENAI_MODEL}` };
  } catch (err) {
    console.warn("[LLM:OpenAI] failed:", err.message);
  }

  // 2. Try Groq
  const groqRes = await callGroq({ systemPrompt, query, conversationHistory, maxTokens });
  if (groqRes) return groqRes;

  // 3. Try Gemini
  try {
    const gemRes = await callGemini({ systemPrompt, query });
    if (gemRes) return gemRes;
  } catch (err) {
    console.warn("[LLM:Gemini] failed:", err.message);
  }

  return null;
}

module.exports = {
  PRIMARY_GROQ_MODEL,
  OPENAI_MODEL,
  detectResponseLength,
  getLengthInstruction,
  buildLangChainHistory,
  generateWithAvailableLLM,
};
