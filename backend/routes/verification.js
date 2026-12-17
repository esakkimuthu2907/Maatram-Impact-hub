// backend/routes/verification.js
// Admin-only routes for AI-Based Student Verification & Reference Database Management

const express = require("express");
const router = express.Router();
const multer = require("multer");
const { protect, adminOnly } = require("../middleware/auth");
const { getIsConnected } = require("../config/db");
const ReferenceStudent = require("../models/ReferenceStudent");
const VerificationHistory = require("../models/VerificationHistory");
const User = require("../models/User");
const Storage = require("../services/storage");
const {
  extractRecordsFromUpload,
  saveReferenceRecords,
  verifyStudentAgainstReference,
} = require("../services/studentVerificationService");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = /\.(pdf|xlsx|xls|csv)$/i.test(file.originalname || "");
    if (ok) cb(null, true);
    else cb(new Error("Only PDF, Excel (.xlsx/.xls), and CSV files are allowed."), false);
  },
});

router.use(protect);
router.use(adminOnly);

// GET /api/admin/verification/reference
router.get("/reference", async (req, res) => {
  try {
    if (!getIsConnected()) {
      return res.json({ success: true, data: [], stats: { total: 0, sources: [] } });
    }
    const records = await ReferenceStudent.find({}).sort({ sNo: 1, createdAt: -1 }).lean();
    const sourcesMap = new Map();
    records.forEach((r) => {
      const k = r.sourceFile || "manual";
      if (!sourcesMap.has(k)) sourcesMap.set(k, { sourceFile: k, sourceType: r.sourceType, count: 0 });
      sourcesMap.get(k).count += 1;
    });
    res.json({
      success: true,
      data: records,
      stats: { total: records.length, sources: Array.from(sourcesMap.values()) },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/admin/verification/reference/upload
router.post("/reference/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: "Please select a PDF, Excel, or CSV file." });
    const mode = req.body?.mode === "replace" ? "replace" : "append";
    const { sourceType, records } = await extractRecordsFromUpload(req.file);
    const summary = await saveReferenceRecords({
      records,
      sourceFile: req.file.originalname,
      sourceType,
      mode,
      adminUser: req.user,
    });
    res.json({
      success: true,
      message: `Processed ${req.file.originalname}: ${summary.inserted} added, ${summary.duplicatesPrevented} duplicates skipped.`,
      summary,
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// DELETE /api/admin/verification/reference/source/:sourceFile
router.delete("/reference/source/:sourceFile", async (req, res) => {
  try {
    const sourceFile = decodeURIComponent(req.params.sourceFile || "");
    const result = await ReferenceStudent.deleteMany({ sourceFile });
    await VerificationHistory.create({
      verificationStatus: "SYSTEM",
      approvalStatus: "N/A",
      action: "DB_DELETE",
      performedBy: req.user?.email || "admin",
      notes: `Deleted reference document "${sourceFile}" (${result.deletedCount} records).`,
    });
    res.json({ success: true, message: `Deleted "${sourceFile}" (${result.deletedCount} records).` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/admin/verification/reference/:id
router.delete("/reference/:id", async (req, res) => {
  try {
    const deleted = await ReferenceStudent.findByIdAndDelete(req.params.id).lean();
    if (!deleted) return res.status(404).json({ success: false, message: "Reference record not found." });
    await VerificationHistory.create({
      verificationStatus: "SYSTEM",
      approvalStatus: "N/A",
      action: "DB_DELETE",
      performedBy: req.user?.email || "admin",
      notes: `Deleted reference record: ${deleted.name} (${deleted.email})`,
    });
    res.json({ success: true, message: "Reference record deleted." });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/admin/verification/reference
router.delete("/reference", async (req, res) => {
  try {
    const count = await ReferenceStudent.countDocuments({});
    await ReferenceStudent.deleteMany({});
    await VerificationHistory.create({
      verificationStatus: "SYSTEM",
      approvalStatus: "N/A",
      action: "DB_DELETE",
      performedBy: req.user?.email || "admin",
      notes: `Cleared entire reference database (${count} records deleted).`,
    });
    res.json({ success: true, message: `Cleared ${count} reference records.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/admin/verification/reverify-all
router.post("/reverify-all", async (req, res) => {
  try {
    const students = await User.find({ role: { $in: ["student", "volunteer"] }, isDeleted: { $ne: true } });
    let verifiedCount = 0;
    let manualCount = 0;
    for (const st of students) {
      const result = await verifyStudentAgainstReference(st.toObject());
      st.verificationStatus = result.verificationStatus;
      st.verificationDetails = result;
      await st.save();
      if (result.verificationStatus === "VERIFIED") verifiedCount += 1;
      else manualCount += 1;
    }
    await VerificationHistory.create({
      verificationStatus: "SYSTEM",
      approvalStatus: "N/A",
      action: "REVERIFY",
      performedBy: req.user?.email || "admin",
      notes: `Bulk re-verification completed: ${verifiedCount} VERIFIED, ${manualCount} MANUAL REVIEW.`,
    });
    res.json({
      success: true,
      message: `Re-verified ${students.length} students (${verifiedCount} VERIFIED, ${manualCount} MANUAL REVIEW).`,
      stats: { total: students.length, verifiedCount, manualCount },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/admin/verification/students/:id/reverify
router.post("/students/:id/reverify", async (req, res) => {
  try {
    const st = await User.findById(req.params.id);
    if (!st) return res.status(404).json({ success: false, message: "Student not found." });
    const result = await verifyStudentAgainstReference(st.toObject());
    st.verificationStatus = result.verificationStatus;
    st.verificationDetails = result;
    await st.save();
    await VerificationHistory.create({
      studentId: st._id.toString(),
      studentName: st.fullName,
      studentEmail: st.email,
      referenceId: result.matchedRefId || "",
      verificationStatus: result.verificationStatus,
      approvalStatus: st.status === "active" ? "Approved" : st.status === "inactive" ? "Rejected" : "Pending",
      fieldResults: result.fieldResults,
      mismatchReasons: result.mismatchReasons,
      aiAdvisory: result.aiAdvisory || "",
      action: "REVERIFY",
      performedBy: req.user?.email || "admin",
    });
    res.json({ success: true, data: st, verification: result });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/admin/verification/students/:id/approve
router.put("/students/:id/approve", async (req, res) => {
  try {
    const { manualConfirm = false, notes = "" } = req.body || {};
    const st = await User.findById(req.params.id);
    if (!st) return res.status(404).json({ success: false, message: "Student not found." });

    if (st.verificationStatus !== "VERIFIED" && !manualConfirm) {
      return res.status(400).json({
        success: false,
        message: "This student is marked for MANUAL REVIEW. Confirm manual verification before approving.",
      });
    }

    const updated = await Storage.approveUser(req.params.id);
    await VerificationHistory.create({
      studentId: st._id.toString(),
      studentName: st.fullName,
      studentEmail: st.email,
      referenceId: st.verificationDetails?.matchedRefId || "",
      verificationStatus: st.verificationStatus || "UNVERIFIED",
      approvalStatus: "Approved",
      fieldResults: st.verificationDetails?.fieldResults || [],
      mismatchReasons: st.verificationDetails?.mismatchReasons || [],
      aiAdvisory: st.verificationDetails?.aiAdvisory || "",
      action: "ADMIN_APPROVED",
      performedBy: req.user?.email || "admin",
      notes: notes || (st.verificationStatus === "VERIFIED" ? "Direct approval (all 7 fields verified)" : "Approved after manual verification"),
    });

    res.json({ success: true, data: updated, message: "Student approved successfully." });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/admin/verification/students/:id/reject
router.put("/students/:id/reject", async (req, res) => {
  try {
    const { notes = "" } = req.body || {};
    const st = await User.findById(req.params.id);
    if (!st) return res.status(404).json({ success: false, message: "Student not found." });

    const updated = await Storage.updateUser(req.params.id, { status: "inactive", adminNotes: notes || st.adminNotes });
    await VerificationHistory.create({
      studentId: st._id.toString(),
      studentName: st.fullName,
      studentEmail: st.email,
      referenceId: st.verificationDetails?.matchedRefId || "",
      verificationStatus: st.verificationStatus || "UNVERIFIED",
      approvalStatus: "Rejected",
      fieldResults: st.verificationDetails?.fieldResults || [],
      mismatchReasons: st.verificationDetails?.mismatchReasons || [],
      action: "ADMIN_REJECTED",
      performedBy: req.user?.email || "admin",
      notes: notes || "Rejected during verification review",
    });

    res.json({ success: true, data: updated, message: "Student registration rejected." });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/admin/verification/history
router.get("/history", async (req, res) => {
  try {
    const history = getIsConnected()
      ? await VerificationHistory.find({}).sort({ createdAt: -1 }).limit(150).lean()
      : [];
    res.json({ success: true, data: history });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
