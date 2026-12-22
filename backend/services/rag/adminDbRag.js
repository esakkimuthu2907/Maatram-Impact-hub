// backend/services/rag/adminDbRag.js
// Admin-Only Real-Time Database RAG + Groq API Service
// Retrieves live records from MongoDB (or Storage fallback), ranks relevant documents,
// and answers natural-language admin queries with zero hallucination.

const { ChatGroq } = require("@langchain/groq");
const { ChatPromptTemplate, MessagesPlaceholder } = require("@langchain/core/prompts");
const { HumanMessage, AIMessage } = require("@langchain/core/messages");
const { StringOutputParser } = require("@langchain/core/output_parsers");
const { getIsConnected } = require("../../config/db");
const Storage = require("../storage");

const PRIMARY_GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
const FALLBACK_GROQ_MODEL = process.env.GROQ_FALLBACK_MODEL || "llama-3.1-8b-instant";

function getGroqClient(modelName = PRIMARY_GROQ_MODEL) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || apiKey.includes("Dummy") || apiKey.includes("your_key")) {
    return null;
  }
  return new ChatGroq({
    apiKey,
    model: modelName,
    temperature: 0.1,
    maxTokens: 1400,
    maxRetries: 0,
  });
}

function buildLangChainHistory(conversationHistory = []) {
  const recent = Array.isArray(conversationHistory) ? conversationHistory.slice(-6) : [];
  const msgs = [];
  for (const turn of recent) {
    const content = String(turn?.content || "").trim();
    if (!content) continue;
    msgs.push(turn.role === "user" ? new HumanMessage(content) : new AIMessage(content));
  }
  return msgs;
}

async function fetchLiveDatabaseSnapshot() {
  let users = [];
  let events = [];
  let applications = [];
  let hourLogs = [];
  let certificates = [];
  let pointsTx = [];

  if (getIsConnected()) {
    const User = require("../../models/User");
    const Event = require("../../models/Event");
    const Application = require("../../models/Application");
    const HourLog = require("../../models/HourLog");
    const Certificate = require("../../models/Certificate");
    const PointsTransaction = require("../../models/PointsTransaction");

    const [uDocs, eDocs, aDocs, hDocs, cDocs, pDocs] = await Promise.all([
      User.find({ isDeleted: { $ne: true } }).select("-password").lean().catch(() => []),
      Event.find({}).lean().catch(() => []),
      Application.find({}).sort({ createdAt: -1 }).limit(300).lean().catch(() => []),
      HourLog.find({}).sort({ createdAt: -1 }).limit(200).lean().catch(() => []),
      Certificate.find({}).sort({ createdAt: -1 }).limit(200).lean().catch(() => []),
      PointsTransaction.find({}).sort({ createdAt: -1 }).limit(150).lean().catch(() => []),
    ]);

    users = uDocs || [];
    events = eDocs || [];
    applications = aDocs || [];
    hourLogs = hDocs || [];
    certificates = cDocs || [];
    pointsTx = pDocs || [];
  } else {
    const db = typeof Storage.readDB === "function" ? Storage.readDB() : {};
    users = (db.users || []).filter((u) => !u.isDeleted && u.status !== "deleted");
    events = db.events || [];
    applications = db.applications || [];
    hourLogs = db.hourLogs || [];
    certificates = db.certificates || [];
    pointsTx = db.pointsTransactions || [];
  }

  // Strip any sensitive fields defensively
  const safeUsers = users.map((u) => {
    const { password, plainPassword, ...rest } = u;
    return {
      id: (rest._id || rest.id || "").toString(),
      applicationId: rest.applicationId || "",
      fullName: rest.fullName || rest.name || "",
      email: rest.email || "",
      phone: rest.phone || "",
      role: rest.role || "student",
      status: rest.status || "active",
      college: rest.college || "",
      department: rest.department || "",
      academicYear: rest.academicYear || "",
      zone: rest.zone || "",
      batch: rest.batch || "",
      graduationYear: rest.graduationYear || "",
      organization: rest.organization || "",
      designation: rest.designation || "",
      points: Number(rest.points || 0),
      totalHours: Number(rest.totalHours || 0),
      eventsJoined: Number(rest.eventsJoined || 0),
      completedEventsCount: Number(rest.completedEventsCount || 0),
      badgesEarned: Number(rest.badgesEarned || 0),
      streakDays: Number(rest.streakDays || 0),
      rating: Number(rest.rating || 0),
      verificationStatus: rest.verificationStatus || "",
      lastActiveAt: rest.lastActiveAt || rest.updatedAt || rest.createdAt || null,
      createdAt: rest.createdAt || null,
    };
  });

  return {
    users: safeUsers,
    events,
    applications,
    hourLogs,
    certificates,
    pointsTx,
    fetchedAt: new Date().toISOString(),
  };
}

