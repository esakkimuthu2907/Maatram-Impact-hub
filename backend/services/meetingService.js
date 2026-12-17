// backend/services/meetingService.js
// Dedicated Dual-Mode Meeting Service: MongoDB Atlas (Meeting model) + db.json fallback

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const { getIsConnected } = require("../config/db");
const Meeting = require("../models/Meeting");
const Storage = require("./storage");

const DB_FILE = path.join(__dirname, "../data/db.json");

function readDB() {
  try {
    if (!fs.existsSync(DB_FILE)) return { meetings: [], notifications: [] };
    return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
  } catch {
    return { meetings: [], notifications: [] };
  }
}

function writeDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
}

const DEFAULT_MEETINGS = [
  {
    id: "MEET-001",
    tag: "NSS",
    day: "24",
    mon: "NOV",
    date: "24 Nov 2026",
    iso: "2026-11-24",
    time: "10:00 AM – 11:00 AM",
    title: "NSS Planning Discussion",
    status: "Confirmed",
    tone: "gn",
    grad: "b",
    emoji: "📋",
    desc: "Planning the upcoming NSS activities, volunteer roles and the event schedule for December.",
    coord: "Karthik R",
    role: "NSS Programme Coordinator",
    phone: "+91 98765 43210",
    email: "karthik@maatram.org",
    people: "12 Volunteers",
    mode: "Google Meet",
    location: "Google Meet · Chennai, Tamil Nadu",
    meetLink: "https://meet.google.com/nss-maatram-plan",
    agenda: ["Welcome and review of last month", "December NSS drives and schedule", "Volunteer role allocation"],
    note: "Keep your college ID ready. Join 5 minutes early.",
    targetAudience: "Both",
    zone: "All Zones",
    past: false,
    availabilities: [],
  },
];

function parseDateParts(rawDate) {
  const clean = String(rawDate || new Date().toISOString().split("T")[0]).trim();
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(clean) ? new Date(`${clean}T00:00:00`) : new Date(clean);
  if (Number.isNaN(parsedDate.getTime())) {
    return { iso: clean, day: "25", mon: "DEC", date: clean };
  }
  const day = String(parsedDate.getDate()).padStart(2, "0");
  const mon = parsedDate.toLocaleString("en-US", { month: "short" }).toUpperCase();
  const year = parsedDate.getFullYear();
  return {
    iso: /^\d{4}-\d{2}-\d{2}$/.test(clean) ? clean : parsedDate.toISOString().split("T")[0],
    day,
    mon,
    date: `${day} ${mon} ${year}`,
  };
}

