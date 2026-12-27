// backend/routes/hackathon.js
// Complete REST API for MAATRAM HACKATHON Platform with RBAC

const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { protect } = require("../middleware/auth");
const {
  readDb,
  writeDb,
  uid,
  addAudit,
  pushNotification,
  recordStatusHistory,
  notifyTeamMembers,
  Storage,
} = require("../services/hackathonStorage");
const Brevo = require("../services/brevoService");

const JWT_SECRET =
  process.env.JWT_SECRET ||
  "d446175a8500e64c568ef492d4c64be4280f3d6bb41d07ac828dbe4457a91fe893ca50490e22f9a69d67e1f6931548e35b19444c8b0dc63317c9c21923879c3a";

/* ── RBAC Helpers ── */
const isHackathonAdmin = (user) => {
  const r = String(user?.role || "").toLowerCase();
  const em = String(user?.email || "").toLowerCase();
  return r === "admin" || r === "super_admin" || r === "hackathon_admin" || em === "admin@maatram.org";
};

const isMentorRole = (user) => {
  const r = String(user?.role || "").toLowerCase();
  return r === "mentor" || r === "alumni" || isHackathonAdmin(user);
};

const isEvaluatorRole = (user, db = null) => {
  const r = String(user?.role || "").toLowerCase();
  if (r === "evaluator" || isHackathonAdmin(user)) return true;
  if (!db) return false;
  const uId = String(user?.id || user?._id || "");
  const uEmail = String(user?.email || "").trim().toLowerCase();
  return (db.evaluatorAssignments || []).some(
    (a) =>
      (uId && String(a.evaluatorId || "") === uId) ||
      (uEmail && String(a.evaluatorEmail || "").trim().toLowerCase() === uEmail)
  );
};

const requireHackathonAdmin = (req, res, next) => {
  if (!isHackathonAdmin(req.user)) {
    return res.status(403).json({ success: false, message: "Hackathon Admin access required." });
  }
  next();
};

const requireMentor = (req, res, next) => {
  if (!isMentorRole(req.user)) {
    return res.status(403).json({ success: false, message: "Mentor access required." });
  }
  next();
};

const requireEvaluator = (req, res, next) => {
  const db = readDb();
  if (!isEvaluatorRole(req.user, db)) {
    return res.status(403).json({ success: false, message: "Evaluator access required." });
  }
  next();
};

function findUserTeam(db, user) {
  const uId = String(user?.id || user?._id || "");
  const uEmail = String(user?.email || "").toLowerCase();
  const membership = db.teamMembers.find(
    (m) =>
      m.status === "Accepted" &&
      ((uId && String(m.userId) === uId) || (uEmail && String(m.email).toLowerCase() === uEmail))
  );
  if (!membership) return null;
  return db.teams.find((t) => t.id === membership.teamId || t.teamId === membership.teamId) || null;
}

function isTeamSelectedForPhase2(db, team) {
  if (!team) return false;
  if (team.phase2Unlocked === true) return true;
  if (!db.settings.phase1ResultsPublished) return false;
  const res = db.phaseResults.find((r) => r.teamId === team.teamId && r.published);
  return res?.decision === "Selected";
}

/* ============================================================================
 * 1. PUBLIC ENDPOINTS (No auth required)
 * ============================================================================ */

router.get("/public", (req, res) => {
  const db = readDb();
  const publishedProblems = db.problemStatements.filter((p) => p.published);
  const announcements = db.announcements.filter((a) => a.published);
  res.json({
    success: true,
    data: {
      settings: db.settings,
      announcements,
      problemStatements: publishedProblems,
      stats: {
        totalProblems: publishedProblems.length,
        totalTeams: db.teams.length,
        totalSubmissions: db.phase1Submissions.filter((s) => s.status !== "Draft").length,
        domains: [...new Set(publishedProblems.map((p) => p.domain))],
      },
    },
  });
});

router.get("/problems", (req, res) => {
  const db = readDb();
  const { search = "", domain = "All", category = "All", sort = "latest" } = req.query;
  let list = db.problemStatements.filter((p) => p.published);
  if (domain && domain !== "All") list = list.filter((p) => p.domain === domain);
  if (category && category !== "All") list = list.filter((p) => p.category === category);
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    list = list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.problemCode.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }
  if (sort === "latest") {
    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  res.json({ success: true, data: list });
});

// Dedicated Hackathon Student Registration (creates user + enrolls in Hackathon)
router.post("/register", async (req, res) => {
  try {
    const db = readDb();
    if (!db.settings.registrationOpen) {
      return res.status(400).json({ success: false, message: "Hackathon registrations are currently closed." });
    }
    const {
      fullName,
      email,
      phone,
      gender,
      college,
      registerNumber,
      department,
      yearOfStudy,
      password,
    } = req.body;

    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!fullName || !cleanEmail || !password || !college || !registerNumber) {
      return res.status(400).json({
        success: false,
        message: "Full Name, Email, College, Register Number, and Password are required.",
      });
    }

    const existing = await Storage.findUserByEmail(cleanEmail);
    if (existing) {
      return res.status(400).json({
        success: false,
        message: "An account with this email already exists. Please log in instead.",
      });
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const created = await Storage.createUser({
      fullName: fullName.trim(),
      email: cleanEmail,
      phone: phone || "",
      gender: gender || "Not specified",
      college: college.trim(),
      regNumber: registerNumber.trim(),
      registerNumber: registerNumber.trim(),
      department: department || "Computer Science",
      yearOfStudy: yearOfStudy || "III Year",
      batch: yearOfStudy || "2024-2028",
      password: hashedPassword,
      role: "student",
      status: "active",
      hackathonEnrolled: true,
      hackathonEnrolledAt: new Date().toISOString(),
    });

    const userId = created.id || created._id;
    pushNotification(db, {
      userId,
      email: cleanEmail,
      title: `Welcome to ${db.settings.title}`,
      message: "Your Hackathon Registration is complete. You can now create a team and generate your Team ID.",
      type: "success",
    });
    addAudit(db, { id: userId, fullName, email: cleanEmail, role: "student" }, "HACKATHON_REGISTER", "user", userId, registerNumber);
    writeDb(db);

    const token = jwt.sign(
      { id: userId, role: created.role || "student", email: cleanEmail, fullName: created.fullName },
      JWT_SECRET,
      { expiresIn: "7d" }
    );
    const { password: _, ...safeUser } = created;
    res.status(201).json({
      success: true,
      token,
      user: safeUser,
      message: "Hackathon registration completed!",
    });
  } catch (err) {
    console.error("Hackathon register error:", err);
    res.status(500).json({ success: false, message: err.message || "Registration failed" });
  }
});

// Enroll an already-logged-in Impact Hub student into the Hackathon
router.post("/enroll", protect, async (req, res) => {
  try {
    const db = readDb();
    if (!db.settings.registrationOpen && !isHackathonAdmin(req.user)) {
      return res.status(400).json({ success: false, message: "Hackathon registrations are currently closed." });
    }
    const { fullName, phone, gender, college, registerNumber, department, yearOfStudy } = req.body;
    if (!college || !registerNumber) {
      return res.status(400).json({ success: false, message: "College Name and Register Number are required." });
    }
    const uId = String(req.user.id || req.user._id || "");
    const updated = await Storage.updateUser(uId, {
      fullName: fullName || req.user.fullName,
      phone: phone || req.user.phone,
      gender: gender || req.user.gender || "Not specified",
      college: college.trim(),
      regNumber: registerNumber.trim(),
      registerNumber: registerNumber.trim(),
      department: department || req.user.department || "CSE",
      yearOfStudy: yearOfStudy || req.user.yearOfStudy || "III Year",
      hackathonEnrolled: true,
      hackathonEnrolledAt: new Date().toISOString(),
    });
    addAudit(db, req.user, "HACKATHON_ENROLL", "user", uId, registerNumber);
    writeDb(db);
    res.json({ success: true, data: updated, message: "Hackathon enrollment completed! You can now create your team." });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || "Enrollment failed" });
  }
});

/* ============================================================================
 * 1B. BREVO OTP LOGIN & FORGOT PASSWORD / RESET RECOVERY
 * ============================================================================ */

function generate6DigitOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

// Send Registration Verification OTP via Brevo API
router.post("/auth/send-register-otp", async (req, res) => {
  try {
    const cleanEmail = String(req.body.email || "").trim().toLowerCase();
    const fullName = String(req.body.fullName || "").trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: "Valid email address is required." });
    }
    const otp = generate6DigitOtp();
    const expiresAtMs = Date.now() + 10 * 60 * 1000;

    // Persist OTP in MongoDB so verification works across all Vercel serverless instances
    const { getIsConnected } = require("../config/db");
    if (getIsConnected()) {
      const OtpRecord = require("../models/OtpRecord");
      await OtpRecord.deleteMany({ email: cleanEmail, purpose: "register" });
      await OtpRecord.create({
        email: cleanEmail,
        purpose: "register",
        otp,
        expiresAt: new Date(expiresAtMs),
      });
    } else {
      const db = readDb();
      db.otpRecords = (db.otpRecords || []).filter(
        (r) => !(r.email === cleanEmail && r.purpose === "register")
      );
      db.otpRecords.unshift({
        id: uid("otp"),
        email: cleanEmail,
        purpose: "register",
        otp,
        expiresAt: expiresAtMs,
      });
      writeDb(db);
    }

    const mailRes = await Brevo.sendRegisterOtpEmail({ email: cleanEmail, fullName, otp });
    if (!mailRes.success) {
      return res.status(502).json({ success: false, message: `Failed to send verification OTP: ${mailRes.error}` });
    }
    res.json({
      success: true,
      provider: mailRes.provider || "brevo",
      message: `6-digit verification OTP sent to ${cleanEmail}. Please check your Inbox and Spam/Junk folder.`,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || "Failed to send OTP" });
  }
});

