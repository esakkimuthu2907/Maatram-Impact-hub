import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  GraduationCap,
  UserRound,
  LockKeyhole,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  HeartHandshake,
  KeyRound,
  RotateCw,
  Check,
  X,
} from "lucide-react";

import { authAPI } from "../../api/authAPI";
import { hackathonAPI } from "../../api/hackathonAPI";
import transformationTree from "../../assets/background_img.jpg";
import MaatramLogo from "../../components/common/MaatramLogo";
import useFlipNavigate from "../../components/common/useFlipNavigate";
import { useApp } from "../../context/AppContext";
import "./LoginPage.css";

/* Forgot-password styles (kept in this file so no extra CSS file is needed) */
const FORGOT_PASSWORD_CSS = `
/* ===== Forgot password modal ===== */
:root {
  --fp-ink: #171717;
  --fp-yellow: #f5c518;
  --fp-yellow-deep: #e0b000;
  --fp-yellow-soft: #fff8db;
  --fp-amber: #b45309;
  --fp-slate: #64748b;
  --fp-line: #e2e8f0;
  --fp-bg: #ffffff;
  --fp-ok: #15803d;
  --fp-ok-soft: #ecfdf3;
  --fp-err: #b91c1c;
  --fp-err-soft: #fef2f2;
}

.fp-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(4px);
  animation: fp-fade 0.18s ease-out;
}

.fp-card {
  position: relative;
  width: 100%;
  max-width: 440px;
  max-height: calc(100vh - 32px);
  overflow-y: auto;
  background: var(--fp-bg);
  border-radius: 20px;
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);
  text-align: left;
  animation: fp-rise 0.22s ease-out;
}

/* ---------- Header ---------- */
.fp-header {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  padding: 24px 56px 20px 24px;
  background: var(--fp-yellow-soft);
  border-bottom: 1px solid #f3e6a8;
}

.fp-header-icon {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: var(--fp-yellow);
  color: var(--fp-ink);
}

.fp-header-icon.is-success {
  background: var(--fp-ok);
  color: #fff;
}

.fp-header h3 {
  margin: 2px 0 4px;
  font-size: 19px;
  line-height: 1.25;
  font-weight: 700;
  color: var(--fp-ink);
}

.fp-header p {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.5;
  color: #57534e;
}

.fp-close {
  position: absolute;
  top: 14px;
  right: 14px;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: #57534e;
  cursor: pointer;
  transition: background 0.15s;
}

.fp-close:hover {
  background: rgba(0, 0, 0, 0.06);
}

/* ---------- Stepper ---------- */
.fp-stepper {
  display: flex;
  align-items: flex-start;
  padding: 20px 24px 4px;
}

.fp-step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  width: 76px;
}

.fp-step-dot {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2px solid var(--fp-line);
  background: #fff;
  color: var(--fp-slate);
  font-size: 12.5px;
  font-weight: 700;
  transition: all 0.2s;
}

.fp-step.is-active .fp-step-dot {
  border-color: var(--fp-yellow);
  background: var(--fp-yellow);
  color: var(--fp-ink);
  box-shadow: 0 0 0 4px rgba(245, 197, 24, 0.25);
}

.fp-step.is-done .fp-step-dot {
  border-color: var(--fp-ok);
  background: var(--fp-ok);
  color: #fff;
}

.fp-step-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--fp-slate);
  white-space: nowrap;
}

.fp-step.is-active .fp-step-label,
.fp-step.is-done .fp-step-label {
  color: var(--fp-ink);
}

.fp-step-line {
  flex: 1 1 auto;
  height: 2px;
  margin-top: 13px;
  border-radius: 2px;
  background: var(--fp-line);
  transition: background 0.25s;
}

.fp-step-line.is-done {
  background: var(--fp-ok);
}

/* ---------- Body ---------- */
.fp-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px 24px 24px;
}

.fp-alert {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.45;
}

.fp-alert svg {
  flex: 0 0 auto;
  margin-top: 1px;
}

.fp-alert.is-error {
  background: var(--fp-err-soft);
  color: var(--fp-err);
  border: 1px solid #fecaca;
}

.fp-alert.is-success {
  background: var(--fp-ok-soft);
  color: var(--fp-ok);
  border: 1px solid #bbf7d0;
}

.fp-field label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--fp-ink);
}

.fp-input {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 12px;
  height: 46px;
  border: 1.5px solid var(--fp-line);
  border-radius: 12px;
  background: #fff;
  color: var(--fp-slate);
  transition: border-color 0.15s, box-shadow 0.15s;
}

.fp-input:focus-within {
  border-color: var(--fp-yellow-deep);
  box-shadow: 0 0 0 4px rgba(245, 197, 24, 0.22);
}

.fp-input input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 14.5px;
  color: var(--fp-ink);
}

.fp-eye {
  display: grid;
  place-items: center;
  border: none;
  background: transparent;
  color: var(--fp-slate);
  cursor: pointer;
  padding: 4px;
  border-radius: 8px;
}

.fp-eye:hover {
  color: var(--fp-ink);
}

.fp-hint {
  margin: 0;
  font-size: 12.5px;
  color: var(--fp-slate);
}

/* ---------- OTP boxes ---------- */
.fp-otp {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
}

.fp-otp input {
  width: 100%;
  height: 54px;
  border: 1.5px solid var(--fp-line);
  border-radius: 12px;
  text-align: center;
  font-size: 22px;
  font-weight: 700;
  color: var(--fp-ink);
  background: #fff;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s, background 0.15s;
}

.fp-otp input:focus {
  border-color: var(--fp-yellow-deep);
  box-shadow: 0 0 0 4px rgba(245, 197, 24, 0.22);
}

.fp-otp input.is-filled {
  background: var(--fp-yellow-soft);
  border-color: var(--fp-yellow);
}

.fp-resend {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  color: var(--fp-slate);
}

.fp-link-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: none;
  background: transparent;
  padding: 0;
  font-size: 13px;
  font-weight: 700;
  color: var(--fp-amber);
  cursor: pointer;
}

.fp-link-btn:disabled {
  color: var(--fp-slate);
  cursor: not-allowed;
  font-weight: 500;
}

/* ---------- Password strength + checklist ---------- */
.fp-strength {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  margin-top: 8px;
}

.fp-strength span {
  height: 5px;
  border-radius: 4px;
  background: var(--fp-line);
  transition: background 0.2s;
}

.fp-strength[data-level="1"] span:nth-child(-n + 1) { background: #ef4444; }
.fp-strength[data-level="2"] span:nth-child(-n + 2) { background: #f59e0b; }
.fp-strength[data-level="3"] span:nth-child(-n + 3) { background: #84cc16; }
.fp-strength[data-level="4"] span:nth-child(-n + 4) { background: var(--fp-ok); }

.fp-strength-text {
  margin: 6px 0 0;
  font-size: 12.5px;
  color: var(--fp-slate);
}

.fp-checks {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 12px 14px;
  list-style: none;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid var(--fp-line);
}

.fp-checks li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--fp-slate);
}

.fp-checks li.is-met {
  color: var(--fp-ok);
}

/* ---------- Success ---------- */
.fp-success {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 6px 0 2px;
  text-align: center;
}

.fp-success-badge {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--fp-ok-soft);
  color: var(--fp-ok);
  animation: fp-pop 0.35s cubic-bezier(0.2, 1.4, 0.4, 1);
}

.fp-success h4 {
  margin: 0;
  font-size: 17px;
  color: var(--fp-ink);
}

.fp-success p {
  margin: 0;
  max-width: 320px;
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--fp-slate);
}

.fp-success strong {
  color: var(--fp-ink);
  word-break: break-all;
}

/* ---------- Actions ---------- */
.fp-actions {
  display: flex;
  gap: 10px;
  margin-top: 4px;
}

.fp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 46px;
  padding: 0 18px;
  border: none;
  border-radius: 12px;
  font-size: 14.5px;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.1s, background 0.15s, opacity 0.15s;
}

.fp-btn:active:not(:disabled) {
  transform: translateY(1px);
}

.fp-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.fp-btn-primary {
  flex: 1;
  background: var(--fp-yellow);
  color: var(--fp-ink);
}

.fp-btn-primary:hover:not(:disabled) {
  background: var(--fp-yellow-deep);
}

.fp-btn-ghost {
  background: #f1f5f9;
  color: var(--fp-ink);
}

.fp-btn-ghost:hover:not(:disabled) {
  background: #e2e8f0;
}

.fp-spin {
  animation: fp-rotate 0.9s linear infinite;
}

.fp-close:focus-visible,
.fp-btn:focus-visible,
.fp-link-btn:focus-visible,
.fp-eye:focus-visible {
  outline: 3px solid rgba(245, 197, 24, 0.7);
  outline-offset: 2px;
}

/* ---------- Motion ---------- */
@keyframes fp-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes fp-rise { from { opacity: 0; transform: translateY(12px) scale(0.98); } to { opacity: 1; transform: none; } }
@keyframes fp-pop { from { transform: scale(0.5); opacity: 0; } to { transform: scale(1); opacity: 1; } }
@keyframes fp-rotate { to { transform: rotate(360deg); } }

@media (prefers-reduced-motion: reduce) {
  .fp-backdrop, .fp-card, .fp-success-badge, .fp-spin { animation: none; }
}

/* ---------- Mobile ---------- */
@media (max-width: 480px) {
  .fp-header { padding: 20px 52px 16px 18px; }
  .fp-stepper { padding: 16px 14px 0; }
  .fp-body { padding: 16px 18px 20px; }
  .fp-step { width: 64px; }
  .fp-otp { gap: 6px; }
  .fp-otp input { height: 48px; font-size: 20px; }
}

`;

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;
const MIN_PASSWORD_LENGTH = 6;

