
// backend/services/rag/adminDbRag.js
// Admin-only Real-Time Database RAG + Groq/Gemini AI
// Deterministic analytics for accurate numerical answers.

const { getIsConnected } = require("../../config/db");
const Storage = require("../storage");

const {
  detectResponseLength,
  getLengthInstruction,
  generateWithAvailableLLM,
} = require("./llmProvider");

// ============================================================
// 1. COMMON HELPERS
// ============================================================

function parseNumber(value, defaultValue = 0) {
  if (value === null || value === undefined || value === "") {
    return defaultValue;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : defaultValue;
}

function parsePoints(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function getValidPointsUsers(users) {
  return users.filter((u) => Number.isFinite(u.points));
}

// ============================================================
// 2. FETCH LIVE DATABASE SNAPSHOT
// ============================================================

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

    const [
      uDocs,
      eDocs,
      aDocs,
      hDocs,
      cDocs,
      pDocs,
    ] = await Promise.all([
      User.find({ isDeleted: { $ne: true } })
        .select("-password -plainPassword")
        .lean()
        .catch((err) => {
          console.error("[Admin RAG] User fetch error:", err.message);
          return [];
        }),

      Event.find({})
        .lean()
        .catch(() => []),

      Application.find({})
        .sort({ createdAt: -1 })
        .lean()
        .catch(() => []),

      HourLog.find({})
        .sort({ createdAt: -1 })
        .lean()
        .catch(() => []),

      Certificate.find({})
        .sort({ createdAt: -1 })
        .lean()
        .catch(() => []),

      PointsTransaction.find({})
        .sort({ createdAt: -1 })
        .limit(150)
        .lean()
        .catch(() => []),
    ]);

    users = uDocs || [];
    events = eDocs || [];
    applications = aDocs || [];
    hourLogs = hDocs || [];
    certificates = cDocs || [];
    pointsTx = pDocs || [];
  } else {
    const db =
      typeof Storage.readDB === "function"
        ? Storage.readDB()
        : {};

    users = (db.users || []).filter(
      (u) => !u.isDeleted && u.status !== "deleted"
    );

    events = db.events || [];
    applications = db.applications || [];
    hourLogs = db.hourLogs || [];
    certificates = db.certificates || [];
    pointsTx = db.pointsTransactions || [];
  }

  const safeUsers = users.map((u) => {
    const { password, plainPassword, ...rest } = u;

    return {
      id: String(rest._id || rest.id || ""),

      applicationId: rest.applicationId || "N/A",

      fullName: rest.fullName || rest.name || "Unknown",

      email: rest.email || "",

      phone: rest.phone || "",

      role: String(rest.role || "student").toLowerCase(),

      status: rest.status || "active",

      college: rest.college || "Unspecified",

      department: rest.department || "Unspecified",

      academicYear:
        rest.academicYear ||
        (String(rest.role).toLowerCase() === "alumni"
          ? "Alumni"
          : "Unspecified"),

      zone: rest.zone || "",

      batch: rest.batch || "",

      graduationYear: rest.graduationYear || "",

      organization: rest.organization || "",

      designation: rest.designation || "",

      points: parsePoints(rest.points),

      totalHours: parseNumber(rest.totalHours),

      eventsJoined: parseNumber(rest.eventsJoined),

      completedEventsCount: parseNumber(rest.completedEventsCount),

      badgesEarned: parseNumber(rest.badgesEarned),

      streakDays: parseNumber(rest.streakDays),

      rating: parseNumber(rest.rating),

      verificationStatus: rest.verificationStatus || "",

      lastActiveAt:
        rest.lastActiveAt ||
        rest.updatedAt ||
        rest.createdAt ||
        null,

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

// ============================================================
// 3. TIE-AWARE RANKING
// ============================================================

function getAllTiedBy(list, getter, mode = "max") {
  if (!list.length) return [];

  const values = list
    .map(getter)
    .filter((value) => Number.isFinite(value));

  if (!values.length) return [];

  const extreme =
    mode === "max"
      ? Math.max(...values)
      : Math.min(...values);

  return list.filter((item) => getter(item) === extreme);
}

// ============================================================
// 4. MARKDOWN TABLE FORMATTER
// ============================================================

function formatUserTable(
  list,
  includeFields = [
    "id",
    "name",
    "role",
    "college",
    "dept",
    "year",
    "points",
    "hours",
    "events",
    "status",
  ]
) {
  if (!list.length) {
    return "_No matching records found._";
  }

  const cols = {
    id: {
      h: "Maatram ID",
      v: (u) => u.applicationId || "N/A",
    },

    name: {
      h: "Name",
      v: (u) => u.fullName,
    },

    role: {
      h: "Role",
      v: (u) => u.role,
    },

    college: {
      h: "College",
      v: (u) => u.college || "N/A",
    },

    dept: {
      h: "Department",
      v: (u) => u.department || "N/A",
    },

    year: {
      h: "Year",
      v: (u) => u.academicYear || "N/A",
    },

    points: {
      h: "Points",
      v: (u) => u.points ?? "Not recorded",
    },

    hours: {
      h: "Hours",
      v: (u) => u.totalHours,
    },

    events: {
      h: "Events Joined",
      v: (u) => u.eventsJoined,
    },

    completed: {
      h: "Completed",
      v: (u) => u.completedEventsCount,
    },

    status: {
      h: "Status",
      v: (u) => u.status,
    },

    email: {
      h: "Email",
      v: (u) => u.email || "N/A",
    },

    phone: {
      h: "Phone",
      v: (u) => u.phone || "N/A",
    },
  };

  const activeCols = includeFields
    .map((key) => cols[key])
    .filter(Boolean);

  const header =
    `| ${activeCols.map((c) => c.h).join(" | ")} |`;

  const separator =
    `| ${activeCols.map(() => "---").join(" | ")} |`;

  const rows = list.map((u) => {
    const values = activeCols.map((c) =>
      String(c.v(u)).replace(/\|/g, "/")
    );

    return `| ${values.join(" | ")} |`;
  });

  return [header, separator, ...rows].join("\n");
}

// ============================================================
// 5. DATABASE ANALYTICS
// ============================================================

function computeDatabaseAnalytics(snapshot) {
  const {
    users,
    events,
    applications,
    hourLogs,
    certificates,
  } = snapshot;

  const nonAdmins = users.filter(
    (u) => u.role !== "admin"
  );

  const students = nonAdmins.filter(
    (u) => u.role === "student"
  );

  const alumni = nonAdmins.filter(
    (u) => u.role === "alumni"
  );

  const activeVolunteers = nonAdmins.filter(
    (u) => u.status === "active"
  );

  const pendingUsers = nonAdmins.filter(
    (u) => u.status === "pending_approval"
  );

  const usersWithValidPoints =
    getValidPointsUsers(nonAdmins);

  const maxPointsUsers = getAllTiedBy(
    usersWithValidPoints,
    (u) => u.points,
    "max"
  );

  const minPointsUsers = getAllTiedBy(
    usersWithValidPoints,
    (u) => u.points,
    "min"
  );

  const maxCompletedUsers = getAllTiedBy(
    nonAdmins,
    (u) => u.completedEventsCount,
    "max"
  );

  const maxParticipationUsers = getAllTiedBy(
    nonAdmins,
    (u) => u.eventsJoined,
    "max"
  );

  const minParticipationUsers = getAllTiedBy(
    nonAdmins,
    (u) => u.eventsJoined,
    "min"
  );

  const zeroHoursUsers = nonAdmins.filter(
    (u) => u.totalHours === 0
  );

  const zeroEventStudents = students.filter(
    (u) => u.eventsJoined === 0
  );

  const top10StudentsByPoints = [...students]
    .filter((u) => Number.isFinite(u.points))
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.totalHours - a.totalHours
    )
    .slice(0, 10);

  const top10AlumniByHours = [...alumni]
    .sort(
      (a, b) =>
        b.totalHours - a.totalHours ||
        (parseNumber(b.points) - parseNumber(a.points))
    )
    .slice(0, 10);

  // College statistics
  const collegeMap = new Map();

  for (const u of nonAdmins) {
    const key = (u.college || "Unspecified").trim();

    if (!collegeMap.has(key)) {
      collegeMap.set(key, {
        college: key,
        volunteers: 0,
        students: 0,
        alumni: 0,
        totalPoints: 0,
        totalHours: 0,
        users: [],
      });
    }

    const c = collegeMap.get(key);

    c.volunteers += 1;

    if (u.role === "student") c.students += 1;
    if (u.role === "alumni") c.alumni += 1;

    c.totalPoints += Number.isFinite(u.points)
      ? u.points
      : 0;

    c.totalHours += u.totalHours;

    c.users.push(u);
  }

  const collegeStats = [...collegeMap.values()].sort(
    (a, b) =>
      b.volunteers - a.volunteers ||
      b.totalPoints - a.totalPoints
  );

  // Department statistics
  const deptMap = new Map();

  for (const u of nonAdmins) {
    const key = (u.department || "Unspecified").trim();

    if (!deptMap.has(key)) {
      deptMap.set(key, {
        department: key,
        volunteers: 0,
        totalPoints: 0,
        totalHours: 0,
        eventsJoined: 0,
      });
    }

    const d = deptMap.get(key);

    d.volunteers += 1;

    d.totalPoints += Number.isFinite(u.points)
      ? u.points
      : 0;

    d.totalHours += u.totalHours;

    d.eventsJoined += u.eventsJoined;
  }

  const departmentStats = [...deptMap.values()].sort(
    (a, b) =>
      b.volunteers - a.volunteers ||
      b.totalHours - a.totalHours
  );

  // Academic year statistics
  const yearMap = new Map();

  for (const u of students) {
    const key = (u.academicYear || "Unspecified").trim();

    yearMap.set(
      key,
      (yearMap.get(key) || 0) + 1
    );
  }

  const totalHoursSum = nonAdmins.reduce(
    (sum, u) => sum + u.totalHours,
    0
  );

  const totalPointsSum = nonAdmins.reduce(
    (sum, u) =>
      sum + (Number.isFinite(u.points) ? u.points : 0),
    0
  );

  const pendingApps = applications.filter(
    (a) => a.status === "Pending"
  );

  const approvedApps = applications.filter(
    (a) =>
      ["Approved", "Selected", "Completed"].includes(a.status)
  );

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

// ============================================================
// 6. DETERMINISTIC POINTS RANKING
// ============================================================




function getSecondHighestPointsAnswer(users, query) {
  const q = String(query || "").toLowerCase();

  // Detect second-place points questions.
  const asksSecond =
    /\b(second|2nd)\b/i.test(q) &&
    /\b(points?|scores?|highest|rank|position|place)\b/i.test(q);

  // Do not confuse second-year queries with second-place ranking.
  if (!asksSecond || /\b(second|2nd)[ -]?year\b/i.test(q)) {
    return null;
  }

  let filteredUsers = users.filter(
    (u) =>
      u.role !== "admin" &&
      Number.isFinite(u.points)
  );

  // Optional role filter.
  const asksStudents = /\bstudents?\b/i.test(q);
  const asksAlumni = /\b(alumni|alumini|alumnus)\b/i.test(q);

  if (asksStudents && !asksAlumni) {
    filteredUsers = filteredUsers.filter(
      (u) => u.role === "student"
    );
  } else if (asksAlumni && !asksStudents) {
    filteredUsers = filteredUsers.filter(
      (u) => u.role === "alumni"
    );
  }

  // Match college using normalized names and individual words.
  const normalize = (value) =>
    String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");

  const queryWords = new Set(
    q.split(/[^a-z0-9]+/).filter(Boolean)
  );

  const colleges = [
    ...new Set(
      filteredUsers
        .map((u) => u.college)
        .filter((c) => c && c !== "Unspecified")
    )
  ];

  const matchedColleges = colleges
    .filter((college) => {
      const normalizedCollege = normalize(college);

      if (normalize(q).includes(normalizedCollege)) {
        return true;
      }

      return college
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .some(
          (word) =>
            word.length >= 5 && queryWords.has(word)
        );
    })
    .sort((a, b) => b.length - a.length);

  if (matchedColleges.length > 0) {
    const selectedCollege = matchedColleges[0];

    filteredUsers = filteredUsers.filter(
      (u) => normalize(u.college) === normalize(selectedCollege)
    );
  }

  if (!filteredUsers.length) {
    return {
      text: "No matching users with valid points were found.",
      sources: [],
      mode: "admin-db-second-highest"
    };
  }

  // Find the second DISTINCT points value.
  const uniquePoints = [
    ...new Set(filteredUsers.map((u) => u.points))
  ].sort((a, b) => b - a);

  if (uniquePoints.length < 2) {
    return {
      text: "There is no second distinct points value available for this group.",
      sources: [],
      mode: "admin-db-second-highest"
    };
  }

  const secondHighest = uniquePoints[1];

  // Include all users tied at second place.
  const winners = filteredUsers.filter(
    (u) => u.points === secondHighest
  );

  const heading = matchedColleges.length
    ? `SECOND HIGHEST POINTS IN ${matchedColleges[0].toUpperCase()}`
    : "SECOND HIGHEST POINTS";

  return {
    text: [
      `**${heading}**`,
      `**Rank:** 2`,
      `**Points:** ${secondHighest}`,
      `**Users at this rank:** ${winners.length}`,
      "",
      formatUserTable(winners, [
        "id",
        "name",
        "role",
        "college",
        "dept",
        "year",
        "points",
        "hours",
        "events",
        "email",
        "phone",
        "status"
      ])
    ].join("\n"),
    sources: [
      {
        label: "Live MongoDB Database",
        source: "mongodb-realtime-database",
        score: 1
      }
    ],
    mode: "admin-db-second-highest"
  };
}





function getDeterministicPointsAnswer(query, snapshot) {
  const q = String(query || "").toLowerCase();

  const hasPointsKeyword =
    /\b(points?|scores?)\b/i.test(q);

  if (!hasPointsKeyword) return null;

  // Do not confuse a top-10 request with a single highest record.
  const isTopN =
    /\btop\s*\d+\b|\btop\s+ten\b/i.test(q);

  if (isTopN) return null;

  const isLowest =
    /\b(lowest|minimum|min|least|fewest)\b/i.test(q);

  const isHighest =
    /\b(highest|maximum|max|most)\b/i.test(q);

  if (isLowest === isHighest) return null;

  let users = snapshot.users.filter(
    (u) =>
      u.role !== "admin" &&
      Number.isFinite(u.points)
  );

  // Student filter
  const asksStudents =
    /\bstudents?\b/i.test(q);

  // Alumni filter
  const asksAlumni =
    /\b(alumni|alumini|alumnus)\b/i.test(q);

  if (asksStudents && !asksAlumni) {
    users = users.filter(
      (u) => u.role === "student"
    );
  } else if (asksAlumni && !asksStudents) {
    users = users.filter(
      (u) => u.role === "alumni"
    );
  }

  // College filter
  const collegeNames = [
    ...new Set(
      users
        .map((u) => u.college)
        .filter(
          (college) =>
            college &&
            college !== "Unspecified"
        )
    ),
  ];

  const matchedColleges = collegeNames
    .filter((college) => {
      const normalized = college.toLowerCase();

      return (
        q.includes(normalized) ||
        normalized
          .split(/\s+/)
          .some(
            (word) =>
              word.length >= 4 &&
              new RegExp(
                `\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
                "i"
              ).test(q)
          )
      );
    })
    .sort((a, b) => b.length - a.length);

  // Only apply an unambiguous college match.
  if (
    matchedColleges.length > 0 &&
    (
      matchedColleges.length === 1 ||
      matchedColleges[0].length >
        matchedColleges[1].length
    )
  ) {
    const matchedCollege = matchedColleges[0];

    users = users.filter(
      (u) =>
        u.college.toLowerCase().trim() ===
        matchedCollege.toLowerCase().trim()
    );
  }

  if (!users.length) {
    return (
      "**POINTS RANKING**\n\n" +
      "No matching users with valid points were found."
    );
  }

  users.sort((a, b) =>
    isLowest
      ? a.points - b.points
      : b.points - a.points
  );

  const extremePoints = users[0].points;

  const tiedUsers = users.filter(
    (u) => u.points === extremePoints
  );

  const heading = isLowest
    ? "LOWEST POINTS"
    : "HIGHEST POINTS";

  return [
    `**${heading} (${tiedUsers.length} user(s) tied at ${extremePoints} points):**`,

    formatUserTable(tiedUsers, [
      "id",
      "name",
      "role",
      "college",
      "dept",
      "year",
      "points",
      "status",
    ]),
  ].join("\n");
}

// ============================================================
// 7. FOCUSED DATABASE ANSWERS
// ============================================================

function buildFocusedQueryAnswer(query, snapshot, analytics) {
  const q = String(query || "").toLowerCase();

  const nonAdmins = snapshot.users.filter(
    (u) => u.role !== "admin"
  );

  // Specific user lookup
  const matchedUsers = nonAdmins.filter((u) => {
    const idMatch =
      u.applicationId &&
      u.applicationId !== "N/A" &&
      q.includes(u.applicationId.toLowerCase());

    const emailMatch =
      u.email &&
      q.includes(u.email.toLowerCase());

    const nameClean = u.fullName.toLowerCase().trim();

    const firstWord = nameClean.split(/\s+/)[0];

    const nameMatch =
      (nameClean.length >= 3 && q.includes(nameClean)) ||
      (
        firstWord.length >= 4 &&
        new RegExp(
          `\\b${firstWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
          "i"
        ).test(q)
      );

    return idMatch || emailMatch || nameMatch;
  });

  if (
    matchedUsers.length > 0 &&
    matchedUsers.length <= 3 &&
    !/all students|all users|compare/i.test(q)
  ) {
    const sections = [];

    for (const u of matchedUsers) {
      sections.push(
        `**USER PROFILE — ${u.fullName} (${u.applicationId})**`,

        formatUserTable([u], [
          "id",
          "name",
          "role",
          "college",
          "dept",
          "year",
          "points",
          "hours",
          "events",
          "completed",
          "email",
          "phone",
          "status",
        ])
      );

      const userApps = snapshot.applications.filter(
        (a) =>
          (a.studentId && String(a.studentId) === u.id) ||
          (a.userId && String(a.userId) === u.id) ||
          (a.applicationId && a.applicationId === u.applicationId) ||
          (
            a.studentEmail &&
            u.email &&
            a.studentEmail.toLowerCase() === u.email.toLowerCase()
          ) ||
          (
            a.studentName &&
            a.studentName.toLowerCase() === u.fullName.toLowerCase()
          )
      );

      if (userApps.length > 0) {
        const appHeader =
          "| # | Event Title | Category | Date | Status | Attendance | Hours | Points |\n" +
          "| --- | --- | --- | --- | --- | --- | --- | --- |";

        const appRows = userApps.map((a, idx) => {
          const ev = snapshot.events.find(
            (e) =>
              String(e._id || e.id) === String(a.eventId)
          );

          return (
            `| ${idx + 1} | ` +
            `${a.eventTitle || ev?.title || "N/A"} | ` +
            `${a.category || ev?.category || "N/A"} | ` +
            `${ev?.date || (a.createdAt ? new Date(a.createdAt).toLocaleDateString("en-IN") : "N/A")} | ` +
            `${a.status || "N/A"} | ` +
            `${a.attendanceStatus || "N/A"} | ` +
            `${a.hoursCredited || ev?.durationHours || 0} | ` +
            `${a.pointsAwarded || 0} |`
          );
        });

        sections.push(
          "",
          `**EVENTS PARTICIPATED / APPLIED BY ${u.fullName.toUpperCase()} (${userApps.length}):**`,
          appHeader,
          ...appRows
        );
      } else {
        sections.push(
          "",
          `**EVENTS FOR ${u.fullName.toUpperCase()}:** No event applications recorded yet.`
        );
      }

      const userCerts = snapshot.certificates.filter(
        (c) =>
          (c.userId && String(c.userId) === u.id) ||
          (
            c.studentEmail &&
            u.email &&
            c.studentEmail.toLowerCase() === u.email.toLowerCase()
          ) ||
          (
            c.studentName &&
            c.studentName.toLowerCase() === u.fullName.toLowerCase()
          )
      );

      if (userCerts.length > 0) {
        const cHeader =
          "| Certificate ID | Event | Verified Hours | Points |\n" +
          "| --- | --- | --- | --- |";

        const cRows = userCerts.map(
          (c) =>
            `| ${c.certificateId || "N/A"} | ${c.eventName || "N/A"} | ${c.verifiedHours || 0} | ${c.pointsEarned || 0} |`
        );

        sections.push(
          "",
          `**CERTIFICATES ISSUED (${userCerts.length}):**`,
          cHeader,
          ...cRows
        );
      }
    }

    return sections.join("\n");
  }

  // Academic year and department filter
  const yearMatch = q.match(
    /\b(1st|2nd|3rd|4th|first|second|third|fourth)\s*[- ]*\s*year\b/i
  );

  const yearNormMap = {
    first: "1st",
    second: "2nd",
    third: "3rd",
    fourth: "4th",
  };

  const targetYear = yearMatch
    ? (
        yearNormMap[yearMatch[1].toLowerCase()] ||
        yearMatch[1].toLowerCase()
      )
    : null;

  const deptKeywords = [
    "mechanical",
    "computer science",
    "cse",
    "ece",
    "eee",
    "civil",
    "it",
    "ai&ds",
    "aids",
    "biotech",
    "chemical",
  ];

  const matchedDept = deptKeywords.find(
    (d) => q.includes(d)
  );

  if (targetYear || matchedDept) {
    let filtered = analytics.students;

    if (targetYear) {
      filtered = filtered.filter(
        (u) =>
          (u.academicYear || "")
            .toLowerCase()
            .includes(targetYear)
      );
    }

    if (matchedDept) {
      filtered = filtered.filter(
        (u) =>
          (u.department || "")
            .toLowerCase()
            .includes(matchedDept)
      );
    }

    return (
      `**MATCHING STUDENTS (${filtered.length} found):**\n` +
      formatUserTable(filtered, [
        "id",
        "name",
        "college",
        "dept",
        "year",
        "points",
        "hours",
        "status",
      ])
    );
  }

  // Alumni queries
  if (
    /\b(alumni|alumini|alumnus)\b/i.test(q) &&
    !/compare/i.test(q)
  ) {
    if (!analytics.alumni.length) {
      return "There are currently **0 alumni** registered in the database.";
    }

    const sortedAlu = [...analytics.alumni].sort(
      (a, b) =>
        b.totalHours - a.totalHours ||
        parseNumber(b.points) - parseNumber(a.points)
    );

    const header =
      "| Maatram ID | Name | College | Organization | Designation | Grad Year | Email | Phone | Points | Hours | Status |\n" +
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |";

    const rows = sortedAlu.map(
      (u) =>
        `| ${u.applicationId} | ${u.fullName} | ${u.college || "N/A"} | ${u.organization || "N/A"} | ${u.designation || "N/A"} | ${u.graduationYear || "N/A"} | ${u.email} | ${u.phone || "N/A"} | ${u.points ?? "Not recorded"} | ${u.totalHours} | ${u.status} |`
    );

    return (
      `**REGISTERED ALUMNI (${sortedAlu.length} found):**\n` +
      `${header}\n${rows.join("\n")}`
    );
  }

  // College-specific queries
  const matchedCollegeStat = analytics.collegeStats
    .filter((c) => {
      const normalized = c.college.toLowerCase();

      return (
        q.includes(normalized) ||
        normalized.split(/\s+/).some(
          (word) =>
            word.length >= 4 &&
            new RegExp(
              `\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
              "i"
            ).test(q)
        )
      );
    })
    .sort(
      (a, b) => b.college.length - a.college.length
    )[0];

  if (
    matchedCollegeStat &&
    !/\bcolleges\b/i.test(q)
  ) {
    const validCollegeUsers = getValidPointsUsers(
      matchedCollegeStat.users
    );

    const wantsLowest =
      /\b(lowest|minimum|min|least)\b/i.test(q) &&
      /\b(points?|scores?)\b/i.test(q);

    const sorted = [...matchedCollegeStat.users].sort(
      (a, b) =>
        wantsLowest
          ? parseNumber(a.points, Infinity) - parseNumber(b.points, Infinity)
          : parseNumber(b.points, -Infinity) - parseNumber(a.points, -Infinity)
    );

    const extreme = validCollegeUsers.length
      ? wantsLowest
        ? Math.min(...validCollegeUsers.map((u) => u.points))
        : Math.max(...validCollegeUsers.map((u) => u.points))
      : null;

    const tied = extreme === null
      ? []
      : validCollegeUsers.filter(
          (u) => u.points === extreme
        );

    const rankingHeading = wantsLowest
      ? "LOWEST POINTS"
      : "HIGHEST POINTS";

    return [
      `**COLLEGE:** ${matchedCollegeStat.college} (${matchedCollegeStat.volunteers} volunteers, ${matchedCollegeStat.totalPoints} total pts, ${matchedCollegeStat.totalHours} total hrs)`,

      `**${rankingHeading} IN ${matchedCollegeStat.college.toUpperCase()} (${tied.length} tied at ${extreme ?? "N/A"} pts):**`,

      formatUserTable(tied, [
        "id",
        "name",
        "role",
        "dept",
        "year",
        "points",
        "hours",
        "events",
        "status",
      ]),

      "",

      `**ALL VOLUNTEERS IN ${matchedCollegeStat.college.toUpperCase()}:**`,

      formatUserTable(sorted.slice(0, 20), [
        "id",
        "name",
        "role",
        "dept",
        "year",
        "points",
        "hours",
        "status",
      ]),
    ].join("\n");
  }

  // Top 10 students
  if (/top\s*10.*student|student.*top\s*10/i.test(q)) {
    return (
      `**TOP 10 STUDENTS BY POINTS:**\n` +
      formatUserTable(analytics.top10StudentsByPoints, [
        "id",
        "name",
        "college",
        "dept",
        "year",
        "points",
        "hours",
        "events",
      ])
    );
  }

  // Top 10 alumni
  if (
    /top\s*10.*(alumni|alumini)|(alumni|alumini).*hours/i.test(q)
  ) {
    return (
      `**TOP 10 ALUMNI BY VOLUNTEERING HOURS:**\n` +
      formatUserTable(analytics.top10AlumniByHours, [
        "id",
        "name",
        "college",
        "dept",
        "hours",
        "points",
        "events",
        "status",
      ])
    );
  }

  // Highest points
  if (
    /highest\s*points?|max\s*points?|most\s*points?|leaderboard.*top|top.*leaderboard/i.test(q)
  ) {
    return (
      `**HIGHEST POINTS IN LEADERBOARD (${analytics.maxPointsUsers.length} tied at ${analytics.maxPointsUsers[0]?.points ?? 0} pts):**\n` +
      formatUserTable(analytics.maxPointsUsers, [
        "id",
        "name",
        "role",
        "college",
        "dept",
        "year",
        "points",
        "hours",
        "events",
        "status",
      ])
    );
  }

  // Lowest points
  if (
    /lowest\s*points?|min\s*points?|least\s*points?/i.test(q)
  ) {
    return (
      `**LOWEST POINTS (${analytics.minPointsUsers.length} tied at ${analytics.minPointsUsers[0]?.points ?? 0} pts):**\n` +
      formatUserTable(analytics.minPointsUsers.slice(0, 30), [
        "id",
        "name",
        "role",
        "college",
        "dept",
        "year",
        "points",
        "hours",
        "status",
      ])
    );
  }

  // Zero hours
  if (/zero.*hour|0.*hour/i.test(q)) {
    return (
      `**VOLUNTEERS WITH ZERO VOLUNTEERING HOURS (${analytics.zeroHoursUsers.length} total):**\n` +
      formatUserTable(analytics.zeroHoursUsers.slice(0, 40), [
        "id",
        "name",
        "role",
        "college",
        "dept",
        "year",
        "hours",
        "points",
        "status",
      ])
    );
  }

  // Zero event participation
  if (/not participated|no event|zero event/i.test(q)) {
    return (
      `**STUDENTS WITH ZERO EVENT PARTICIPATION (${analytics.zeroEventStudents.length} total):**\n` +
      formatUserTable(analytics.zeroEventStudents.slice(0, 40), [
        "id",
        "name",
        "college",
        "dept",
        "year",
        "events",
        "points",
        "status",
      ])
    );
  }

  // Pending applications
  if (/pending application/i.test(q)) {
    if (!analytics.pendingApps.length) {
      return "**PENDING APPLICATIONS:** 0 pending applications found.";
    }

    const header =
      "| Student | Maatram ID | Event | College | Status | Applied At |\n" +
      "| --- | --- | --- | --- | --- | --- |";

    const rows = analytics.pendingApps.slice(0, 35).map(
      (a) =>
        `| ${a.studentName || "N/A"} | ${a.applicationId || "N/A"} | ${a.eventTitle || "N/A"} | ${a.college || "N/A"} | ${a.status} | ${a.createdAt ? new Date(a.createdAt).toLocaleDateString("en-IN") : "N/A"} |`
    );

    return (
      `**PENDING APPLICATIONS (${analytics.pendingApps.length} total):**\n` +
      `${header}\n${rows.join("\n")}`
    );
  }

  // College listing
  if (/\bcolleges?\b/i.test(q)) {
    const header =
      "| Rank | College | Volunteers | Students | Alumni | Total Points | Total Hours |\n" +
      "| --- | --- | --- | --- | --- | --- | --- |";

    const rows = analytics.collegeStats.slice(0, 25).map(
      (c, i) =>
        `| ${i + 1} | ${c.college} | ${c.volunteers} | ${c.students} | ${c.alumni} | ${c.totalPoints} | ${c.totalHours} |`
    );

    return (
      `**COLLEGES IN DATABASE (${analytics.collegeStats.length} total):**\n` +
      `${header}\n${rows.join("\n")}`
    );
  }

  // Department statistics
  if (/department/i.test(q)) {
    const header =
      "| Department | Volunteers | Total Hours | Total Points | Events Joined |\n" +
      "| --- | --- | --- | --- | --- |";

    const rows = analytics.departmentStats.slice(0, 25).map(
      (d) =>
        `| ${d.department} | ${d.volunteers} | ${d.totalHours} | ${d.totalPoints} | ${d.eventsJoined} |`
    );

    return (
      `**DEPARTMENT-WISE VOLUNTEERING STATISTICS:**\n` +
      `${header}\n${rows.join("\n")}`
    );
  }

  // Students vs alumni comparison
  if (
    /compare.*student.*(alumni|alumini)|student.*(alumni|alumini)/i.test(q)
  ) {
    const stuHrs = analytics.students.reduce(
      (s, u) => s + u.totalHours,
      0
    );

    const stuPts = analytics.students.reduce(
      (s, u) => s + (Number.isFinite(u.points) ? u.points : 0),
      0
    );

    const stuEv = analytics.students.reduce(
      (s, u) => s + u.eventsJoined,
      0
    );

    const aluHrs = analytics.alumni.reduce(
      (s, u) => s + u.totalHours,
      0
    );

    const aluPts = analytics.alumni.reduce(
      (s, u) => s + (Number.isFinite(u.points) ? u.points : 0),
      0
    );

    const aluEv = analytics.alumni.reduce(
      (s, u) => s + u.eventsJoined,
      0
    );

    return [
      "| Group | Count | Total Hours | Total Points | Events Joined |",
      "| --- | --- | --- | --- | --- |",
      `| Students | ${analytics.students.length} | ${stuHrs} | ${stuPts} | ${stuEv} |`,
      `| Alumni | ${analytics.alumni.length} | ${aluHrs} | ${aluPts} | ${aluEv} |`,
    ].join("\n");
  }

  // Active volunteers
  if (
    /currently active|active volunteer|activest|most active/i.test(q)
  ) {
    const sorted = [...analytics.activeVolunteers].sort(
      (a, b) =>
        (
          b.eventsJoined * 10 +
          b.completedEventsCount * 15 +
          b.streakDays * 2 +
          parseNumber(b.points) * 0.1
        ) -
        (
          a.eventsJoined * 10 +
          a.completedEventsCount * 15 +
          a.streakDays * 2 +
          parseNumber(a.points) * 0.1
        )
    );

    return (
      `**ACTIVE VOLUNTEERS (${analytics.activeVolunteers.length} active total):**\n` +
      formatUserTable(sorted.slice(0, 20), [
        "id",
        "name",
        "role",
        "college",
        "dept",
        "points",
        "hours",
        "events",
        "status",
      ])
    );
  }

  // Most completed events
  if (/\bmost completed|completed.*most\b/i.test(q)) {
    return (
      `**MOST COMPLETED EVENTS (${analytics.maxCompletedUsers.length} tied at ${analytics.maxCompletedUsers[0]?.completedEventsCount ?? 0} completed):**\n` +
      formatUserTable(analytics.maxCompletedUsers, [
        "id",
        "name",
        "role",
        "college",
        "dept",
        "completed",
        "points",
        "hours",
      ])
    );
  }

  // Participation
  if (
    /highest and lowest participation|participation.*highest|highest.*participation|lowest.*participation/i.test(q)
  ) {
    return [
      `**HIGHEST EVENT PARTICIPATION (${analytics.maxParticipationUsers.length} tied at ${analytics.maxParticipationUsers[0]?.eventsJoined ?? 0} events):**`,

      formatUserTable(analytics.maxParticipationUsers, [
        "id",
        "name",
        "role",
        "college",
        "events",
        "points",
        "hours",
      ]),

      "",

      `**LOWEST EVENT PARTICIPATION (${analytics.minParticipationUsers.length} tied at ${analytics.minParticipationUsers[0]?.eventsJoined ?? 0} events):`,

      formatUserTable(analytics.minParticipationUsers.slice(0, 20), [
        "id",
        "name",
        "role",
        "college",
        "events",
        "points",
        "hours",
      ]),
    ].join("\n");
  }

  // Total hours
  if (/total volunteering hours|total hours/i.test(q)) {
    return (
      `**TOTAL VOLUNTEERING HOURS:** **${analytics.totalHoursSum} hrs** ` +
      `across ${analytics.nonAdminCount} volunteers ` +
      `(${analytics.totalPointsSum} total points).`
    );
  }

  // Events
  if (/\bevents?\b/i.test(q)) {
    const header =
      "| Event Title | Category | Mode | Date | Location | Needed | Slots Left | Points | Status |\n" +
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- |";

    const rows = analytics.events.slice(0, 25).map(
      (e) =>
        `| ${e.title || "N/A"} | ${e.category || "N/A"} | ${e.mode || "N/A"} | ${e.date || "N/A"} | ${e.location || "N/A"} | ${e.volunteersNeeded || 0} | ${e.slotsAvailable ?? 0} | ${e.points || 0} | ${e.status || e.eventStatus || "Open"} |`
    );

    return (
      `**EVENTS IN DATABASE (${analytics.events.length} total):**\n` +
      `${header}\n${rows.join("\n")}`
    );
  }

  // Student details
  if (/student details|all students/i.test(q)) {
    return (
      `**STUDENT DETAILS (${analytics.students.length} total):**\n` +
      formatUserTable(analytics.students.slice(0, 30), [
        "id",
        "name",
        "college",
        "dept",
        "year",
        "points",
        "hours",
        "status",
      ])
    );
  }

  return "";
}

// ============================================================
// 8. LIVE DATABASE SUMMARY
// ============================================================

function buildAggregatesSummary(snapshot, analytics) {
  return [
    `LIVE DATABASE OVERVIEW (as of ${snapshot.fetchedAt}):`,

    `- Total Users: ${analytics.totalUsers} (Students: ${analytics.students.length}, Alumni: ${analytics.alumni.length}, Active Non-Admin: ${analytics.activeVolunteers.length}, Pending Approval: ${analytics.pendingUsers.length})`,

    `- Total Volunteering Hours: ${analytics.totalHoursSum} hrs | Total Points: ${analytics.totalPointsSum} pts`,

    `- Total Events: ${analytics.events.length} | Applications: ${analytics.applications.length} (Pending: ${analytics.pendingApps.length}, Approved/Completed: ${analytics.approvedApps.length})`,

    `- Hour Logs: ${analytics.hourLogs.length} | Certificates Issued: ${analytics.certificates.length}`,

    `- Highest Points: ${analytics.maxPointsUsers.map((u) => `${u.fullName} (${u.applicationId}, ${u.points} pts)`).join("; ") || "None"}`,

    `- Lowest Points: ${analytics.minPointsUsers.slice(0, 10).map((u) => `${u.fullName} (${u.applicationId}, ${u.points} pts)`).join("; ") || "None"}`,

    `- Most Completed Events: ${analytics.maxCompletedUsers.map((u) => `${u.fullName} (${u.applicationId}, ${u.completedEventsCount} completed)`).join("; ") || "None"}`,

    `- Highest Event Participation: ${analytics.maxParticipationUsers.map((u) => `${u.fullName} (${u.eventsJoined} events)`).join("; ") || "None"}`,

    `- Lowest Event Participation: ${analytics.minParticipationUsers.length} user(s) at ${analytics.minParticipationUsers[0]?.eventsJoined ?? 0} events`,

    `- Zero Volunteering Hours: ${analytics.zeroHoursUsers.length} | Students with Zero Events: ${analytics.zeroEventStudents.length}`,

    `- Academic Year Breakdown: ${analytics.yearStats.map(([y, c]) => `${y}: ${c}`).join(" | ") || "N/A"}`,

    `- Top College by Volunteers: ${analytics.collegeStats[0] ? `${analytics.collegeStats[0].college} (${analytics.collegeStats[0].volunteers} volunteers)` : "N/A"}`,
  ].join("\n");
}

// ============================================================
// 9. SEARCHABLE DATABASE CHUNKS
// ============================================================

function buildSearchableDbChunks(snapshot) {
  const chunks = [];

  for (const u of snapshot.users) {
    chunks.push({
      id: `user_${u.id}`,
      type: "User",
      label: `${u.fullName} (${u.applicationId})`,

      text:
        `USER: Name=${u.fullName} | ` +
        `ID=${u.applicationId} | ` +
        `Role=${u.role} | ` +
        `Status=${u.status} | ` +
        `Email=${u.email} | ` +
        `Phone=${u.phone || "N/A"} | ` +
        `College=${u.college} | ` +
        `Dept=${u.department} | ` +
        `Year=${u.academicYear} | ` +
        `Zone=${u.zone} | ` +
        `Points=${u.points ?? "Not recorded"} | ` +
        `Hours=${u.totalHours} | ` +
        `Events=${u.eventsJoined} | ` +
        `Completed=${u.completedEventsCount} | ` +
        `Streak=${u.streakDays}`,

      points: u.points,
    });
  }

  for (const e of snapshot.events) {
    chunks.push({
      id: `event_${e._id || e.id}`,
      type: "Event",
      label: `Event: ${e.title}`,

      text:
        `EVENT: Title=${e.title} | ` +
        `Category=${e.category} | ` +
        `Mode=${e.mode} | ` +
        `Date=${e.date} | ` +
        `Location=${e.location} | ` +
        `Hours=${e.durationHours} | ` +
        `Points=${e.points} | ` +
        `Needed=${e.volunteersNeeded} | ` +
        `SlotsLeft=${e.slotsAvailable} | ` +
        `Status=${e.status || e.eventStatus} | ` +
        `Feedbacks=${(e.feedbacks || []).length}`,
    });
  }

  return chunks;
}

function retrieveRelevantDbChunks(query, chunks, topK = 25) {
  const stop = new Set([
    "the",
    "is",
    "are",
    "who",
    "what",
    "which",
    "how",
    "give",
    "all",
    "details",
    "about",
    "from",
    "with",
    "for",
    "and",
    "in",
    "of",
    "to",
    "show",
    "list",
  ]);

  const tokens = String(query || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(
      (w) => w.length >= 2 && !stop.has(w)
    );

  const scored = chunks.map((ch) => {
    const lower = ch.text.toLowerCase();

    let score = 0;

    for (const t of tokens) {
      if (lower.includes(t)) {
        score += 3;
      }
    }

    return {
      ...ch,
      score,
    };
  });

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      (parseNumber(b.points) - parseNumber(a.points))
  );

  const matched = scored
    .filter((s) => s.score > 0)
    .slice(0, topK);

  return matched.length
    ? matched
    : chunks.slice(0, Math.min(20, chunks.length));
}

// ============================================================
// 10. MAIN ADMIN DATABASE RAG FUNCTION
// ============================================================
async function answerAdminDatabaseQuery({
  query,
  conversationHistory = [],
  adminUser = null,
}) {
  const snapshot = await fetchLiveDatabaseSnapshot();

  // FIRST: Second-highest points.
  const secondHighestAnswer = getSecondHighestPointsAnswer(
    snapshot.users,
    query
  );

  if (secondHighestAnswer !== null) {
    return secondHighestAnswer;
  }

  const analytics = computeDatabaseAnalytics(snapshot);

  // SECOND: Highest / lowest points.
  const deterministicPointsAnswer =
    getDeterministicPointsAnswer(query, snapshot);

  if (deterministicPointsAnswer !== null) {
    return {
      text: deterministicPointsAnswer,
      sources: [
        {
          label: `Live Database (${snapshot.users.length} users)`,
          source: "mongodb-realtime-database",
          score: 1,
        },
      ],
      mode: "admin-db-deterministic-ranking",
    };
  }

  // IMPORTANT:
  // Continue with your original RAG / focused-query / LLM logic here.
  // Do not remove that existing code.


  // ----------------------------------------------------------
  // SECOND: Build context for normal RAG questions.
  // ----------------------------------------------------------

  const aggregates = buildAggregatesSummary(
    snapshot,
    analytics
  );

  const focusedContext = buildFocusedQueryAnswer(
    query,
    snapshot,
    analytics
  );

  const chunks = buildSearchableDbChunks(snapshot);

  const retrieved = retrieveRelevantDbChunks(
    query,
    chunks,
    25
  );

  const sources = [
    {
      label:
        `Live Database (${snapshot.users.length} users, ` +
        `${snapshot.events.length} events, ` +
        `${snapshot.applications.length} apps)`,

      source: "mongodb-realtime-rag",
      page: 1,
      score: 1,
    },
  ];

  const lengthMode = detectResponseLength(query);

  const lengthInstruction = getLengthInstruction(
    lengthMode
  );

  const systemPrompt = `
You are the Maatram Impact Hub Admin Database Intelligence AI.

Logged-in Admin:
${adminUser?.fullName || "Administrator"}
${adminUser?.email || ""}

IMPORTANT RULES:

1. Use only the supplied live database information.
2. Never invent student names, points, hours, events, or statistics.
3. For numerical calculations, use the supplied calculated results.
4. Never reverse highest and lowest.
5. Never treat missing points as zero.
6. For ranking questions, include all tied records.
7. For list and comparison questions, use Markdown tables.
8. Do not mix student and alumni records when the question specifies one group.
9. Do not expose information that is not present in the supplied database context.
10. If information is unavailable, clearly say so.
11. Do not create fictional answers to make the response look complete.
12. ${lengthInstruction}

=== LIVE DATABASE OVERVIEW ===

${aggregates}

${
  focusedContext
    ? `=== EXACT QUERY-MATCHED LIVE RESULTS ===\n${focusedContext}`
    : ""
}

=== RETRIEVED DATABASE RECORDS ===

${retrieved
  .map((r, i) => `[${i + 1}] ${r.text}`)
  .join("\n")}
`;

  const llmRes = await generateWithAvailableLLM({
    systemPrompt,
    query,
    conversationHistory,
    maxTokens:
      lengthMode === "short"
        ? 450
        : lengthMode === "large"
          ? 1800
          : 1100,
  });

  if (llmRes?.text) {
    return {
      text: llmRes.text,
      sources,
      mode: `admin-db-rag:${llmRes.provider}`,
    };
  }

  return {
    text: focusedContext
      ? `${focusedContext}\n\n**Database Totals:** ${analytics.nonAdminCount} volunteers · ${analytics.totalHoursSum} hrs · ${analytics.totalPointsSum} pts`
      : aggregates,

    sources,

    mode: "admin-db-rag-fallback",
  };
}

// ============================================================
// 11. EXPORT
// ============================================================

module.exports = {
  answerAdminDatabaseQuery,
};