// Verify Registration OTP
router.post("/auth/verify-register-otp", async (req, res) => {
  try {
    const cleanEmail = String(req.body.email || "").trim().toLowerCase();
    const cleanOtp = String(req.body.otp || "").trim();
    const { getIsConnected } = require("../config/db");

    if (getIsConnected()) {
      const OtpRecord = require("../models/OtpRecord");
      const rec = await OtpRecord.findOne({ email: cleanEmail, purpose: "register" }).sort({ createdAt: -1 });
      if (!rec || rec.otp !== cleanOtp || Date.now() > new Date(rec.expiresAt).getTime()) {
        return res.status(400).json({ success: false, message: "Invalid or expired verification OTP." });
      }
      await OtpRecord.deleteMany({ email: cleanEmail, purpose: "register" });
      return res.json({ success: true, verified: true, message: "Email verified successfully!" });
    }

    const db = readDb();
    const rec = (db.otpRecords || []).find(
      (r) => r.email === cleanEmail && r.purpose === "register"
    );
    if (!rec || rec.otp !== cleanOtp || Date.now() > rec.expiresAt) {
      return res.status(400).json({ success: false, message: "Invalid or expired verification OTP." });
    }
    db.otpRecords = db.otpRecords.filter((r) => r.id !== rec.id);
    writeDb(db);
    res.json({ success: true, verified: true, message: "Email verified successfully!" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || "Verification failed" });
  }
});

// Step 1 of Secure Login: Verify email+password and send 6-digit OTP via Brevo API
router.post("/auth/send-login-otp", async (req, res) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required." });
    }

    const user = await Storage.findUserByIdentifier(cleanEmail);
    if (!user) {
      return res.status(401).json({ success: false, message: "Account not found. Please register first." });
    }
    const isMatch = await Storage.verifyPassword(user, password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Incorrect password." });
    }
    if (user.status === "inactive" || user.status === "deleted" || user.isDeleted) {
      return res.status(403).json({ success: false, message: "Account is inactive or deleted." });
    }

    const db = readDb();
    db.otpRecords = (db.otpRecords || []).filter(
      (r) => !(r.email === user.email.toLowerCase() && r.purpose === "login")
    );
    const otp = generate6DigitOtp();
    db.otpRecords.unshift({
      id: uid("otp"),
      email: user.email.toLowerCase(),
      purpose: "login",
      otp,
      expiresAt: Date.now() + 10 * 60 * 1000,
      attempts: 0,
    });
    writeDb(db);

    const mailRes = await Brevo.sendLoginOtpEmail({
      email: user.email,
      fullName: user.fullName || user.name,
      otp,
    });

    if (!mailRes.success) {
      return res.status(502).json({
        success: false,
        message: `Failed to send login OTP email: ${mailRes.error || "Email provider error"}`,
      });
    }

    res.json({
      success: true,
      otpRequired: true,
      email: user.email,
      brevoSent: true,
      message: `6-digit login OTP sent to ${user.email}.`,
    });
  } catch (err) {
    console.error("send-login-otp error:", err);
    res.status(500).json({ success: false, message: err.message || "Failed to send OTP" });
  }
});

// Step 2 of Secure Login: Verify 6-digit OTP and issue JWT
router.post("/auth/verify-login-otp", async (req, res) => {
  try {
    const { email, otp } = req.body;
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanOtp = String(otp || "").trim();
    if (!cleanEmail || !cleanOtp) {
      return res.status(400).json({ success: false, message: "Email and 6-digit OTP are required." });
    }

    const user = await Storage.findUserByIdentifier(cleanEmail);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    const db = readDb();
    const rec = (db.otpRecords || []).find(
      (r) => r.email === user.email.toLowerCase() && r.purpose === "login"
    );
    if (!rec) {
      return res.status(400).json({ success: false, message: "No active login OTP found. Please request a new OTP." });
    }
    if (Date.now() > rec.expiresAt) {
      return res.status(400).json({ success: false, message: "OTP has expired. Please request a new one." });
    }
    if (rec.otp !== cleanOtp) {
      rec.attempts = (rec.attempts || 0) + 1;
      writeDb(db);
      return res.status(401).json({ success: false, message: "Invalid OTP. Please check your email and try again." });
    }

    // Consume OTP
    db.otpRecords = db.otpRecords.filter((r) => r.id !== rec.id);

    const userId = user._id || user.id;
    addAudit(db, user, "BREVO_OTP_LOGIN", "user", userId, cleanEmail);
    writeDb(db);

    const token = jwt.sign(
      { id: userId, role: user.role || "student", email: user.email, fullName: user.fullName },
      JWT_SECRET,
      { expiresIn: "30d" }
    );
    const { password: _, ...safeUser } = user;
    res.json({ success: true, token, user: safeUser, message: "Secure OTP login successful!" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || "OTP verification failed" });
  }
});

// Forgot Password: Send 6-digit recovery OTP via Brevo API
router.post("/auth/forgot-password", async (req, res) => {
  try {
    const cleanEmail = String(req.body.email || "").trim().toLowerCase();
    if (!cleanEmail) {
      return res.status(400).json({ success: false, message: "Email address is required." });
    }

    const user = await Storage.findUserByIdentifier(cleanEmail);
    if (!user) {
      return res.status(404).json({ success: false, message: "No account found with this email address." });
    }

    const db = readDb();
    db.otpRecords = (db.otpRecords || []).filter(
      (r) => !(r.email === user.email.toLowerCase() && r.purpose === "reset")
    );
    const otp = generate6DigitOtp();
    db.otpRecords.unshift({
      id: uid("otp"),
      email: user.email.toLowerCase(),
      purpose: "reset",
      otp,
      expiresAt: Date.now() + 15 * 60 * 1000,
    });
    writeDb(db);

    const mailRes = await Brevo.sendPasswordResetOtpEmail({
      email: user.email,
      fullName: user.fullName || user.name,
      otp,
    });

    if (!mailRes.success) {
      return res.status(502).json({
        success: false,
        message: `Failed to send reset OTP email: ${mailRes.error || "Email provider error"}`,
      });
    }

    res.json({
      success: true,
      brevoSent: true,
      message: `Password reset OTP sent to ${user.email}.`,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || "Failed to send reset OTP" });
  }
});

// Reset Password: Verify recovery OTP & update hashed password
router.post("/auth/reset-password", async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanOtp = String(otp || "").trim();
    if (!cleanEmail || !cleanOtp || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: "Email, 6-digit OTP, and a new password (min 6 characters) are required.",
      });
    }

    const user = await Storage.findUserByIdentifier(cleanEmail);
    if (!user) {
      return res.status(404).json({ success: false, message: "Account not found." });
    }

    const db = readDb();
    const rec = (db.otpRecords || []).find(
      (r) => r.email === user.email.toLowerCase() && r.purpose === "reset"
    );
    if (!rec || rec.otp !== cleanOtp || Date.now() > rec.expiresAt) {
      return res.status(400).json({ success: false, message: "Invalid or expired recovery OTP." });
    }

    const ok = await Storage.updateUserPassword(user._id || user.id || user.email, newPassword);
    if (!ok) {
      return res.status(500).json({ success: false, message: "Failed to persist new password." });
    }
    db.otpRecords = db.otpRecords.filter((r) => r.id !== rec.id);
    addAudit(db, user, "BREVO_PASSWORD_RESET", "user", user._id || user.id, cleanEmail);
    writeDb(db);

    res.json({ success: true, message: "Password reset successful! You can now log in with your new password." });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || "Password reset failed" });
  }
});

/* ============================================================================
 * 2. AUTHENTICATED STUDENT / TEAM LEADER / TEAM MEMBER ENDPOINTS
 * ============================================================================ */