function buildAggregatesSummary(snapshot) {
  const { users, events, applications, hourLogs, certificates } = snapshot;
  const students = users.filter((u) => u.role === "student");
  const alumni = users.filter((u) => u.role === "alumni");
  const admins = users.filter((u) => u.role === "admin");
  const activeUsers = users.filter((u) => u.status === "active" && u.role !== "admin");
  const pendingApprovalUsers = users.filter((u) => u.status === "pending_approval");

  const nonAdminUsers = users.filter((u) => u.role !== "admin");
  const topByPoints = [...nonAdminUsers].sort((a, b) => b.points - a.points).slice(0, 15);
  const topByHours = [...nonAdminUsers].sort((a, b) => b.totalHours - a.totalHours).slice(0, 15);
  const mostActive = [...nonAdminUsers]
    .sort((a, b) => {
      const scoreA = a.eventsJoined * 10 + a.completedEventsCount * 15 + a.streakDays * 2 + a.points * 0.1;
      const scoreB = b.eventsJoined * 10 + b.completedEventsCount * 15 + b.streakDays * 2 + b.points * 0.1;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return new Date(b.lastActiveAt || 0).getTime() - new Date(a.lastActiveAt || 0).getTime();
    })
    .slice(0, 15);

  // Group by college with top scorer per college
  const collegeMap = new Map();
  for (const u of nonAdminUsers) {
    const col = (u.college || "Unspecified").trim();
    if (!collegeMap.has(col)) collegeMap.set(col, []);
    collegeMap.get(col).push(u);
  }
  const collegeSummaries = [...collegeMap.entries()]
    .map(([college, list]) => {
      const sorted = [...list].sort((a, b) => b.points - a.points);
      const totalPts = list.reduce((s, x) => s + x.points, 0);
      const totalHrs = list.reduce((s, x) => s + x.totalHours, 0);
      const top = sorted[0];
      return `- ${college}: ${list.length} users, ${totalPts} total pts, ${totalHrs} total hrs | Top: ${top.fullName} (${top.applicationId}, ${top.points} pts, ${top.totalHours} hrs, ${top.department || "N/A"})`;
    })
    .slice(0, 25);

  const pendingApps = applications.filter((a) => a.status === "Pending");
  const pendingHours = hourLogs.filter((h) => h.verificationStatus === "Pending");

  return [
    `LIVE DATABASE OVERVIEW (as of ${snapshot.fetchedAt}):`,
    `- Total Users: ${users.length} (Students: ${students.length}, Alumni: ${alumni.length}, Admins: ${admins.length})`,
    `- Active Non-Admin Users: ${activeUsers.length} | Pending Approval: ${pendingApprovalUsers.length}`,
    `- Total Events: ${events.length} | Total Applications: ${applications.length} (Pending: ${pendingApps.length})`,
    `- Total Hour Logs: ${hourLogs.length} (Pending Verification: ${pendingHours.length}) | Total Certificates: ${certificates.length}`,
    "",
    "TOP 15 USERS BY POINTS:",
    ...topByPoints.map(
      (u, i) =>
        `${i + 1}. ${u.fullName} (${u.applicationId}) | Role: ${u.role} | College: ${u.college || "N/A"} | Dept: ${u.department || "N/A"} | Points: ${u.points} | Hours: ${u.totalHours} | Events: ${u.eventsJoined} | Status: ${u.status}`
    ),
    "",
    "TOP 15 USERS BY HOURS:",
    ...topByHours.map(
      (u, i) =>
        `${i + 1}. ${u.fullName} (${u.applicationId}) | College: ${u.college || "N/A"} | Hours: ${u.totalHours} | Points: ${u.points}`
    ),
    "",
    "MOST ACTIVE VOLUNTEERS (by events joined, completions, streak, points & recent activity):",
    ...mostActive.map(
      (u, i) =>
        `${i + 1}. ${u.fullName} (${u.applicationId}) | College: ${u.college || "N/A"} | Events Joined: ${u.eventsJoined} | Completed: ${u.completedEventsCount} | Streak: ${u.streakDays}d | Hours: ${u.totalHours} | Points: ${u.points} | Last Active: ${u.lastActiveAt ? new Date(u.lastActiveAt).toLocaleDateString("en-IN") : "N/A"}`
    ),
    "",
    "COLLEGE-WISE SUMMARY & HIGHEST SCORER PER COLLEGE:",
    ...collegeSummaries,
  ].join("\n");
}

