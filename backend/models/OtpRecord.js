// backend/models/OtpRecord.js
const mongoose = require("mongoose");

const otpRecordSchema = new mongoose.Schema(
  {
    email:     { type: String, required: true, lowercase: true, trim: true, index: true },
    purpose:   { type: String, required: true, default: "register", index: true },
    otp:       { type: String, required: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true }
);

otpRecordSchema.index({ email: 1, purpose: 1 });

module.exports = mongoose.models.OtpRecord || mongoose.model("OtpRecord", otpRecordSchema);
