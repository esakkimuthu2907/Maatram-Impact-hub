// backend/services/eventRejectionService.js
// 2-Day Pre-Event Rejection Reminder & Admin-Approved Brevo Rejection Dispatch

const Storage = require("./storage");
const { sendEventRejectionEmail } = require("./brevoService");

function parseEventDate(dateVal) {
  if (!dateVal) return null;
  const cleaned = String(dateVal).replace(/\(.*?\)/g, "").trim();
  const d = new Date(cleaned);
  if (!Number.isNaN(d.getTime())) return d;
  const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(cleaned);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  return null;
}

function getDaysUntilEvent(eventDate) {
  const d = parseEventDate(eventDate);
  if (!d) return null;
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startEvent = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((startEvent.getTime() - startToday.getTime()) / 86400000);
}

async function getEventApplicantSplit(eventId) {
  const allApps = await Storage.getAllApplications({});
  const eventApps = (allApps || []).filter(
    (a) => String(a.opportunityId || a.eventId || "") === String(eventId)
  );
  const approved = eventApps.filter((a) =>
    ["approved", "assigned", "completed"].includes(String(a.status || "").toLowerCase())
  );
  const unapproved = eventApps.filter((a) =>
    ["pending", "applied"].includes(String(a.status || "").toLowerCase())
  );
  const rejected = eventApps.filter(
    (a) => String(a.status || "").toLowerCase() === "rejected"
  );
  return { eventApps, approved, unapproved, rejected };
}

async function getPendingRejectionReminders() {
  const events = await Storage.getAllEvents({});
  const reminders = [];
  for (const ev of events || []) {
    if (ev.rejectionEmailsApprovedSent) continue;
    const days = getDaysUntilEvent(ev.date);
    // Trigger reminder within 2 days (0, 1, or 2 days) before the event date
    if (days === null || days < 0 || days > 2) continue;
    const evId = String(ev._id || ev.id || "");
    const { approved, unapproved } = await getEventApplicantSplit(evId);
    if (approved.length > 0 && unapproved.length > 0) {
      reminders.push({
        eventId: evId,
        eventTitle: ev.title,
        eventDate: ev.date,
        daysUntilEvent: days,
        approvedCount: approved.length,
        unapprovedCount: unapproved.length,
      });
    }
  }
  return reminders;
}

async function checkAndCreateTwoDayRejectionReminders() {
  const reminders = await getPendingRejectionReminders();
  if (reminders.length === 0) return [];
  const existingNotifs = (await Storage.getNotifications("admin").catch(() => [])) || [];
  const created = [];
  for (const rem of reminders) {
    const marker = `[REJ-REM-${rem.eventId}]`;
    const already = existingNotifs.some((n) => String(n.message || "").includes(marker));
    if (already) continue;
    try {
      await Storage.createNotification({
        userId: "admin",
        type: "system",
        title: `Action Needed: Approve Rejection Emails (${rem.eventTitle})`,
        message: `${marker} "${rem.eventTitle}" is in ${rem.daysUntilEvent} day(s) (${rem.eventDate}). ${rem.approvedCount} approved, ${rem.unapprovedCount} unapproved applicants waiting. Please approve sending Brevo rejection emails.`,
        link: `/admin/events/${rem.eventId}/manage`,
      });
      created.push(rem);
    } catch (_) {}
  }
  return created;
}

async function approveAndSendEventRejections(eventId, adminUser, options = {}) {
  const event = await Storage.getEventById(eventId);
  if (!event) throw new Error("Event not found.");

  const excludeSet = new Set((options.excludeApplicationIds || []).map((id) => String(id)));
  const { unapproved: rawUnapproved } = await getEventApplicantSplit(eventId);
  const unapproved = rawUnapproved.filter(
    (app) => !excludeSet.has(String(app._id || app.id || app.applicationId || ""))
  );
  if (unapproved.length === 0) {
    await Storage.updateEvent(eventId, {
      rejectionEmailsApprovedSent: true,
      rejectionEmailsSentAt: new Date().toISOString(),
    });
    return { rejectedCount: 0, sentCount: 0, failedCount: 0, results: [] };
  }

  let sentCount = 0;
  let failedCount = 0;
  const results = [];

  for (const app of unapproved) {
    const appId = String(app._id || app.id || "");
    try {
      await Storage.updateApplicationStatus(appId, "Rejected", "Slots finalized — rejected after admin approval");
    } catch (_) {}

    const email = app.applicantDetails?.email || app.userEmail || app.email || "";
    const name = app.applicantDetails?.name || app.userName || app.fullName || "Volunteer";

    if (email) {
      const r = await sendEventRejectionEmail({ to: email, toName: name, event });
      if (r.success) sentCount += 1;
      else failedCount += 1;
      results.push({ applicationId: appId, email, ...r });
    }

    try {
      await Storage.createNotification({
        userId: app.userId,
        type: "system",
        title: `Application Update: ${event.title}`,
        message: `Thank you for applying to "${event.title}". All volunteer slots for this drive are now finalized. Please apply for upcoming drives!`,
        link: "/student/applications",
      });
    } catch (_) {}
  }

  await Storage.updateEvent(eventId, {
    rejectionEmailsApprovedSent: true,
    rejectionEmailsSentAt: new Date().toISOString(),
    rejectionEmailsApprovedBy: adminUser?.email || adminUser?.fullName || "admin",
  });

  return {
    rejectedCount: unapproved.length,
    sentCount,
    failedCount,
    results,
  };
}

module.exports = {
  getDaysUntilEvent,
  getEventApplicantSplit,
  getPendingRejectionReminders,
  checkAndCreateTwoDayRejectionReminders,
  approveAndSendEventRejections,
};
