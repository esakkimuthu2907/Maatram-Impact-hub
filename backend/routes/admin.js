// backend/routes/admin.js
const express = require("express");
const router = express.Router();
const {
  getStats,
  getUsers,
  getUserById,
  updateUser,
  updateStudentProfile,
  issueCertificate,
  updateStudentRating,
  toggleUserStatus,
  approveUser,
  deleteUser,
  adjustUserPoints,
  deductUserPoints,
  awardEventPointsBulk,
  assignAlumniWork,
  getGradingLevels,
  updateGradingLevels,
  trackAttendance,
  markSingleAttendance,
  verifyAllApprovedAttendance,
  broadcastNotification,
  getReports,
  getEmailLogs,
  sendTestEmail,
  getAlumniAssignments,
  createAlumniAssignment,
  approveAlumniAssignment,
  rejectAlumniAssignment,
  sendBulkEmails,
  retryEmail,
  sendEventReminders,
} = require("../controllers/adminController");
const { protect, adminOnly, eventManagerOrAdmin } = require("../middleware/auth");

// All routes require authentication
router.use(protect);

router.get("/stats", adminOnly, getStats);
router.get("/users", adminOnly, getUsers);
router.get("/users/:id", adminOnly, getUserById);
router.put("/users/:id", adminOnly, updateUser);
router.put("/users/:id/status", adminOnly, toggleUserStatus);
router.put("/users/:id/approve", adminOnly, approveUser);
router.delete("/users/:id", adminOnly, deleteUser);
router.post("/users/:id/assign-work", adminOnly, assignAlumniWork);
router.post("/users/:id/points/adjust", adminOnly, adjustUserPoints);
router.post("/users/:id/points/deduct", adminOnly, deductUserPoints);
router.put("/users/:id/profile", adminOnly, updateStudentProfile);
router.post("/users/:id/certificates", adminOnly, issueCertificate);
router.patch("/users/:id/rating", adminOnly, updateStudentRating);
router.get("/grading", adminOnly, getGradingLevels);
router.put("/grading", adminOnly, updateGradingLevels);

// Event-specific attendance, points & reminders: Admin OR Assigned Alumni Supervisor
router.post("/events/:id/attendance", eventManagerOrAdmin, trackAttendance);
router.post("/events/:id/attendance/mark", eventManagerOrAdmin, markSingleAttendance);
router.post("/events/:id/attendance/verify-all", eventManagerOrAdmin, verifyAllApprovedAttendance);
router.post("/events/:eventId/award-points", eventManagerOrAdmin, awardEventPointsBulk);
router.post("/events/:id/remind", eventManagerOrAdmin, sendEventReminders);

router.post("/notifications/broadcast", adminOnly, broadcastNotification);
router.get("/reports", adminOnly, getReports);
router.get("/emails", adminOnly, getEmailLogs);
router.post("/emails/test", adminOnly, sendTestEmail);
router.post("/emails/bulk", adminOnly, sendBulkEmails);
router.post("/emails/:id/retry", adminOnly, retryEmail);
router.get("/alumni-assignments", adminOnly, getAlumniAssignments);
router.post("/alumni-assignments", adminOnly, createAlumniAssignment);
router.put("/alumni-assignments/:id/approve", adminOnly, approveAlumniAssignment);
router.put("/alumni-assignments/:id/reject", adminOnly, rejectAlumniAssignment);

// ── ALUMNI MANAGEMENT ROUTES ──────────────────────────────
router.get("/alumni", adminOnly, async (req, res) => {
  try {
    const Storage = require("../services/storage");
    const all = await Storage.getAllUsers({});
    const alumni = all.filter(u => u.role === "alumni" || u.role === "Alumni");
    res.json({ success: true, data: alumni });
  } catch(err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put("/alumni/:id/approve", adminOnly, async (req, res) => {
  try {
    const Storage = require("../services/storage");
    const updated = await Storage.updateUser(req.params.id, { status: "active" });
    if (!updated) return res.status(404).json({ success: false, message: "Alumni not found" });
    res.json({ success: true, data: updated, message: "Alumni account approved successfully." });
  } catch(err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put("/alumni/:id/reject", adminOnly, async (req, res) => {
  try {
    const Storage = require("../services/storage");
    const updated = await Storage.updateUser(req.params.id, { status: "inactive" });
    if (!updated) return res.status(404).json({ success: false, message: "Alumni not found" });
    res.json({ success: true, data: updated, message: "Alumni account rejected." });
  } catch(err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

