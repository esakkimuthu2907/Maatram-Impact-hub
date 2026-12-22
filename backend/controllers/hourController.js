// backend/controllers/hourController.js
const Storage = require("../services/storage");

function sanitizeForVolunteer(log) {
  if (!log) return log;
  const obj = typeof log.toObject === "function" ? log.toObject() : { ...log };
  // Timer fields are strictly visible to Admin only
  delete obj.timerStartedAt;
  delete obj.timerEndedAt;
  delete obj.trackedDurationSeconds;
  delete obj.trackedHours;
  return obj;
}

const saveDraft = async (req, res) => {
  try {
    const log = await Storage.saveHourLogDraft(req.body, req.user);
    res.status(200).json({
      success: true,
      data: sanitizeForVolunteer(log),
      message: "School visit draft saved.",
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

const captureStagePhoto = async (req, res) => {
  try {
    const log = await Storage.captureHourLogPhoto(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      data: sanitizeForVolunteer(log),
      message: `${req.body?.stage || "Stage"} GPS photo captured and saved.`,
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

const submitHours = async (req, res) => {
  try {
    const log = await Storage.submitHourLog(req.body, req.user);
    res.status(201).json({
      success: true,
      data: sanitizeForVolunteer(log),
      message: "Volunteering hours submitted for admin audit and verification!",
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

const getMyHours = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const logs = await Storage.getMyHourLogs(userId);
    res.json({ success: true, data: (logs || []).map(sanitizeForVolunteer) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

const getAllHours = async (req, res) => {
  try {
    const { status, search } = req.query;
    const logs = await Storage.getAllHourLogs({ status, search });
    res.json({ success: true, data: logs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

const verifyHours = async (req, res) => {
  try {
    const { action, verifiedHours, pointsAwarded, adminRemarks } = req.body;
    if (!action) {
      return res.status(400).json({
        success: false,
        message: "Action (Verify, Reject, Request Correction, Approve) is required.",
      });
    }

    const updated = await Storage.updateHourLogStatus(
      req.params.id,
      { action, verifiedHours, pointsAwarded, adminRemarks },
      req.user
    );
    res.json({
      success: true,
      data: updated,
      message: `Hours submission successfully marked as "${updated.verificationStatus}"!`,
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

module.exports = {
  saveDraft,
  captureStagePhoto,
  submitHours,
  getMyHours,
  getAllHours,
  verifyHours,
};
