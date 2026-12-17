// backend/services/studentVerificationService.js
// AI-Assisted Student Verification & Reference Database Engine (PDF, Excel, CSV -> MongoDB)

const path = require("path");
const XLSX = require("xlsx");
const { getIsConnected } = require("../config/db");
const ReferenceStudent = require("../models/ReferenceStudent");
const VerificationHistory = require("../models/VerificationHistory");

// ─── Normalization Helpers ───────────────────────────────────────────────────
function normText(v) {
  return String(v || "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function normEmail(v) {
  return String(v || "").trim().toLowerCase();
}

function normPhone(v) {
  const digits = String(v || "").replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function extractPassedOutYear(student) {
  const direct = String(student?.passedOutYear || "").trim();
  if (/^\d{4}$/.test(direct)) return direct;

  const batch = String(student?.batch || "").trim();
  const batchRange = /(\d{4})\s*[-–]\s*(\d{4})/.exec(batch);
  if (batchRange && String(student?.role || "student").toLowerCase() !== "alumni") {
    return batchRange[2];
  }

  const grad = String(student?.graduationYear || "").trim();
  if (/^\d{4}$/.test(grad)) return grad;
  if (batchRange) return batchRange[2];
  return direct || grad || batch;
}

// Levenshtein distance for AI-assisted name variation advisory (advisory only)
function levenshtein(a, b) {
  const s = normText(a);
  const t = normText(b);
  if (!s || !t) return Math.max(s.length, t.length);
  const dp = Array.from({ length: s.length + 1 }, () => new Array(t.length + 1).fill(0));
  for (let i = 0; i <= s.length; i++) dp[i][0] = i;
  for (let j = 0; j <= t.length; j++) dp[0][j] = j;
  for (let i = 1; i <= s.length; i++) {
    for (let j = 1; j <= t.length; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[s.length][t.length];
}

function nameSimilarity(a, b) {
  const s = normText(a);
  const t = normText(b);
  if (!s || !t) return 0;
  if (s === t) return 1;
  // Token set overlap (handles "Esakkimuthu S" vs "S Esakkimuthu")
  const tokensA = new Set(s.replace(/\./g, " ").split(/\s+/).filter(Boolean));
  const tokensB = new Set(t.replace(/\./g, " ").split(/\s+/).filter(Boolean));
  let inter = 0;
  tokensA.forEach((tk) => {
    if (tokensB.has(tk)) inter += 1;
  });
  const tokenJaccard = inter / Math.max(tokensA.size, tokensB.size, 1);
  const maxLen = Math.max(s.length, t.length, 1);
  const editSim = 1 - levenshtein(s, t) / maxLen;
  return Math.max(tokenJaccard, editSim);
}

// ─── File Parsing (Excel, CSV, PDF) ──────────────────────────────────────────
function mapRowObject(rawRow, fallbackIndex = 0) {
  const get = (keys) => {
    for (const k of Object.keys(rawRow || {})) {
      const nk = k.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (keys.includes(nk)) return String(rawRow[k] ?? "").trim();
    }
    return "";
  };

  const sNoRaw = get(["sno", "sn", "no", "id", "slno"]);
  const name = get(["name", "fullname", "studentname"]);
  const email = normEmail(get(["email", "emailid", "mail"]));
  const phone = normPhone(get(["phone", "phonenumber", "mobile", "mobilenumber", "contact"]));
  const college = get(["college", "collegename", "institution"]);
  const zone = get(["zone", "operatingzone"]);
  const department = get(["department", "dept", "branch"]);
  const passedOutYear = get(["passedoutyear", "passoutyear", "graduationyear", "year", "batch"]);

  if (!name && !email) return null;
  return {
    sNo: Number(sNoRaw) || fallbackIndex + 1,
    name: name.replace(/\s+/g, " ").trim(),
    email,
    phone,
    college: college.replace(/\s+/g, " ").trim(),
    zone: zone.replace(/\s+/g, " ").trim(),
    department: department.replace(/\s+/g, " ").trim(),
    passedOutYear: passedOutYear.replace(/\s+/g, " ").trim(),
  };
}

function parseExcelOrCsvBuffer(buffer) {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: "" });
  return rows.map((r, i) => mapRowObject(r, i)).filter((r) => r && r.email && r.name);
}

async function parsePdfBuffer(buffer) {
  const { PDFParse } = require("pdf-parse");
  const parser = new PDFParse({ data: buffer, verbosity: 0 });
  await parser.load();
  const result = await parser.getText();
  const fullText = Array.isArray(result?.pages)
    ? result.pages.map((p) => p.text || "").join("\n")
    : String(result || "");

  // Normalize lines and merge wrapped row continuations (rows begin with "<S.No> <Name> ... <email>")
  const rawLines = fullText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(
      (l) =>
        l &&
        !/^Student Details$/i.test(l) &&
        !/^S\.?No\b/i.test(l)
    );

  const mergedRows = [];
  for (const line of rawLines) {
    if (/^\d+\s+/.test(line)) {
      mergedRows.push(line);
    } else if (mergedRows.length > 0) {
      mergedRows[mergedRows.length - 1] += " " + line;
    }
  }

  const records = [];
  const rowRegex =
    /^(\d+)\s+(.+?)\s+([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\s+(\+?\d[\d\s-]{8,14}\d)\s+(.+?)\s+(\d{4})\s+(Zone\s*\d+)\s+(.+)$/i;

  for (const row of mergedRows) {
    const m = rowRegex.exec(row);
    if (m) {
      records.push({
        sNo: Number(m[1]),
        name: m[2].trim(),
        email: normEmail(m[3]),
        phone: normPhone(m[4]),
        college: m[5].trim(),
        passedOutYear: m[6].trim(),
        zone: m[7].replace(/\s+/g, " ").trim(),
        department: m[8].trim(),
      });
    }
  }
  return records;
}

async function extractRecordsFromUpload(file) {
  const ext = path.extname(file.originalname || "").toLowerCase();
  if (ext === ".pdf" || file.mimetype === "application/pdf") {
    return { sourceType: "pdf", records: await parsePdfBuffer(file.buffer) };
  }
  if (ext === ".csv" || file.mimetype === "text/csv") {
    return { sourceType: "csv", records: parseExcelOrCsvBuffer(file.buffer) };
  }
  if (ext === ".xlsx" || ext === ".xls" || file.mimetype.includes("spreadsheet") || file.mimetype.includes("excel")) {
    return { sourceType: "excel", records: parseExcelOrCsvBuffer(file.buffer) };
  }
  throw new Error("Unsupported file format. Please upload PDF, Excel (.xlsx/.xls), or CSV.");
}

// ─── Reference Database Operations (MongoDB) ─────────────────────────────────
async function saveReferenceRecords({ records, sourceFile, sourceType, mode = "append", adminUser }) {
  if (!getIsConnected()) {
    throw new Error("MongoDB is not connected. Reference records must be stored in MongoDB.");
  }

  // Deduplicate incoming records by email
  const dedupMap = new Map();
  let internalDuplicates = 0;
  for (const rec of records) {
    const em = normEmail(rec.email);
    if (!em || !rec.name) continue;
    if (dedupMap.has(em)) {
      internalDuplicates += 1;
      continue;
    }
    dedupMap.set(em, {
      ...rec,
      email: em,
      phone: normPhone(rec.phone),
      sourceFile,
      sourceType,
      uploadedBy: adminUser?.email || adminUser?.fullName || "admin",
    });
  }

  const uniqueRecords = Array.from(dedupMap.values());
  if (uniqueRecords.length === 0) {
    throw new Error("No valid student records found in the uploaded file.");
  }

  if (mode === "replace") {
    await ReferenceStudent.deleteMany({});
  }

  let inserted = 0;
  let skippedExisting = 0;

  for (const rec of uniqueRecords) {
    const existing = await ReferenceStudent.findOne({ email: rec.email }).lean();
    if (existing) {
      skippedExisting += 1;
      continue;
    }
    await ReferenceStudent.create(rec);
    inserted += 1;
  }

  await VerificationHistory.create({
    verificationStatus: "SYSTEM",
    approvalStatus: "N/A",
    action: mode === "replace" ? "DB_REPLACE" : "DB_UPLOAD",
    performedBy: adminUser?.email || adminUser?.fullName || "admin",
    notes: `${mode === "replace" ? "Replaced" : "Uploaded"} ${sourceFile} (${sourceType.toUpperCase()}): ${inserted} inserted, ${skippedExisting + internalDuplicates} duplicates prevented.`,
  });

  return {
    totalParsed: records.length,
    inserted,
    duplicatesPrevented: skippedExisting + internalDuplicates,
    mode,
  };
}

// ─── 7-Field Exact Verification Logic ────────────────────────────────────────
async function verifyStudentAgainstReference(studentData) {
  const submitted = {
    name: String(studentData?.fullName || studentData?.name || "").trim(),
    email: normEmail(studentData?.email),
    phone: normPhone(studentData?.phone),
    college: String(studentData?.college || "").trim(),
    zone: String(studentData?.zone || "").trim(),
    department: String(studentData?.department || "").trim(),
    passedOutYear: extractPassedOutYear(studentData),
  };

  if (!getIsConnected()) {
    return {
      verificationStatus: "MANUAL REVIEW",
      matchedRefId: null,
      fieldResults: [],
      mismatchReasons: ["Database unavailable during verification check."],
      aiAdvisory: "",
      verifiedAt: new Date().toISOString(),
    };
  }

  const allRefs = await ReferenceStudent.find({}).lean();
  if (allRefs.length === 0) {
    return {
      verificationStatus: "MANUAL REVIEW",
      matchedRefId: null,
      fieldResults: [
        { field: "name", label: "Name", matched: false, submitted: submitted.name, expected: "—", reason: "Reference database is empty" },
        { field: "email", label: "Email", matched: false, submitted: submitted.email, expected: "—", reason: "Reference database is empty" },
        { field: "phone", label: "Phone Number", matched: false, submitted: submitted.phone, expected: "—", reason: "Reference database is empty" },
        { field: "college", label: "College Name", matched: false, submitted: submitted.college, expected: "—", reason: "Reference database is empty" },
        { field: "zone", label: "Zone", matched: false, submitted: submitted.zone, expected: "—", reason: "Reference database is empty" },
        { field: "department", label: "Department", matched: false, submitted: submitted.department, expected: "—", reason: "Reference database is empty" },
        { field: "passedOutYear", label: "Passed Out Year", matched: false, submitted: submitted.passedOutYear, expected: "—", reason: "Reference database is empty" },
      ],
      mismatchReasons: ["No reference student records uploaded yet."],
      aiAdvisory: "",
      verifiedAt: new Date().toISOString(),
    };
  }

  // Locate best matching reference record (primary: exact email, secondary: exact phone, tertiary: highest name similarity)
  let candidate = allRefs.find((r) => normEmail(r.email) === submitted.email) || null;
  if (!candidate && submitted.phone) {
    candidate = allRefs.find((r) => normPhone(r.phone) === submitted.phone) || null;
  }
  if (!candidate && submitted.name) {
    let bestSim = 0;
    for (const r of allRefs) {
      const sim = nameSimilarity(submitted.name, r.name);
      if (sim > bestSim && sim >= 0.72) {
        bestSim = sim;
        candidate = r;
      }
    }
  }

  if (!candidate) {
    return {
      verificationStatus: "MANUAL REVIEW",
      matchedRefId: null,
      fieldResults: [
        { field: "name", label: "Name", matched: false, submitted: submitted.name, expected: "Not found", reason: "No matching record in reference DB" },
        { field: "email", label: "Email", matched: false, submitted: submitted.email, expected: "Not found", reason: "Email not found in reference DB" },
        { field: "phone", label: "Phone Number", matched: false, submitted: submitted.phone, expected: "Not found", reason: "Phone not found in reference DB" },
        { field: "college", label: "College Name", matched: false, submitted: submitted.college, expected: "Not found", reason: "No matching record" },
        { field: "zone", label: "Zone", matched: false, submitted: submitted.zone, expected: "Not found", reason: "No matching record" },
        { field: "department", label: "Department", matched: false, submitted: submitted.department, expected: "Not found", reason: "No matching record" },
        { field: "passedOutYear", label: "Passed Out Year", matched: false, submitted: submitted.passedOutYear, expected: "Not found", reason: "No matching record" },
      ],
      mismatchReasons: ["No matching student record found in the reference database."],
      aiAdvisory: "",
      verifiedAt: new Date().toISOString(),
    };
  }

  const checks = [
    {
      field: "name",
      label: "Name",
      submitted: submitted.name,
      expected: candidate.name,
      matched: normText(submitted.name) === normText(candidate.name),
    },
    {
      field: "email",
      label: "Email",
      submitted: submitted.email,
      expected: candidate.email,
      matched: normEmail(submitted.email) === normEmail(candidate.email),
    },
    {
      field: "phone",
      label: "Phone Number",
      submitted: submitted.phone,
      expected: candidate.phone,
      matched: Boolean(submitted.phone) && normPhone(submitted.phone) === normPhone(candidate.phone),
    },
    {
      field: "college",
      label: "College Name",
      submitted: submitted.college,
      expected: candidate.college,
      matched: normText(submitted.college) === normText(candidate.college),
    },
    {
      field: "zone",
      label: "Zone",
      submitted: submitted.zone,
      expected: candidate.zone,
      matched: normText(submitted.zone) === normText(candidate.zone),
    },
    {
      field: "department",
      label: "Department",
      submitted: submitted.department,
      expected: candidate.department,
      matched: normText(submitted.department) === normText(candidate.department),
    },
    {
      field: "passedOutYear",
      label: "Passed Out Year",
      submitted: submitted.passedOutYear,
      expected: candidate.passedOutYear,
      matched: normText(submitted.passedOutYear) === normText(candidate.passedOutYear),
    },
  ];

  const fieldResults = checks.map((c) => ({
    ...c,
    reason: c.matched
      ? "Exact match"
      : `Mismatch: submitted "${c.submitted || "empty"}" vs reference "${c.expected}"`,
  }));

  const mismatchReasons = fieldResults.filter((f) => !f.matched).map((f) => `${f.label}: ${f.reason}`);
  const allMatched = mismatchReasons.length === 0;

  // AI Name-Variation Advisory (NEVER auto-approves mismatched records)
  let aiAdvisory = "";
  const nameCheck = fieldResults.find((f) => f.field === "name");
  if (!allMatched && nameCheck && !nameCheck.matched) {
    const sim = nameSimilarity(submitted.name, candidate.name);
    if (sim >= 0.72) {
      aiAdvisory = `AI Name Variation Note: "${submitted.name}" is ${Math.round(sim * 100)}% similar to reference name "${candidate.name}". Manual admin confirmation required.`;
    }
  }

  return {
    verificationStatus: allMatched ? "VERIFIED" : "MANUAL REVIEW",
    matchedRefId: candidate._id?.toString() || null,
    fieldResults,
    mismatchReasons,
    aiAdvisory,
    verifiedAt: new Date().toISOString(),
  };
}

module.exports = {
  extractRecordsFromUpload,
  saveReferenceRecords,
  verifyStudentAgainstReference,
  parsePdfBuffer,
  parseExcelOrCsvBuffer,
  normEmail,
  normPhone,
};
