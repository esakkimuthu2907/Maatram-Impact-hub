// backend/services/brevoService.js
// Brevo (Sendinblue) Transactional Email API integration for MAATRAM HACKFORGE
// Handles: Login OTP, Forgot/Reset Password OTP, and Team-wide Hackathon Notifications

const nodemailer = require("nodemailer");
const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";

function getBrevoKey() {
  return (process.env.BREVO_API_KEY || process.env.BREVO_KEY || "").trim();
}

function extractPureEmail(raw) {
  const s = String(raw || "").trim();
  const m = s.match(/<([^>]+)>/);
  return (m ? m[1] : s).trim();
}

let cachedVerifiedSender = null;

async function resolveVerifiedSender(apiKey) {
  if (process.env.BREVO_SENDER_EMAIL) {
    return {
      email: extractPureEmail(process.env.BREVO_SENDER_EMAIL),
      name: (process.env.BREVO_SENDER_NAME || "Maatram Impact Hub").trim(),
    };
  }
  if (cachedVerifiedSender) return cachedVerifiedSender;

  try {
    const res = await fetch("https://api.brevo.com/v3/senders", {
      headers: { accept: "application/json", "api-key": apiKey },
    });
    const data = await res.json().catch(() => ({}));
    const active = (data.senders || []).find((s) => s.active) || (data.senders || [])[0];
    if (active?.email) {
      cachedVerifiedSender = {
        email: active.email,
        name: (process.env.BREVO_SENDER_NAME || "Maatram Impact Hub").trim(),
      };
      return cachedVerifiedSender;
    }
  } catch (_) {}

  return getSender();
}

function getSender() {
  const email = extractPureEmail(
    process.env.BREVO_SENDER_EMAIL ||
      process.env.MAIL_USERNAME ||
      process.env.MAIL_FROM ||
      process.env.EMAIL_FROM ||
      "noreply@maatramfoundation.org"
  );
  const name = (process.env.BREVO_SENDER_NAME || "Maatram Impact Hub").trim();
  return { email, name };
}

async function sendViaSmtpFallback({ to, subject, htmlContent, textContent }) {
  const user = (process.env.MAIL_USERNAME || "").trim();
  const pass = (process.env.MAIL_PASSWORD || "").trim().replace(/\s+/g, "");
  if (!user || !pass) return { success: false, error: "SMTP credentials not configured" };

  try {
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user, pass },
      tls: { rejectUnauthorized: false },
    });
    const info = await transporter.sendMail({
      from: `"${getSender().name}" <${user}>`,
      to,
      subject,
      text: textContent || subject,
      html: htmlContent,
    });
    return { success: true, provider: "smtp_fallback", messageId: info.messageId };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function sendViaBrevo({ to, toName = "", subject, htmlContent, textContent }) {
  const cleanEmail = String(to || "").trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, error: "Invalid recipient email" };
  }

  const apiKey = getBrevoKey();
  if (apiKey) {
    try {
      const sender = await resolveVerifiedSender(apiKey);
      const res = await fetch(BREVO_ENDPOINT, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "api-key": apiKey,
        },
        body: JSON.stringify({
          sender,
          to: [{ email: cleanEmail, name: toName || cleanEmail.split("@")[0] }],
          subject,
          htmlContent,
          textContent: textContent || subject,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        return { success: true, provider: "brevo", messageId: data.messageId || "sent" };
      }
      console.error("[Brevo] API error:", res.status, data);
      // Fall back to SMTP if Brevo rejects (e.g. unverified sender)
      const smtpRes = await sendViaSmtpFallback({ to: cleanEmail, subject, htmlContent, textContent });
      if (smtpRes.success) return smtpRes;
      return { success: false, status: res.status, error: data.message || smtpRes.error || "Brevo API failed" };
    } catch (err) {
      console.error("[Brevo] Network error:", err.message);
      const smtpRes = await sendViaSmtpFallback({ to: cleanEmail, subject, htmlContent, textContent });
      if (smtpRes.success) return smtpRes;
      return { success: false, error: err.message };
    }
  }

  // No Brevo key -> try SMTP fallback
  const smtpRes = await sendViaSmtpFallback({ to: cleanEmail, subject, htmlContent, textContent });
  if (smtpRes.success) return smtpRes;
  return { success: false, error: "BREVO_API_KEY missing and SMTP fallback unavailable" };
}

const EMAIL_LOGO_URL = (
  process.env.EMAIL_LOGO_URL ||
  "https://maatram-impact-hub.vercel.app/images/maatram-email-logo.png"
).trim();

