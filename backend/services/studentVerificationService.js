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

function normBasic(v) {
  return String(v || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[.,()[\]{}_\-/:;|'"`]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normCompact(v) {
  return normBasic(v).replace(/\s+/g, "");
}

const COLLEGE_ABBR = {
  engg: "engineering",
  eng: "engineering",
  tech: "technology",
  inst: "institute",
  univ: "university",
  coll: "college",
  clg: "college",
  govt: "government",
  sr: "senior",
  st: "saint",
  sci: "science",
  mgmt: "management",
  arts: "arts",
};

const DEPT_ABBR = {
  dept: "",
  department: "",
  engg: "engineering",
  eng: "engineering",
  tech: "technology",
  cse: "computer science engineering",
  cs: "computer science",
  it: "information technology",
  ece: "electronics communication engineering",
  eee: "electrical electronics engineering",
  mech: "mechanical engineering",
  me: "mechanical engineering",
  civil: "civil engineering",
  ce: "civil engineering",
  aids: "artificial intelligence data science",
  aiml: "artificial intelligence machine learning",
  ai: "artificial intelligence",
  ml: "machine learning",
  ds: "data science",
  cybersec: "cybersecurity",
  cyb: "cyber",
  sec: "security",
  bio: "biotechnology",
  bme: "biomedical engineering",
  chem: "chemical engineering",
};

const GENERIC_NOISE = new Set(["of", "the", "and", "department", "dept", "college", "institution", "institute", "branch"]);

function expandTokens(str, abbrMap) {
  return normBasic(str)
    .split(" ")
    .filter(Boolean)
    .flatMap((tk) => {
      if (abbrMap && Object.prototype.hasOwnProperty.call(abbrMap, tk)) {
        const rep = abbrMap[tk];
        return rep ? rep.split(" ").filter(Boolean) : [];
      }
      return [tk];
    });
}

function normEmail(v) {
  return String(v || "").trim().toLowerCase();
}

function normPhone(v) {
  let digits = String(v || "").replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) {
    digits = digits.slice(-10);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  } else if (digits.length > 10) {
    digits = digits.slice(-10);
  }
  return digits;
}

function normZone(v) {
  const b = normBasic(v);
  const m = /\bzone\s*([a-z0-9]+)\b/.exec(b) || /^([a-z0-9]+)$/.exec(b);
  return m ? `zone ${m[1]}` : b;
}

function extractYear4(v) {
  const m = /\b(19|20)\d{2}\b/.exec(String(v || ""));
  return m ? m[0] : normBasic(v);
}

function levenshteinStr(s, t) {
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

function editSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  return 1 - levenshteinStr(a, b) / Math.max(a.length, b.length, 1);
}

function tokenJaccardSim(tokensA, tokensB) {
  if (!tokensA.length || !tokensB.length) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let inter = 0;
  setA.forEach((tk) => { if (setB.has(tk)) inter += 1; });
  return inter / Math.max(setA.size, setB.size, 1);
}

function smartSimilarityScore(submitted, expected, { abbrMap = null, stripNoise = false } = {}) {
  const sRaw = normBasic(submitted);
  const tRaw = normBasic(expected);
  if (!sRaw || !tRaw) return 0;
  if (sRaw === tRaw) return 100;

  const sCompact = sRaw.replace(/\s+/g, "");
  const tCompact = tRaw.replace(/\s+/g, "");
  if (sCompact === tCompact) return 100;

  const sExpTokens = expandTokens(submitted, abbrMap);
  const tExpTokens = expandTokens(expected, abbrMap);
  const sExp = sExpTokens.join(" ");
  const tExp = tExpTokens.join(" ");
  if (sExp && sExp === tExp) return 98;
  if (sExp && sExp.replace(/\s+/g, "") === tExp.replace(/\s+/g, "")) return 98;

  // Sorted tokens handle word order variations ("Esakkimuthu S" vs "S Esakkimuthu")
  if (sExpTokens.length && [...sExpTokens].sort().join(" ") === [...tExpTokens].sort().join(" ")) {
    return 96;
  }

  let best = Math.max(
    editSimilarity(sRaw, tRaw),
    editSimilarity(sCompact, tCompact),
    editSimilarity(sExp, tExp),
    editSimilarity(sExp.replace(/\s+/g, ""), tExp.replace(/\s+/g, "")),
    tokenJaccardSim(sExpTokens, tExpTokens)
  );

  if (stripNoise) {
    const sCore = sExpTokens.filter((tk) => !GENERIC_NOISE.has(tk));
    const tCore = tExpTokens.filter((tk) => !GENERIC_NOISE.has(tk));
    if (sCore.length && tCore.length) {
      const sCoreCompact = sCore.join("");
      const tCoreCompact = tCore.join("");
      if (sCoreCompact === tCoreCompact) {
        best = Math.max(best, 0.96);
      } else {
        best = Math.max(best, editSimilarity(sCore.join(" "), tCore.join(" ")), editSimilarity(sCoreCompact, tCoreCompact), tokenJaccardSim(sCore, tCore));
      }
    }
  }

  return Math.round(Math.min(1, Math.max(0, best)) * 100);
}

function classifyScore(score, strict = false) {
  if (strict) {
    return score === 100
      ? { matched: true, needsReview: false, statusLabel: "Verified – Exact/High Match" }
      : { matched: false, needsReview: false, statusLabel: "Mismatch" };
  }
  if (score >= 95) return { matched: true, needsReview: false, statusLabel: "Verified – Exact/High Match" };
  if (score >= 90) return { matched: true, needsReview: false, statusLabel: "Verified – Similar Match" };
  if (score >= 80) return { matched: false, needsReview: true, statusLabel: "Needs Manual Review" };
  return { matched: false, needsReview: false, statusLabel: "Mismatch" };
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

  const buildField = (field, label, subVal, expVal, score, strict = false, exactReason = "Exact match") => {
    const cls = classifyScore(score, strict);
    const reason = cls.matched
      ? score === 100
        ? exactReason
        : `${cls.statusLabel} (${score}% similarity after normalization)`
      : cls.needsReview
        ? `Needs Manual Review (${score}% similar): "${subVal || "empty"}" vs "${expVal}"`
        : `Mismatch: submitted "${subVal || "empty"}" vs reference "${expVal}"`;
    return {
      field,
      label,
      submitted: subVal,
      expected: expVal,
      similarity: score,
      matched: cls.matched,
      needsReview: cls.needsReview,
      statusLabel: cls.statusLabel,
      reason,
    };
  };

  // Field-specific intelligent comparisons
  const nameScore = smartSimilarityScore(submitted.name, candidate.name);
  const emailSub = normEmail(submitted.email);
  const emailExp = normEmail(candidate.email);
  const emailScore = emailSub && emailSub === emailExp ? 100 : Math.round(editSimilarity(emailSub, emailExp) * 100);

  const phoneSub = normPhone(submitted.phone);
  const phoneExp = normPhone(candidate.phone);
  const phoneScore = phoneSub && phoneSub === phoneExp ? 100 : Math.round(editSimilarity(phoneSub, phoneExp) * 100);

  const collegeScore = smartSimilarityScore(submitted.college, candidate.college, {
    abbrMap: COLLEGE_ABBR,
    stripNoise: true,
  });

  const zoneSub = normZone(submitted.zone);
  const zoneExp = normZone(candidate.zone);
  const zoneScore = zoneSub && zoneSub === zoneExp ? 100 : smartSimilarityScore(submitted.zone, candidate.zone);

  const deptScore = smartSimilarityScore(submitted.department, candidate.department, {
    abbrMap: DEPT_ABBR,
    stripNoise: true,
  });

  const yearSub = extractYear4(submitted.passedOutYear);
  const yearExp = extractYear4(candidate.passedOutYear);
  const yearScore = yearSub && yearSub === yearExp ? 100 : 0;

  const fieldResults = [
    buildField("name", "Name", submitted.name, candidate.name, nameScore, false, "Verified – Exact/High Match"),
    buildField("email", "Email", submitted.email, candidate.email, emailScore, true, "Verified – Exact/High Match"),
    buildField("phone", "Phone Number", submitted.phone, candidate.phone, phoneScore, true, "Verified – Exact/High Match"),
    buildField("college", "College Name", submitted.college, candidate.college, collegeScore, false, "Verified – Exact/High Match"),
    buildField("zone", "Zone", submitted.zone, candidate.zone, zoneScore, false, "Verified – Exact/High Match"),
    buildField("department", "Department", submitted.department, candidate.department, deptScore, false, "Verified – Exact/High Match"),
    buildField("passedOutYear", "Passed Out Year", submitted.passedOutYear, candidate.passedOutYear, yearScore, true, "Verified – Exact/High Match"),
  ];

  const mismatchReasons = fieldResults.filter((f) => !f.matched).map((f) => `${f.label}: ${f.reason}`);
  const allMatched = mismatchReasons.length === 0;
  const overallScore = Math.round(
    fieldResults.reduce((sum, f) => sum + (Number(f.similarity) || 0), 0) / Math.max(fieldResults.length, 1)
  );
  const summary = {
    matched: fieldResults.filter((f) => f.matched).length,
    review: fieldResults.filter((f) => !f.matched && f.needsReview).length,
    mismatch: fieldResults.filter((f) => !f.matched && !f.needsReview).length,
  };

  // AI Advisory Note for close non-matched fields (NEVER auto-approves critical mismatches)
  const notes = [];
  fieldResults.forEach((f) => {
    if (!f.matched && f.similarity >= 80 && !["email", "phone"].includes(f.field)) {
      notes.push(`${f.label} (${f.similarity}% similar)`);
    }
  });
  let aiAdvisory = "";
  if (allMatched) {
    aiAdvisory = `All 7 fields verified (${overallScore}% overall match score) using intelligent normalization & fuzzy matching.`;
  } else if (notes.length > 0) {
    aiAdvisory = `AI Match Note: ${notes.join(", ")} closely resemble reference DB. Manual review recommended for flagged fields.`;
  }

  return {
    verificationStatus: allMatched ? "VERIFIED" : "MANUAL REVIEW",
    matchedRefId: candidate._id?.toString() || null,
    fieldResults,
    mismatchReasons,
    aiAdvisory,
    overallScore,
    summary,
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
