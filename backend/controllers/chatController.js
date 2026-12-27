// backend/controllers/chatController.js
// Chatbot API controller for Maatram Foundation RAG chatbot

const path = require("path");
const fs = require("fs");
let _ragService = null;
function getRagService() {
  if (!_ragService) _ragService = require("../services/ragService");
  return _ragService;
}

const KB_DIR = path.join(__dirname, "../data/knowledge_base");

// ─── POST /api/chat/message ───────────────────────────────────────────────────
const sendMessage = async (req, res) => {
  try {
    const { message, maatramId, conversationHistory = [] } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, message: "Message cannot be empty." });
    }

    // Optionally fetch user profile for personalization
    let userProfile = null;
    if (req.user) {
      userProfile = req.user;
    }

    // Look up by Maatram ID if provided and not already from token
    if (maatramId && maatramId.trim() && !userProfile) {
      try {
        const Storage = require("../services/storage");
        const users = await Storage.getAllUsers({});
        userProfile = users.find(
          u =>
            (u.applicationId || "").toLowerCase() === maatramId.trim().toLowerCase() ||
            (u.maatramId || "").toLowerCase() === maatramId.trim().toLowerCase()
        );
      } catch (_) {}
    }

    // Admin-only Real-Time Database RAG + Groq AI
    if (req.user && String(req.user.role || "").toLowerCase() === "admin") {
      const adminDbRag = require("../services/rag/adminDbRag");
      const dbResult = await adminDbRag.answerAdminDatabaseQuery({
        query: message,
        conversationHistory,
        adminUser: req.user,
      });
      return res.json({
        success: true,
        reply: dbResult.text,
        sources: dbResult.sources || [],
        mode: dbResult.mode || "admin-db-rag",
        timestamp: new Date().toISOString(),
      });
    }

    // Retrieve relevant chunks from Vector RAG index (contextualized for follow-ups)
    const ragService = getRagService();
    const relevantChunks = await ragService.retrieveRelevantChunks(message, 5, conversationHistory);

    // Generate response using Gemini
    const result = await ragService.generateResponse({
      query: message,
      context: relevantChunks,
      maatramId: maatramId || (userProfile?.applicationId) || null,
      userProfile,
      conversationHistory,
    });

    return res.json({
      success: true,
      reply: result.text,
      sources: result.sources || [],
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[Chat] sendMessage error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Failed to process your message. Please try again.",
      reply: "I'm having trouble processing your request right now. Please try again in a moment.",
    });
  }
};