function maskIdentifier(value) {
  const v = (value || "").trim();
  if (!v.includes("@")) return v;
  const [name, domain] = v.split("@");
  const visible = name.slice(0, 2);
  return `${visible}${"*".repeat(Math.max(name.length - 2, 2))}@${domain}`;
}

function getPasswordStrength(pw) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (!pw) return { level: 0, label: "" };
  const level = Math.max(score, 1);
  const labels = ["", "Weak", "Fair", "Good", "Strong"];
  return { level, label: labels[level] };
}

/* ------------------------------------------------------------------ */
/*  Forgot password modal (3 steps + success)                          */
/*  1. Verify account  2. Enter code  3. New password                  */
/* ------------------------------------------------------------------ */

const STEP_META = {
  1: {
    title: "Forgot your password?",
    text: "Enter the email or ID linked to your account and we will send you a 6-digit code.",
  },
  2: {
    title: "Check your email",
    text: "Enter the 6-digit code we sent you. It expires soon, so use it right away.",
  },
  3: {
    title: "Create a new password",
    text: "Choose a password you have not used here before.",
  },
  4: {
    title: "Password updated",
    text: "Your account is ready to use.",
  },
};

function ForgotPasswordModal({ initialEmail, onClose, onDone }) {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState(initialEmail || "");
  const [sentTo, setSentTo] = useState("");
  const [otp, setOtp] = useState(Array(OTP_LENGTH).fill(""));
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [cooldown, setCooldown] = useState(0);
  const [finalEmail, setFinalEmail] = useState("");
  const [doneMessage, setDoneMessage] = useState("");

  const otpRefs = useRef([]);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const code = otp.join("");
  const strength = useMemo(() => getPasswordStrength(newPassword), [newPassword]);
  const lengthOk = newPassword.length >= MIN_PASSWORD_LENGTH;
  const matchOk = confirmPassword.length > 0 && newPassword === confirmPassword;

  // Close on Escape
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Resend countdown
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Focus the right field when the step changes
  useEffect(() => {
    const t = setTimeout(() => {
      if (step === 1) emailRef.current?.focus();
      if (step === 2) otpRefs.current[0]?.focus();
      if (step === 3) passwordRef.current?.focus();
    }, 60);
    return () => clearTimeout(t);
  }, [step]);

  function goTo(next) {
    setMsg({ type: "", text: "" });
    setStep(next);
  }

  /* ---- Step 1: send code (also used by "Resend") ---- */
  async function sendCode(e, isResend = false) {
    if (e) e.preventDefault();
    setMsg({ type: "", text: "" });

    const clean = email.trim();
    if (!clean) {
      setMsg({ type: "error", text: "Enter your registered email or ID." });
      return;
    }

    try {
      setBusy(true);
      const res = await hackathonAPI.forgotPassword({ email: clean });
      // Prefer the address the server really sent to, if it tells us
      setSentTo(res?.email || maskIdentifier(clean));
      setCooldown(RESEND_SECONDS);
      setOtp(Array(OTP_LENGTH).fill(""));
      setMsg({
        type: "success",
        text: isResend ? "A new code is on its way." : res?.message || "Code sent.",
      });
      setStep(2);
    } catch (err) {
      setMsg({
        type: "error",
        text: err?.message || "We could not send the code. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  /* ---- Step 2: OTP input handling ---- */
  function handleOtpChange(index, value) {
    const digit = value.replace(/\D/g, "").slice(-1);
    setOtp((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });
    setMsg({ type: "", text: "" });
    if (digit && index < OTP_LENGTH - 1) otpRefs.current[index + 1]?.focus();
  }

  function handleOtpKeyDown(index, e) {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
    if (e.key === "ArrowLeft" && index > 0) otpRefs.current[index - 1]?.focus();
    if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpPaste(e) {
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH);
    if (!pasted) return;
    e.preventDefault();
    const next = Array(OTP_LENGTH).fill("");
    pasted.split("").forEach((d, i) => {
      next[i] = d;
    });
    setOtp(next);
    otpRefs.current[Math.min(pasted.length, OTP_LENGTH - 1)]?.focus();
  }

  function continueFromOtp(e) {
    e.preventDefault();
    if (code.length < OTP_LENGTH) {
      setMsg({ type: "error", text: `Enter all ${OTP_LENGTH} digits of the code.` });
      return;
    }
    goTo(3);
  }

  /* ---- Step 3: save new password ---- */
  async function savePassword(e) {
    e.preventDefault();
    setMsg({ type: "", text: "" });

    if (!lengthOk) {
      setMsg({
        type: "error",
        text: `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`,
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMsg({ type: "error", text: "The two passwords do not match." });
      return;
    }

    try {
      setBusy(true);
      const res = await hackathonAPI.resetPassword({
        email: email.trim(),
        otp: code,
        newPassword,
      });
      setFinalEmail(res?.email || email.trim());
      setDoneMessage(
        res?.message || "Password updated. Sign in with your new password."
      );
      setNewPassword("");
      setConfirmPassword("");
      setStep(4);
    } catch (err) {
      const text = err?.message || "We could not update your password.";
      // Wrong / expired code: send the person back to fix it
      if (/otp|code|expired|invalid/i.test(text)) {
        setOtp(Array(OTP_LENGTH).fill(""));
        setMsg({
          type: "error",
          text: `${text} Enter the code again, or request a new one.`,
        });
        setStep(2);
      } else {
        setMsg({ type: "error", text });
      }
    } finally {
      setBusy(false);
    }
  }

  const stepperSteps = [
    { n: 1, label: "Verify" },
    { n: 2, label: "Code" },
    { n: 3, label: "Password" },
  ];

  return (
    <div className="fp-backdrop">
      <style>{FORGOT_PASSWORD_CSS}</style>
      <div
        className="fp-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fp-title"
      >
        <button
          type="button"
          className="fp-close"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={18} />
        </button>

        <div className="fp-header">
          <div className={`fp-header-icon ${step === 4 ? "is-success" : ""}`}>
            {step === 4 ? <Check size={24} /> : <KeyRound size={22} />}
          </div>
          <div>
            <h3 id="fp-title">{STEP_META[step].title}</h3>
            <p>{STEP_META[step].text}</p>
          </div>
        </div>

        {step < 4 && (
          <div className="fp-stepper" aria-label="Progress">
            {stepperSteps.map((s, i) => {
              const state =
                step > s.n ? "is-done" : step === s.n ? "is-active" : "";
              return (
                <React.Fragment key={s.n}>
                  <div
                    className={`fp-step ${state}`}
                    aria-current={step === s.n ? "step" : undefined}
                  >
                    <span className="fp-step-dot">
                      {step > s.n ? <Check size={14} /> : s.n}
                    </span>
                    <span className="fp-step-label">{s.label}</span>
                  </div>
                  {i < stepperSteps.length - 1 && (
                    <span
                      className={`fp-step-line ${step > s.n ? "is-done" : ""}`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        )}

        <div className="fp-body">
          {msg.text && (
            <div
              className={`fp-alert ${msg.type === "error" ? "is-error" : "is-success"
                }`}
              role={msg.type === "error" ? "alert" : "status"}
            >
              {msg.type === "error" ? (
                <AlertCircle size={16} />
              ) : (
                <CheckCircle2 size={16} />
              )}
              <span>{msg.text}</span>
            </div>
          )}

          {/* ---------- STEP 1 ---------- */}
          {step === 1 && (
            <form onSubmit={sendCode} className="fp-body" style={{ padding: 0 }}>
              <div className="fp-field">
                <label htmlFor="fp-email">Email or ID</label>
                <div className="fp-input">
                  <Mail size={18} aria-hidden="true" />
                  <input
                    id="fp-email"
                    ref={emailRef}
                    type="text"
                    required
                    placeholder="student@email.com or MAA001"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setMsg({ type: "", text: "" });
                    }}
                    autoComplete="username"
                  />
                </div>
              </div>

              <div className="fp-actions">
                <button
                  type="button"
                  className="fp-btn fp-btn-ghost"
                  onClick={onClose}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="fp-btn fp-btn-primary"
                  disabled={busy}
                >
                  {busy ? (
                    <>
                      <LoaderCircle size={18} className="fp-spin" />
                      Sending code...
                    </>
                  ) : (
                    <>
                      Send code
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* ---------- STEP 2 ---------- */}
          {step === 2 && (
            <form
              onSubmit={continueFromOtp}
              className="fp-body"
              style={{ padding: 0 }}
            >
              <p className="fp-hint">
                Code sent to <strong>{sentTo || maskIdentifier(email)}</strong>
              </p>

              <div
                className="fp-otp"
                onPaste={handleOtpPaste}
                role="group"
                aria-label="6-digit code"
              >
                {otp.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => (otpRefs.current[i] = el)}
                    type="text"
                    inputMode="numeric"
                    autoComplete={i === 0 ? "one-time-code" : "off"}
                    maxLength={1}
                    value={digit}
                    className={digit ? "is-filled" : ""}
                    onChange={(e) => handleOtpChange(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
                    onFocus={(e) => e.target.select()}
                    aria-label={`Digit ${i + 1}`}
                  />
                ))}
              </div>

              <div className="fp-resend">
                <span>Did not get it?</span>
                <button
                  type="button"
                  className="fp-link-btn"
                  disabled={cooldown > 0 || busy}
                  onClick={() => sendCode(null, true)}
                >
                  <RotateCw size={14} />
                  {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
                </button>
              </div>

              <div className="fp-actions">
                <button
                  type="button"
                  className="fp-btn fp-btn-ghost"
                  onClick={() => goTo(1)}
                >
                  <ArrowLeft size={18} />
                  Back
                </button>
                <button
                  type="submit"
                  className="fp-btn fp-btn-primary"
                  disabled={code.length < OTP_LENGTH}
                >
                  Continue
                  <ArrowRight size={18} />
                </button>
              </div>
            </form>
          )}

          {/* ---------- STEP 3 ---------- */}
          {step === 3 && (
            <form
              onSubmit={savePassword}
              className="fp-body"
              style={{ padding: 0 }}
            >
              <div className="fp-field">
                <label htmlFor="fp-new-password">New password</label>
                <div className="fp-input">
                  <LockKeyhole size={18} aria-hidden="true" />
                  <input
                    id="fp-new-password"
                    ref={passwordRef}
                    type={showPw ? "text" : "password"}
                    required
                    minLength={MIN_PASSWORD_LENGTH}
                    placeholder="Enter a new password"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setMsg({ type: "", text: "" });
                    }}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="fp-eye"
                    onClick={() => setShowPw((s) => !s)}
                    aria-label={showPw ? "Hide password" : "Show password"}
                  >
                    {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>

                <div className="fp-strength" data-level={strength.level}>
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                {strength.label && (
                  <p className="fp-strength-text">
                    Password strength: {strength.label}
                  </p>
                )}
              </div>

              <div className="fp-field">
                <label htmlFor="fp-confirm-password">Confirm new password</label>
                <div className="fp-input">
                  <LockKeyhole size={18} aria-hidden="true" />
                  <input
                    id="fp-confirm-password"
                    type={showPw ? "text" : "password"}
                    required
                    minLength={MIN_PASSWORD_LENGTH}
                    placeholder="Re-enter your new password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setMsg({ type: "", text: "" });
                    }}
                    autoComplete="new-password"
                  />
                </div>
              </div>

              <ul className="fp-checks" aria-label="Password requirements">
                <li className={lengthOk ? "is-met" : ""}>
                  <Check size={14} />
                  At least {MIN_PASSWORD_LENGTH} characters
                </li>
                <li className={matchOk ? "is-met" : ""}>
                  <Check size={14} />
                  Both passwords match
                </li>
              </ul>

              <div className="fp-actions">
                <button
                  type="button"
                  className="fp-btn fp-btn-ghost"
                  onClick={() => goTo(2)}
                  disabled={busy}
                >
                  <ArrowLeft size={18} />
                  Back
                </button>
                <button
                  type="submit"
                  className="fp-btn fp-btn-primary"
                  disabled={busy || !lengthOk || !matchOk}
                >
                  {busy ? (
                    <>
                      <LoaderCircle size={18} className="fp-spin" />
                      Updating...
                    </>
                  ) : (
                    "Update password"
                  )}
                </button>
              </div>
            </form>
          )}

          {/* ---------- STEP 4: SUCCESS ---------- */}
          {step === 4 && (
            <div className="fp-success">
              <span className="fp-success-badge">
                <CheckCircle2 size={34} />
              </span>
              <h4>You can sign in now</h4>
              <p>
                Use <strong>{finalEmail}</strong> and your new password. No code
                is needed to sign in.
              </p>
              <div className="fp-actions" style={{ width: "100%" }}>
                <button
                  type="button"
                  className="fp-btn fp-btn-primary"
                  onClick={() =>
                    onDone({ email: finalEmail, message: doneMessage })
                  }
                  autoFocus
                >
                  Continue to sign in
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Login page                                                         */
/* ------------------------------------------------------------------ */

// The offline admin shortcut is for local development only.
const IS_LOCAL_DEV =
  typeof window !== "undefined" &&
  ["localhost", "127.0.0.1"].includes(window.location.hostname);

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login: setAuthUser } = useApp();
  const { flipTo, flipClass } = useFlipNavigate();

  const [role, setRole] = useState(
    location.state?.loginType === "admin" ? "admin" : "student"
  );
  const [loginMethod, setLoginMethod] = useState("email");
  const [identifier, setIdentifier] = useState(
    location.state?.applicationId || location.state?.studentId || ""
  );
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(location.state?.message || "");
  const [forgotModal, setForgotModal] = useState(false);

  const passwordInputRef = useRef(null);

  function clearMessages() {
    setError("");
    setSuccess("");
  }

  function switchRole(nextRole) {
    setRole(nextRole);
    setLoginMethod("email");
    setIdentifier("");
    setPassword("");
    clearMessages();
  }

  // Called when the reset flow finishes: prepare a normal email + password login
  function handleResetDone({ email, message }) {
    setForgotModal(false);
    setLoginMethod(email.includes("@") ? "email" : "id");
    setIdentifier(email);
    setPassword("");
    setError("");
    setSuccess(message || "Password updated. Sign in with your new password.");
    setTimeout(() => passwordInputRef.current?.focus(), 150);
  }

  async function handleLogin(event) {
    event.preventDefault();
    clearMessages();

    const cleanIdentifier = identifier.trim();

    if (!cleanIdentifier || !password) {
      setError("Please enter your email/ID and password.");
      return;
    }

    setLoading(true);

    // Local development shortcut, used ONLY when the backend is unreachable.
    // It is never used for wrong passwords or other server errors.
    const attemptFallbackLogin = () => {
      const idLower = cleanIdentifier.toLowerCase();
      const isAdminLogin =
        role === "admin" || idLower.includes("admin") || idLower === "adm001";

      if (isAdminLogin) {
        const adminUser = {
          id: "user_admin_001",
          _id: "user_admin_001",
          applicationId: "ADM001",
          fullName: "Maatram Administrator",
          name: "Maatram Administrator",
          email: cleanIdentifier.includes("@")
            ? cleanIdentifier
            : "admin@maatram.org",
          role: "admin",
          status: "active",
          token: "local-admin-token-" + Date.now(),
        };
        setAuthUser(adminUser, adminUser.token);
        navigate("/admin/events", { replace: true });
        return true;
      }

      return false;
    };

    try {
      // Race login with a timeout so the user never gets stuck waiting
      const loginPromise = authAPI.login(cleanIdentifier, password, role);
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("NETWORK_TIMEOUT")), 8000)
      );

      const result = await Promise.race([loginPromise, timeoutPromise]);
      const userData = result.data;

      setAuthUser(userData, userData.token);

      if (userData.role === "admin") {
        navigate("/admin/events", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      const isNetworkFailure =
        err?.message === "NETWORK_TIMEOUT" ||
        err?.message === "Network Error" ||
        err?.code === "ERR_NETWORK";

      if (IS_LOCAL_DEV && isNetworkFailure && attemptFallbackLogin()) {
        return;
      }

      if (err?.isPendingApproval) {
        setError(
          "Your account is pending administrator approval. You will be notified once approved."
        );
      } else if (err?.message === "NETWORK_TIMEOUT") {
        setError("The server is taking too long to respond. Please try again.");
      } else {
        setError(
          err?.message || "Unable to sign in. Please verify your credentials."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flip-scene">
      <main className={`login-page ${flipClass}`}>
        <section className="login-container">
          {/* LEFT PANEL - FULL COVER IMAGE */}
          <aside className="login-left">
            <img
              src={transformationTree}
              alt="Maatram Foundation"
              className="login-sidebar-image"
            />
          </aside>

          {/* RIGHT PANEL - LOGIN FORM */}
          <section className="login-right">
            {/* Only this wrapper scrolls; the left image stays fixed.
                The Opportunities button lives inside it, so it scrolls with the form. */}
            <div className="login-scroll">
              <Link to="/volunteering" className="login-top-link">
                <HeartHandshake size={16} aria-hidden="true" />
                Opportunities
                <ArrowRight size={15} aria-hidden="true" />
              </Link>

              <div className="login-content">
                <div className="login-brand-header">
                  <MaatramLogo size="md" showTagline={true} />
                </div>

                <header className="login-heading">
                  <h1>
                    Welcome to <span>Maatram</span>
                  </h1>
                  <p>Sign in to continue your journey of student social impact.</p>
                </header>

                {/* ROLE SELECTION */}
                <div className="role-switch" aria-label="Select account type">
                  <button
                    type="button"
                    className={`role-btn ${role === "student" ? "active" : ""}`}
                    onClick={() => switchRole("student")}
                    aria-pressed={role === "student"}
                  >
                    <GraduationCap size={18} />
                    Student
                  </button>

                  <button
                    type="button"
                    className={`role-btn ${role === "alumni" ? "active" : ""}`}
                    onClick={() => switchRole("alumni")}
                    aria-pressed={role === "alumni"}
                  >
                    <UserRound size={18} />
                    Alumni
                  </button>

                  <button
                    type="button"
                    className={`role-btn ${role === "admin" ? "active" : ""}`}
                    onClick={() => switchRole("admin")}
                    aria-pressed={role === "admin"}
                  >
                    <ShieldCheck size={18} />
                    Admin
                  </button>
                </div>

                {/* LOGIN FORM */}
                <form onSubmit={handleLogin}>
                  {/* LOGIN METHOD */}
                  <div className="login-methods">
                    <label>
                      <input
                        type="radio"
                        name="loginMethod"
                        value="id"
                        checked={loginMethod === "id"}
                        onChange={() => {
                          setLoginMethod("id");
                          setIdentifier("");
                          clearMessages();
                        }}
                      />
                      {role === "admin"
                        ? "Admin ID (ADMIN001)"
                        : "Application ID (MAA001)"}
                    </label>

                    <label>
                      <input
                        type="radio"
                        name="loginMethod"
                        value="email"
                        checked={loginMethod === "email"}
                        onChange={() => {
                          setLoginMethod("email");
                          setIdentifier("");
                          clearMessages();
                        }}
                      />
                      Email address
                    </label>
                  </div>

                  {/* EMAIL / APPLICATION ID */}
                  <div>
                    <label className="field-title" htmlFor="login-identifier">
                      {loginMethod === "email"
                        ? "Email Address"
                        : role === "admin"
                          ? "Admin ID"
                          : "Application ID"}
                    </label>

                    <div className="input-box">
                      {loginMethod === "email" ? (
                        <Mail size={18} aria-hidden="true" />
                      ) : (
                        <UserRound size={18} aria-hidden="true" />
                      )}

                      <input
                        id="login-identifier"
                        type={loginMethod === "email" ? "email" : "text"}
                        placeholder={
                          loginMethod === "email"
                            ? role === "admin"
                              ? "admin@gmail.com"
                              : "student@email.com"
                            : role === "admin"
                              ? "ADMIN001"
                              : "e.g. MAA001"
                        }
                        value={identifier}
                        onChange={(event) => {
                          setIdentifier(event.target.value);
                          clearMessages();
                        }}
                        autoComplete="username"
                        required
                      />
                    </div>
                  </div>

                  {/* PASSWORD */}
                  <div>
                    <label className="field-title" htmlFor="login-password">
                      Password
                    </label>

                    <div className="input-box">
                      <LockKeyhole size={18} aria-hidden="true" />

                      <input
                        id="login-password"
                        ref={passwordInputRef}
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter your password"
                        value={password}
                        onChange={(event) => {
                          setPassword(event.target.value);
                          clearMessages();
                        }}
                        autoComplete="current-password"
                        required
                      />

                      <button
                        className="eye-btn"
                        type="button"
                        onClick={() => setShowPassword((current) => !current)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  {/* REMEMBER ME / FORGOT PASSWORD */}
                  <div className="login-options-row">
                    <label className="remember-checkbox">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(event) => setRememberMe(event.target.checked)}
                      />
                      <span>Remember me</span>
                    </label>

                    <button
                      className="forgot-link"
                      type="button"
                      onClick={() => setForgotModal(true)}
                    >
                      Forgot password?
                    </button>
                  </div>

                  {error && (
                    <div className="error-message" role="alert">
                      {error}
                    </div>
                  )}

                  {success && (
                    <div className="success-message" role="status">
                      <CheckCircle2
                        size={18}
                        style={{ flexShrink: 0, marginTop: 1 }}
                      />
                      <span>{success}</span>
                    </div>
                  )}

                  <button className="login-submit" type="submit" disabled={loading}>
                    {loading ? (
                      <>
                        <LoaderCircle className="login-spinner" size={18} />
                        Signing in...
                      </>
                    ) : (
                      <>
                        Sign in to Impact Hub
                        <ArrowRight size={18} />
                      </>
                    )}
                  </button>
                </form>

                {/* REGISTER LINK (flip transition) */}
                <p className="signup-text">
                  New to Maatram?{" "}
                  <Link
                    to="/register"
                    onClick={(e) => {
                      e.preventDefault();
                      flipTo("/register", "forward");
                    }}
                  >
                    Create student account
                  </Link>
                </p>

                <p className="copyright">
                  © {new Date().getFullYear()} Maatram Foundation. All rights
                  reserved.
                </p>
              </div>
            </div>
          </section>
        </section>

        {/* FORGOT PASSWORD MODAL */}
        {forgotModal && (
          <ForgotPasswordModal
            initialEmail={identifier.trim()}
            onClose={() => setForgotModal(false)}
            onDone={handleResetDone}
          />
        )}
      </main>
    </div>
  );
}