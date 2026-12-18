// backend/services/hackathonStorage.js
// Relational JSON-backed store for MAATRAM HACKATHON (30-table equivalent structure)

const fs = require("fs");
const path = require("path");
const Storage = require("./storage");
const { getIsConnected } = require("../config/db");
const HackathonState = require("../models/HackathonState");

const DB_PATH = path.join(__dirname, "../data/hackathon_db.json");
const EDITION_KEY = "MH26";
let memoryCache = null;
const SEED_PROBLEMS = require("../data/hackforgeProblems").map((p) => ({
  ...p,
  createdAt: p.createdAt || "2026-11-05T10:00:00.000Z",
  updatedAt: p.updatedAt || "2026-11-05T10:00:00.000Z",
}));

const DEFAULT_SETTINGS = {
  edition: "MH26",
  title: "Maatram HackForge 2026–27",
  tagline: "Innovate. Collaborate. Transform.",
  registrationOpen: true,
  registrationStart: "2026-11-01T00:00:00.000Z",
  registrationEnd: "2026-12-31T23:59:59.000Z",
  phase1Open: true,
  phase1Deadline: "2027-01-15T23:59:59.000Z",
  availabilityOpen: true,
  availabilityDeadline: "2027-01-22T23:59:59.000Z",
  phase1ResultsPublished: false,
  phase2Open: false,
  phase2Deadline: "2027-02-10T23:59:59.000Z",
  meetingAvailabilityOpen: false,
  finalResultsPublished: false,
  certificatesEnabled: true,
  minTeamSize: 2,
  maxTeamSize: 6,
  allowCrossDepartment: true,
  allowCrossCollege: false,
  exposeEvaluatorToStudents: false,
  exposeScoresToStudents: true,
  heroIntro:
    "A national-level institutional innovation platform by Maatram Foundation empowering student teams to solve real-world societal and technological challenges.",
  aboutMaatram:
    "Maatram Foundation is dedicated to transforming lives through free higher education, mentorship, and holistic skill development for deserving students.",
  aboutHackathon:
    "Maatram Hackathon brings together bright student innovators, alumni mentors, and industry evaluators across a structured two-phase innovation lifecycle.",
  contactEmail: "hackathon@maatramfoundation.org",
  contactPhone: "+91 98765 43210",
  contactAddress: "Maatram Foundation Innovation Cell, Chennai, Tamil Nadu",
};

const DEFAULT_CRITERIA = {
  phase1: [
    { id: "c_p1_1", name: "Innovation & Uniqueness", maxScore: 20, weight: 20 },
    { id: "c_p1_2", name: "Problem Understanding", maxScore: 15, weight: 15 },
    { id: "c_p1_3", name: "Technical Feasibility", maxScore: 20, weight: 20 },
    { id: "c_p1_4", name: "Implementation Approach", maxScore: 20, weight: 20 },
    { id: "c_p1_5", name: "Social Impact", maxScore: 15, weight: 15 },
    { id: "c_p1_6", name: "Presentation Quality", maxScore: 10, weight: 10 },
  ],
  phase2: [
    { id: "c_p2_1", name: "Innovation", maxScore: 15, weight: 15 },
    { id: "c_p2_2", name: "Technical Implementation", maxScore: 20, weight: 20 },
    { id: "c_p2_3", name: "Working Prototype", maxScore: 20, weight: 20 },
    { id: "c_p2_4", name: "Feasibility", maxScore: 10, weight: 10 },
    { id: "c_p2_5", name: "Problem-Solving Ability", maxScore: 10, weight: 10 },
    { id: "c_p2_6", name: "Scalability", maxScore: 10, weight: 10 },
    { id: "c_p2_7", name: "Social Impact", maxScore: 10, weight: 10 },
    { id: "c_p2_8", name: "Presentation", maxScore: 5, weight: 5 },
  ],
};