router.get("/me", protect, (req, res) => {
  const db = readDb();
  const user = req.user;
  const uId = String(user.id || user._id || "");
  const uEmail = String(user.email || "").toLowerCase();

  const team = findUserTeam(db, user);
  const members = team ? db.teamMembers.filter((m) => m.teamId === team.teamId) : [];
  const sentInvitations = team ? db.teamInvitations.filter((inv) => inv.teamId === team.teamId) : [];
  const myInvitations = db.teamInvitations.filter(
    (inv) =>
      inv.status === "Pending" &&
      ((uEmail && String(inv.inviteeEmail).toLowerCase() === uEmail) || (uId && String(inv.inviteeUserId) === uId))
  );

  const p1All = team ? db.phase1Submissions.filter((s) => s.teamId === team.teamId) : [];
  const p1Drafts = p1All.filter((s) => s.status === "Draft");
  const p1Submitted = p1All.filter((s) => s.status !== "Draft");
  const p2List = team ? db.phase2Submissions.filter((s) => s.teamId === team.teamId) : [];

  const subIds = new Set([...p1All, ...p2List].map((s) => s.submissionId));
  const trackingHistory = db.submissionStatusHistory.filter((h) => subIds.has(h.submissionId));

  const teamAvail = team ? db.teamAvailability.filter((a) => a.teamId === team.teamId) : [];
  const schedules = team
    ? db.presentationSchedules
      .filter((s) => s.teamId === team.teamId && s.published)
      .map((s) => ({
        ...s,
        evaluatorName: db.settings.exposeEvaluatorToStudents ? s.evaluatorName : "Assigned Panel",
      }))
    : [];

  const meetings = team ? db.meetings.filter((m) => m.teamId === team.teamId) : [];
  const phase1Result =
    team && db.settings.phase1ResultsPublished
      ? db.phaseResults.find((r) => r.teamId === team.teamId && r.published) || null
      : null;
  const phase2Unlocked = isTeamSelectedForPhase2(db, team);

  const finalResult =
    team && db.settings.finalResultsPublished
      ? db.finalResults.find((r) => r.teamId === team.teamId && r.published) || null
      : null;

  const myCertificates = team
    ? db.certificates.filter((c) => c.teamId === team.teamId && db.settings.certificatesEnabled)
    : [];

  const myNotifications = db.notifications.filter(
    (n) =>
      (uId && String(n.userId) === uId) ||
      (uEmail && String(n.email).toLowerCase() === uEmail) ||
      (team && n.teamId === team.teamId)
  );

  // Compute 10-stage workflow progress
  const stages = [
    { key: "registration", label: "Registration", status: "Completed" },
    { key: "team", label: "Team Creation", status: team ? "Completed" : "In Progress" },
    {
      key: "phase1",
      label: "Phase 1 Submission",
      status: p1Submitted.length > 0 ? "Completed" : team ? "In Progress" : "Locked",
    },
    {
      key: "evaluation",
      label: "Evaluation",
      status:
        phase1Result
          ? "Completed"
          : p1Submitted.some((s) => s.status === "Under Review" || s.status === "Shortlisted")
            ? "In Progress"
            : p1Submitted.length > 0
              ? "Pending"
              : "Locked",
    },
    {
      key: "slot",
      label: "Slot Allocation",
      status:
        schedules.length > 0
          ? "Completed"
          : teamAvail.some((a) => a.phase === "phase1")
            ? "In Progress"
            : p1Submitted.length > 0
              ? "Pending"
              : "Locked",
    },
    {
      key: "p1result",
      label: "Phase 1 Result",
      status: phase1Result ? "Completed" : db.settings.phase1ResultsPublished ? "In Progress" : "Pending",
    },
    {
      key: "phase2",
      label: "Phase 2",
      status:
        p2List.some((s) => s.status !== "Draft")
          ? "Completed"
          : phase2Unlocked
            ? "In Progress"
            : "Locked",
    },
    {
      key: "meeting",
      label: "Meeting",
      status:
        meetings.length > 0
          ? "Completed"
          : phase2Unlocked && db.settings.meetingAvailabilityOpen
            ? "In Progress"
            : phase2Unlocked
              ? "Pending"
              : "Locked",
    },
    {
      key: "finalEval",
      label: "Final Evaluation",
      status: finalResult ? "Completed" : p2List.some((s) => s.status !== "Draft") ? "In Progress" : "Locked",
    },
    {
      key: "finalResult",
      label: "Final Result",
      status: finalResult ? "Completed" : "Locked",
    },
  ];

  res.json({
    success: true,
    data: {
      settings: db.settings,
      hackathonEnrolled: Boolean(user.hackathonEnrolled || isHackathonAdmin(user) || team),
      isAssignedEvaluator: isEvaluatorRole(user, db),
      criteria: db.evaluationCriteria,
      team,
      members,
      sentInvitations,
      myInvitations,
      phase1Drafts: p1Drafts,
      phase1Submissions: p1Submitted,
      phase2Submissions: p2List,
      trackingHistory,
      availabilitySlots: db.availabilitySlots,
      teamAvailability: teamAvail,
      schedules,
      meetings,
      phase1Result,
      phase2Unlocked,
      finalResult,
      certificates: myCertificates,
      notifications: myNotifications,
      announcements: db.announcements.filter((a) => a.published),
      stages,
    },
  });
});