// ─── POST /api/chat/upload-document (Admin only) ─────────────────────────────
const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No file uploaded." });
    }
    // Rebuild index after upload
    const result = await getRagService().buildIndex(true);
    return res.json({
      success: true,
      message: "Document uploaded and index rebuilt successfully.",
      filename: req.file.filename,
      indexResult: result,
    });
  } catch (err) {
    console.error("[Chat] uploadDocument error:", err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/chat/documents (Admin only) ────────────────────────────────────
const getDocuments = async (req, res) => {
  try {
    const ragService = getRagService();
    const docs = ragService.listDocuments();
    const status = getRagService().getIndexStatus();
    return res.json({ success: true, data: docs, indexStatus: status });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─── DELETE /api/chat/documents/:filename (Admin only) ───────────────────────
const deleteDocument = async (req, res) => {
  try {
    const { filename } = req.params;
    // Security: prevent path traversal
    if (filename.includes("..") || filename.includes("/") || filename.includes("\\")) {
      return res.status(400).json({ success: false, message: "Invalid filename." });
    }
    getRagService().deleteDocument(filename);
    return res.json({ success: true, message: "Document deleted successfully." });
  } catch (err) {
    return res.status(err.message === "Document not found" ? 404 : 500).json({
      success: false,
      message: err.message,
    });
  }
};

// ─── POST /api/chat/rebuild-index (Admin only) ───────────────────────────────
const rebuildIndex = async (req, res) => {
  try {
    const result = await getRagService().buildIndex(true);
    return res.json({ success: true, message: "Index rebuilt successfully.", result });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/chat/status ────────────────────────────────────────────────────
const getChatStatus = async (req, res) => {
  try {
    const status = getRagService().getIndexStatus();
    const hasGroqKey = !!process.env.GROQ_API_KEY;
    const hasGeminiKey = !!process.env.GEMINI_API_KEY;
    return res.json({
      success: true,
      data: {
        indexStatus: status,
        groqConfigured: hasGroqKey,
        geminiConfigured: hasGeminiKey,
        documentsDir: KB_DIR,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /api/chat/linkedin-suggestions ─────────────────────────────────────
const generateLinkedInSuggestions = async (req, res) => {
  try {
    const {
      type = "certificate",
      eventTitle = "Community Volunteering Drive",
      hours = 4,
      points = 50,
      date = "",
      certificateId = "",
      volunteerName = "",
      role = "Volunteer",
    } = req.body || {};

    const name = volunteerName || req.user?.fullName || req.user?.name || "Maatram Volunteer";
    const groqKey = (process.env.GROQ_API_KEY || "").trim();
    const openaiKey = (process.env.OPENAI_API_KEY || "").trim();

    const prompt = `You are an executive LinkedIn personal branding strategist for Maatram Foundation student & alumni leaders.
Generate 5 distinct, detailed, impressive, high-engagement LinkedIn post options for:
- Volunteer Name: ${name} (${role})
- Achievement Type: ${type === "summary" ? "Volunteering Journey Milestone Summary" : `Official Certificate for "${eventTitle}"`}
- Verified Hours: ${hours} hrs
- Leadership Points: ${points} pts
${date ? `- Date: ${date}` : ""}
${certificateId ? `- Certificate ID: ${certificateId}` : ""}

Return ONLY valid JSON (no markdown fences) as an array of exactly 5 objects with keys: "tone", "headline", "content".
Each post should be well-structured (strong opening hook, 2-3 short paragraphs or crisp bullet takeaways, reflection on social impact/skills, gratitude, and 4-5 hashtags including #MaatramFoundation #Volunteering #SocialImpact #StudentLeadership).
Use these 5 tones in order:
1. "Storytelling" (inspiring personal narrative + real-world reflection)
2. "Impact & Metrics" (structured bullet points highlighting ${hours} hrs, ${points} pts, and measurable youth impact)
3. "Leadership & Skills" (deep dive on communication, teamwork, mentoring, and empathy)
4. "Executive Summary" (confident, polished career-portfolio style)
5. "Gratitude & Community" (heartfelt appreciation for mentors, coordinators, peers, and Maatram Foundation)`;

    let suggestions = null;
    let provider = "template";

    const tryLLM = async (url, apiKey, model, providerName) => {
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.75,
          max_tokens: 1400,
          messages: [
            { role: "system", content: "You output strictly valid JSON arrays of 5 LinkedIn post objects." },
            { role: "user", content: prompt },
          ],
        }),
      });
      if (!resp.ok) throw new Error(`${providerName} HTTP ${resp.status}`);
      const json = await resp.json();
      const raw = json?.choices?.[0]?.message?.content || "";
      const cleaned = raw.replace(/```json|```/gi, "").trim();
      const start = cleaned.indexOf("[");
      const end = cleaned.lastIndexOf("]");
      if (start === -1 || end === -1) throw new Error("Invalid JSON array");
      const parsed = JSON.parse(cleaned.slice(start, end + 1));
      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("Empty suggestions");
      return parsed.slice(0, 5).map((item, idx) => ({
        tone: String(item.tone || `Option ${idx + 1}`),
        headline: String(item.headline || `${eventTitle} — Option ${idx + 1}`),
        content: String(item.content || "").trim(),
      }));
    };

    if (groqKey) {
      try {
        suggestions = await tryLLM(
          "https://api.groq.com/openai/v1/chat/completions",
          groqKey,
          process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
          "Groq"
        );
        provider = "groq";
      } catch (e) {
        console.warn("[LinkedIn AI] Groq fallback:", e.message);
      }
    }

    if (!suggestions && openaiKey) {
      try {
        suggestions = await tryLLM(
          "https://api.openai.com/v1/chat/completions",
          openaiKey,
          process.env.OPENAI_MODEL || "gpt-4o-mini",
          "OpenAI"
        );
        provider = "openai";
      } catch (e) {
        console.warn("[LinkedIn AI] OpenAI fallback:", e.message);
      }
    }

    if (!suggestions) {
      const subject = type === "summary"
        ? `my volunteering milestone of ${points} points & ${hours} verified hours`
        : `"${eventTitle}"`;
      suggestions = [
        {
          tone: "Storytelling",
          headline: `My Journey with ${type === "summary" ? "Maatram Foundation" : eventTitle}`,
          content: `Every hour spent giving back leaves a lasting mark. 🌟\n\nI'm excited to share ${subject} with Maatram Foundation! Working directly alongside students and mentors reminded me how powerful community-driven education truly is.\n\n#MaatramFoundation #Volunteering #SocialImpact #YouthEmpowerment #CommunityFirst`,
        },
        {
          tone: "Impact & Metrics",
          headline: `${hours} Verified Hours · ${points} Leadership Points`,
          content: `Proud milestone alert! 🚀\n\n• Initiative: ${type === "summary" ? "Maatram Community Impact" : eventTitle}\n• Verified Contribution: ${hours} hours\n• Impact Earned: ${points} leadership points\n\nGrateful to Maatram Foundation for turning student energy into measurable social change.\n\n#MaatramFoundation #SocialImpact #StudentLeadership #Volunteering`,
        },
        {
          tone: "Leadership & Skills",
          headline: `Building Real-World Leadership Through Volunteering`,
          content: `Volunteering with Maatram Foundation through ${subject} has been an incredible leadership classroom. 🤝\n\nFrom team coordination and active mentoring to on-ground execution (${hours} verified hours), every moment sharpened my empathy and problem-solving skills.\n\n#Leadership #MaatramFoundation #Volunteering #SkillBuilding #SocialImpact`,
        },
        {
          tone: "Short & Punchy",
          headline: `Milestone Unlocked with Maatram Foundation`,
          content: `Honored to complete ${subject} with Maatram Foundation (${hours} verified hrs · ${points} pts)! ✨\n\nSmall consistent actions create big educational impact. Proud to contribute!\n\n#MaatramFoundation #Volunteering #SocialImpact #StudentLeadership`,
        },
        {
          tone: "Gratitude & Community",
          headline: `Thank You, Maatram Foundation Mentors & Peers`,
          content: `Grateful to receive recognition for ${subject} at Maatram Foundation! 🙏\n\nA huge thank you to the coordinators, mentors, and fellow volunteers who made these ${hours} hours so meaningful. Looking forward to many more drives ahead!\n\n#Gratitude #MaatramFoundation #Volunteering #CommunityImpact #YouthMentorship`,
        },
      ];
    }

    return res.json({ success: true, data: { provider, suggestions } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || "Failed to generate LinkedIn suggestions" });
  }
};

module.exports = {
  sendMessage,
  uploadDocument,
  getDocuments,
  deleteDocument,
  rebuildIndex,
  getChatStatus,
  generateLinkedInSuggestions,
};
