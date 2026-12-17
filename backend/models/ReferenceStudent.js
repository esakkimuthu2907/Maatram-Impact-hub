// backend/models/ReferenceStudent.js
// MongoDB schema for verified student reference database records (uploaded via PDF, Excel, CSV)

const mongoose = require("mongoose");

const referenceStudentSchema = new mongoose.Schema(
  {
    sNo: { type: Number, default: 0 },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    college: { type: String, required: true, trim: true },
    zone: { type: String, required: true, trim: true },
    department: { type: String, required: true, trim: true },
    passedOutYear: { type: String, required: true, trim: true },
    sourceFile: { type: String, default: "manual" },
    sourceType: { type: String, enum: ["pdf", "excel", "csv", "manual"], default: "manual" },
    uploadedBy: { type: String, default: "admin" },
  },
  { timestamps: true }
);

referenceStudentSchema.index({ email: 1 }, { unique: true });
referenceStudentSchema.index({ phone: 1 });

module.exports =
  mongoose.models.ReferenceStudent || mongoose.model("ReferenceStudent", referenceStudentSchema);