// Create Team (Auto-generates MHT-2026-0001)
router.post("/teams", protect, async (req, res) => {
  const db = readDb();
  const user = req.user;
  if (!db.settings.registrationOpen && !isHackathonAdmin(user)) {
    return res.status(400).json({ success: false, message: "Hackathon registrations are currently closed." });
  }
  if (!user.hackathonEnrolled && !isHackathonAdmin(user)) {
    // Auto-enroll the logged-in student when submitting the team registration form
    try {
      const uId = String(user.id || user._id || "");
      await Storage.updateUser(uId, {
        college: (req.body.collegeName || user.college || "").trim(),
        regNumber: (req.body.leader?.maatramId || user.regNumber || user.registerNumber || "").trim(),
        registerNumber: (req.body.leader?.maatramId || user.registerNumber || user.regNumber || "").trim(),
        department: req.body.department || user.department || "CSE",
        hackathonEnrolled: true,
        hackathonEnrolledAt: new Date().toISOString(),
      });
      user.hackathonEnrolled = true;
    } catch (_) {}
  }
  const existing = findUserTeam(db, user);
  if (existing) {
    return res.status(400).json({ success: false, message: `You are already part of team ${existing.teamId}.` });
  }

  const {
    teamName,
    collegeName,
    department,
    mentor = {},
    leader = {},
    problemStatement = "",
    totalMembers,
    members: extraMembers = [],
  } = req.body;
  if (!teamName || !teamName.trim()) {
    return res.status(400).json({ success: false, message: "Team Name is required." });
  }
  if (db.teams.some((t) => t.teamName.toLowerCase() === teamName.trim().toLowerCase())) {
    return res.status(400).json({ success: false, message: "Team name already exists. Please choose another." });
  }

  // Ordered Team ID starting from MFH01 (MFH01, MFH02, MFH03, ...)
  const existingMfhNums = (db.teams || [])
    .map((t) => {
      const m = String(t.teamId || "").match(/^MFH(\d+)$/i);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter((n) => n > 0);
  const nextSeq = Math.max(0, ...existingMfhNums) + 1;
  db.teamCounter = nextSeq;
  const teamId = `MFH${String(nextSeq).padStart(2, "0")}`;

  const leaderObj = {
    name: leader.name || user.fullName || user.name || "Team Leader",
    email: (leader.email || user.email || "").trim(),
    phone: leader.phone || user.phone || "",
    maatramId: leader.maatramId || user.regNumber || user.registerNumber || "",
    gender: leader.gender || user.gender || "Not specified",
    department: leader.department || department || user.department || "CSE",
    yearOfStudy: leader.yearOfStudy || user.yearOfStudy || user.batch || "III Year",
  };

  const normalizedExtra = Array.isArray(extraMembers)
    ? extraMembers.filter((m) => m && typeof m === "object")
    : [];

  const newTeam = {
    id: uid("team"),
    teamId,
    edition: db.settings.edition || "MHT-2026",
    teamName: teamName.trim(),
    collegeName: collegeName || user.college || "Maatram Partner Institution",
    department: department || leaderObj.department || user.department || "Computer Science",
    problemStatement: String(problemStatement || "").trim(),
    totalMembers: Number(totalMembers) || 1 + normalizedExtra.length,
    leaderId: String(user.id || user._id || ""),
    leaderName: leaderObj.name,
    leaderEmail: leaderObj.email,
    leader: leaderObj,
    members: normalizedExtra,
    mentor: {
      name: mentor.name || "",
      designation: mentor.designation || "",
      department: mentor.department || "",
      email: mentor.email || "",
      phone: mentor.phone || "",
      institution: mentor.institution || "",
    },
    registrationSubmitted: true,
    phase2Unlocked: false,
    mentorUpdateCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.teams.unshift(newTeam);
  db.teamMembers.push({
    id: uid("mem"),
    teamId,
    userId: String(user.id || user._id || ""),
    role: "Team Leader",
    name: leaderObj.name,
    email: leaderObj.email,
    phone: leaderObj.phone,
    maatramId: leaderObj.maatramId,
    registerNumber: leaderObj.maatramId,
    department: leaderObj.department,
    year: leaderObj.yearOfStudy,
    yearOfStudy: leaderObj.yearOfStudy,
    gender: leaderObj.gender,
    college: newTeam.collegeName,
    status: "Accepted",
    joinedAt: new Date().toISOString(),
  });

  normalizedExtra.forEach((m) => {
    db.teamMembers.push({
      id: uid("mem"),
      teamId,
      userId: "",
      role: "Team Member",
      name: (m.fullName || m.name || "").trim(),
      fullName: (m.fullName || m.name || "").trim(),
      email: (m.email || "").trim(),
      phone: (m.phone || "").trim(),
      maatramId: (m.maatramId || m.registerNumber || "").trim(),
      registerNumber: (m.maatramId || m.registerNumber || "").trim(),
      department: m.department || newTeam.department,
      year: m.yearOfStudy || "",
      yearOfStudy: m.yearOfStudy || "",
      gender: m.gender || "",
      college: newTeam.collegeName,
      status: "Accepted",
      joinedAt: new Date().toISOString(),
    });
  });

  pushNotification(db, {
    userId: user.id || user._id,
    email: user.email,
    teamId,
    title: `Team ${teamId} Created`,
    message: `Your team "${newTeam.teamName}" (${teamId}) has been registered.`,
    type: "success",
  });
  addAudit(db, user, "CREATE_TEAM", "team", teamId, `Created team ${newTeam.teamName}`);
  writeDb(db);

  // Send Hackathon Registered & Further Instructions via Brevo API to all teammates
  const members = db.teamMembers.filter((m) => m.teamId === teamId && m.status === "Accepted");
  Brevo.sendHackathonRegisteredToTeam({ team: newTeam, members, settings: db.settings }).catch(() => { });

  res.status(201).json({ success: true, data: newTeam, message: `Team created with ID ${teamId}` });
});

// Update Team / Mentor Details (Leader or Admin before deadline)
router.put("/teams/:teamId", protect, (req, res) => {
  const db = readDb();
  const team = db.teams.find((t) => t.teamId === req.params.teamId || t.id === req.params.teamId);
  if (!team) return res.status(404).json({ success: false, message: "Team not found." });

  const uId = String(req.user.id || req.user._id || "");
  if (team.leaderId !== uId && !isHackathonAdmin(req.user)) {
    return res.status(403).json({ success: false, message: "Only the Team Leader or Admin can edit team details." });
  }

  const { teamName, collegeName, department, mentor } = req.body;
  if (mentor && !isHackathonAdmin(req.user)) {
    const used = Number(team.mentorUpdateCount || 0);
    if (used >= 2) {
      return res.status(400).json({
        success: false,
        message: "Mentor details can only be added or updated up to 2 times by a student.",
      });
    }
    if (!String(mentor.name || "").trim()) {
      return res.status(400).json({ success: false, message: "Mentor Name is required." });
    }
    team.mentor = {
      ...team.mentor,
      name: String(mentor.name || "").trim(),
      designation: String(mentor.designation || "").trim(),
      organization: String(mentor.organization || mentor.institution || "").trim(),
      institution: String(mentor.organization || mentor.institution || "").trim(),
      email: String(mentor.email || "").trim(),
      phone: String(mentor.phone || "").trim(),
    };
    team.mentorUpdateCount = used + 1;
  } else if (mentor) {
    team.mentor = { ...team.mentor, ...mentor };
  }
  if (teamName) team.teamName = teamName.trim();
  if (collegeName) team.collegeName = collegeName.trim();
  if (department) team.department = department.trim();
  team.updatedAt = new Date().toISOString();

  addAudit(db, req.user, "UPDATE_TEAM", "team", team.teamId, `Updated team details`);
  writeDb(db);
  res.json({ success: true, data: team, message: "Team details updated." });
});

// Invite Team Member by email
router.post("/teams/:teamId/invite", protect, async (req, res) => {
  const db = readDb();
  const team = db.teams.find((t) => t.teamId === req.params.teamId || t.id === req.params.teamId);
  if (!team) return res.status(404).json({ success: false, message: "Team not found." });

  const uId = String(req.user.id || req.user._id || "");
  if (team.leaderId !== uId && !isHackathonAdmin(req.user)) {
    return res.status(403).json({ success: false, message: "Only Team Leader can invite members." });
  }

  const currentMembers = db.teamMembers.filter((m) => m.teamId === team.teamId && m.status === "Accepted");
  if (currentMembers.length >= (db.settings.maxTeamSize || 6)) {
    return res.status(400).json({ success: false, message: `Maximum team size (${db.settings.maxTeamSize}) reached.` });
  }

  const { email, name = "", phone = "", department = "", year = "", gender = "" } = req.body;
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) return res.status(400).json({ success: false, message: "Invitee email is required." });

  const alreadyInTeam = db.teamMembers.find(
    (m) => m.status === "Accepted" && String(m.email).toLowerCase() === cleanEmail
  );
  if (alreadyInTeam) {
    return res.status(400).json({ success: false, message: `User is already a member of team ${alreadyInTeam.teamId}.` });
  }

  const dupInvite = db.teamInvitations.find(
    (i) => i.teamId === team.teamId && String(i.inviteeEmail).toLowerCase() === cleanEmail && i.status === "Pending"
  );
  if (dupInvite) {
    return res.status(400).json({ success: false, message: "An invitation is already pending for this email." });
  }

  let matchedUser = null;
  try {
    matchedUser = await Storage.findUserByEmail(cleanEmail);
  } catch (_) { }

  const inv = {
    id: uid("inv"),
    teamId: team.teamId,
    teamName: team.teamName,
    leaderName: team.leaderName,
    inviteeUserId: matchedUser ? String(matchedUser.id || matchedUser._id) : null,
    inviteeEmail: cleanEmail,
    inviteeName: matchedUser?.fullName || name || cleanEmail.split("@")[0],
    phone: matchedUser?.phone || phone,
    department: matchedUser?.department || department || team.department,
    year: matchedUser?.yearOfStudy || matchedUser?.batch || year || "III Year",
    gender: matchedUser?.gender || gender || "Not specified",
    status: "Pending",
    createdAt: new Date().toISOString(),
  };

  db.teamInvitations.unshift(inv);
  pushNotification(db, {
    userId: inv.inviteeUserId,
    email: cleanEmail,
    teamId: team.teamId,
    title: `Team Invitation from ${team.teamName}`,
    message: `${team.leaderName} invited you to join team ${team.teamId} for ${db.settings.title}.`,
    type: "info",
  });
  addAudit(db, req.user, "INVITE_MEMBER", "team", team.teamId, `Invited ${cleanEmail}`);
  writeDb(db);
  Brevo.sendTeamInvitationEmail({ team, inviteeEmail: cleanEmail, inviteeName: inv.inviteeName }).catch(() => { });
  res.status(201).json({ success: true, data: inv, message: `Invitation sent to ${cleanEmail}` });
});

// Respond to Team Invitation
router.post("/invitations/:id/respond", protect, (req, res) => {
  const db = readDb();
  const { decision } = req.body; // "Accepted" | "Declined"
  const inv = db.teamInvitations.find((i) => i.id === req.params.id);
  if (!inv) return res.status(404).json({ success: false, message: "Invitation not found." });

  const uEmail = String(req.user.email || "").toLowerCase();
  if (inv.inviteeEmail.toLowerCase() !== uEmail && !isHackathonAdmin(req.user)) {
    return res.status(403).json({ success: false, message: "This invitation does not belong to your account." });
  }

  if (decision === "Accepted") {
    const existing = findUserTeam(db, req.user);
    if (existing) {
      return res.status(400).json({ success: false, message: `Already a member of team ${existing.teamId}.` });
    }
    const teamMembers = db.teamMembers.filter((m) => m.teamId === inv.teamId && m.status === "Accepted");
    if (teamMembers.length >= (db.settings.maxTeamSize || 6)) {
      return res.status(400).json({ success: false, message: "This team is already full." });
    }
    inv.status = "Accepted";
    db.teamMembers.push({
      id: uid("mem"),
      teamId: inv.teamId,
      userId: String(req.user.id || req.user._id || ""),
      role: "Team Member",
      name: req.user.fullName || req.user.name || inv.inviteeName,
      email: req.user.email,
      phone: req.user.phone || inv.phone || "",
      department: req.user.department || inv.department || "",
      year: req.user.yearOfStudy || req.user.batch || inv.year || "",
      gender: req.user.gender || inv.gender || "",
      college: req.user.college || "",
      status: "Accepted",
      joinedAt: new Date().toISOString(),
    });
    notifyTeamMembers(db, inv.teamId, {
      title: "New Team Member Joined",
      message: `${req.user.fullName || req.user.email} accepted the invitation to join ${inv.teamId}.`,
      type: "success",
    });
  } else {
    inv.status = "Declined";
  }

  addAudit(db, req.user, "RESPOND_INVITATION", "team_invitation", inv.id, `Decision: ${inv.status}`);
  writeDb(db);
  if (inv.status === "Accepted") {
    const team = db.teams.find((t) => t.teamId === inv.teamId);
    const members = db.teamMembers.filter((m) => m.teamId === inv.teamId && m.status === "Accepted");
    if (team) {
      Brevo.sendHackathonRegisteredToTeam({ team, members, settings: db.settings }).catch(() => { });
    }
  }
  res.json({ success: true, data: inv, message: `Invitation ${inv.status.toLowerCase()}.` });
});

// Phase 1 Submission (Save Draft / Final Submit)
router.post("/phase1", protect, (req, res) => {
  const db = readDb();
  const team = findUserTeam(db, req.user);
  if (!team) return res.status(400).json({ success: false, message: "Create or join a team first." });

  const uId = String(req.user.id || req.user._id || "");
  if (team.leaderId !== uId && !isHackathonAdmin(req.user)) {
    return res.status(403).json({ success: false, message: "Only the Team Leader can submit proposals." });
  }

  const {
    id,
    problemId,
    projectTitle,
    problemDescription,
    proposedSolution,
    innovation,
    methodology,
    technologyUsed,
    expectedOutcomes,
    socialImpact,
    feasibility,
    documents = [],
    isDraft = true,
  } = req.body;

  if (!isDraft && !db.settings.phase1Open) {
    return res.status(400).json({ success: false, message: "Phase 1 submissions are currently closed." });
  }
  if (!isDraft && (!problemId || !projectTitle || !proposedSolution)) {
    return res.status(400).json({ success: false, message: "Problem statement, project title, and proposed solution are required." });
  }

  const problem = db.problemStatements.find((p) => p.id === problemId || p.problemCode === problemId);
  const status = isDraft ? "Draft" : "Submitted";

  let sub = id ? db.phase1Submissions.find((s) => s.id === id && s.teamId === team.teamId) : null;
  if (sub && sub.status !== "Draft" && !isHackathonAdmin(req.user)) {
    return res.status(400).json({ success: false, message: "Final submitted proposals cannot be modified." });
  }

  if (!sub) {
    db.submissionCounter = (db.submissionCounter || 0) + 1;
    const submissionId = `SUB-P1-${String(db.submissionCounter).padStart(4, "0")}`;
    sub = {
      id: uid("p1"),
      submissionId,
      teamId: team.teamId,
      teamName: team.teamName,
      collegeName: team.collegeName,
      department: team.department,
      edition: db.settings.edition,
      createdAt: new Date().toISOString(),
    };
    db.phase1Submissions.unshift(sub);
  }

  Object.assign(sub, {
    problemId: problem?.id || problemId || "",
    problemCode: problem?.problemCode || "",
    problemTitle: problem?.title || "",
    projectTitle: projectTitle || "",
    problemDescription: problemDescription || "",
    proposedSolution: proposedSolution || "",
    innovation: innovation || "",
    methodology: methodology || "",
    technologyUsed: technologyUsed || "",
    expectedOutcomes: expectedOutcomes || "",
    socialImpact: socialImpact || "",
    feasibility: feasibility || "",
    documents: Array.isArray(documents) ? documents : [],
    status,
    submittedAt: isDraft ? sub.submittedAt || null : new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  recordStatusHistory(db, {
    submissionId: sub.submissionId,
    phase: "Phase 1",
    status,
    changedBy: req.user.fullName || req.user.email,
    note: isDraft ? "Saved as draft" : "Final Phase 1 proposal submitted",
  });

  if (!isDraft) {
    notifyTeamMembers(db, team.teamId, {
      title: `Phase 1 Proposal Submitted (${sub.submissionId})`,
      message: `Your proposal "${sub.projectTitle}" was submitted successfully.`,
      type: "success",
    });
  }
  addAudit(db, req.user, isDraft ? "SAVE_P1_DRAFT" : "SUBMIT_P1", "phase1_submission", sub.submissionId);
  writeDb(db);
  if (!isDraft) {
    const members = db.teamMembers.filter((m) => m.teamId === team.teamId && m.status === "Accepted");
    Brevo.sendPhase1SubmittedToTeam({ team, members, submission: sub }).catch(() => { });
  }

  res.status(201).json({ success: true, data: sub, message: isDraft ? "Draft saved." : "Final proposal submitted!" });
});

router.delete("/phase1/:id", protect, (req, res) => {
  const db = readDb();
  const team = findUserTeam(db, req.user);
  const idx = db.phase1Submissions.findIndex((s) => s.id === req.params.id && (!team || s.teamId === team.teamId));
  if (idx === -1) return res.status(404).json({ success: false, message: "Draft not found." });
  if (db.phase1Submissions[idx].status !== "Draft") {
    return res.status(400).json({ success: false, message: "Only drafts can be deleted." });
  }
  db.phase1Submissions.splice(idx, 1);
  writeDb(db);
  res.json({ success: true, message: "Draft deleted." });
});

// Book Availability Slot (Atomic capacity check)
router.post("/availability", protect, (req, res) => {
  const db = readDb();
  const team = findUserTeam(db, req.user);
  if (!team) return res.status(400).json({ success: false, message: "Team membership required." });

  const { slotId, phase = "phase1" } = req.body;
  if (phase === "phase1" && !db.settings.availabilityOpen) {
    return res.status(400).json({ success: false, message: "Presentation availability selection is closed." });
  }
  if (phase === "phase2_meeting" && !isTeamSelectedForPhase2(db, team)) {
    return res.status(403).json({ success: false, message: "Only Phase 2 selected teams can book meeting slots." });
  }

  const slot = db.availabilitySlots.find((s) => s.id === slotId);
  if (!slot || !slot.isOpen) {
    return res.status(404).json({ success: false, message: "Selected slot is not available." });
  }
  if (slot.bookedTeamIds.includes(team.teamId)) {
    return res.status(400).json({ success: false, message: "Your team already selected this slot." });
  }
  if (slot.bookedTeamIds.length >= Number(slot.capacity || 1)) {
    return res.status(409).json({ success: false, message: "Slot capacity reached. Please choose another slot." });
  }

  // Remove previous slot booking for the same phase to prevent duplicates
  db.availabilitySlots.forEach((s) => {
    if (s.phase === slot.phase) {
      s.bookedTeamIds = s.bookedTeamIds.filter((tid) => tid !== team.teamId);
    }
  });
  db.teamAvailability = db.teamAvailability.filter((a) => !(a.teamId === team.teamId && a.phase === slot.phase));

  slot.bookedTeamIds.push(team.teamId);
  const booking = {
    id: uid("avail"),
    teamId: team.teamId,
    teamName: team.teamName,
    slotId: slot.id,
    phase: slot.phase,
    date: slot.date,
    startTime: slot.startTime,
    endTime: slot.endTime,
    venue: slot.venue,
    createdAt: new Date().toISOString(),
  };
  db.teamAvailability.unshift(booking);

  notifyTeamMembers(db, team.teamId, {
    title: "Availability Slot Confirmed",
    message: `Booked ${slot.date} (${slot.startTime} - ${slot.endTime}).`,
    type: "success",
  });
  addAudit(db, req.user, "BOOK_AVAILABILITY", "availability_slot", slot.id, `Team ${team.teamId}`);
  writeDb(db);
  res.json({ success: true, data: booking, message: "Availability slot confirmed!" });
});

// Student Availability Request Form (custom preferred date/time for fixing a meeting/presentation)
router.post("/availability/request", protect, (req, res) => {
  const db = readDb();
  const team = findUserTeam(db, req.user);
  if (!team) return res.status(400).json({ success: false, message: "Create or join a team first." });

  const { phase = "phase2_meeting", preferredDate, preferredTime, alternateDate = "", mode = "Online", notes = "" } = req.body;
  if (!preferredDate || !preferredTime) {
    return res.status(400).json({ success: false, message: "Preferred date and time are required." });
  }

  const reqItem = {
    id: uid("areq"),
    teamId: team.teamId,
    teamName: team.teamName,
    leaderName: team.leaderName,
    phase,
    date: preferredDate,
    startTime: preferredTime,
    endTime: alternateDate ? `Alt: ${alternateDate}` : mode,
    venue: mode,
    notes,
    isCustomRequest: true,
    createdAt: new Date().toISOString(),
  };

  db.teamAvailability.unshift(reqItem);
  notifyTeamMembers(db, team.teamId, {
    title: "Availability Request Submitted",
    message: `Submitted preferred ${phase === "phase2_meeting" ? "meeting" : "presentation"} time: ${preferredDate} (${preferredTime}).`,
    type: "info",
  });
  addAudit(db, req.user, "SUBMIT_AVAILABILITY_REQUEST", "team_availability", reqItem.id, `${team.teamId} -> ${preferredDate}`);
  writeDb(db);
  res.status(201).json({ success: true, data: reqItem, message: "Your availability has been submitted to Admin!" });
});

// Phase 2 Detailed Project Submission (STRICT Backend RBAC check)
router.post("/phase2", protect, (req, res) => {
  const db = readDb();
  const team = findUserTeam(db, req.user);
  if (!team) return res.status(400).json({ success: false, message: "Team required." });

  if (!isTeamSelectedForPhase2(db, team) && !isHackathonAdmin(req.user)) {
    return res.status(403).json({
      success: false,
      message: "Access denied. Phase 2 is locked until your team is officially selected in Phase 1 results.",
    });
  }

  const uId = String(req.user.id || req.user._id || "");
  if (team.leaderId !== uId && !isHackathonAdmin(req.user)) {
    return res.status(403).json({ success: false, message: "Only the Team Leader can submit Phase 2." });
  }

  const {
    id,
    projectTitle,
    updatedProblemStatement,
    detailedSolution,
    technicalArchitecture,
    systemDesign,
    implementationMethodology,
    hardwareComponents,
    softwareComponents,
    technologiesUsed,
    prototypeDescription,
    innovation,
    expectedImpact,
    projectOutcomes,
    futureScope,
    demoVideoLink,
    documents = [],
    isDraft = true,
  } = req.body;

  if (!isDraft && !db.settings.phase2Open && !isHackathonAdmin(req.user)) {
    return res.status(400).json({ success: false, message: "Phase 2 submission window is currently closed." });
  }

  const p1 = db.phase1Submissions.find((s) => s.teamId === team.teamId && s.status !== "Draft");
  let sub = id ? db.phase2Submissions.find((s) => s.id === id && s.teamId === team.teamId) : null;
  if (!sub) {
    db.submissionCounter = (db.submissionCounter || 0) + 1;
    const submissionId = `SUB-P2-${String(db.submissionCounter).padStart(4, "0")}`;
    sub = {
      id: uid("p2"),
      submissionId,
      teamId: team.teamId,
      teamName: team.teamName,
      phase1SubmissionId: p1?.submissionId || null,
      edition: db.settings.edition,
      createdAt: new Date().toISOString(),
    };
    db.phase2Submissions.unshift(sub);
  }

  const status = isDraft ? "Draft" : "Submitted";
  Object.assign(sub, {
    projectTitle: projectTitle || p1?.projectTitle || "",
    updatedProblemStatement: updatedProblemStatement || p1?.problemTitle || "",
    detailedSolution: detailedSolution || "",
    technicalArchitecture: technicalArchitecture || "",
    systemDesign: systemDesign || "",
    implementationMethodology: implementationMethodology || "",
    hardwareComponents: hardwareComponents || "",
    softwareComponents: softwareComponents || "",
    technologiesUsed: technologiesUsed || "",
    prototypeDescription: prototypeDescription || "",
    innovation: innovation || "",
    expectedImpact: expectedImpact || "",
    projectOutcomes: projectOutcomes || "",
    futureScope: futureScope || "",
    demoVideoLink: demoVideoLink || "",
    documents: Array.isArray(documents) ? documents : [],
    status,
    submittedAt: isDraft ? sub.submittedAt || null : new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  recordStatusHistory(db, {
    submissionId: sub.submissionId,
    phase: "Phase 2",
    status,
    changedBy: req.user.fullName || req.user.email,
    note: isDraft ? "Phase 2 draft saved" : "Phase 2 final project submitted",
  });
  addAudit(db, req.user, isDraft ? "SAVE_P2_DRAFT" : "SUBMIT_P2", "phase2_submission", sub.submissionId);
  writeDb(db);
  res.status(201).json({ success: true, data: sub, message: isDraft ? "Phase 2 draft saved." : "Phase 2 project submitted!" });
});

/* ============================================================================
 * 3. MENTOR ENDPOINTS
 * ============================================================================ */

router.get("/mentor/teams", protect, requireMentor, (req, res) => {
  const db = readDb();
  const uId = String(req.user.id || req.user._id || "");
  const uEmail = String(req.user.email || "").toLowerCase();

  const assignedIds = new Set(
    db.mentorAssignments
      .filter((a) => String(a.mentorId) === uId || String(a.mentorEmail || "").toLowerCase() === uEmail)
      .map((a) => a.teamId)
  );
  // Also include teams where mentor.email matches
  db.teams.forEach((t) => {
    if (String(t.mentor?.email || "").toLowerCase() === uEmail && uEmail) assignedIds.add(t.teamId);
  });

  const teams = (isHackathonAdmin(req.user) ? db.teams : db.teams.filter((t) => assignedIds.has(t.teamId))).map((t) => ({
    ...t,
    members: db.teamMembers.filter((m) => m.teamId === t.teamId),
    phase1Submissions: db.phase1Submissions.filter((s) => s.teamId === t.teamId && s.status !== "Draft"),
    phase2Submissions: db.phase2Submissions.filter((s) => s.teamId === t.teamId && s.status !== "Draft"),
    meetings: db.meetings.filter((m) => m.teamId === t.teamId),
    guidance: db.mentorGuidance.filter((g) => g.teamId === t.teamId),
  }));

  res.json({ success: true, data: teams });
});

router.post("/mentor/guidance", protect, requireMentor, (req, res) => {
  const db = readDb();
  const { teamId, comment } = req.body;
  if (!teamId || !comment?.trim()) {
    return res.status(400).json({ success: false, message: "Team ID and guidance comment are required." });
  }
  const entry = {
    id: uid("guid"),
    teamId,
    mentorId: String(req.user.id || req.user._id || ""),
    mentorName: req.user.fullName || req.user.email,
    comment: comment.trim(),
    createdAt: new Date().toISOString(),
  };
  db.mentorGuidance.unshift(entry);
  notifyTeamMembers(db, teamId, {
    title: "New Mentor Guidance",
    message: `${entry.mentorName}: "${entry.comment.slice(0, 80)}"`,
    type: "info",
  });
  writeDb(db);
  res.status(201).json({ success: true, data: entry });
});

/* ============================================================================
 * 4. EVALUATOR ENDPOINTS
 * ============================================================================ */

router.get("/evaluator/assigned", protect, requireEvaluator, (req, res) => {
  const db = readDb();
  const uId = String(req.user.id || req.user._id || "");
  const uEmail = String(req.user.email || "").trim().toLowerCase();

  const myAssignments = db.evaluatorAssignments.filter(
    (a) =>
      (uId && String(a.evaluatorId || "") === uId) ||
      (uEmail && String(a.evaluatorEmail || "").trim().toLowerCase() === uEmail)
  );
  const assignedSubIds = new Set(myAssignments.map((a) => a.submissionId).filter(Boolean));
  const assignedTeamIds = new Set(myAssignments.map((a) => a.teamId).filter(Boolean));

  const filterSub = (s) =>
    isHackathonAdmin(req.user) ||
    assignedSubIds.has(s.submissionId) ||
    assignedTeamIds.has(s.teamId) ||
    (uEmail && String(s.evaluatorEmail || "").trim().toLowerCase() === uEmail);

  const enrichTeam = (teamId) => {
    const t = db.teams.find((x) => x.teamId === teamId);
    if (!t) return null;
    return {
      ...t,
      members: db.teamMembers.filter((m) => m.teamId === t.teamId && m.status === "Accepted"),
    };
  };

  const p1 = db.phase1Submissions
    .filter((s) => s.status !== "Draft" && filterSub(s))
    .map((s) => ({
      ...s,
      phase: "phase1",
      team: enrichTeam(s.teamId),
      myEvaluation: db.evaluations.find(
        (e) =>
          e.submissionId === s.submissionId &&
          ((uId && String(e.evaluatorId || "") === uId) ||
            (uEmail && String(e.evaluatorEmail || "").trim().toLowerCase() === uEmail))
      ),
    }));

  const p2 = db.phase2Submissions
    .filter((s) => s.status !== "Draft" && filterSub(s))
    .map((s) => ({
      ...s,
      phase: "phase2",
      team: enrichTeam(s.teamId),
      myEvaluation: db.evaluations.find(
        (e) =>
          e.submissionId === s.submissionId &&
          ((uId && String(e.evaluatorId || "") === uId) ||
            (uEmail && String(e.evaluatorEmail || "").trim().toLowerCase() === uEmail))
      ),
    }));

  res.json({
    success: true,
    data: {
      criteria: db.evaluationCriteria,
      submissions: [...p1, ...p2],
      history: db.evaluations.filter(
        (e) =>
          isHackathonAdmin(req.user) ||
          (uId && String(e.evaluatorId || "") === uId) ||
          (uEmail && String(e.evaluatorEmail || "").trim().toLowerCase() === uEmail)
      ),
    },
  });
});

router.post("/evaluator/evaluate", protect, requireEvaluator, (req, res) => {
  const db = readDb();
  const { submissionId, teamId, phase = "phase1", scores = {}, feedback = "", isDraft = false } = req.body;
  if (!submissionId || !teamId) {
    return res.status(400).json({ success: false, message: "Submission ID and Team ID are required." });
  }
  const uId = String(req.user.id || req.user._id || "");
  const totalScore = Object.values(scores).reduce((sum, v) => sum + (Number(v) || 0), 0);

  let ev = db.evaluations.find((e) => e.submissionId === submissionId && String(e.evaluatorId) === uId);
  if (!ev) {
    ev = {
      id: uid("eval"),
      submissionId,
      teamId,
      phase,
      evaluatorId: uId,
      evaluatorName: req.user.fullName || req.user.email,
      evaluatorEmail: req.user.email,
      createdAt: new Date().toISOString(),
    };
    db.evaluations.unshift(ev);
  }
  Object.assign(ev, {
    scores,
    totalScore,
    feedback,
    status: isDraft ? "Draft" : "Submitted",
    updatedAt: new Date().toISOString(),
  });

  if (!isDraft) {
    const target =
      phase === "phase2"
        ? db.phase2Submissions.find((s) => s.submissionId === submissionId)
        : db.phase1Submissions.find((s) => s.submissionId === submissionId);
    if (target && (target.status === "Submitted" || target.status === "Verified" || target.status === "Under Review")) {
      target.status = "Under Review";
    }
    recordStatusHistory(db, {
      submissionId,
      phase: phase === "phase2" ? "Phase 2" : "Phase 1",
      status: "Evaluation Completed",
      changedBy: ev.evaluatorName,
      note: `Score recorded: ${totalScore}`,
    });
  }
  addAudit(db, req.user, isDraft ? "SAVE_EVAL_DRAFT" : "SUBMIT_EVALUATION", "evaluation", ev.id, `${submissionId} -> ${totalScore}`);
  writeDb(db);
  res.json({ success: true, data: ev, message: isDraft ? "Evaluation draft saved." : "Final evaluation submitted!" });
});

/* ============================================================================
 * 5. ADMIN / SUPER ADMIN ENDPOINTS
 * ============================================================================ */

router.get("/admin/overview", protect, requireHackathonAdmin, async (req, res) => {
  const db = readDb();
  let users = [];
  try {
    users = await Storage.getAllUsers();
  } catch (_) { }

  const p1Submitted = db.phase1Submissions.filter((s) => s.status !== "Draft");
  const p2Submitted = db.phase2Submissions.filter((s) => s.status !== "Draft");
  const colleges = new Set(db.teams.map((t) => t.collegeName).filter(Boolean));
  const mentors = new Set([
    ...db.teams.map((t) => t.mentor?.email || t.mentor?.name).filter(Boolean),
    ...users.filter((u) => ["mentor", "alumni"].includes((u.role || "").toLowerCase())).map((u) => u.email),
  ]);

  res.json({
    success: true,
    data: {
      kpis: {
        totalStudents: users.filter((u) => !["admin", "super_admin"].includes((u.role || "").toLowerCase())).length,
        totalTeams: db.teams.length,
        totalColleges: colleges.size,
        totalMentors: mentors.size,
        phase1Submissions: p1Submitted.length,
        pendingEvaluations: p1Submitted.filter((s) => !db.evaluations.some((e) => e.submissionId === s.submissionId && e.status === "Submitted")).length,
        selectedTeams: db.teams.filter((t) => t.phase2Unlocked).length,
        phase2Submissions: p2Submitted.length,
        upcomingPresentations: db.presentationSchedules.length,
        upcomingMeetings: db.meetings.length,
      },
      settings: db.settings,
      criteria: db.evaluationCriteria,
      problemStatements: db.problemStatements,
      teams: db.teams.map((t) => ({
        ...t,
        members: db.teamMembers.filter((m) => m.teamId === t.teamId),
      })),
      phase1Submissions: db.phase1Submissions,
      phase2Submissions: db.phase2Submissions,
      evaluations: db.evaluations,
      evaluatorAssignments: db.evaluatorAssignments,
      mentorAssignments: db.mentorAssignments,
      availabilitySlots: db.availabilitySlots,
      teamAvailability: db.teamAvailability,
      presentationSchedules: db.presentationSchedules,
      meetings: db.meetings,
      phaseResults: db.phaseResults,
      finalResults: db.finalResults,
      certificates: db.certificates,
      announcements: db.announcements,
      notifications: db.notifications.slice(0, 100),
      auditLogs: db.auditLogs.slice(0, 150),
      users: users.map(({ password, ...u }) => u),
    },
  });
});

router.put("/admin/settings", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const { settings, criteria } = req.body;
  if (settings) db.settings = { ...db.settings, ...settings };
  if (criteria) db.evaluationCriteria = { ...db.evaluationCriteria, ...criteria };
  addAudit(db, req.user, "UPDATE_SETTINGS", "hackathon_settings", db.settings.edition, "Updated configuration");
  writeDb(db);
  res.json({ success: true, data: { settings: db.settings, criteria: db.evaluationCriteria }, message: "Settings saved." });
});

router.post("/admin/problems", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const body = req.body;
  const code = body.problemCode || `MHT-PS-${String(db.problemStatements.length + 1).padStart(3, "0")}`;
  const ps = {
    id: uid("ps"),
    problemCode: code,
    edition: db.settings.edition,
    title: body.title,
    domain: body.domain || "General Innovation",
    category: body.category || "Software",
    description: body.description || "",
    background: body.background || "",
    challenges: body.challenges || "",
    expectedSolution: body.expectedSolution || "",
    expectedOutcomes: body.expectedOutcomes || "",
    technicalRequirements: body.technicalRequirements || "",
    eligibilityConditions: body.eligibilityConditions || "Open to all teams",
    supportingDocs: body.supportingDocs || [],
    selectionLimit: Number(body.selectionLimit) || 25,
    published: body.published !== false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  db.problemStatements.unshift(ps);
  addAudit(db, req.user, "CREATE_PROBLEM", "problem_statement", ps.problemCode, ps.title);
  writeDb(db);
  res.status(201).json({ success: true, data: ps });
});

router.put("/admin/problems/:id", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const ps = db.problemStatements.find((p) => p.id === req.params.id);
  if (!ps) return res.status(404).json({ success: false, message: "Problem statement not found." });
  Object.assign(ps, req.body, { updatedAt: new Date().toISOString() });
  addAudit(db, req.user, "UPDATE_PROBLEM", "problem_statement", ps.problemCode, ps.title);
  writeDb(db);
  res.json({ success: true, data: ps });
});

router.delete("/admin/problems/:id", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const idx = db.problemStatements.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: "Not found." });
  const removed = db.problemStatements.splice(idx, 1)[0];
  addAudit(db, req.user, "DELETE_PROBLEM", "problem_statement", removed.problemCode, removed.title);
  writeDb(db);
  res.json({ success: true, message: "Problem statement deleted." });
});

// Verify / Update Submission Status & Assign Evaluator
router.put("/admin/submissions/:submissionId/review", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const { status, note = "", evaluatorId, evaluatorName, evaluatorEmail, phase = "phase1" } = req.body;
  const sub =
    phase === "phase2"
      ? db.phase2Submissions.find((s) => s.submissionId === req.params.submissionId || s.id === req.params.submissionId)
      : db.phase1Submissions.find((s) => s.submissionId === req.params.submissionId || s.id === req.params.submissionId);
  if (!sub) return res.status(404).json({ success: false, message: "Submission not found." });

  if (status) {
    sub.status = status;
    recordStatusHistory(db, {
      submissionId: sub.submissionId,
      phase: phase === "phase2" ? "Phase 2" : "Phase 1",
      status,
      changedBy: req.user.fullName || "Admin",
      note,
    });
    notifyTeamMembers(db, sub.teamId, {
      title: `Submission ${sub.submissionId}: ${status}`,
      message: `Your ${phase === "phase2" ? "Phase 2" : "Phase 1"} submission status changed to ${status}.`,
      type: status === "Rejected" ? "warning" : "info",
    });
  }

  if (evaluatorId || evaluatorEmail) {
    db.evaluatorAssignments.push({
      id: uid("eva"),
      submissionId: sub.submissionId,
      teamId: sub.teamId,
      evaluatorId: evaluatorId || "",
      evaluatorName: evaluatorName || evaluatorEmail,
      evaluatorEmail: (evaluatorEmail || "").toLowerCase(),
      assignedAt: new Date().toISOString(),
    });
  }

  addAudit(db, req.user, "REVIEW_SUBMISSION", "submission", sub.submissionId, `Status: ${status || "Assigned evaluator"}`);
  writeDb(db);
  res.json({ success: true, data: sub });
});

