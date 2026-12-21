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
    <div style="background:#F8FAFC;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
      <div style="max-width:600px;margin:0 auto;border:1px solid #DBEAFE;border-radius:12px;overflow:hidden;background:#FFFFFF;box-shadow:0 4px 16px rgba(30,64,175,0.06);">
        <div style="background:#FFFFFF;padding:18px 24px 14px;text-align:center;border-bottom:1px solid #E2E8F0;">
          <img src="${EMAIL_LOGO_URL}" alt="Maatram Foundation" style="max-height:56px;width:auto;display:block;margin:0 auto;" />
        </div>
        <div style="background:linear-gradient(135deg,#004D99,#1D4ED8);padding:20px 24px;text-align:center;color:#FFFFFF;">
          <div style="font-size:18px;font-weight:700;letter-spacing:0.3px;">Maatram Impact Hub</div>
          <div style="font-size:13px;color:#DBEAFE;margin-top:4px;">${title}</div>
        </div>
        <div style="padding:26px 24px;color:#1E293B;font-size:14.5px;line-height:1.65;background:#FFFFFF;">
          ${bodyHtml}
          <p style="margin-top:24px;margin-bottom:0;color:#1E293B;">
            With regards,<br/>
            <strong style="color:#004D99;">Marvel Minds</strong>
          </p>
        </div>
        <div style="background:#F1F5F9;padding:14px 24px;font-size:12px;color:#64748B;border-top:1px solid #E2E8F0;text-align:center;">
          &copy; ${new Date().getFullYear()} Maatram Foundation &bull; Empowering Youth through Impactful Volunteering
        </div>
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
      `<p>Hi <strong>${fullName || "Participant"}</strong>,</p>
       <p>Use the one-time password below to complete your sign-in to <strong>Maatram HackForge</strong>:</p>
       <div style="margin:18px 0;padding:16px;background:#EFF6FF;border:2px solid #2563EB;border-radius:10px;text-align:center;font-size:28px;font-weight:800;letter-spacing:8px;color:#004D99;">
         ${otp}
       </div>
       <p>This code is valid for <strong>10 minutes</strong>. Do not share it with anyone.</p>`
    ),
    textContent: `Your Maatram HackForge Login OTP is ${otp}. Valid for 10 minutes. With regards, Marvel Minds.`,
  });
}

async function sendPasswordResetOtpEmail({ email, fullName, otp }) {
  return sendViaBrevo({
    to: email,
    toName: fullName,
    subject: `${otp} — Reset Your Maatram Impact Hub Password`,
    htmlContent: wrapCard(
      "Password Reset Verification",
      `<p>Hi <strong>${fullName || "User"}</strong>,</p>
       <p>Use the verification code below to reset your <strong>Maatram Impact Hub</strong> password:</p>
       <div style="margin:18px 0;padding:16px;background:#EFF6FF;border:2px solid #2563EB;border-radius:10px;text-align:center;font-size:28px;font-weight:800;letter-spacing:8px;color:#004D99;">
         ${otp}
       </div>
       <p>This code expires in <strong>15 minutes</strong>. If you did not request a reset, please ignore this email.</p>`
    ),
    textContent: `Your Maatram Impact Hub password reset OTP is ${otp}. Valid for 15 minutes. With regards, Marvel Minds.`,
  });
}

async function sendRegisterOtpEmail({ email, fullName, otp }) {
  return sendViaBrevo({
    to: email,
    toName: fullName,
    subject: `${otp} is your Maatram Impact Hub Registration OTP`,
    htmlContent: wrapCard(
      "Email Verification OTP",
      `<p>Hi <strong>${fullName || "Student"}</strong>,</p>
       <p>Use the verification code below to verify your email address and complete your <strong>Maatram Impact Hub</strong> registration:</p>
       <div style="margin:18px 0;padding:16px;background:#EFF6FF;border:2px solid #2563EB;border-radius:10px;text-align:center;font-size:28px;font-weight:800;letter-spacing:8px;color:#004D99;">
         ${otp}
       </div>
       <p>This OTP is valid for <strong>10 minutes</strong>.</p>`
    ),
    textContent: `Your Maatram Impact Hub registration OTP is ${otp}. Valid for 10 minutes. With regards, Marvel Minds.`,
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
        `<p>Hi <strong>${m.name}</strong>,</p>
         <p>Your team <strong>${team.teamName}</strong> (<strong>${team.teamId}</strong>) is officially registered for <strong>${settings.title || "Maatram HackForge 2026–27"}</strong>.</p>
         <div style="background:#EFF6FF;border-left:4px solid #2563EB;padding:14px 16px;border-radius:8px;margin:16px 0;">
           <div><strong style="color:#004D99;">Team ID:</strong> ${team.teamId}</div>
           <div><strong style="color:#004D99;">College:</strong> ${team.collegeName}</div>
           <div><strong style="color:#004D99;">Team Leader:</strong> ${team.leaderName}</div>
           <div><strong style="color:#004D99;">Phase 1 Deadline:</strong> ${deadline}</div>
         </div>
         <p><strong>Teammates:</strong></p>
         <ul>${memberListHtml}</ul>
         <p><strong>Next Steps:</strong></p>
         <ol>
           <li>Select a problem statement from the catalogue and submit your Phase 1 proposal before <strong>${deadline}</strong>.</li>
           <li>Book your presentation slot under <em>Schedules &amp; Slots</em>.</li>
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
