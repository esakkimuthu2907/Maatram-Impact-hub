// backend/services/rag/adminDbRag.js
// Admin-Only Real-Time Database RAG + Groq API Service
// Retrieves live records from MongoDB (or Storage fallback), computes tie-aware rankings
// and multi-dimensional analytics, and formats accurate structured Markdown tables.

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
    maxTokens: 1800,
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
      Application.find({}).sort({ createdAt: -1 }).lean().catch(() => []),
      HourLog.find({}).sort({ createdAt: -1 }).lean().catch(() => []),
      Certificate.find({}).sort({ createdAt: -1 }).lean().catch(() => []),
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

  const safeUsers = users.map((u) => {
    const { password, plainPassword, ...rest } = u;
    return {
      id: (rest._id || rest.id || "").toString(),
      applicationId: rest.applicationId || "N/A",
      fullName: rest.fullName || rest.name || "Unknown",
      email: rest.email || "",
      phone: rest.phone || "",
      role: (rest.role || "student").toLowerCase(),
      status: rest.status || "active",
      college: rest.college || "Unspecified",
      department: rest.department || "Unspecified",
      academicYear: rest.academicYear || (rest.role === "alumni" ? "Alumni" : "Unspecified"),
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

function getAllTiedBy(list, getter, mode = "max") {
  if (!list.length) return [];
  const extreme = mode === "max"
    ? Math.max(...list.map(getter))
    : Math.min(...list.map(getter));
  return list.filter((item) => getter(item) === extreme);
}

function formatUserTable(list, includeFields = ["id", "name", "role", "college", "dept", "year", "points", "hours", "events", "status"]) {
  if (!list.length) return "_No matching records found._";
  const cols = {
    id: { h: "Maatram ID", v: (u) => u.applicationId || "N/A" },
    name: { h: "Name", v: (u) => u.fullName },
    role: { h: "Role", v: (u) => u.role },
    college: { h: "College", v: (u) => u.college || "N/A" },
    dept: { h: "Department", v: (u) => u.department || "N/A" },
    year: { h: "Year", v: (u) => u.academicYear || "N/A" },
    points: { h: "Points", v: (u) => u.points },
    hours: { h: "Hours", v: (u) => u.totalHours },
    events: { h: "Events Joined", v: (u) => u.eventsJoined },
    completed: { h: "Completed", v: (u) => u.completedEventsCount },
    status: { h: "Status", v: (u) => u.status },
    email: { h: "Email", v: (u) => u.email },
    phone: { h: "Phone", v: (u) => u.phone || "N/A" },
  };
  const activeCols = includeFields.map((k) => cols[k]).filter(Boolean);
  const header = `| ${activeCols.map((c) => c.h).join(" | ")} |`;
  const sep = `| ${activeCols.map(() => "---").join(" | ")} |`;
  const rows = list.map((u) => `| ${activeCols.map((c) => String(c.v(u)).replace(/\|/g, "/")).join(" | ")} |`);
  return [header, sep, ...rows].join("\n");
}

function computeDatabaseAnalytics(snapshot) {
  const { users, events, applications, hourLogs, certificates } = snapshot;
  const nonAdmins = users.filter((u) => u.role !== "admin");
  const students = nonAdmins.filter((u) => u.role === "student");
  const alumni = nonAdmins.filter((u) => u.role === "alumni");
  const activeVolunteers = nonAdmins.filter((u) => u.status === "active");
  const pendingUsers = nonAdmins.filter((u) => u.status === "pending_approval");

  const maxPointsUsers = getAllTiedBy(nonAdmins, (u) => u.points, "max");
  const minPointsUsers = getAllTiedBy(nonAdmins, (u) => u.points, "min");
  const maxCompletedUsers = getAllTiedBy(nonAdmins, (u) => u.completedEventsCount, "max");
  const maxParticipationUsers = getAllTiedBy(nonAdmins, (u) => u.eventsJoined, "max");
  const minParticipationUsers = getAllTiedBy(nonAdmins, (u) => u.eventsJoined, "min");
  const zeroHoursUsers = nonAdmins.filter((u) => u.totalHours === 0);
  const zeroEventStudents = students.filter((u) => u.eventsJoined === 0);

  const top10StudentsByPoints = [...students].sort((a, b) => b.points - a.points || b.totalHours - a.totalHours).slice(0, 10);
  const top10AlumniByHours = [...alumni].sort((a, b) => b.totalHours - a.totalHours || b.points - a.points).slice(0, 10);

  // College stats
  const collegeMap = new Map();
  for (const u of nonAdmins) {
    const key = (u.college || "Unspecified").trim();
    if (!collegeMap.has(key)) collegeMap.set(key, { college: key, volunteers: 0, students: 0, alumni: 0, totalPoints: 0, totalHours: 0, users: [] });
    const c = collegeMap.get(key);
    c.volunteers += 1;
    if (u.role === "student") c.students += 1;
    if (u.role === "alumni") c.alumni += 1;
    c.totalPoints += u.points;
    c.totalHours += u.totalHours;
    c.users.push(u);
  }
  const collegeStats = [...collegeMap.values()].sort((a, b) => b.volunteers - a.volunteers || b.totalPoints - a.totalPoints);

  // Department stats
  const deptMap = new Map();
  for (const u of nonAdmins) {
    const key = (u.department || "Unspecified").trim();
    if (!deptMap.has(key)) deptMap.set(key, { department: key, volunteers: 0, totalPoints: 0, totalHours: 0, eventsJoined: 0 });
    const d = deptMap.get(key);
    d.volunteers += 1;
    d.totalPoints += u.points;
    d.totalHours += u.totalHours;
    d.eventsJoined += u.eventsJoined;
  }
  const departmentStats = [...deptMap.values()].sort((a, b) => b.volunteers - a.volunteers || b.totalHours - a.totalHours);

  // Year stats
  const yearMap = new Map();
  for (const u of students) {
    const key = (u.academicYear || "Unspecified").trim();
    yearMap.set(key, (yearMap.get(key) || 0) + 1);
  }

  const totalHoursSum = nonAdmins.reduce((s, u) => s + u.totalHours, 0);
  const totalPointsSum = nonAdmins.reduce((s, u) => s + u.points, 0);
  const pendingApps = applications.filter((a) => a.status === "Pending");
  const approvedApps = applications.filter((a) => a.status === "Approved" || a.status === "Selected" || a.status === "Completed");

  return {
    totalUsers: users.length,
    nonAdminCount: nonAdmins.length,
    students,
    alumni,
    activeVolunteers,
    pendingUsers,
    maxPointsUsers,
    minPointsUsers,
    maxCompletedUsers,
    maxParticipationUsers,
    minParticipationUsers,
    zeroHoursUsers,
    zeroEventStudents,
    top10StudentsByPoints,
    top10AlumniByHours,
    collegeStats,
    departmentStats,
    yearStats: [...yearMap.entries()],
    totalHoursSum,
    totalPointsSum,
    events,
    applications,
    pendingApps,
    approvedApps,
    hourLogs,
    certificates,
  };
}

function buildFocusedQueryAnswer(query, snapshot, analytics) {
  const q = String(query || "").toLowerCase();
  const nonAdmins = snapshot.users.filter((u) => u.role !== "admin");

  // 0. Specific User lookup (e.g. "events done by vignesh s", "details of MAA037")
  const matchedUsers = nonAdmins.filter((u) => {
    const idMatch = u.applicationId && u.applicationId !== "N/A" && q.includes(u.applicationId.toLowerCase());
    const emailMatch = u.email && q.includes(u.email.toLowerCase());
    const nameClean = u.fullName.toLowerCase().trim();
    const firstWord = nameClean.split(/\s+/)[0];
    const nameMatch =
      (nameClean.length >= 3 && q.includes(nameClean)) ||
      (firstWord.length >= 4 && new RegExp(`\\b${firstWord}\\b`, "i").test(q));
    return idMatch || emailMatch || nameMatch;
  });

  if (matchedUsers.length > 0 && matchedUsers.length <= 3 && !/all students|all users|compare/i.test(q)) {
    const sections = [];
    for (const u of matchedUsers) {
      sections.push(
        `**USER PROFILE — ${u.fullName} (${u.applicationId})**`,
        formatUserTable([u], ["id", "name", "role", "college", "dept", "year", "points", "hours", "events", "completed", "email", "phone", "status"])
      );

      const userApps = snapshot.applications.filter(
        (a) =>
          (a.studentId && String(a.studentId) === u.id) ||
          (a.userId && String(a.userId) === u.id) ||
          (a.applicationId && a.applicationId === u.applicationId) ||
          (a.studentEmail && u.email && a.studentEmail.toLowerCase() === u.email.toLowerCase()) ||
          (a.studentName && a.studentName.toLowerCase() === u.fullName.toLowerCase())
      );

      if (userApps.length > 0) {
        const appHeader = "| # | Event Title | Category | Date | Status | Attendance | Hours | Points |\n| --- | --- | --- | --- | --- | --- | --- | --- |";
        const appRows = userApps.map((a, idx) => {
          const ev = snapshot.events.find((e) => String(e._id || e.id) === String(a.eventId));
          return `| ${idx + 1} | ${a.eventTitle || ev?.title || "N/A"} | ${a.category || ev?.category || "N/A"} | ${ev?.date || (a.createdAt ? new Date(a.createdAt).toLocaleDateString("en-IN") : "N/A")} | ${a.status || "N/A"} | ${a.attendanceStatus || "N/A"} | ${a.hoursCredited || ev?.durationHours || 0} | ${a.pointsAwarded || 0} |`;
        });
        sections.push("", `**EVENTS PARTICIPATED / APPLIED BY ${u.fullName.toUpperCase()} (${userApps.length}):**`, appHeader, ...appRows);
      } else {
        sections.push("", `**EVENTS FOR ${u.fullName.toUpperCase()}:** No event applications recorded yet.`);
      }

      const userCerts = snapshot.certificates.filter(
        (c) =>
          (c.userId && String(c.userId) === u.id) ||
          (c.studentEmail && u.email && c.studentEmail.toLowerCase() === u.email.toLowerCase()) ||
          (c.studentName && c.studentName.toLowerCase() === u.fullName.toLowerCase())
      );
      if (userCerts.length > 0) {
        const cHeader = "| Certificate ID | Event | Verified Hours | Points |\n| --- | --- | --- | --- |";
        const cRows = userCerts.map((c) => `| ${c.certificateId || "N/A"} | ${c.eventName || "N/A"} | ${c.verifiedHours || 0} | ${c.pointsEarned || 0} |`);
        sections.push("", `**CERTIFICATES ISSUED (${userCerts.length}):**`, cHeader, ...cRows);
      }
    }
    return sections.join("\n");
  }

  // 1. Dynamic Year + Department filter (e.g., "4th-year Mechanical Engineering students", "3rd year")
  const yearMatch = q.match(/\b(1st|2nd|3rd|4th|first|second|third|fourth)\s*[- ]*\s*year\b/i);
  const yearNormMap = { first: "1st", second: "2nd", third: "3rd", fourth: "4th" };
  const targetYear = yearMatch ? (yearNormMap[yearMatch[1].toLowerCase()] || yearMatch[1].toLowerCase()) : null;

  const deptKeywords = ["mechanical", "computer science", "cse", "ece", "eee", "civil", "it", "ai&ds", "aids", "biotech", "chemical"];
  const matchedDept = deptKeywords.find((d) => q.includes(d));

  if (targetYear || matchedDept) {
    let filtered = analytics.students;
    if (targetYear) {
      filtered = filtered.filter((u) => (u.academicYear || "").toLowerCase().includes(targetYear));
    }
    if (matchedDept) {
      filtered = filtered.filter((u) => (u.department || "").toLowerCase().includes(matchedDept));
    }
    return `**MATCHING STUDENTS (${filtered.length} found):**\n${formatUserTable(filtered, ["id", "name", "college", "dept", "year", "points", "hours", "status"])}`;
  }

  // 2. Alumni / Alumini queries (must run before generic college/user checks)
  if (/\b(alumni|alumini|alumnus)\b/i.test(q) && !/compare/i.test(q)) {
    if (!analytics.alumni.length) return "There are currently **0 alumni** registered in the database.";
    const sortedAlu = [...analytics.alumni].sort((a, b) => b.totalHours - a.totalHours || b.points - a.points);
    const header = "| Maatram ID | Name | College | Organization | Designation | Grad Year | Email | Phone | Points | Hours | Status |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |";
    const rows = sortedAlu.map(
      (u) => `| ${u.applicationId} | ${u.fullName} | ${u.college || "N/A"} | ${u.organization || "N/A"} | ${u.designation || "N/A"} | ${u.graduationYear || "N/A"} | ${u.email} | ${u.phone || "N/A"} | ${u.points} | ${u.totalHours} | ${u.status} |`
    );
    return `**REGISTERED ALUMNI (${sortedAlu.length} found):**\n${header}\n${rows.join("\n")}`;
  }

  // 3. College-specific query (e.g., "highest points in velammal")
  const matchedCollegeStat = analytics.collegeStats.find((c) => {
    const firstWord = c.college.toLowerCase().split(/\s+/)[0];
    return firstWord.length >= 4 && q.includes(firstWord);
  });
  if (matchedCollegeStat && !/\bcolleges\b/i.test(q)) {
    const sorted = [...matchedCollegeStat.users].sort((a, b) => b.points - a.points || b.totalHours - a.totalHours);
    const maxPts = sorted.length ? sorted[0].points : 0;
    const tiedTop = sorted.filter((u) => u.points === maxPts);
    return [
      `**COLLEGE:** ${matchedCollegeStat.college} (${matchedCollegeStat.volunteers} volunteers, ${matchedCollegeStat.totalPoints} total pts, ${matchedCollegeStat.totalHours} total hrs)`,
      `**HIGHEST POINTS IN ${matchedCollegeStat.college.toUpperCase()} (${tiedTop.length} tied at ${maxPts} pts):**`,
      formatUserTable(tiedTop, ["id", "name", "role", "dept", "year", "points", "hours", "events", "email", "phone", "status"]),
      "",
      `**ALL VOLUNTEERS IN ${matchedCollegeStat.college.toUpperCase()}:**`,
      formatUserTable(sorted.slice(0, 20), ["id", "name", "role", "dept", "year", "points", "hours", "status"]),
    ].join("\n");
  }

  // 4. Specific pattern matches for all admin questions (handles singular/plural & typos)
  if (/top\s*10.*student|student.*top\s*10/i.test(q)) {
    return `**TOP 10 STUDENTS BY POINTS:**\n${formatUserTable(analytics.top10StudentsByPoints, ["id", "name", "college", "dept", "year", "points", "hours", "events"])}`;
  }
  if (/top\s*10.*(alumni|alumini)|(alumni|alumini).*hours/i.test(q)) {
    return `**TOP 10 ALUMNI BY VOLUNTEERING HOURS:**\n${formatUserTable(analytics.top10AlumniByHours, ["id", "name", "college", "dept", "hours", "points", "events", "status"])}`;
  }
  if (/highest\s*points?|max\s*points?|most\s*points?|leaderboard.*top|top.*leaderboard/i.test(q)) {
    return `**HIGHEST POINTS IN LEADERBOARD (${analytics.maxPointsUsers.length} tied at ${analytics.maxPointsUsers[0]?.points ?? 0} pts):**\n${formatUserTable(analytics.maxPointsUsers, ["id", "name", "role", "college", "dept", "year", "points", "hours", "events", "status"])}`;
  }
  if (/lowest\s*points?|min\s*points?|least\s*points?/i.test(q)) {
    return `**LOWEST POINTS (${analytics.minPointsUsers.length} tied at ${analytics.minPointsUsers[0]?.points ?? 0} pts):**\n${formatUserTable(analytics.minPointsUsers.slice(0, 30), ["id", "name", "role", "college", "dept", "year", "points", "hours", "status"])}`;
  }
  if (/zero.*hour|0.*hour/i.test(q)) {
    return `**VOLUNTEERS WITH ZERO VOLUNTEERING HOURS (${analytics.zeroHoursUsers.length} total):**\n${formatUserTable(analytics.zeroHoursUsers.slice(0, 40), ["id", "name", "role", "college", "dept", "year", "hours", "points", "status"])}`;
  }
  if (/not participated|no event|zero event/i.test(q)) {
    return `**STUDENTS WITH ZERO EVENT PARTICIPATION (${analytics.zeroEventStudents.length} total):**\n${formatUserTable(analytics.zeroEventStudents.slice(0, 40), ["id", "name", "college", "dept", "year", "events", "points", "status"])}`;
  }
  if (/pending application/i.test(q)) {
    if (!analytics.pendingApps.length) return "**PENDING APPLICATIONS:** 0 pending applications found.";
    const header = "| Student | Maatram ID | Event | College | Status | Applied At |\n| --- | --- | --- | --- | --- | --- |";
    const rows = analytics.pendingApps.slice(0, 35).map(
      (a) => `| ${a.studentName || "N/A"} | ${a.applicationId || "N/A"} | ${a.eventTitle || "N/A"} | ${a.college || "N/A"} | ${a.status} | ${a.createdAt ? new Date(a.createdAt).toLocaleDateString("en-IN") : "N/A"} |`
    );
    return `**PENDING APPLICATIONS (${analytics.pendingApps.length} total):**\n${header}\n${rows.join("\n")}`;
  }
  if (/\bcolleges?\b/i.test(q)) {
    const header = "| Rank | College | Volunteers | Students | Alumni | Total Points | Total Hours |\n| --- | --- | --- | --- | --- | --- | --- |";
    const rows = analytics.collegeStats.slice(0, 25).map(
      (c, i) => `| ${i + 1} | ${c.college} | ${c.volunteers} | ${c.students} | ${c.alumni} | ${c.totalPoints} | ${c.totalHours} |`
    );
    return `**COLLEGES IN DATABASE (${analytics.collegeStats.length} total):**\n${header}\n${rows.join("\n")}`;
  }
  if (/department/i.test(q)) {
    const header = "| Department | Volunteers | Total Hours | Total Points | Events Joined |\n| --- | --- | --- | --- | --- |";
    const rows = analytics.departmentStats.slice(0, 25).map(
      (d) => `| ${d.department} | ${d.volunteers} | ${d.totalHours} | ${d.totalPoints} | ${d.eventsJoined} |`
    );
    return `**DEPARTMENT-WISE VOLUNTEERING STATISTICS:**\n${header}\n${rows.join("\n")}`;
  }
  if (/compare.*student.*(alumni|alumini)|student.*(alumni|alumini)/i.test(q)) {
    const stuHrs = analytics.students.reduce((s, u) => s + u.totalHours, 0);
    const stuPts = analytics.students.reduce((s, u) => s + u.points, 0);
    const stuEv = analytics.students.reduce((s, u) => s + u.eventsJoined, 0);
    const aluHrs = analytics.alumni.reduce((s, u) => s + u.totalHours, 0);
    const aluPts = analytics.alumni.reduce((s, u) => s + u.points, 0);
    const aluEv = analytics.alumni.reduce((s, u) => s + u.eventsJoined, 0);
    return [
      "| Group | Count | Total Hours | Total Points | Events Joined |",
      "| --- | --- | --- | --- | --- |",
      `| Students | ${analytics.students.length} | ${stuHrs} | ${stuPts} | ${stuEv} |`,
      `| Alumni | ${analytics.alumni.length} | ${aluHrs} | ${aluPts} | ${aluEv} |`,
    ].join("\n");
  }
  if (/currently active|active volunteer|activest|most active/i.test(q)) {
    const sorted = [...analytics.activeVolunteers].sort(
      (a, b) => (b.eventsJoined * 10 + b.completedEventsCount * 15 + b.streakDays * 2 + b.points * 0.1) -
        (a.eventsJoined * 10 + a.completedEventsCount * 15 + a.streakDays * 2 + a.points * 0.1)
    );
    return `**ACTIVE VOLUNTEERS (${analytics.activeVolunteers.length} active total):**\n${formatUserTable(sorted.slice(0, 20), ["id", "name", "role", "college", "dept", "points", "hours", "events", "status"])}`;
  }
  if (/\bevents?\b/i.test(q)) {
    const header = "| Event Title | Category | Mode | Date | Location | Needed | Slots Left | Points | Status |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- |";
    const rows = analytics.events.slice(0, 25).map(
      (e) => `| ${e.title} | ${e.category} | ${e.mode} | ${e.date} | ${e.location} | ${e.volunteersNeeded || 0} | ${e.slotsAvailable ?? 0} | ${e.points || 0} | ${e.status || e.eventStatus || "Open"} |`
    );
    return `**EVENTS IN DATABASE (${analytics.events.length} total):**\n${header}\n${rows.join("\n")}`;
  }
  if (/student details|all students/i.test(q)) {
    return `**STUDENT DETAILS (${analytics.students.length} total):**\n${formatUserTable(analytics.students.slice(0, 30), ["id", "name", "college", "dept", "year", "points", "hours", "status"])}`;
  }

  return "";
}

function buildAggregatesSummary(snapshot, analytics) {
  return [
    `LIVE DATABASE OVERVIEW (as of ${snapshot.fetchedAt}):`,
    `- Total Users: ${analytics.totalUsers} (Students: ${analytics.students.length}, Alumni: ${analytics.alumni.length}, Active Non-Admin: ${analytics.activeVolunteers.length}, Pending Approval: ${analytics.pendingUsers.length})`,
    `- Total Volunteering Hours across all users: ${analytics.totalHoursSum} hrs | Total Points: ${analytics.totalPointsSum} pts`,
    `- Total Events: ${analytics.events.length} | Applications: ${analytics.applications.length} (Pending: ${analytics.pendingApps.length}, Approved/Completed: ${analytics.approvedApps.length})`,
    `- Hour Logs: ${analytics.hourLogs.length} | Certificates Issued: ${analytics.certificates.length}`,
    `- Highest Points (all tied): ${analytics.maxPointsUsers.map((u) => `${u.fullName} (${u.applicationId}, ${u.college}, ${u.points} pts)`).join("; ") || "None"}`,
    `- Lowest Points (all tied): ${analytics.minPointsUsers.slice(0, 10).map((u) => `${u.fullName} (${u.applicationId}, ${u.points} pts)`).join("; ") || "None"}`,
    `- Most Completed Events (all tied): ${analytics.maxCompletedUsers.map((u) => `${u.fullName} (${u.applicationId}, ${u.completedEventsCount} completed)`).join("; ") || "None"}`,
    `- Highest Event Participation (all tied): ${analytics.maxParticipationUsers.map((u) => `${u.fullName} (${u.eventsJoined} events)`).join("; ") || "None"}`,
    `- Lowest Event Participation count: ${analytics.minParticipationUsers.length} user(s) at ${analytics.minParticipationUsers[0]?.eventsJoined ?? 0} events`,
    `- Zero Volunteering Hours count: ${analytics.zeroHoursUsers.length} | Students with Zero Events: ${analytics.zeroEventStudents.length}`,
    `- Academic Year Breakdown: ${analytics.yearStats.map(([y, c]) => `${y}: ${c}`).join(" | ") || "N/A"}`,
    `- Top College by Volunteers: ${analytics.collegeStats[0] ? `${analytics.collegeStats[0].college} (${analytics.collegeStats[0].volunteers} volunteers, ${analytics.collegeStats[0].totalPoints} pts)` : "N/A"}`,
  ].join("\n");
}

function buildSearchableDbChunks(snapshot) {
  const chunks = [];
  for (const u of snapshot.users) {
    chunks.push({
      id: `user_${u.id}`,
      type: "User",
      label: `${u.fullName} (${u.applicationId})`,
      text: `USER: Name=${u.fullName} | ID=${u.applicationId} | Role=${u.role} | Status=${u.status} | Email=${u.email} | Phone=${u.phone || "N/A"} | College=${u.college} | Dept=${u.department} | Year=${u.academicYear} | Zone=${u.zone} | Points=${u.points} | Hours=${u.totalHours} | Events=${u.eventsJoined} | Completed=${u.completedEventsCount} | Streak=${u.streakDays}`,
      points: u.points,
    });
  }
  for (const e of snapshot.events) {
    chunks.push({
      id: `event_${e._id || e.id}`,
      type: "Event",
      label: `Event: ${e.title}`,
      text: `EVENT: Title=${e.title} | Category=${e.category} | Mode=${e.mode} | Date=${e.date} | Location=${e.location} | Hours=${e.durationHours} | Points=${e.points} | Needed=${e.volunteersNeeded} | SlotsLeft=${e.slotsAvailable} | Status=${e.status || e.eventStatus} | Feedbacks=${(e.feedbacks || []).length}`,
    });
  }
  return chunks;
}

function retrieveRelevantDbChunks(query, chunks, topK = 25) {
  const stop = new Set(["the", "is", "are", "who", "what", "which", "how", "give", "all", "details", "about", "from", "with", "for", "and", "in", "of", "to", "show", "list"]);
  const tokens = String(query || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stop.has(w));

  const scored = chunks.map((ch) => {
    const lower = ch.text.toLowerCase();
    let score = 0;
    for (const t of tokens) {
      if (lower.includes(t)) score += 3;
    }
    return { ...ch, score };
  });
  scored.sort((a, b) => b.score - a.score || (b.points || 0) - (a.points || 0));
  const matched = scored.filter((s) => s.score > 0).slice(0, topK);
  return matched.length ? matched : chunks.slice(0, Math.min(20, chunks.length));
}

async function answerAdminDatabaseQuery({ query, conversationHistory = [], adminUser = null }) {
  const snapshot = await fetchLiveDatabaseSnapshot();
  const analytics = computeDatabaseAnalytics(snapshot);
  const aggregates = buildAggregatesSummary(snapshot, analytics);
  const focusedContext = buildFocusedQueryAnswer(query, snapshot, analytics);
  const chunks = buildSearchableDbChunks(snapshot);
  const retrieved = retrieveRelevantDbChunks(query, chunks, 25);

  const sources = [
    {
      label: `Live Database (${snapshot.users.length} users, ${snapshot.events.length} events, ${snapshot.applications.length} apps)`,
      source: "mongodb-realtime-rag",
      page: 1,
      score: 1,
    },
  ];

  const systemPrompt = `You are the **Maatram Impact Hub Admin Database Intelligence AI**.
Logged-in Admin: ${adminUser?.fullName || "Administrator"} (${adminUser?.email || ""})

CRITICAL INSTRUCTIONS:
1. Use ONLY the live database facts, aggregates, pre-filtered tables, and RAG records below. Never fabricate any value.
2. When the admin asks for lists, rankings, comparisons, or structured tables (e.g. top 10, college-wise, department-wise, student details), ALWAYS output a clean **Markdown table** (\`| Col | ... |\`) with all requested columns.
3. Always include ALL tied records for highest/lowest questions.
4. Be concise, accurate, and complete.

=== LIVE DATABASE OVERVIEW ===
${aggregates}

${focusedContext ? `=== EXACT QUERY-MATCHED LIVE RESULTS ===\n${focusedContext}\n` : ""}
=== RETRIEVED RAG RECORDS ===
${retrieved.map((r, i) => `[${i + 1}] ${r.text}`).join("\n")}`;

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
      const text = await chain.invoke({ history: historyMessages, question: query });
      if (text && text.trim()) {
        return { text: text.trim(), sources, mode: "admin-db-rag" };
      }
    } catch (err) {
      console.warn(`[AdminDbRag:Groq:${modelName}] failed:`, err.message);
    }
  }

  return {
    text: focusedContext ? `${focusedContext}\n\n**Database Totals:** ${analytics.nonAdminCount} volunteers · ${analytics.totalHoursSum} hrs · ${analytics.totalPointsSum} pts` : aggregates,
    sources,
    mode: "admin-db-rag-fallback",
  };
}

module.exports = {
  answerAdminDatabaseQuery,
};
