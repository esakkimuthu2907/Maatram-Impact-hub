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

// Buffer Management: Move a volunteer's application from this event to another existing event
router.post("/:id/move-volunteer", protect, adminOnly, async (req, res) => {
  try {
    const Storage = require("../services/storage");
    const sourceEventId = String(req.params.id || "").trim();
    const { applicationId, targetEventId } = req.body || {};
    if (!applicationId || !targetEventId) {
      return res.status(400).json({ success: false, message: "Application ID and Target Event ID are required." });
    }
    if (String(targetEventId) === sourceEventId) {
      return res.status(400).json({ success: false, message: "Target event must be different from the current event." });
    }

    const [allApps, allEvents] = await Promise.all([
      Storage.getAllApplications(),
      Storage.getAllEvents(),
    ]);

    const app = (allApps || []).find(
      (a) => String(a._id || a.id || a.referenceId) === String(applicationId)
    );
    if (!app) {
      return res.status(404).json({ success: false, message: "Volunteer application not found." });
    }

    const sourceEvent = (allEvents || []).find(
      (e) => String(e._id || e.id) === sourceEventId
    );
    const targetEvent = (allEvents || []).find(
      (e) => String(e._id || e.id) === String(targetEventId) && !e.isDeleted
    );
    if (!targetEvent) {
      return res.status(404).json({ success: false, message: "Target event not found." });
    }

    const targetIdStr = String(targetEvent._id || targetEvent.id);
    const appUserId = String(app.userId?._id || app.userId || "");
    const appEmail = String(app.applicantDetails?.email || app.email || "").trim().toLowerCase();

    const duplicate = (allApps || []).find((a) => {
      if (String(a._id || a.id) === String(app._id || app.id)) return false;
      const evId = String(a.opportunityId?._id || a.opportunityId?.id || a.opportunityId || "");
      if (evId !== targetIdStr) return false;
      const uId = String(a.userId?._id || a.userId || "");
      const uMail = String(a.applicantDetails?.email || a.email || "").trim().toLowerCase();
      return (appUserId && uId === appUserId) || (appEmail && uMail === appEmail);
    });
    if (duplicate) {
      return res.status(400).json({
        success: false,
        message: `Volunteer is already registered for "${targetEvent.title}".`,
      });
    }

    const updated = await Storage.updateApplication(app._id || app.id, {
      opportunityId: targetEvent._id || targetEvent.id,
      opportunityTitle: targetEvent.title,
      category: targetEvent.category,
      mode: targetEvent.mode,
      eventDate: targetEvent.date,
      location: targetEvent.venue || targetEvent.location || "",
      movedFromEventId: sourceEventId,
      movedFromEventTitle: sourceEvent?.title || "",
      movedAt: new Date().toISOString(),
      movedBy: req.user?.fullName || req.user?.email || "Admin",
    });

    const isSlotOccupying = ["approved", "assigned", "completed"].includes(String(app.status || "").toLowerCase());
    if (isSlotOccupying) {
      if (sourceEvent && typeof Storage.updateEvent === "function") {
        await Storage.updateEvent(sourceEvent._id || sourceEvent.id, {
          slotsAvailable: (Number(sourceEvent.slotsAvailable) || 0) + 1,
        }, req.user).catch(() => {});
      }
      if (typeof Storage.updateEvent === "function") {
        await Storage.updateEvent(targetEvent._id || targetEvent.id, {
          slotsAvailable: Math.max(0, (Number(targetEvent.slotsAvailable) || 0) - 1),
        }, req.user).catch(() => {});
      }
    }

    if (appUserId && typeof Storage.createNotification === "function") {
      await Storage.createNotification({
        userId: appUserId,
        title: "Event Assignment Updated",
        message: `Admin moved your volunteering registration from "${sourceEvent?.title || "previous event"}" to "${targetEvent.title}" (${targetEvent.date || "Upcoming"}).`,
        type: "info",
      }).catch(() => {});
    }

    res.json({
      success: true,
      data: updated,
      message: `Moved volunteer to "${targetEvent.title}" successfully!`,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || "Failed to move volunteer." });
  }
});

module.exports = router;
