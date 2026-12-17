// backend/routes/events.js
const express = require("express");
const router = express.Router();
const {
  getEvents,
  getMyAssignedEvents,
  getEventById,
  getEventVolunteers,
  createEvent,
  updateEvent,
  deleteEvent,
  generateQRToken,
  invalidateQRToken,
  confirmSelection,
  closeAttendance,
  retryFailedEmails,
  checkInViaQR,
  getAttendance,
  sendReminder,
  getAIRecommendations,
  applyAISelection,
  submitEventFeedback,
  getMyEventFeedback,
  getEventFeedbacks,
  lockSession,
  getMySession,
} = require("../controllers/eventController");
const { protect, adminOnly, eventManagerOrAdmin } = require("../middleware/auth");

router.get("/", getEvents);
router.get("/my-assigned", protect, getMyAssignedEvents);
router.get("/rejection-reminders", protect, adminOnly, async (req, res) => {
  try {
    const {
      getPendingRejectionReminders,
      checkAndCreateTwoDayRejectionReminders,
    } = require("../services/eventRejectionService");
    await checkAndCreateTwoDayRejectionReminders();
    const reminders = await getPendingRejectionReminders();
    res.json({ success: true, data: reminders });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});
router.get("/:id", getEventById);
router.get("/:id/volunteers", getEventVolunteers);
router.get("/:id/attendance", getAttendance);

// Volunteer Feedback & Ratings
router.post("/:id/feedback", protect, submitEventFeedback);
router.get("/:id/feedback/my", protect, getMyEventFeedback);
router.get("/:id/feedbacks", protect, eventManagerOrAdmin, getEventFeedbacks);

// QR Check-in & Live Session Locking by authenticated student/volunteer
router.post("/:id/checkin", protect, checkInViaQR);
router.post("/:id/session/lock", protect, lockSession);
router.get("/:id/session/my", protect, getMySession);

// Admin-only create & delete operations
router.post("/", protect, adminOnly, createEvent);
router.delete("/:id", protect, adminOnly, deleteEvent);

// Admin or Assigned Alumni Supervisor event management operations
router.put("/:id", protect, eventManagerOrAdmin, updateEvent);
router.post("/:id/qr-token", protect, eventManagerOrAdmin, generateQRToken);
router.post("/:id/qr-invalidate", protect, eventManagerOrAdmin, invalidateQRToken);
router.post("/:id/confirm-selection", protect, eventManagerOrAdmin, confirmSelection);
router.patch("/:id/attendance/close", protect, eventManagerOrAdmin, closeAttendance);
router.post("/:id/attendance/close", protect, eventManagerOrAdmin, closeAttendance);
router.post("/:id/retry-failed-emails", protect, eventManagerOrAdmin, retryFailedEmails);
router.post("/:id/remind", protect, eventManagerOrAdmin, sendReminder);
router.get("/:id/ai-recommendations", protect, eventManagerOrAdmin, getAIRecommendations);
router.post("/:id/apply-selection", protect, eventManagerOrAdmin, applyAISelection);
router.post("/:id/approve-rejections", protect, eventManagerOrAdmin, async (req, res) => {
  try {
    const { approveAndSendEventRejections } = require("../services/eventRejectionService");
    const result = await approveAndSendEventRejections(req.params.id, req.user, {
      excludeApplicationIds: req.body?.excludeApplicationIds || [],
    });
    res.json({
      success: true,
      data: result,
      message: `Approved & sent Brevo rejection emails to ${result.sentCount} unselected applicant(s) (${result.rejectedCount} marked Rejected).`,
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

module.exports = router;