// Create / Manage Availability Slots
router.post("/admin/slots", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const { phase = "phase1", date, startTime, endTime, capacity = 5, venue = "Innovation Hall / Online" } = req.body;
  if (!date || !startTime || !endTime) {
    return res.status(400).json({ success: false, message: "Date, start time, and end time are required." });
  }
  const slot = {
    id: uid("slot"),
    edition: db.settings.edition,
    phase,
    date,
    startTime,
    endTime,
    capacity: Number(capacity) || 5,
    bookedTeamIds: [],
    isOpen: true,
    venue,
    createdAt: new Date().toISOString(),
  };
  db.availabilitySlots.unshift(slot);
  addAudit(db, req.user, "CREATE_SLOT", "availability_slot", slot.id, `${date} ${startTime}-${endTime}`);
  writeDb(db);
  res.status(201).json({ success: true, data: slot });
});

router.put("/admin/slots/:id", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const slot = db.availabilitySlots.find((s) => s.id === req.params.id);
  if (!slot) return res.status(404).json({ success: false, message: "Slot not found." });
  Object.assign(slot, req.body);
  addAudit(db, req.user, "UPDATE_SLOT", "availability_slot", slot.id);
  writeDb(db);
  res.json({ success: true, data: slot });
});

router.delete("/admin/slots/:id", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const idx = db.availabilitySlots.findIndex((s) => s.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: "Slot not found." });
  const removed = db.availabilitySlots.splice(idx, 1)[0];
  addAudit(db, req.user, "DELETE_SLOT", "availability_slot", removed.id);
  writeDb(db);
  res.json({ success: true, message: "Slot deleted." });
});