function buildSearchableDbChunks(snapshot) {
  const chunks = [];

  for (const u of snapshot.users) {
    chunks.push({
      id: `user_${u.id}`,
      type: "User",
      label: `User: ${u.fullName} (${u.applicationId || u.role})`,
      text: [
        `USER RECORD: Name=${u.fullName}`,
        `MaatramID=${u.applicationId}`,
        `Role=${u.role}`,
        `Status=${u.status}`,
        `Email=${u.email}`,
        `Phone=${u.phone || "N/A"}`,
        `College=${u.college || "N/A"}`,
        `Department=${u.department || "N/A"}`,
        `Year=${u.academicYear || "N/A"}`,
        `Zone=${u.zone || "N/A"}`,
        `Batch=${u.batch || "N/A"}`,
        u.organization ? `Organization=${u.organization}` : "",
        u.designation ? `Designation=${u.designation}` : "",
        `Points=${u.points}`,
        `TotalHours=${u.totalHours}`,
        `EventsJoined=${u.eventsJoined}`,
        `CompletedEvents=${u.completedEventsCount}`,
        `StreakDays=${u.streakDays}`,
        `Badges=${u.badgesEarned}`,
        `Verification=${u.verificationStatus || "N/A"}`,
        `LastActive=${u.lastActiveAt ? new Date(u.lastActiveAt).toISOString() : "N/A"}`,
      ]
        .filter(Boolean)
        .join(" | "),
      points: u.points,
    });
  }

  for (const e of snapshot.events) {
    chunks.push({
      id: `event_${e._id || e.id}`,
      type: "Event",
      label: `Event: ${e.title}`,
      text: `EVENT RECORD: Title=${e.title} | Category=${e.category} | Mode=${e.mode} | Date=${e.date} | Time=${e.time} | Location=${e.location} | Hours=${e.durationHours} | Points=${e.points} | Needed=${e.volunteersNeeded} | SlotsAvailable=${e.slotsAvailable} | Status=${e.status || e.eventStatus} | Zone=${e.zone} | AssignedAlumni=${e.assignedAlumni || "None"} | FeedbackCount=${(e.feedbacks || []).length}`,
    });
  }

  for (const a of snapshot.applications.slice(0, 150)) {
    chunks.push({
      id: `app_${a._id || a.id}`,
      type: "Application",
      label: `Application: ${a.studentName} -> ${a.eventTitle}`,
      text: `APPLICATION RECORD: Student=${a.studentName} (${a.applicationId || a.studentEmail}) | College=${a.college || "N/A"} | Event=${a.eventTitle} | Status=${a.status} | Attendance=${a.attendanceStatus || "N/A"} | HoursCredited=${a.hoursCredited || 0} | PointsAwarded=${a.pointsAwarded || 0}`,
    });
  }

  for (const h of snapshot.hourLogs.slice(0, 120)) {
    chunks.push({
      id: `hour_${h._id || h.id}`,
      type: "HourLog",
      label: `HourLog: ${h.volunteerName} - ${h.eventTitle}`,
      text: `HOUR LOG RECORD: Volunteer=${h.volunteerName} (${h.volunteerEmail}) | Event=${h.eventTitle} | School=${h.schoolName || "N/A"} | Location=${h.schoolLocation || "N/A"} | Date=${h.participationDate} | SubmittedHours=${h.submittedHours} | VerifiedHours=${h.verifiedHours} | PointsAwarded=${h.pointsAwarded} | Status=${h.verificationStatus} | TrackedSeconds=${h.trackedDurationSeconds || 0}`,
    });
  }

  for (const c of snapshot.certificates.slice(0, 100)) {
    chunks.push({
      id: `cert_${c._id || c.id}`,
      type: "Certificate",
      label: `Certificate: ${c.studentName} - ${c.eventName}`,
      text: `CERTIFICATE RECORD: CertificateID=${c.certificateId} | Student=${c.studentName} | Event=${c.eventName} | Hours=${c.verifiedHours} | Points=${c.pointsEarned}`,
    });
  }

  return chunks;
}