const MeetingService = {
  async getMeetings(filters = {}) {
    let mongoList = [];
    if (getIsConnected()) {
      try {
        const docs = await Meeting.find({}).sort({ createdAt: -1 }).lean();
        if (docs && docs.length > 0) {
          mongoList = docs.map((d) => ({ ...d, id: d._id.toString(), _id: d._id.toString() }));
        } else {
          const db = readDB();
          const seedSource = Array.isArray(db.meetings) && db.meetings.length > 0 ? db.meetings : DEFAULT_MEETINGS;
          for (const item of seedSource) {
            try {
              const { _id, id, ...rest } = item;
              const created = await Meeting.create(rest);
              mongoList.push({ ...created.toObject(), id: created._id.toString(), _id: created._id.toString() });
            } catch (_) {}
          }
        }
      } catch (err) {
        console.warn("[MeetingService] Mongo read warning:", err.message);
      }
    }

    const db = readDB();
    if (!Array.isArray(db.meetings) || db.meetings.length === 0) {
      db.meetings = mongoList.length > 0 ? mongoList : DEFAULT_MEETINGS;
      writeDB(db);
    }

    let results = getIsConnected() && mongoList.length > 0 ? mongoList : db.meetings || [];
    if (filters.tag && filters.tag !== "All") {
      results = results.filter((m) => m.tag === filters.tag);
    }
    return results;
  },

  async getMeetingById(id) {
    const idStr = String(id || "");
    if (getIsConnected() && mongoose.Types.ObjectId.isValid(idStr)) {
      try {
        const doc = await Meeting.findById(idStr).lean();
        if (doc) return { ...doc, id: doc._id.toString(), _id: doc._id.toString() };
      } catch (_) {}
    }
    const all = await this.getMeetings();
    return all.find((m) => String(m.id || m._id || "") === idStr) || null;
  },

  async createMeeting(data, adminUser) {
    const parts = parseDateParts(data.date || data.iso);
    const newMeeting = {
      id: `MEET-${Date.now().toString().slice(-4)}`,
      tag: data.tag || "Events",
      day: parts.day,
      mon: parts.mon,
      date: data.dateStr || parts.date,
      iso: data.iso || parts.iso,
      time: data.time || "10:00 AM – 11:00 AM",
      title: data.title || "Volunteer Coordination Meet",
      status: data.status || "Upcoming",
      tone: data.tone || "gn",
      grad: data.grad || "b",
      emoji: data.emoji || "📋",
      desc: data.desc || data.description || "Meeting with active volunteers.",
      coord: data.coord || adminUser?.fullName || "Karthik R",
      role: data.role || "Programme Coordinator",
      phone: data.phone || adminUser?.phone || "+91 98765 43210",
      email: data.email || adminUser?.email || "coordinator@maatram.org",
      people: data.people || "15 Volunteers",
      mode: data.mode || "Google Meet",
      location: data.location || "Google Meet · Chennai, Tamil Nadu",
      meetLink: data.meetLink || "https://meet.google.com/xyz-maatram",
      agenda: Array.isArray(data.agenda)
        ? data.agenda
        : String(data.agenda || "").split("\n").map((s) => s.trim()).filter(Boolean),
      note: data.note || "Keep your college ID ready. Join 5 minutes early.",
      targetAudience: data.targetAudience || "Both",
      zone: data.zone || "All Zones",
      past: false,
      availabilities: [],
      createdBy: adminUser?._id?.toString() || adminUser?.id || "admin",
      createdAt: new Date().toISOString(),
    };

    if (getIsConnected()) {
      try {
        const doc = new Meeting(newMeeting);
        await doc.save();
        newMeeting._id = doc._id.toString();
        newMeeting.id = doc._id.toString();
      } catch (err) {
        console.warn("[MeetingService] Mongo create warning:", err.message);
      }
    }

    const db = readDB();
    if (!Array.isArray(db.meetings)) db.meetings = [];
    db.meetings.unshift(newMeeting);
    writeDB(db);

    return newMeeting;
  },

  async updateMeeting(id, updateData) {
    const idStr = String(id || "");
    const patch = { ...updateData };
    if (patch.date || patch.iso) {
      const parts = parseDateParts(patch.date || patch.iso);
      patch.iso = parts.iso;
      patch.day = parts.day;
      patch.mon = parts.mon;
      patch.date = parts.date;
    }
    if (typeof patch.agenda === "string") {
      patch.agenda = patch.agenda.split("\n").map((s) => s.trim()).filter(Boolean);
    }

    let updated = null;
    if (getIsConnected() && mongoose.Types.ObjectId.isValid(idStr)) {
      try {
        const doc = await Meeting.findByIdAndUpdate(idStr, patch, { new: true }).lean();
        if (doc) updated = { ...doc, id: doc._id.toString(), _id: doc._id.toString() };
      } catch (_) {}
    }

    const db = readDB();
    if (!Array.isArray(db.meetings)) db.meetings = [];
    const idx = db.meetings.findIndex((m) => String(m.id || m._id || "") === idStr);
    if (idx >= 0) {
      db.meetings[idx] = { ...db.meetings[idx], ...patch };
      writeDB(db);
      return updated || db.meetings[idx];
    }

    return updated;
  },

  async deleteMeeting(id) {
    const idStr = String(id || "");
    if (getIsConnected() && mongoose.Types.ObjectId.isValid(idStr)) {
      try {
        await Meeting.findByIdAndDelete(idStr);
      } catch (_) {}
    }
    const db = readDB();
    if (!Array.isArray(db.meetings)) db.meetings = [];
    db.meetings = db.meetings.filter((m) => String(m.id || m._id || "") !== idStr);
    writeDB(db);
    return { success: true, message: "Meeting deleted successfully." };
  },

  async submitMeetingAvailability(meetingId, availabilityData, user) {
    const idStrParam = String(meetingId || "");
    const meeting = await this.getMeetingById(idStrParam);
    if (!meeting) throw new Error("Meeting not found.");

    const idStr = String(user?._id || user?.id || "");
    const em = String(user?.email || "").toLowerCase().trim();

    const record = {
      id: `AV-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      userId: idStr,
      studentName: user?.fullName || user?.name || "Volunteer",
      studentEmail: em,
      studentPhone: user?.phone || "",
      college: user?.college || "Maatram Volunteer",
      response: availabilityData.response === "unavailable" ? "unavailable" : "available",
      selectedDate: availabilityData.selectedDate || meeting.iso || meeting.date,
      selectedSlot: availabilityData.selectedSlot || meeting.time,
      reason: availabilityData.reason || "",
      submittedAt: new Date().toISOString(),
    };

    if (getIsConnected() && mongoose.Types.ObjectId.isValid(idStrParam)) {
      try {
        const mDoc = await Meeting.findById(idStrParam);
        if (mDoc) {
          if (!Array.isArray(mDoc.availabilities)) mDoc.availabilities = [];
          const exIdx = mDoc.availabilities.findIndex(
            (a) =>
              (a.userId && String(a.userId) === idStr) ||
              (a.studentEmail && a.studentEmail.toLowerCase().trim() === em)
          );
          if (exIdx >= 0) mDoc.availabilities[exIdx] = record;
          else mDoc.availabilities.push(record);
          await mDoc.save();
        }
      } catch (err) {
        console.warn("[MeetingService] Mongo availability warning:", err.message);
      }
    }

    const db = readDB();
    if (!Array.isArray(db.meetings)) db.meetings = [];
    let mJson = db.meetings.find((m) => String(m.id || m._id || "") === idStrParam);
    if (!mJson) {
      mJson = { ...meeting, availabilities: Array.isArray(meeting.availabilities) ? [...meeting.availabilities] : [] };
      db.meetings.unshift(mJson);
    }
    if (!Array.isArray(mJson.availabilities)) mJson.availabilities = [];
    const exIdx = mJson.availabilities.findIndex(
      (a) =>
        (a.userId && String(a.userId) === idStr) ||
        (a.studentEmail && a.studentEmail.toLowerCase().trim() === em)
    );
    if (exIdx >= 0) mJson.availabilities[exIdx] = record;
    else mJson.availabilities.push(record);
    writeDB(db);

    return {
      success: true,
      message: record.response === "available" ? "Marked as Available. Thank you!" : "Availability submitted.",
      record,
    };
  },

  async getMeetingAvailabilities(meetingId) {
    const meeting = await this.getMeetingById(meetingId);
    if (!meeting) return { availabilities: [], availableCount: 0, unavailableCount: 0 };
    const availabilities = meeting.availabilities || [];
    return {
      availabilities,
      availableCount: availabilities.filter((a) => a.response === "available").length,
      unavailableCount: availabilities.filter((a) => a.response === "unavailable").length,
      meetingTitle: meeting.title,
    };
  },
};

module.exports = MeetingService;