router.delete("/admin/teams/:teamId", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const tid = req.params.teamId;
  const idx = db.teams.findIndex((t) => t.teamId === tid || t.id === tid);
  if (idx === -1) return res.status(404).json({ success: false, message: "Team not found." });
  const removed = db.teams.splice(idx, 1)[0];
  db.teamMembers = db.teamMembers.filter((m) => m.teamId !== removed.teamId);
  db.teamInvitations = db.teamInvitations.filter((i) => i.teamId !== removed.teamId);
  addAudit(db, req.user, "DELETE_TEAM", "team", removed.teamId, removed.teamName);
  writeDb(db);
  res.json({ success: true, message: `Team ${removed.teamId} deleted.` });
});

router.delete("/admin/schedules/:type/:id", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const { type, id } = req.params;
  if (type === "meeting") {
    db.meetings = db.meetings.filter((m) => m.id !== id);
  } else {
    db.presentationSchedules = db.presentationSchedules.filter((s) => s.id !== id);
  }
  addAudit(db, req.user, "DELETE_SCHEDULE", type, id);
  writeDb(db);
  res.json({ success: true, message: "Schedule deleted." });
});

router.delete("/admin/announcements/:id", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  db.announcements = db.announcements.filter((a) => a.id !== req.params.id);
  addAudit(db, req.user, "DELETE_ANNOUNCEMENT", "announcement", req.params.id);
  writeDb(db);
  res.json({ success: true, message: "Announcement deleted." });
});

