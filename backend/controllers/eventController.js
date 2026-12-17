// backend/controllers/eventController.js
const Storage = require("../services/storage");
const aiSelectionService = require("../services/aiSelectionService");
const { isAdminUser, isAssignedAlumniToEvent } = require("../middleware/auth");

// GET /api/events
const getEvents = async (req, res) => {
  try {
    const { category, mode, search, status, zone, role } = req.query;
    const userRole = role || req.user?.role;
    const userZone = zone || req.user?.zone;
    const events = await Storage.getEvents({ category, mode, search, status, zone: userZone, role: userRole });
    res.json({ success: true, data: events });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/events/:id
const getEventById = async (req, res) => {
  try {
    const event = await Storage.getEventById(req.params.id);
    if (!event) return res.status(404).json({ success: false, message: "Event not found" });

    // Include registered volunteers (applications) for this specific event
    const applications = await Storage.getApplicationsByEvent(req.params.id);
    const attendance = await Storage.getEventAttendance(req.params.id);

    res.json({
      success: true,
      data: {
        ...event,
        registeredVolunteers: applications,
        attendanceRecords: attendance,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/events/:id/volunteers
const getEventVolunteers = async (req, res) => {
  try {
    const applications = await Storage.getApplicationsByEvent(req.params.id);
    res.json({ success: true, data: applications });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/events (Admin only)
const createEvent = async (req, res) => {
  try {
    const event = await Storage.createEvent(req.body, req.user);
    res.status(201).json({ success: true, data: event, message: "Event created successfully!" });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// GET /api/events/my-assigned (Alumni Supervisor: only events assigned to them; Admin: all events)
const getMyAssignedEvents = async (req, res) => {
  try {
    const allEvents = await Storage.getEvents({});
    const isAdmin = isAdminUser(req.user);
    const assigned = isAdmin
      ? allEvents
      : (allEvents || []).filter((ev) => isAssignedAlumniToEvent(req.user, ev));

    // Enrich with counts for supervisor dashboard
    const enriched = await Promise.all(
      assigned.map(async (ev) => {
        const evId = (ev._id || ev.id || "").toString();
        let apps = [];
        let att = [];
        try {
          apps = await Storage.getApplicationsByEvent(evId);
        } catch (_) {}
        try {
          att = await Storage.getEventAttendance(evId);
        } catch (_) {}
        const selectedCount = (apps || []).filter((a) =>
          ["approved", "assigned", "completed"].includes(String(a.status || "").toLowerCase())
        ).length;
        const checkedInCount = (att || []).filter((r) => r.status === "Present").length;
        return {
          ...ev,
          applicantsCount: (apps || []).length,
          selectedCount,
          checkedInCount,
          feedbackCount: Array.isArray(ev.feedbacks) ? ev.feedbacks.length : 0,
        };
      })
    );

    res.json({ success: true, data: enriched });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/events/:id (Admin or assigned Alumni Supervisor)
const updateEvent = async (req, res) => {
  try {
    const payload = { ...req.body };
    // Only Admin can reassign Alumni Supervisors
    if (!isAdminUser(req.user)) {
      delete payload.assignedAlumni;
      delete payload.assignedAlumniList;
    }
    const updated = await Storage.updateEvent(req.params.id, payload, req.user);
    if (!updated) return res.status(404).json({ success: false, message: "Event not found" });
    res.json({ success: true, data: updated, message: "Event updated successfully!" });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// DELETE /api/events/:id (Admin only)
const deleteEvent = async (req, res) => {
  try {
    await Storage.deleteEvent(req.params.id, req.user);
    res.json({ success: true, message: "Event deleted successfully!" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/events/:id/qr-token (Admin only - generate QR)
const generateQRToken = async (req, res) => {
  try {
    const { validityHours, force } = req.body;
    const qrResult = await Storage.generateEventQRToken(req.params.id, req.user, validityHours, Boolean(force));
    res.json({ success: true, data: qrResult, message: "Event QR Code generated successfully!" });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// POST /api/events/:id/qr-invalidate (Admin only - invalidate QR)
const invalidateQRToken = async (req, res) => {
  try {
    const invalidateResult = await Storage.invalidateEventQR(req.params.id, req.user);
    res.json({ success: true, data: invalidateResult, message: invalidateResult.message });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// POST /api/events/:id/confirm-selection (Admin only - confirm volunteer selection email)
const confirmSelection = async (req, res) => {
  try {
    const selectionResult = await Storage.confirmEventSelection(req.params.id, req.body, req.user);
    res.json({
      success: true,
      data: selectionResult,
      message: selectionResult.message,
      sentCount: selectionResult.sentCount,
      failedCount: selectionResult.failedCount,
      skippedCount: selectionResult.skippedCount,
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// PATCH /api/events/:id/attendance/close (Admin only - close attendance, award points, send completion email)
const closeAttendance = async (req, res) => {
  try {
    const closeResult = await Storage.closeEventAttendanceAndVerify(req.params.id, req.body, req.user);
    res.json({
      success: true,
      data: closeResult,
      message: closeResult.message,
      verifiedCount: closeResult.verifiedCount,
      totalPointsAwarded: closeResult.totalPointsAwarded,
      sentCount: closeResult.sentCount,
      failedCount: closeResult.failedCount,
      skippedCount: closeResult.skippedCount,
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// POST /api/events/:id/retry-failed-emails (Admin only - retry failed event emails)
const retryFailedEmails = async (req, res) => {
  try {
    const retryResult = await Storage.retryFailedEventEmails(req.params.id);
    res.json({ success: true, data: retryResult, message: "Retried failed emails." });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// POST /api/events/:id/checkin (Approved Volunteer scans QR)
const checkInViaQR = async (req, res) => {
  try {
    const { qrToken } = req.body;
    const checkInResult = await Storage.checkInViaQR({
      eventId: req.params.id,
      qrToken,
      user: req.user,
    });
    res.json({ success: true, data: checkInResult, message: checkInResult.message });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// POST /api/events/:id/session/lock (Volunteer or timer locks session)
const lockSession = async (req, res) => {
  try {
    const { lockMethod, hours } = req.body;
    const result = await Storage.lockVolunteerSession({
      eventId: req.params.id,
      userId: req.user._id || req.user.id,
      lockMethod: lockMethod || "MANUAL",
      hours,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// GET /api/events/:id/session/my (Get student's active volunteering session)
const getMySession = async (req, res) => {
  try {
    const result = await Storage.getVolunteerSession({
      eventId: req.params.id,
      userId: req.user._id || req.user.id,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// GET /api/events/:id/attendance (Admin & Volunteers view roster)
const getAttendance = async (req, res) => {
  try {
    const attendance = await Storage.getEventAttendance(req.params.id);
    res.json({ success: true, data: attendance });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/events/:id/remind (Admin trigger event reminders via email)
const sendReminder = async (req, res) => {
  try {
    const reminderResult = await Storage.sendEventReminderBlast(req.params.id, req.user);
    res.json({
      success: true,
      data: reminderResult,
      message: `Event reminder emails dispatched to ${reminderResult.sentCount} approved volunteer(s)!`,
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// GET /api/events/:id/ai-recommendations
const getAIRecommendations = async (req, res) => {
  try {
    const { volunteersNeeded } = req.query;
    const recommendations = await aiSelectionService.getEventRecommendations(req.params.id, {
      volunteersNeededOverride: volunteersNeeded,
    });
    if (Array.isArray(recommendations?.recommendations)) {
      const uniqueMap = new Map();
      for (const r of recommendations.recommendations) {
        const key = String(r.email || r.userId || r.studentName || r.applicationId).toLowerCase().trim();
        const prev = uniqueMap.get(key);
        if (!prev || (prev.status !== "Approved" && r.status === "Approved")) {
          uniqueMap.set(key, r);
        }
      }
      recommendations.recommendations = Array.from(uniqueMap.values()).map((r, idx) => ({
        ...r,
        rank: idx + 1,
      }));
      recommendations.totalApplicants = recommendations.recommendations.length;
    }
    res.json({ success: true, data: recommendations });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/events/:id/apply-selection
const applyAISelection = async (req, res) => {
  try {
    const { selectedApplicationIds, sendEmail } = req.body;
    const result = await aiSelectionService.applySelection(
      req.params.id,
      { selectedApplicationIds, sendEmail },
      req.user
    );
    res.json({ success: true, data: result, message: result.message });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// POST /api/events/:id/feedback
const submitEventFeedback = async (req, res) => {
  try {
    const result = await Storage.submitEventFeedback(req.params.id, req.body, req.user);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// GET /api/events/:id/feedback/my
const getMyEventFeedback = async (req, res) => {
  try {
    const result = await Storage.getMyEventFeedback(req.params.id, req.user);
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/events/:id/feedbacks (Admin only)
const getEventFeedbacks = async (req, res) => {
  try {
    const result = await Storage.getEventFeedbacks(req.params.id);
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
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
};