const SEED_SLOTS = [
  {
    id: "slot_1",
    edition: "MHT-2026",
    phase: "phase1",
    date: "2027-01-24",
    startTime: "09:30 AM",
    endTime: "10:30 AM",
    capacity: 5,
    bookedTeamIds: [],
    isOpen: true,
    venue: "Maatram Innovation Hall A / Google Meet",
    createdAt: "2026-11-10T09:00:00.000Z",
  },
  {
    id: "slot_2",
    edition: "MHT-2026",
    phase: "phase1",
    date: "2027-01-24",
    startTime: "11:00 AM",
    endTime: "12:00 PM",
    capacity: 5,
    bookedTeamIds: [],
    isOpen: true,
    venue: "Maatram Innovation Hall A / Google Meet",
    createdAt: "2026-11-10T09:00:00.000Z",
  },
  {
    id: "slot_3",
    edition: "MHT-2026",
    phase: "phase1",
    date: "2027-01-25",
    startTime: "02:00 PM",
    endTime: "03:00 PM",
    capacity: 5,
    bookedTeamIds: [],
    isOpen: true,
    venue: "Maatram Innovation Hall B / Google Meet",
    createdAt: "2026-11-10T09:00:00.000Z",
  },
  {
    id: "slot_m1",
    edition: "MHT-2026",
    phase: "phase2_meeting",
    date: "2027-02-14",
    startTime: "10:00 AM",
    endTime: "11:00 AM",
    capacity: 4,
    bookedTeamIds: [],
    isOpen: true,
    venue: "Online Mentor Review Room 1",
    createdAt: "2026-11-10T09:00:00.000Z",
  },
];

const SEED_ANNOUNCEMENTS = [
  {
    id: "ann_1",
    edition: "MHT-2026",
    title: "MAATRAM HACKATHON 2026 Registrations Are Live!",
    message:
      "Student teams of 2–6 members can now register, form teams, select a problem statement, and submit Phase 1 ideas.",
    priority: "high",
    published: true,
    createdAt: "2026-11-01T09:00:00.000Z",
  },
  {
    id: "ann_2",
    edition: "MHT-2026",
    title: "Phase 1 Evaluation Rubric Published",
    message:
      "Check the Problem Statements and Rules sections for detailed Phase 1 scoring criteria and submission format.",
    priority: "normal",
    published: true,
    createdAt: "2026-11-10T09:00:00.000Z",
  },
];

function initialData() {
  return {
    settings: { ...DEFAULT_SETTINGS },
    evaluationCriteria: { ...DEFAULT_CRITERIA },
    problemStatements: [...SEED_PROBLEMS],
    teams: [],
    teamMembers: [],
    teamInvitations: [],
    mentorAssignments: [],
    mentorGuidance: [],
    phase1Submissions: [],
    phase2Submissions: [],
    submissionStatusHistory: [],
    evaluatorAssignments: [],
    evaluations: [],
    availabilitySlots: [...SEED_SLOTS],
    teamAvailability: [],
    presentationSchedules: [],
    meetings: [],
    phaseResults: [],
    finalResults: [],
    certificates: [],
    announcements: [...SEED_ANNOUNCEMENTS],
    notifications: [],
    auditLogs: [],
    teamCounter: 0,
    submissionCounter: 0,
  };
}

function readDb() {
  if (memoryCache) return memoryCache;
  try {
    if (!fs.existsSync(DB_PATH)) {
      const init = initialData();
      fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
      fs.writeFileSync(DB_PATH, JSON.stringify(init, null, 2));
      memoryCache = init;
      return memoryCache;
    }
    const raw = fs.readFileSync(DB_PATH, "utf8");
    const parsed = JSON.parse(raw);
    const merged = { ...initialData(), ...parsed };
    // Auto-upgrade old 4 sample problems to the official 29 HackForge 2026-27 problem statements
    if (!merged.problemStatements?.some((p) => p.problemCode === "MH26-01")) {
      merged.problemStatements = [...SEED_PROBLEMS];
      merged.settings.edition = "MH26";
      merged.settings.title = "Maatram HackForge 2026–27";
      fs.writeFileSync(DB_PATH, JSON.stringify(merged, null, 2));
    }
    memoryCache = merged;
    return memoryCache;
  } catch (err) {
    console.error("[HackathonStorage] read error:", err.message);
    memoryCache = initialData();
    return memoryCache;
  }
}

