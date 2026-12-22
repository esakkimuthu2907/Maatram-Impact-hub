// backend/models/HourLog.js
const mongoose = require("mongoose");

const gpsPhotoSchema = new mongoose.Schema(
  {
    imageData:    { type: String, default: "" },
    lat:          { type: Number, default: null },
    lng:          { type: Number, default: null },
    accuracy:     { type: Number, default: null },
    addressLabel: { type: String, default: "" },
    capturedAt:   { type: Date, default: null },
  },
  { _id: false }
);

const hourLogSchema = new mongoose.Schema(
  {
    volunteerId:        { type: mongoose.Schema.Types.Mixed, required: true, index: true },
    volunteerName:      { type: String, required: true },
    volunteerEmail:     { type: String, default: "" },
    volunteerRole:      { type: String, enum: ["student", "alumni", "volunteer"], default: "student" },
    college:            { type: String, default: "" },
    department:         { type: String, default: "" },
    eventId:            { type: mongoose.Schema.Types.Mixed },
    eventTitle:         { type: String, required: true },
    eventCategory:      { type: String, default: "School Visits" },
    participationDate:  { type: String, required: true },
    schoolName:         { type: String, default: "" },
    schoolLocation:     { type: String, default: "" },
    schoolContact:      { type: String, default: "" },
    timeline:           { type: String, default: "09:00 AM - 01:00 PM" },
    submittedHours:     { type: Number, default: 0, min: 0 },
    verifiedHours:      { type: Number, default: 0 },
    pointsAwarded:      { type: Number, default: 0 },
    evidenceRemarks:    { type: String, default: "" },
    evidenceUrl:        { type: String, default: "" },
    startPhoto:         { type: gpsPhotoSchema, default: null },
    midPhoto:           { type: gpsPhotoSchema, default: null },
    endPhoto:           { type: gpsPhotoSchema, default: null },
    schoolInfoPhoto:    { type: gpsPhotoSchema, default: null },
    activityPhoto:      { type: gpsPhotoSchema, default: null },
    otherPhoto:         { type: gpsPhotoSchema, default: null },
    timerStartedAt:     { type: Date, default: null },
    timerEndedAt:       { type: Date, default: null },
    trackedDurationSeconds: { type: Number, default: 0 },
    trackedHours:       { type: Number, default: 0 },
    verificationStatus: {
      type: String,
      enum: ["Draft", "In Progress", "Pending", "Verified", "Rejected", "Correction Requested"],
      default: "Draft",
      index: true,
    },
    adminRemarks:       { type: String, default: "" },
    verifiedBy:         { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    verifiedByName:     { type: String, default: "" },
    verifiedAt:         { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.models.HourLog || mongoose.model("HourLog", hourLogSchema);