// Assign Presentation or Meeting Schedule
router.post("/admin/schedules", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const {
    type = "presentation", // "presentation" | "meeting"
    teamId,
    date,
    time,
    venue,
    meetingLink,
    evaluatorName,
    mentorName,
    published = true,
  } = req.body;

  const team = db.teams.find((t) => t.teamId === teamId);
  if (!team) return res.status(404).json({ success: false, message: "Team not found." });

  const item = {
    id: uid("sch"),
    teamId: team.teamId,
    teamName: team.teamName,
    date,
    time,
    venue: venue || "Maatram Innovation Hall",
    meetingLink: meetingLink || "",
    evaluatorName: evaluatorName || "Evaluation Panel",
    mentorName: mentorName || team.mentor?.name || "Assigned Mentor",
    status: "Scheduled",
    published,
    createdAt: new Date().toISOString(),
  };

  if (type === "meeting") {
    db.meetings.unshift(item);
    notifyTeamMembers(db, team.teamId, {
      title: "Phase 2 Meeting Scheduled",
      message: `Meeting scheduled on ${date} at ${time}.`,
      type: "info",
    });
  } else {
    db.presentationSchedules.unshift(item);
    notifyTeamMembers(db, team.teamId, {
      title: "Presentation Schedule Published",
      message: `Your Phase 1 presentation is scheduled on ${date} at ${time}.`,
      type: "success",
    });
  }

  addAudit(db, req.user, "ASSIGN_SCHEDULE", type, team.teamId, `${date} ${time}`);
  writeDb(db);
  const members = db.teamMembers.filter((m) => m.teamId === team.teamId && m.status === "Accepted");
  Brevo.sendTeamGenericNotification({
    team,
    members,
    subject: `${type === "meeting" ? "Meeting" : "Presentation"} Scheduled (${date} ${time}) — ${team.teamId}`,
    title: type === "meeting" ? "Phase 2 Meeting Scheduled" : "Presentation Schedule Published",
    htmlBody: `<p>Your team <b>${team.teamName}</b> has a scheduled ${type} on <b>${date}</b> at <b>${time}</b>.</p>
      <p><b>Venue:</b> ${item.venue}${item.meetingLink ? `<br/><b>Link:</b> <a href="${item.meetingLink}">${item.meetingLink}</a>` : ""}</p>`,
  }).catch(() => { });
  res.status(201).json({ success: true, data: item });
});