function syncToMongoAsync(data) {
  if (!getIsConnected()) return;
  const payload = { ...data, editionKey: EDITION_KEY };
  HackathonState.findOneAndUpdate(
    { editionKey: EDITION_KEY },
    { $set: payload },
    { upsert: true, new: true }
  ).catch((err) => {
    console.warn("[HackathonStorage] MongoDB sync warning:", err.message);
  });
}

function writeDb(data) {
  memoryCache = data;
  try {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
  } catch (err) {
    console.warn("[HackathonStorage] local file write skipped:", err.message);
  }
  syncToMongoAsync(data);
}

async function initFromMongo() {
  const local = readDb();
  if (!getIsConnected()) return { mode: "json", records: local.teams?.length || 0 };
  try {
    const doc = await HackathonState.findOne({ editionKey: EDITION_KEY }).lean();
    if (doc) {
      const { _id, __v, editionKey, createdAt, updatedAt, ...rest } = doc;
      const merged = { ...initialData(), ...rest };
      // Keep problem statements upgraded if Mongo had old seed
      if (!merged.problemStatements?.some((p) => p.problemCode === "MH26-01")) {
        merged.problemStatements = [...SEED_PROBLEMS];
      }
      memoryCache = merged;
      try {
        fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
        fs.writeFileSync(DB_PATH, JSON.stringify(merged, null, 2));
      } catch (err) {
        console.warn("[HackathonStorage] local file sync skipped:", err.message);
      }
      console.log(`✅ HackathonState hydrated from MongoDB (${merged.teams.length} teams, ${merged.problemStatements.length} problems)`);
      return { mode: "mongodb", teams: merged.teams.length, problems: merged.problemStatements.length };
    }
    // Seed MongoDB from local JSON if MongoDB has no HackathonState yet
    await HackathonState.create({ ...local, editionKey: EDITION_KEY });
    console.log(`✅ HackathonState seeded to MongoDB (${local.teams.length} teams, ${local.problemStatements.length} problems)`);
    return { mode: "mongodb-seeded", teams: local.teams.length, problems: local.problemStatements.length };
  } catch (err) {
    console.warn("[HackathonStorage] initFromMongo fallback to JSON:", err.message);
    return { mode: "json-fallback", error: err.message };
  }
}

function uid(prefix = "id") {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function addAudit(db, actor, action, entityType, entityId, details = "") {
  db.auditLogs.unshift({
    id: uid("aud"),
    actorId: actor?.id || actor?._id || "system",
    actorName: actor?.fullName || actor?.name || actor?.email || "System",
    actorRole: actor?.role || "system",
    action,
    entityType,
    entityId,
    details,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 500) db.auditLogs = db.auditLogs.slice(0, 500);
}

function pushNotification(db, { userId, email, teamId, title, message, type = "info" }) {
  db.notifications.unshift({
    id: uid("hnot"),
    userId: userId || null,
    email: email ? String(email).toLowerCase() : null,
    teamId: teamId || null,
    title,
    message,
    type,
    read: false,
    createdAt: new Date().toISOString(),
  });
}

function recordStatusHistory(db, { submissionId, phase, status, changedBy, note }) {
  db.submissionStatusHistory.unshift({
    id: uid("hist"),
    submissionId,
    phase,
    status,
    changedBy: changedBy || "System",
    note: note || "",
    createdAt: new Date().toISOString(),
  });
}

async function notifyTeamMembers(db, teamId, { title, message, type = "info" }) {
  const members = db.teamMembers.filter((m) => m.teamId === teamId && m.status === "Accepted");
  for (const m of members) {
    pushNotification(db, { userId: m.userId, email: m.email, teamId, title, message, type });
  }
}

module.exports = {
  readDb,
  writeDb,
  initFromMongo,
  uid,
  addAudit,
  pushNotification,
  recordStatusHistory,
  notifyTeamMembers,
  Storage,
};
