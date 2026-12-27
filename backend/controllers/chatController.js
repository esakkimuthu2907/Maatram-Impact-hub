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
Generate 5 distinct, LONG, DETAILED, accurate, and deeply impressive LinkedIn post options for:
- Volunteer Name: ${name} (${role})
- Achievement Type: ${type === "summary" ? "Volunteering Journey Milestone Summary" : `Official Certificate for "${eventTitle}"`}
- Verified Hours: ${hours} hrs
- Leadership Points: ${points} pts
${date ? `- Date: ${date}` : ""}
${certificateId ? `- Certificate ID: ${certificateId}` : ""}

Return ONLY valid JSON (no markdown fences) as an array of exactly 5 objects with keys: "tone", "headline", "content".
IMPORTANT: Each "content" MUST be a comprehensive, long-form LinkedIn post (150-220 words, 4-5 well-structured paragraphs + 3 crisp bullet takeaways using "•" + inspiring closing + 5 hashtags including #MaatramFoundation #Volunteering #SocialImpact #StudentLeadership). Be 100% accurate to the exact hours (${hours}), points (${points}), and event/milestone name.
Use these 5 tones in order:
1. "Storytelling" (vivid personal narrative, on-ground moments, student connection, reflection)
2. "Impact & Metrics" (data-driven impact breakdown highlighting ${hours} verified hrs, ${points} pts, and measurable community outcomes)
3. "Leadership & Skills" (detailed reflection on communication, coordination, mentoring, adaptability, and empathy)
4. "Executive Portfolio" (polished career-ready reflection connecting volunteering to social responsibility and future leadership)
5. "Gratitude & Community" (heartfelt tribute to Maatram Foundation mentors, coordinators, fellow volunteers, and students)`;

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
          max_tokens: 2600,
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
        ? `my volunteering milestone of ${points} leadership points and ${hours} verified community service hours`
        : `the "${eventTitle}" initiative`;
      suggestions = [
        {
          tone: "Storytelling",
          headline: `Turning Purpose into Action: ${type === "summary" ? `${points} Points & ${hours} Verified Hours` : eventTitle}`,
          content: `Some experiences change the way you look at opportunity and responsibility forever. 🌟\n\nI am proud to share that I have completed ${subject} with Maatram Foundation! Over ${hours} verified hours on the ground, I had the privilege of engaging directly with bright, ambitious students and supporting their educational journey.\n\nWhat stood out most wasn't just the sessions themselves, but the curiosity, resilience, and hope in every conversation. Moments like these remind us that consistent mentorship can open doors that last a lifetime.\n\nKey highlights from this journey:\n• Contributed ${hours} verified hours toward youth empowerment\n• Earned ${points} leadership impact points${certificateId ? `\n• Certified Recognition ID: ${certificateId}` : ""}\n• Collaborated with dedicated peers and Maatram coordinators\n\nGrateful to Maatram Foundation for creating a platform where students can lead with empathy and purpose. Onward to more impact! 🤝\n\n#MaatramFoundation #Volunteering #SocialImpact #YouthEmpowerment #StudentLeadership`,
        },
        {
          tone: "Impact & Metrics",
          headline: `Impact Milestone: ${hours} Verified Hours · ${points} Leadership Points`,
          content: `Measurable impact starts with showing up consistently. 🚀\n\nDelighted to share my latest volunteering achievement with Maatram Foundation for ${subject}!\n\nHere is a quick snapshot of the contribution:\n• Initiative: ${type === "summary" ? "Maatram Community Impact Journey" : eventTitle}\n• Verified Field & Mentoring Hours: ${hours} hrs\n• Leadership Points Awarded: ${points} pts\n• Focus Area: Empowering deserving students through structured guidance & community support\n\nBeyond the numbers, every hour invested strengthened community engagement and brought meaningful encouragement to learners working hard toward their goals. Thank you to the entire Maatram Foundation team for tracking, mentoring, and celebrating student-led social impact.\n\n#MaatramFoundation #SocialImpact #MeasurableChange #StudentLeadership #Volunteering`,
        },
        {
          tone: "Leadership & Skills",
          headline: `What ${hours} Hours of Volunteering Taught Me About Real Leadership`,
          content: `True leadership is built in the community, not just in classrooms. 💡\n\nCompleting ${subject} with Maatram Foundation (${hours} verified hours · ${points} points) has been one of the most rewarding leadership experiences of my academic journey.\n\nThrough this initiative, I actively practiced and strengthened:\n• Clear & empathetic communication with diverse student groups\n• Real-time team coordination, planning, and problem-solving\n• Active mentoring and encouraging confidence in young learners\n\nStepping out to serve others teaches adaptability, patience, and accountability in ways no textbook can. Deeply thankful to Maatram Foundation for empowering student volunteers to grow while giving back.\n\n#LeadershipDevelopment #MaatramFoundation #Volunteering #Mentorship #SocialImpact`,
        },
        {
          tone: "Executive Portfolio",
          headline: `Certified Community Contribution: ${type === "summary" ? "Maatram Foundation" : eventTitle}`,
          content: `Proud to add this milestone to my community leadership portfolio with Maatram Foundation! 📜\n\nI have officially been recognized for ${subject}, logging ${hours} verified hours and earning ${points} leadership impact points.\n\nKey pillars of this engagement:\n• Structured student outreach and educational guidance\n• Consistent execution alongside fellow student & alumni leaders\n• Commitment to equitable access to mentorship and opportunity\n\nBalancing academics with meaningful social responsibility reinforces the kind of leader and professional I strive to become. Thank you to Maatram Foundation for fostering a culture of verified, high-trust social impact.\n\n#MaatramFoundation #CommunityLeadership #SocialResponsibility #Volunteering #ImpactHub`,
        },
        {
          tone: "Gratitude & Community",
          headline: `Grateful for Every Mentor & Peer Behind This Milestone`,
          content: `Behind every volunteering milestone is an extraordinary community working together. 🙏\n\nToday, I am honored to share my recognition for ${subject} with Maatram Foundation (${hours} verified hours · ${points} points).\n\nA heartfelt thank you to:\n• The coordinators and alumni mentors who guided us at every step\n• My fellow volunteers whose energy and teamwork made every session memorable\n• The students whose determination inspired us far more than we could inspire them\n\nThank you, Maatram Foundation, for building a bridge of hope and opportunity. Excited to continue contributing to future drives! ✨\n\n#Gratitude #MaatramFoundation #Volunteering #CommunityImpact #YouthMentorship`,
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
