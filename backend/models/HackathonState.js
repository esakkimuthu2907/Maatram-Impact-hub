// backend/models/HackathonState.js
// MongoDB persistence model for Maatram HackForge relational state

const mongoose = require("mongoose");

const hackathonStateSchema = new mongoose.Schema(
  {
    editionKey: { type: String, required: true, unique: true, default: "MH26" },
    settings: { type: mongoose.Schema.Types.Mixed, default: {} },
    evaluationCriteria: { type: mongoose.Schema.Types.Mixed, default: {} },
    problemStatements: { type: [mongoose.Schema.Types.Mixed], default: [] },
    teams: { type: [mongoose.Schema.Types.Mixed], default: [] },
    teamMembers: { type: [mongoose.Schema.Types.Mixed], default: [] },
    teamInvitations: { type: [mongoose.Schema.Types.Mixed], default: [] },
    mentorAssignments: { type: [mongoose.Schema.Types.Mixed], default: [] },
    mentorGuidance: { type: [mongoose.Schema.Types.Mixed], default: [] },
    phase1Submissions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    phase2Submissions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    submissionStatusHistory: { type: [mongoose.Schema.Types.Mixed], default: [] },
    evaluatorAssignments: { type: [mongoose.Schema.Types.Mixed], default: [] },
    evaluations: { type: [mongoose.Schema.Types.Mixed], default: [] },
    availabilitySlots: { type: [mongoose.Schema.Types.Mixed], default: [] },
    teamAvailability: { type: [mongoose.Schema.Types.Mixed], default: [] },
    presentationSchedules: { type: [mongoose.Schema.Types.Mixed], default: [] },
    meetings: { type: [mongoose.Schema.Types.Mixed], default: [] },
    phaseResults: { type: [mongoose.Schema.Types.Mixed], default: [] },
    finalResults: { type: [mongoose.Schema.Types.Mixed], default: [] },
    certificates: { type: [mongoose.Schema.Types.Mixed], default: [] },
    announcements: { type: [mongoose.Schema.Types.Mixed], default: [] },
    notifications: { type: [mongoose.Schema.Types.Mixed], default: [] },
    auditLogs: { type: [mongoose.Schema.Types.Mixed], default: [] },
    teamCounter: { type: Number, default: 0 },
    submissionCounter: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("HackathonState", hackathonStateSchema);