// Publish Phase 1 Results -> Unlocks Phase 2 for Selected Teams
router.post("/admin/results/phase1", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const { decisions = [], publish = true } = req.body; // [{ teamId, decision: "Selected"|"Not Selected", remarks }]

  decisions.forEach((d) => {
    const team = db.teams.find((t) => t.teamId === d.teamId);
    if (!team) return;
    team.phase2Unlocked = d.decision === "Selected" && publish;

    let rec = db.phaseResults.find((r) => r.teamId === d.teamId);
    if (!rec) {
      rec = { id: uid("p1res"), teamId: d.teamId, teamName: team.teamName, createdAt: new Date().toISOString() };
      db.phaseResults.unshift(rec);
    }
    Object.assign(rec, {
      decision: d.decision,
      remarks: d.remarks || "",
      published: Boolean(publish),
      publishedAt: publish ? new Date().toISOString() : null,
    });

    const p1 = db.phase1Submissions.find((s) => s.teamId === d.teamId && s.status !== "Draft");
    if (p1 && publish) {
      p1.status = d.decision === "Selected" ? "Selected" : "Rejected";
      recordStatusHistory(db, {
        submissionId: p1.submissionId,
        phase: "Phase 1",
        status: p1.status,
        changedBy: req.user.fullName || "Admin",
        note: d.remarks || `Phase 1 Result: ${d.decision}`,
      });
    }

    if (publish) {
      notifyTeamMembers(db, d.teamId, {
        title: d.decision === "Selected" ? "🎉 Congratulations! Selected for Phase 2" : "Phase 1 Results Published",
        message:
          d.decision === "Selected"
            ? "Your team is shortlisted for Phase 2! Phase 2 Project Submission is now unlocked."
            : "Phase 1 results are now published. Check your portal for details.",
        type: d.decision === "Selected" ? "success" : "info",
      });
      const members = db.teamMembers.filter((m) => m.teamId === d.teamId && m.status === "Accepted");
      Brevo.sendTeamGenericNotification({
        team,
        members,
        subject: `Phase 1 Result: ${d.decision} — ${team.teamId}`,
        title: "Phase 1 Results Published",
        htmlBody: `<p>Your team <b>${team.teamName}</b> (${team.teamId}) Phase 1 status: <b>${d.decision}</b>.</p>
          <p>${d.decision === "Selected" ? "Phase 2 Project Submission is now unlocked in your portal!" : (d.remarks || "Thank you for participating.")}</p>`,
      }).catch(() => { });
    }
  });

  if (publish) {
    db.settings.phase1ResultsPublished = true;
    db.settings.phase2Open = true;
  }
  addAudit(db, req.user, "PUBLISH_PHASE1_RESULTS", "phase_results", db.settings.edition, `Updated ${decisions.length} teams`);
  writeDb(db);
  res.json({ success: true, message: publish ? "Phase 1 results published & Phase 2 unlocked for selected teams!" : "Phase 1 decisions saved." });
});

// Publish Final Results & Generate Certificates
router.post("/admin/results/final", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const { results = [], publish = true } = req.body; // [{ teamId, rank, score, achievement, feedback, status }]

  results.forEach((r) => {
    const team = db.teams.find((t) => t.teamId === r.teamId);
    if (!team) return;
    let rec = db.finalResults.find((f) => f.teamId === r.teamId);
    if (!rec) {
      rec = { id: uid("fres"), teamId: r.teamId, teamName: team.teamName, createdAt: new Date().toISOString() };
      db.finalResults.unshift(rec);
    }
    Object.assign(rec, {
      rank: Number(r.rank) || null,
      score: Number(r.score) || 0,
      achievement: r.achievement || "Finalist",
      feedback: r.feedback || "",
      status: r.status || "Winner",
      published: Boolean(publish),
      publishedAt: publish ? new Date().toISOString() : null,
    });

    if (publish && db.settings.certificatesEnabled) {
      const existingCert = db.certificates.find((c) => c.teamId === r.teamId);
      if (!existingCert) {
        db.certificates.unshift({
          id: uid("cert"),
          certificateId: `MHT-CERT-${new Date().getFullYear()}-${String(db.certificates.length + 101)}`,
          teamId: team.teamId,
          teamName: team.teamName,
          collegeName: team.collegeName,
          achievement: rec.achievement,
          rank: rec.rank,
          issuedAt: new Date().toISOString(),
        });
      }
      notifyTeamMembers(db, r.teamId, {
        title: "🏆 Final Hackathon Results & Certificate Ready",
        message: `Your team achieved "${rec.achievement}"! Download your official certificate now.`,
        type: "success",
      });
    }
  });

  if (publish) db.settings.finalResultsPublished = true;
  addAudit(db, req.user, "PUBLISH_FINAL_RESULTS", "final_results", db.settings.edition, `Published ${results.length} results`);
  writeDb(db);
  res.json({ success: true, message: "Final results & certificates published!" });
});

// Publish Announcement
router.post("/admin/announcements", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const { title, message, priority = "normal" } = req.body;
  if (!title || !message) return res.status(400).json({ success: false, message: "Title and message required." });
  const ann = {
    id: uid("ann"),
    edition: db.settings.edition,
    title,
    message,
    priority,
    published: true,
    createdAt: new Date().toISOString(),
  };
  db.announcements.unshift(ann);
  addAudit(db, req.user, "PUBLISH_ANNOUNCEMENT", "announcement", ann.id, title);
  writeDb(db);
  res.status(201).json({ success: true, data: ann });
});

// Assign Mentor to Team
router.post("/admin/mentor-assign", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const { teamId, mentorId, mentorName, mentorEmail } = req.body;
  const team = db.teams.find((t) => t.teamId === teamId);
  if (!team) return res.status(404).json({ success: false, message: "Team not found." });

  db.mentorAssignments = db.mentorAssignments.filter((m) => m.teamId !== teamId);
  const assign = {
    id: uid("ma"),
    teamId,
    mentorId: mentorId || "",
    mentorName: mentorName || mentorEmail,
    mentorEmail: (mentorEmail || "").toLowerCase(),
    assignedAt: new Date().toISOString(),
  };
  db.mentorAssignments.unshift(assign);
  team.mentor = { ...team.mentor, name: assign.mentorName, email: assign.mentorEmail };
  notifyTeamMembers(db, teamId, {
    title: "Mentor Assigned",
    message: `${assign.mentorName} has been assigned as your team mentor.`,
    type: "info",
  });
  addAudit(db, req.user, "ASSIGN_MENTOR", "team", teamId, assign.mentorName);
  writeDb(db);
  res.json({ success: true, data: assign });
});

// Mark Student Notifications as Read
router.post("/notifications/read", protect, (req, res) => {
  const db = readDb();
  const userId = String(req.user.id || req.user._id || "");
  const email = String(req.user.email || "").toLowerCase();
  const myTeamIds = new Set(
    db.teamMembers
      .filter((m) => m.status === "Accepted" && (String(m.userId) === userId || m.email === email))
      .map((m) => m.teamId)
  );
  let updated = 0;
  db.notifications.forEach((n) => {
    if (
      !n.read &&
      (String(n.userId) === userId || n.email === email || (n.teamId && myTeamIds.has(n.teamId)))
    ) {
      n.read = true;
      updated += 1;
    }
  });
  if (updated > 0) writeDb(db);
  res.json({ success: true, updated });
});

// Assign Evaluator to Submission / Team
router.post("/admin/evaluator-assign", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const { teamId, submissionId, phase = "phase1", evaluatorId = "", evaluatorName = "", evaluatorEmail } = req.body;
  if (!teamId || !evaluatorEmail) {
    return res.status(400).json({ success: false, message: "Team ID and Evaluator Email are required." });
  }
  const team = db.teams.find((t) => t.teamId === teamId);
  if (!team) return res.status(404).json({ success: false, message: "Team not found." });

  const cleanEmail = String(evaluatorEmail).trim().toLowerCase();
  db.evaluatorAssignments = db.evaluatorAssignments.filter(
    (a) => !(a.teamId === teamId && a.phase === phase && a.evaluatorEmail === cleanEmail)
  );
  const assign = {
    id: uid("eva"),
    teamId,
    submissionId: submissionId || "",
    phase,
    evaluatorId,
    evaluatorName: evaluatorName || cleanEmail,
    evaluatorEmail: cleanEmail,
    assignedAt: new Date().toISOString(),
  };
  db.evaluatorAssignments.unshift(assign);

  const targetSubList = phase === "phase2" ? db.phase2Submissions : db.phase1Submissions;
  const targetSub = targetSubList.find(
    (s) => (submissionId && s.submissionId === submissionId) || s.teamId === teamId
  );
  if (targetSub) {
    targetSub.evaluatorEmail = cleanEmail;
    targetSub.evaluatorName = evaluatorName || cleanEmail;
  }

  addAudit(db, req.user, "ASSIGN_EVALUATOR", "team", teamId, `${assign.evaluatorName} (${phase})`);
  writeDb(db);
  res.json({ success: true, data: assign });
});

// Export Hackathon Report CSV (Admin)
router.get("/admin/export", protect, requireHackathonAdmin, (req, res) => {
  const db = readDb();
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const headers = ["Team ID", "Team Name", "College", "Leader", "Members", "Phase 1 ID", "Phase 1 Status", "Phase 1 Result", "Phase 2 ID", "Final Status", "Rank"];
  const rows = db.teams.map((t) => {
    const members = db.teamMembers.filter((m) => m.teamId === t.teamId && m.status === "Accepted").length;
    const p1 = db.phase1Submissions.find((s) => s.teamId === t.teamId);
    const p2 = db.phase2Submissions.find((s) => s.teamId === t.teamId);
    const p1Res = db.phaseResults.find((r) => r.teamId === t.teamId);
    const fin = db.finalResults.find((r) => r.teamId === t.teamId);
    return [
      t.teamId,
      t.teamName,
      t.collegeName,
      t.leaderName,
      members,
      p1?.submissionId || "",
      p1?.status || "Not Submitted",
      p1Res?.decision || "Pending",
      p2?.submissionId || "",
      fin?.status || "Pending",
      fin?.rank || "",
    ].map(esc).join(",");
  });
  const csv = [headers.map(esc).join(","), ...rows].join("\n");
  res.json({ success: true, csv, filename: `maatram_hackforge_report_${new Date().toISOString().slice(0, 10)}.csv` });
});

module.exports = router;
