// frontend/src/pages/hackathon/HackathonAuthPage.jsx
import React, { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { ArrowLeft, LogIn, UserPlus, ShieldCheck, KeyRound } from "lucide-react";
import MaatramLogo from "../../components/common/MaatramLogo";
import { hackathonAPI } from "../../api/hackathonAPI";
import { useApp } from "../../context/AppContext";
import "./Hackathon.css";

export default function HackathonAuthPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialMode = params.get("mode") === "register" ? "register" : "login";
  const [mode, setMode] = useState(initialMode); // login | register | forgot
  const { setSessionUser, showToast } = useApp();

  // Brevo OTP Login State
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [otpStep, setOtpStep] = useState(false);
  const [loginOtp, setLoginOtp] = useState("");

  // Forgot / Reset Password State
  const [forgotEmail, setForgotEmail] = useState("");
  const [resetStep, setResetStep] = useState(false);
  const [resetOtp, setResetOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  // Registration State
  const [regForm, setRegForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    gender: "Male",
    college: "",
    registerNumber: "",
    department: "Computer Science & Engineering",
    yearOfStudy: "III Year",
    password: "",
    confirmPassword: "",
    termsAccepted: false,
  });
  const [busy, setBusy] = useState(false);

  const handleSendLoginOtp = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      const res = await hackathonAPI.sendLoginOtp({ email: loginForm.email, password: loginForm.password });
      showToast(res.message || "6-digit OTP sent to your email!");
      setOtpStep(true);
    } catch (err) {
      showToast(err.message || "Invalid email or password", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyLoginOtp = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      const res = await hackathonAPI.verifyLoginOtp({ email: loginForm.email, otp: loginOtp });
      if (res?.token && res?.user) {
        localStorage.setItem("token", res.token);
        localStorage.setItem("user", JSON.stringify(res.user));
        setSessionUser?.(res.user);
        showToast("Secure Brevo OTP Login successful!");
        navigate("/hackathon/portal");
      }
    } catch (err) {
      showToast(err.message || "Invalid or expired OTP", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleForgotSend = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      const res = await hackathonAPI.forgotPassword({ email: forgotEmail });
      showToast(res.message || "Password reset OTP sent!");
      setResetStep(true);
    } catch (err) {
      showToast(err.message || "Failed to send reset OTP", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      return showToast("Passwords do not match.", "error");
    }
    try {
      setBusy(true);
      const res = await hackathonAPI.resetPassword({ email: forgotEmail, otp: resetOtp, newPassword });
      showToast(res.message || "Password reset successful!");
      setMode("login");
      setResetStep(false);
      setResetOtp("");
      setNewPassword("");
      setConfirmNewPassword("");
      setOtpStep(false);
    } catch (err) {
      showToast(err.message || "Reset failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (regForm.password !== regForm.confirmPassword) {
      return showToast("Passwords do not match.", "error");
    }
    if (!regForm.termsAccepted) {
      return showToast("Please accept the Terms and Conditions.", "error");
    }
    try {
      setBusy(true);
      const res = await hackathonAPI.registerStudent(regForm);
      if (res?.token && res?.user) {
        localStorage.setItem("token", res.token);
        localStorage.setItem("user", JSON.stringify(res.user));
        setSessionUser?.(res.user);
        showToast(res.message || "Hackathon registration completed!");
        navigate("/hackathon/portal");
      }
    } catch (err) {
      showToast(err.message || "Registration failed", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: "#F8FAFC", display: "flex", flexDirection: "column" }}>
      <header className="mh-pub-nav">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <MaatramLogo size="sm" showTagline={false} />
          <div>
            <div style={{ fontWeight: 800, fontSize: 15 }}>MAATRAM HACKFORGE 2026–27</div>
            <div style={{ fontSize: 11, color: "#B45309", fontWeight: 700 }}>Brevo OTP Secured Portal Access</div>
          </div>
        </div>
        <Link to="/hackathon" className="mh-btn mh-btn-ghost">
          <ArrowLeft size={14} /> Back to Hackathon Home
        </Link>
      </header>

      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <div className="mh-card" style={{ maxWidth: mode === "register" ? 720 : 460, width: "100%" }}>
          <div className="mh-subtabs" style={{ marginBottom: 20 }}>
            <button type="button" className={`mh-subtab ${mode === "login" ? "active" : ""}`} style={{ flex: 1 }} onClick={() => { setMode("login"); setOtpStep(false); }}>
              <LogIn size={14} style={{ verticalAlign: "middle", marginRight: 5 }} /> OTP Login
            </button>
            <button type="button" className={`mh-subtab ${mode === "register" ? "active" : ""}`} style={{ flex: 1 }} onClick={() => setMode("register")}>
              <UserPlus size={14} style={{ verticalAlign: "middle", marginRight: 5 }} /> Register
            </button>
            <button type="button" className={`mh-subtab ${mode === "forgot" ? "active" : ""}`} style={{ flex: 1 }} onClick={() => { setMode("forgot"); setResetStep(false); }}>
              <KeyRound size={14} style={{ verticalAlign: "middle", marginRight: 5 }} /> Recovery
            </button>
          </div>

          {/* 1. SECURE LOGIN WITH BREVO OTP */}
          {mode === "login" && (
            !otpStep ? (
              <form onSubmit={handleSendLoginOtp} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div className="mh-field">
                  <label>Email Address *</label>
                  <input className="mh-input" type="email" required value={loginForm.email} onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} placeholder="student@college.edu" />
                </div>
                <div className="mh-field">
                  <label>Password *</label>
                  <input className="mh-input" type="password" required value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} placeholder="Enter password" />
                </div>
                <button type="submit" className="mh-btn mh-btn-primary" disabled={busy}>
                  <ShieldCheck size={15} /> {busy ? "Sending OTP via Brevo..." : "Send Login OTP (Brevo)"}
                </button>
                <div style={{ textAlign: "right" }}>
                  <button type="button" onClick={() => { setForgotEmail(loginForm.email); setMode("forgot"); }} style={{ background: "none", border: "none", color: "#B45309", fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>
                    Forgot Password? Reset via Brevo OTP →
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyLoginOtp} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ padding: 12, background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 8, fontSize: 13 }}>
                  We sent a 6-digit verification OTP to <b>{loginForm.email}</b> via Brevo.
                </div>
                <div className="mh-field">
                  <label>Enter 6-Digit Login OTP *</label>
                  <input className="mh-input" required maxLength={6} value={loginOtp} onChange={(e) => setLoginOtp(e.target.value)} placeholder="123456" style={{ fontSize: 18, fontWeight: 800, letterSpacing: 6, textAlign: "center" }} />
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" className="mh-btn mh-btn-ghost" onClick={() => setOtpStep(false)}>Back</button>
                  <button type="submit" className="mh-btn mh-btn-primary" style={{ flex: 1 }} disabled={busy}>
                    {busy ? "Verifying..." : "Verify OTP & Login"}
                  </button>
                </div>
              </form>
            )
          )}

          {/* 2. FORGOT PASSWORD / ACCOUNT RECOVERY VIA BREVO */}
          {mode === "forgot" && (
            !resetStep ? (
              <form onSubmit={handleForgotSend} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div className="mh-field">
                  <label>Registered Email Address *</label>
                  <input className="mh-input" type="email" required value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} placeholder="Enter your registered email" />
                </div>
                <button type="submit" className="mh-btn mh-btn-primary" disabled={busy}>
                  {busy ? "Sending Recovery OTP..." : "Send Password Reset OTP (Brevo)"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ padding: 12, background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 8, fontSize: 13 }}>
                  Enter the 6-digit recovery OTP sent to <b>{forgotEmail}</b> and your new password.
                </div>
                <div className="mh-field">
                  <label>6-Digit Recovery OTP *</label>
                  <input className="mh-input" required maxLength={6} value={resetOtp} onChange={(e) => setResetOtp(e.target.value)} placeholder="123456" />
                </div>
                <div className="mh-field">
                  <label>New Password *</label>
                  <input className="mh-input" type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                </div>
                <div className="mh-field">
                  <label>Confirm New Password *</label>
                  <input className="mh-input" type="password" required minLength={6} value={confirmNewPassword} onChange={(e) => setConfirmNewPassword(e.target.value)} />
                </div>
                <button type="submit" className="mh-btn mh-btn-primary" disabled={busy}>
                  {busy ? "Resetting Password..." : "Reset Password"}
                </button>
              </form>
            )
          )}

          {/* 3. HACKATHON REGISTRATION */}
          {mode === "register" && (
            <form onSubmit={handleRegister} className="mh-form-grid">
              <div className="mh-field">
                <label>Full Name *</label>
                <input className="mh-input" required value={regForm.fullName} onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })} />
              </div>
              <div className="mh-field">
                <label>Email Address *</label>
                <input className="mh-input" type="email" required value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} />
              </div>
              <div className="mh-field">
                <label>Mobile Number *</label>
                <input className="mh-input" required value={regForm.phone} onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })} />
              </div>
              <div className="mh-field">
                <label>Gender *</label>
                <select className="mh-select" value={regForm.gender} onChange={(e) => setRegForm({ ...regForm, gender: e.target.value })}>
                  <option>Male</option><option>Female</option><option>Other</option>
                </select>
              </div>
              <div className="mh-field">
                <label>College Name *</label>
                <input className="mh-input" required value={regForm.college} onChange={(e) => setRegForm({ ...regForm, college: e.target.value })} />
              </div>
              <div className="mh-field">
                <label>Register Number *</label>
                <input className="mh-input" required value={regForm.registerNumber} onChange={(e) => setRegForm({ ...regForm, registerNumber: e.target.value })} />
              </div>
              <div className="mh-field">
                <label>Department *</label>
                <input className="mh-input" required value={regForm.department} onChange={(e) => setRegForm({ ...regForm, department: e.target.value })} />
              </div>
              <div className="mh-field">
                <label>Year of Study *</label>
                <select className="mh-select" value={regForm.yearOfStudy} onChange={(e) => setRegForm({ ...regForm, yearOfStudy: e.target.value })}>
                  <option>I Year</option><option>II Year</option><option>III Year</option><option>IV Year</option>
                </select>
              </div>
              <div className="mh-field">
                <label>Password *</label>
                <input className="mh-input" type="password" required minLength={6} value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} />
              </div>
              <div className="mh-field">
                <label>Confirm Password *</label>
                <input className="mh-input" type="password" required minLength={6} value={regForm.confirmPassword} onChange={(e) => setRegForm({ ...regForm, confirmPassword: e.target.value })} />
              </div>
              <div className="mh-field full" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <input id="mh-terms" type="checkbox" checked={regForm.termsAccepted} onChange={(e) => setRegForm({ ...regForm, termsAccepted: e.target.checked })} />
                <label htmlFor="mh-terms" style={{ margin: 0, cursor: "pointer" }}>
                  I accept the Maatram HackForge 2026–27 Rules &amp; Terms and Conditions
                </label>
              </div>
              <div className="mh-field full">
                <button type="submit" className="mh-btn mh-btn-primary" disabled={busy}>
                  {busy ? "Registering..." : "Complete Hackathon Registration"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
