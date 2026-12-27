// backend/routes/hours.js
const express = require("express");
const router = express.Router();
const {
  saveDraft,
  captureStagePhoto,
  submitHours,
  getMyHours,
  getAllHours,
  verifyHours,
} = require("../controllers/hourController");
const { protect, adminOnly } = require("../middleware/auth");

// Use the same model path that hourController.js uses
const HourLog = require("../models/HourLog");

// Permanently delete a student's own draft
const deleteDraft = async (req, res) => {
  const fail = (code, message) => res.status(code).json({ message });
  try {
    const log = await HourLog.findById(req.params.id);
    if (!log) return fail(404, "Draft not found");

    const myId = String(req.user._id || req.user.id);
    const reviewerFields = ["_id", "verifiedBy", "reviewedBy", "approvedBy"];
    const data = log.toObject({ depopulate: true });
    const isMine = Object.entries(data).some(
      ([key, value]) => !reviewerFields.includes(key) && String(value) === myId
    );
    if (!isMine) {
      console.log("Owner not matched", { myId, record: Object.keys(data) });
      return fail(403, "Not your draft");
    }

    const drafts = ["Draft", "In Progress"];
    if (!drafts.includes(log.verificationStatus)) {
      return fail(400, "Only drafts can be deleted");
    }

    await log.deleteOne(); // removes it from the database
    return res.json({ message: "Draft deleted" });
  } catch (err) {
    console.error("Delete draft failed:", err);
    return fail(500, "Could not delete draft");
  }
};

router.post("/draft", protect, saveDraft);
router.post("/:id/capture", protect, captureStagePhoto);
router.post("/submit", protect, submitHours);
router.get("/my", protect, getMyHours);
router.get("/all", protect, adminOnly, getAllHours);
router.put("/:id/verify", protect, adminOnly, verifyHours);
router.delete("/:id", protect, deleteDraft);

module.exports = router;