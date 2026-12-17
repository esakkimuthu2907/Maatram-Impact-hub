// backend/models/VerificationHistory.js
// Audit and verification history for Student Verification & Management System

const mongoose = require("mongoose");

const verificationHistorySchema = new mongoose.Schema(
  {
    studentId: { type: String, default: "" },
    studentName: { type: String, default: "" },
    studentEmail: { type: String, default: "" },
    referenceId: { type: String, default: "" },
    verificationStatus: {
      type: String,
      enum: ["VERIFIED", "MANUAL REVIEW", "UNVERIFIED", "SYSTEM"],
      default: "MANUAL REVIEW",
    },
    approvalStatus: {
      type: String,
      enum: ["Pending", "Approved", "Rejected", "N/A"],
      default: "Pending",
    },
    fieldResults: { type: [mongoose.Schema.Types.Mixed], default: [] },
    mismatchReasons: { type: [String], default: [] },
    aiAdvisory: { type: String, default: "" },
    action: {
      type: String,
      enum: [
        "AUTO_CHECK",
        "REVERIFY",
        "ADMIN_APPROVED",
        "ADMIN_REJECTED",
        "DB_UPLOAD",
        "DB_REPLACE",
        "DB_DELETE",
      ],
      required: true,
    },
    performedBy: { type: String, default: "System" },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.VerificationHistory ||
  mongoose.model("VerificationHistory", verificationHistorySchema);