function wrapCard(title, bodyHtml) {
  return `
    <div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;border:1px solid #E5E7EB;border-radius:12px;overflow:hidden;background:#FFFFFF;">
      <div style="background:#FFFFFF;padding:18px 24px 12px;text-align:center;border-bottom:1px solid #F3F4F6;">
        <img src="${EMAIL_LOGO_URL}" alt="Maatram Foundation" style="max-height:58px;width:auto;display:block;margin:0 auto;" />
      </div>
      <div style="background:#171717;padding:14px 24px;border-bottom:4px solid #F5C518;text-align:center;">
        <div style="font-size:17px;font-weight:800;color:#F5C518;">MAATRAM IMPACT HUB</div>
        <div style="font-size:12px;color:#E5E7EB;">${title}</div>
      </div>
      <div style="padding:24px;color:#1F2937;font-size:14px;line-height:1.6;">
        ${bodyHtml}
        <p style="margin-top:22px;margin-bottom:0;color:#171717;">
          With regards,<br/>
          <b>Marvel Minds</b>
        </p>
      </div>
      <div style="background:#F9FAFB;padding:14px 24px;font-size:12px;color:#6B7280;border-top:1px solid #E5E7EB;text-align:center;">
        Maatram Foundation · Innovate. Collaborate. Transform.
      </div>
    </div>
  `;
}

async function sendLoginOtpEmail({ email, fullName, otp }) {
  return sendViaBrevo({
    to: email,
    toName: fullName,
    subject: `${otp} is your Maatram HackForge Login OTP`,
    htmlContent: wrapCard(
      "Secure Login Verification",
      `<p>Hi <b>${fullName || "Participant"}</b>,</p>
       <p>Use the one-time password below to complete your secure login to <b>Maatram HackForge 2026–27</b>:</p>
       <div style="margin:18px 0;padding:16px;background:#FFFBEB;border:2px solid #F5C518;border-radius:10px;text-align:center;font-size:28px;font-weight:900;letter-spacing:8px;color:#171717;">
         ${otp}
       </div>
       <p>This OTP is valid for <b>10 minutes</b>. Do not share this code with anyone.</p>`
    ),
    textContent: `Your Maatram HackForge Login OTP is ${otp}. Valid for 10 minutes.`,
  });
}

async function sendPasswordResetOtpEmail({ email, fullName, otp }) {
  return sendViaBrevo({
    to: email,
    toName: fullName,
    subject: `${otp} — Reset Your Maatram Impact Hub Password`,
    htmlContent: wrapCard(
      "Account Recovery & Password Reset",
      `<p>Hi <b>${fullName || "User"}</b>,</p>
       <p>We received a request to reset your password for <b>Maatram Impact Hub</b>. Enter this verification code to set a new password:</p>
       <div style="margin:18px 0;padding:16px;background:#FEF2F2;border:2px solid #F5C518;border-radius:10px;text-align:center;font-size:28px;font-weight:900;letter-spacing:8px;color:#171717;">
         ${otp}
       </div>
       <p>This recovery OTP expires in <b>15 minutes</b>. If you did not request this, you can safely ignore this email.</p>`
    ),
    textContent: `Your Maatram Impact Hub password reset OTP is ${otp}. Valid for 15 minutes.`,
  });
}

async function sendRegisterOtpEmail({ email, fullName, otp }) {
  return sendViaBrevo({
    to: email,
    toName: fullName,
    subject: `${otp} is your Maatram Impact Hub Registration OTP`,
    htmlContent: wrapCard(
      "Email Verification OTP",
      `<p>Hi <b>${fullName || "Student"}</b>,</p>
       <p>Use this one-time password to verify your email and complete your <b>Maatram Impact Hub</b> registration:</p>
       <div style="margin:18px 0;padding:16px;background:#FFFBEB;border:2px solid #F5C518;border-radius:10px;text-align:center;font-size:28px;font-weight:900;letter-spacing:8px;color:#171717;">
         ${otp}
       </div>
       <p>This OTP is valid for <b>10 minutes</b>.</p>`
    ),
    textContent: `Your Maatram Impact Hub registration OTP is ${otp}. Valid for 10 minutes.`,
  });
}

async function sendHackathonRegisteredToTeam({ team, members = [], settings = {} }) {
  const memberListHtml = members
    .map((m) => `<li><b>${m.name}</b> (${m.role}) — ${m.email}</li>`)
    .join("");
  const deadline = settings.phase1Deadline
    ? new Date(settings.phase1Deadline).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "TBA";

  const results = [];
  for (const m of members) {
    if (!m.email) continue;
    const r = await sendViaBrevo({
      to: m.email,
      toName: m.name,
      subject: `Team ${team.teamId} (${team.teamName}) Registered — Maatram HackForge 2026–27`,
      htmlContent: wrapCard(
        "Team Registration Confirmed & Further Instructions",
        `<p>Hi <b>${m.name}</b>,</p>
         <p>Your team <b>${team.teamName}</b> (<b>${team.teamId}</b>) is officially registered for <b>${settings.title || "Maatram HackForge 2026–27"}</b>!</p>
         <div style="background:#FFFBEB;border-left:4px solid #F5C518;padding:12px 14px;border-radius:6px;margin:14px 0;">
           <div><b>Team ID:</b> ${team.teamId}</div>
           <div><b>College:</b> ${team.collegeName}</div>
           <div><b>Team Leader:</b> ${team.leaderName}</div>
           <div><b>Phase 1 Deadline:</b> ${deadline}</div>
         </div>
         <p><b>Registered Teammates:</b></p>
         <ul>${memberListHtml}</ul>
         <p><b>Further Instructions:</b></p>
         <ol>
           <li>Open the <b>Problem Statements Catalogue</b> (MH26-01 to MH26-29) and pick one challenge.</li>
           <li>Your Team Leader should complete and submit the <b>Phase 1 Idea Submission</b> (with PDF/PPTX) before <b>${deadline}</b>.</li>
           <li>Submit your team&apos;s <b>Availability Slot</b> in <i>Schedules &amp; Slots</i> for Phase 1 presentations.</li>
         </ol>`
      ),
      textContent: `Team ${team.teamId} (${team.teamName}) registered for Maatram HackForge! Phase 1 deadline: ${deadline}.`,
    });
    results.push({ email: m.email, ...r });
  }
  return results;
}