function retrieveRelevantDbChunks(query, chunks, topK = 28) {
  const stop = new Set([
    "the", "is", "are", "was", "were", "who", "what", "which", "when", "where", "how",
    "give", "all", "details", "about", "from", "with", "for", "and", "in", "of", "to", "me",
    "tell", "show", "list", "find", "please", "database", "data",
  ]);
  const tokens = String(query || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stop.has(w));

  const scored = chunks.map((ch) => {
    const lower = ch.text.toLowerCase();
    let score = 0;
    for (const t of tokens) {
      if (lower.includes(t)) {
        score += 3;
        if (ch.label.toLowerCase().includes(t)) score += 2;
      }
    }
    if (ch.type === "User" && typeof ch.points === "number" && score > 0) {
      score += Math.min(2, ch.points / 1000);
    }
    return { ...ch, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const matched = scored.filter((s) => s.score > 0).slice(0, topK);
  if (matched.length > 0) return matched;
  return chunks.slice(0, Math.min(18, chunks.length));
}

async function answerAdminDatabaseQuery({ query, conversationHistory = [], adminUser = null }) {
  const snapshot = await fetchLiveDatabaseSnapshot();
  const aggregates = buildAggregatesSummary(snapshot);
  const allChunks = buildSearchableDbChunks(snapshot);
  const retrieved = retrieveRelevantDbChunks(query, allChunks, 30);

  const retrievedText = retrieved.map((c, idx) => `[${idx + 1}] ${c.text}`).join("\n");
  const sources = [
    {
      label: `Live Database (${snapshot.users.length} users, ${snapshot.events.length} events, ${snapshot.hourLogs.length} hour logs)`,
      source: "mongodb-realtime-rag",
      page: 1,
      score: 1,
    },
  ];

  const systemPrompt = `You are the **Maatram Impact Hub Admin Database Intelligence Assistant**.
Logged-in Admin: ${adminUser?.fullName || "Administrator"} (${adminUser?.email || ""})

STRICT REAL-TIME DATABASE RULES:
1. Answer the admin's question using ONLY the LIVE DATABASE AGGREGATES and RETRIEVED DATABASE RECORDS provided below.
2. Never invent names, IDs, emails, colleges, points, hours, or counts. If something is not in the live data, state clearly that no matching record was found.
3. When asked about users (e.g., highest points in a college, most active volunteers, specific student/alumni details), provide complete accurate details from the records: Full Name, Maatram ID, Email, Phone, College, Department, Role, Status, Points, Total Hours, Events Joined, and Streak.
4. Present results cleanly with bullet points or numbered rankings.

=== LIVE DATABASE AGGREGATES ===
${aggregates}

=== RETRIEVED DATABASE RECORDS (RAG) ===
${retrievedText}`;

  const prompt = ChatPromptTemplate.fromMessages([
    ["system", systemPrompt],
    new MessagesPlaceholder("history"),
    ["human", "{question}"],
  ]);

  const historyMessages = buildLangChainHistory(conversationHistory);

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
        return { text: text.trim(), sources, mode: "admin-db-rag" };
      }
    } catch (err) {
      console.warn(`[AdminDbRag:Groq:${modelName}] failed:`, err.message);
    }
  }

  // Smart deterministic fallback if Groq key is unavailable/expired/rate-limited
  const qLower = String(query || "").toLowerCase();
  const isActiveQuery = /active|activest|streak|events joined|recent/i.test(qLower);
  const isPointsQuery = /highest|top|point|score|rank|leader/i.test(qLower);

  // Filter users if query mentions a college or keyword
  const matchingUsers = snapshot.users.filter((u) => {
    if (u.role === "admin") return false;
    const hay = `${u.fullName} ${u.applicationId} ${u.college} ${u.department} ${u.zone} ${u.email}`.toLowerCase();
    return qLower
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !["who", "the", "are", "is", "highest", "points", "active", "activest", "most", "give", "all", "details", "about", "user", "users", "from", "with", "for"].includes(w))
      .some((w) => hay.includes(w));
  });

  if (matchingUsers.length > 0 && (isPointsQuery || isActiveQuery)) {
    const sorted = [...matchingUsers].sort((a, b) =>
      isActiveQuery
        ? (b.eventsJoined * 10 + b.completedEventsCount * 15 + b.streakDays * 2 + b.points * 0.1) -
          (a.eventsJoined * 10 + a.completedEventsCount * 15 + a.streakDays * 2 + a.points * 0.1)
        : b.points - a.points
    );
    return {
      text: [
        `Matching Real-Time Database Users (${sorted.length} found):`,
        "",
        ...sorted.slice(0, 10).map(
          (u, idx) =>
            `${idx + 1}. **${u.fullName}** (${u.applicationId}) — ${u.points} pts | ${u.totalHours} hrs | Events: ${u.eventsJoined} | College: ${u.college || "N/A"} | Dept: ${u.department || "N/A"} | Email: ${u.email} | Phone: ${u.phone || "N/A"} | Status: ${u.status}`
        ),
      ].join("\n"),
      sources,
      mode: "admin-db-rag-fallback",
    };
  }

  return {
    text: `${aggregates}\n\nMATCHING RECORDS:\n${retrieved.slice(0, 12).map((r) => `• ${r.text}`).join("\n")}`,
    sources,
    mode: "admin-db-rag-fallback",
  };
}

module.exports = {
  answerAdminDatabaseQuery,
};