async function sendTeamInvitationEmail({ team, inviteeEmail, inviteeName }) {
  return sendViaBrevo({
    to: inviteeEmail,
    toName: inviteeName,
    subject: `Invitation to Join Team ${team.teamId} (${team.teamName}) — Maatram HackForge`,
    htmlContent: wrapCard(
      "Team Invitation",
      `<p>Hi <b>${inviteeName || "Student"}</b>,</p>
       <p><b>${team.leaderName}</b> has invited you to join team <b>${team.teamName}</b> (<b>${team.teamId}</b>) for <b>Maatram HackForge 2026–27</b>.</p>
       <p><b>Next Steps:</b></p>
       <ol>
         <li>Log in to the <b>Maatram HackForge Portal</b> using this email (${inviteeEmail}).</li>
         <li>Go to <b>Team &amp; Mentor → Members &amp; Invitations</b> and click <b>Accept</b>.</li>
       </ol>`
    ),
    textContent: `You are invited by ${team.leaderName} to join team ${team.teamId} (${team.teamName}).`,
  });
}

async function sendPhase1SubmittedToTeam({ team, members = [], submission }) {
  const results = [];
  for (const m of members) {
    if (!m.email) continue;
    const r = await sendViaBrevo({
      to: m.email,
      toName: m.name,
      subject: `Phase 1 Proposal Submitted (${submission.submissionId}) — ${team.teamId}`,
      htmlContent: wrapCard(
        "Phase 1 Submission Confirmed",
        `<p>Hi <b>${m.name}</b>,</p>
         <p>Team <b>${team.teamName}</b> (${team.teamId}) has submitted its Phase 1 proposal:</p>
         <ul>
           <li><b>Submission ID:</b> ${submission.submissionId}</li>
           <li><b>Problem Statement:</b> ${submission.problemCode} — ${submission.problemTitle}</li>
           <li><b>Project Title:</b> ${submission.projectTitle}</li>
         </ul>
         <p><b>Further Instructions:</b> Book your presentation availability in <i>Schedules &amp; Slots</i> and track your evaluation status under <i>Idea Submission → Submitted &amp; Tracking</i>.</p>`
      ),
      textContent: `Phase 1 submission ${submission.submissionId} received for team ${team.teamId}.`,
    });
    results.push({ email: m.email, ...r });
  }
  return results;
}

async function sendTeamGenericNotification({ team, members = [], subject, title, htmlBody }) {
  const results = [];
  for (const m of members) {
    if (!m.email) continue;
    const r = await sendViaBrevo({
      to: m.email,
      toName: m.name,
      subject,
      htmlContent: wrapCard(title, `<p>Hi <b>${m.name}</b> (${team.teamId}),</p>${htmlBody}`),
      textContent: subject,
    });
    results.push({ email: m.email, ...r });
  }
  return results;
}

async function sendEventRejectionEmail({ to, toName, event }) {
  const title = event?.title || "Maatram Volunteering Drive";
  const dateStr = event?.date || "upcoming date";
  return sendViaBrevo({
    to,
    toName: toName || "Volunteer",
    subject: `Update on Your Application for ${title} — Maatram Impact Hub`,
    htmlContent: wrapCard(
      "Application Status Update",
      `<p>Dear <b>${toName || "Volunteer"}</b>,</p>
       <p>Thank you for applying to volunteer for <b>${title}</b> scheduled on <b>${dateStr}</b>.</p>
       <p>We received an overwhelming response from our volunteer community. As the required number of volunteers for this drive has now been finalized and approved, we are unable to include your application in this batch.</p>
       <p>We truly appreciate your willingness to contribute and encourage you to apply for upcoming volunteering drives on <b>Maatram Impact Hub</b>.</p>`
    ),
    textContent: `Dear ${toName || "Volunteer"}, thank you for applying to ${title} (${dateStr}). All volunteer slots for this drive are now finalized, so your application was not selected for this event. Please apply for upcoming drives on Maatram Impact Hub.`,
  });
}

module.exports = {
  sendViaBrevo,
  sendLoginOtpEmail,
  sendPasswordResetOtpEmail,
  sendRegisterOtpEmail,
  sendHackathonRegisteredToTeam,
  sendTeamInvitationEmail,
  sendPhase1SubmittedToTeam,
  sendTeamGenericNotification,
  sendEventRejectionEmail,
};
