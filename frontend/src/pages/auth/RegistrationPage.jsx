import React, { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Copy, Check, Eye, EyeOff, Sparkles, GraduationCap, Zap, ChevronDown } from "lucide-react";

import authService from "../../services/authService";
import { hackathonAPI } from "../../api/hackathonAPI";
import transformationTree from "../../assets/transformation_tree_white.png";
import MaatramLogo from "../../components/common/MaatramLogo";
import useFlipNavigate from "../../components/common/useFlipNavigate";
import "./RegistrationPage.css";

const colleges = [
  "AVS Engineering College",
  "Chennai Institute of Technology",
  "Dr. MGR Janaki College of Arts and Science for Women",
  "Dr. G. R. Damodaran College of Science",
  "Hindusthan Institute of Technology",
  "J.J. College of Engineering and Technology",
  "J.N.N Institute of Engineering",
  "Jeppiaar Arts and Science College",
  "Jeppiaar Engineering College",
  "Jeppiaar Institute of Technology",
  "Jeppiaar University",
  "K.S.R. College of Arts and Science for Women",
  "K.S.Rangasamy College of Technology",
  "Kalasalingam Academy of Research and Education",
  "Karpagam Arts and Science College",
  "Karpagam College of Engineering",
  "Karpagam Institute of Technology",
  "KCG College of Technology",
  "Knowledge Institute of Technology",
  "Kumaraguru College of Liberal Arts and Science",
  "Kumaraguru College of Technology",
  "M.A.M College of Engineering and Technology",
  "Madras School of Social Work",
  "Muthayammal College of Arts & Science",
  "Nandha College of Arts and Science",
  "Nandha Engineering College",
  "Omandurar Government Medical College",
  "Peri Institute of Technology",
  "Prince Shri Venkateshwara Padmavathy Engineering College",
  "PSNA College of Engineering and Technology",
  "Rajalakshmi Engineering College",
  "Rajalakshmi Institute of Technology",
  "Rathinam College of Arts and Science",
  "Rathinam Engineering College",
  "Sathyabama Institute of Science and Technology",
  "Sona College of Technology",
  "Sri Krishna Arts and Science College",
  "Sri Krishna College of Engineering and Technology",
  "Sri Krishna College of Technology",
  "Sri Sairam Engineering College",
  "Sri Sairam Institute of Technology",
  "Sri Venkateswaraa College of Technology",
  "SRM Arts and Science",
  "SRM Easwari Engineering College",
  "SRM TRP Engineering College",
  "SRM Valliammai Engineering College",
  "St Joseph's College of Engineering",
  "St Joseph's Institute of Technology",
  "Stanley Medical College",
  "Thanjavur Medical College",
  "Velammal Engineering College",
  "Velammal Institute of Technology",
  "Vels University",
];

const departments = [
  "Accounting & Finance", "Actuarial Management", "Aeronautical", "Aerospace", "Agricultural",
  "AI & DS", "AI & ML", "Automobile", "Bank Management", "BBA", "BCA", "Bio Chemistry",
  "Biomedical Engineering", "Biotechnology", "Business Process Services", "Capital Markets", "CCE",
  "Chemical", "Chemistry", "Civil", "Clinical Nutrition & Dietetics", "Commerce",
  "Commerce Computer Application", "Computer Applications", "Computer Science",
  "Computer Science and Application", "Computer Technology", "Corporate Secretaryship", "CSBS",
  "CSD", "CSE", "CSE Integrated", "CSE (AI & DS)", "CSE (AI & ML)", "CSE (Cyber Security)",
  "CSE (IoT)", "Cyber Security", "Data Science", "ECE", "E-Commerce", "Economics", "EEE", "EICE",
  "EIE", "Electronics & VLSI", "Electronics (VLSI Design & Technology)", "English Literature",
  "Fashion Technology", "Financial Accounting", "Financial Analytics",
  "Financial Marketing Analytics", "Food Technology", "Forensic Science", "General", "Honours",
  "HR & OD", "HRM", "ICE", "Information System Management", "Information Technology",
  "International Business", "Management", "Mathematics", "Mechanical", "Mechanical & Automation",
  "Mechatronics", "Medical Laboratory Technology", "Microbiology", "Nursing",
  "Nutrition and Dietetics", "Pharmaceutical", "Physics", "Political Science",
  "Professional Accounting", "Psychology", "Retail Management", "Robotics & Automation",
  "Sports Science", "Tamil Creative Writing", "Tamil Literature", "Textile Technology",
  "Visual Communication", "Zoology",
];

const districts = [
  "Ariyalur", "Chengalpattu", "Chennai", "Coimbatore", "Cuddalore", "Dharmapuri", "Dindigul", "Erode",
  "Kallakurichi", "Kancheepuram", "Kanniyakumari", "Karur", "Krishnagiri", "Madurai", "Mayiladuthurai",
  "Nagapattinam", "Namakkal", "Nilgiris", "Perambalur", "Pudukkottai", "Ramanathapuram", "Ranipet",
  "Salem", "Sivaganga", "Tenkasi", "Thanjavur", "Theni", "Thoothukudi", "Tiruchirappalli", "Tirunelveli",
  "Tirupathur", "Tiruppur", "Tiruvallur", "Tiruvannamalai", "Tiruvarur", "Vellore", "Viluppuram", "Virudhunagar",
];
const bloodGroups = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];
const zones = ["Zone 1", "Zone 2", "Zone 3"];
const batches = ["2020-2024", "2021-2025", "2022-2026", "2023-2027", "2024-2028", "2025-2029", "2026-2030"];
const years = [["1", "1st Year"], ["2", "2nd Year"], ["3", "3rd Year"], ["4", "4th Year"], ["5", "Alumni"], ["Postgraduate", "Postgraduate"]];

const initialForm = {
  role: "student", fullName: "", email: "", phone: "", dob: "", gender: "", bloodGroup: "", pincode: "",
  college: "", customCollege: "", residence: "Day Scholar", zone: "Zone 1", batch: "2022-2026",
  customBatch: "", district: "Chennai", department: "", customDepartment: "", year: "3", regNumber: "",
  graduationYear: "2024", organization: "", designation: "", studentPassword: "", confirmPassword: "",
  agreeTerms: false,
};

// Test data for the "Fill Details" button. Remove before publishing.
const fastFillData = {
  role: "student", fullName: "Esakkimuthu S", email: "esakkimuthu2907@gmail.com", phone: "7904577032",
  dob: "2005-07-29", gender: "Male", bloodGroup: "B+", pincode: "600066",
  college: "Velammal Engineering College", residence: "Hostel", zone: "Zone 1", district: "Tiruvallur",
  department: "Mechanical", regNumber: "", studentPassword: "Esakki@123",
  confirmPassword: "Esakki@123", agreeTerms: true,
};

const getPasswordStrength = (pwd) => {
  const score = [pwd.length >= 8, /[A-Z]/.test(pwd), /[0-9]/.test(pwd), /[^A-Za-z0-9]/.test(pwd)].filter(Boolean).length;
  if (score <= 1) return { score: 1, label: "Weak", color: "#EF4444" };
  if (score <= 3) return { score: 2, label: "Medium", color: "#F59E0B" };
  return { score: 3, label: "Strong", color: "#20A464" };
};

const pickerCss = `
.college-picker{position:relative}
.register-page .college-trigger{width:100%;min-height:50px;display:flex;align-items:center;gap:10px;padding:8px 14px;border:1.5px solid #e2e8f0;border-radius:12px;background:#fff;color:#0f172a;font-size:14px;font-weight:600;text-align:left}
.register-page .college-trigger:hover,.register-page .college-trigger[aria-expanded="true"]{border-color:#FFD83D;box-shadow:0 0 0 3px rgba(255,216,61,.35)}
.register-page .college-trigger[data-invalid="true"]{border-color:#dc2626}
.college-trigger .grow{flex:1;min-width:0}
.college-trigger svg{flex-shrink:0;color:#d7193f}
.college-menu{position:absolute;z-index:30;top:calc(100% + 8px);left:0;right:0;padding:10px;background:#fff;border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 18px 40px rgba(15,23,42,.16)}
.register-field .college-search[type="text"]{margin-bottom:8px;height:42px}
.college-list{max-height:280px;overflow-y:auto;scrollbar-width:thin}
.register-page .college-item{width:100%;display:flex;align-items:center;gap:10px;padding:8px;border:0;border-radius:10px;background:transparent;color:#1e293b;font-size:13.5px;font-weight:500;text-align:left}
.register-page .college-item.active{background:#FFF5C2}
.register-page .college-item[aria-selected="true"]{background:#FFE054;font-weight:700}
.college-empty{margin:4px 8px 8px;color:#64748b;font-size:13px}
`;

// Searchable dropdown, used for both college and department
function SearchPicker({ id, noun, list, value, onSelect, invalid }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const clean = (t) => t.toLowerCase().replace(/[^a-z0-9]/g, "");
  const matches = [...list.filter((c) => clean(c).includes(clean(query))), "Other"];

  const toggle = () => {
    setOpen(!open);
    setQuery("");
    setActive(0);
  };

  const pick = (name) => {
    onSelect(name);
    setOpen(false);
    document.getElementById(id)?.focus();
  };

  const move = (index) => {
    setActive(index);
    document.getElementById(`${id}-option-${index}`)?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); move(Math.min(active + 1, matches.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); move(Math.max(active - 1, 0)); }
    if (e.key === "Enter") { e.preventDefault(); pick(matches[active]); }
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); document.getElementById(id)?.focus(); }
  };

  return (
    <div className="college-picker" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <style>{pickerCss}</style>
      <button type="button" id={id} className="college-trigger" aria-expanded={open} aria-invalid={invalid} data-invalid={invalid} onClick={toggle}>
        <span className="grow">{value || `Select your ${noun}`}</span>
        <ChevronDown size={18} />
      </button>

      {open && (
        <div className="college-menu" tabIndex={-1}>
          <input
            type="text"
            className="college-search"
            placeholder={`Search your ${noun}...`}
            aria-label={`Search your ${noun}`}
            autoFocus
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0); }}
            onKeyDown={onKeyDown}
          />
          {matches.length === 1 && <p className="college-empty">No match found. Choose "Other" and type the name.</p>}
          <div className="college-list" role="listbox">
            {matches.map((name, i) => (
              <button
                key={name}
                id={`${id}-option-${i}`}
                type="button"
                role="option"
                aria-selected={value === name}
                className={`college-item ${i === active ? "active" : ""}`}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const conduct = [
  ["Respect and Equality", "Treat all students, alumni, volunteers, coordinators and community members with respect. Discrimination, harassment and bullying are strictly prohibited."],
  ["Honest Information", "Provide accurate and genuine personal, educational, professional and registration details while using the platform."],
  ["Responsible Participation", "Take part honestly in volunteering activities, submit genuine contributions and follow the guidelines provided by Maatram Foundation."],
  ["Information Collection", "The platform may collect necessary information such as your name, email address, contact details, date of birth, gender, blood group, pincode, educational and professional details, and volunteering records."],
  ["Purpose of Data Usage", "Collected information is used for student and alumni verification, volunteer management, activity coordination, contribution tracking and community development."],
  ["Data Privacy and Security", "Maatram Foundation takes reasonable measures to protect your personal information from unauthorised access, misuse or disclosure."],
  ["Information Sharing", "Your personal information will not be sold for commercial purposes. It may be shared when required for authorised activities or legal obligations."],
  ["User Rights and Accountability", "You may request correction or deletion of your personal information, subject to applicable requirements. Report any misuse, misconduct or security concern to the administration."],
  ["Policy Updates and Agreement", "Maatram Foundation may update these guidelines when necessary. By using the platform, you agree to follow them and to respect the privacy of others."],
];

const conductCss = `
.register-page .register-consent-wrap{text-align:center}
.register-page .register-consent-wrap .register-checkbox-label{justify-content:center}
.register-page .register-consent-wrap .register-checkbox-label span{flex:0 1 auto}
.register-page .conduct-link{display:inline;padding:0;border:0;background:none;color:#d7193f;font:inherit;font-weight:700;text-decoration:underline}
.conduct-dialog{position:fixed;inset:0;margin:auto;width:min(620px,92vw);height:fit-content;max-height:85vh;padding:0;border:0;border-radius:18px;color:#0f172a;box-shadow:0 24px 60px rgba(15,23,42,.25)}
.conduct-dialog::backdrop{background:rgba(15,23,42,.55)}
.conduct-body{padding:24px}
.conduct-body h3{margin:0 0 6px;font-size:19px;line-height:1.35}
.conduct-body li{margin-bottom:12px;line-height:1.6}
.conduct-body ol{margin:18px 0 0;padding-left:22px;list-style:decimal}
.conduct-actions{position:sticky;bottom:0;display:flex;gap:10px;padding:14px 24px;background:#fff;border-top:1px solid #e2e8f0}
.register-page .conduct-actions button{flex:1;margin:0;min-height:46px;border-radius:12px;font-weight:700}
.register-page .conduct-close{border:1px solid #cbd5e1;background:#fff}
`;

export default function RegistrationPage() {
  const { flipTo, flipClass } = useFlipNavigate();
  const [formData, setFormData] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [visible, setVisible] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [regOtpSent, setRegOtpSent] = useState(false);
  const [regOtp, setRegOtp] = useState("");
  const [regOtpVerified, setRegOtpVerified] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpNotice, setOtpNotice] = useState("");
  const [otpError, setOtpError] = useState("");
  const [apiError, setApiError] = useState("");
  const [registeredData, setRegisteredData] = useState(null);
  const [copied, setCopied] = useState(false);

  const isAlumni = formData.role === "alumni";
  const strength = getPasswordStrength(formData.studentPassword);

  const conductRef = useRef(null);

  const openConduct = (event) => {
    event.preventDefault();
    conductRef.current.showModal();
  };

  const acceptConduct = () => {
    setFormData((p) => ({ ...p, agreeTerms: true }));
    setErrors((p) => ({ ...p, agreeTerms: "" }));
    conductRef.current.close();
  };

  const goToLogin = (event) => {
    event.preventDefault();
    flipTo("/login", "back");
  };

  const handleFastFill = () => {
    setFormData((p) => ({ ...p, ...fastFillData }));
    setErrors({});
    setApiError("");
  };

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    let next = type === "checkbox" ? checked : value;
    if (name === "phone") next = value.replace(/\D/g, "").slice(0, 10);
    if (name === "pincode") next = value.replace(/\D/g, "").slice(0, 6);
    if (name === "email" && (regOtpSent || regOtpVerified)) {
      setRegOtpSent(false);
      setRegOtpVerified(false);
      setRegOtp("");
      setOtpNotice("");
      setOtpError("");
    }
    setFormData((p) => ({ ...p, [name]: next }));
    setErrors((p) => ({ ...p, [name]: "" }));
    setApiError("");
  };

  const validateForm = () => {
    const f = formData;
    const e = {};
    const need = (key, message) => { if (!f[key].trim()) e[key] = message; };

    need("fullName", "Please enter your full name.");
    if (!f.email.trim()) e.email = "Please enter your college email address.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) e.email = "Please enter a valid email address.";
    if (!/^\d{10}$/.test(f.phone)) e.phone = "Enter a valid 10-digit mobile number.";
    if (!f.dob) e.dob = "Please select your date of birth.";
    else if (new Date(f.dob) > new Date()) e.dob = "Date of birth cannot be in the future.";
    need("gender", "Please select your gender.");
    need("bloodGroup", "Please select your blood group.");
    if (!/^\d{6}$/.test(f.pincode)) e.pincode = "Enter a valid 6-digit pincode.";
    need("college", "Please select your college.");
    if (f.college === "Other") need("customCollege", "Please type your college name.");
    need("residence", "Please select Hostel or Day Scholar.");

    if (isAlumni) {
      need("organization", "Please enter your current company or organization.");
      need("designation", "Please enter your designation / job role.");
    } else {
      need("department", "Please select your department.");
      if (f.department === "Other") need("customDepartment", "Please type your department name.");
      need("regNumber", "Enter your Maatram ID No.");
    }

    if (!f.studentPassword) e.studentPassword = "Please create a password.";
    else if (f.studentPassword.length < 8) e.studentPassword = "Password must contain at least 8 characters.";
    if (!f.confirmPassword) e.confirmPassword = "Please confirm your password.";
    else if (f.studentPassword !== f.confirmPassword) e.confirmPassword = "Passwords do not match.";
    if (!f.agreeTerms) e.agreeTerms = "You must agree to the Code of Conduct.";

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSendRegOtp = async () => {
    setApiError("");
    setOtpNotice("");
    setOtpError("");
    if (!formData.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      const msg = "Please enter a valid Email Address first to receive the OTP.";
      setOtpError(msg);
      setApiError(msg);
      return;
    }
    try {
      setOtpBusy(true);
      const res = await hackathonAPI.sendRegisterOtp({ email: formData.email.trim(), fullName: formData.fullName.trim() });
      setRegOtpSent(true);
      setOtpNotice(res.message || "6-digit OTP sent to your email. Please check your inbox and spam folder.");
    } catch (err) {
      const msg = err.message || "Failed to send verification OTP.";
      setOtpError(msg);
      setApiError(msg);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyRegOtp = async () => {
    setApiError("");
    setOtpNotice("");
    setOtpError("");
    if (!regOtp.trim()) {
      const msg = "Please enter the 6-digit OTP sent to your email.";
      setOtpError(msg);
      setApiError(msg);
      return;
    }
    try {
      setOtpBusy(true);
      const res = await hackathonAPI.verifyRegisterOtp({ email: formData.email.trim(), otp: regOtp.trim() });
      if (res?.verified) {
        setRegOtpVerified(true);
        setOtpNotice("Email verified successfully!");
      }
    } catch (err) {
      const msg = err.message || "Invalid or expired OTP.";
      setOtpError(msg);
      setApiError(msg);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setApiError("");
    if (!validateForm()) {
      setApiError("Please complete all required highlighted fields above before creating your account.");
      setTimeout(() => {
        const firstInvalid = document.querySelector('[aria-invalid="true"]');
        if (firstInvalid?.scrollIntoView) {
          firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
          firstInvalid.focus?.();
        }
      }, 50);
      return;
    }
    if (!regOtpVerified) {
      const msg = "Please click 'Send Verification OTP' and verify your Email Address before submitting.";
      setOtpError(msg);
      setApiError(msg);
      return;
    }
    setIsSubmitting(true);

    try {
      const { studentPassword, confirmPassword, agreeTerms, customBatch, customCollege, customDepartment, ...details } = formData;
      const result = await authService.register({
        ...details,
        college: details.college === "Other" ? customCollege.trim() : details.college,
        department: details.department === "Other" ? customDepartment.trim() : details.department,
        batch: details.batch === "Other" && customBatch.trim() ? customBatch.trim() : details.batch,
        password: studentPassword,
      });

      if (!result || !result.success) {
        throw new Error(result?.message || "Registration failed. Please try again.");
      }

      setRegisteredData({
        applicationId: result.applicationId || result.studentId,
        fullName: formData.fullName,
        role: formData.role,
      });
    } catch (error) {
      setApiError(error.message || "Unable to complete registration. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyId = async () => {
    if (!registeredData?.applicationId) return;
    try {
      await navigator.clipboard.writeText(registeredData.applicationId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setApiError("Unable to copy Application ID.");
    }
  };

  const errorText = (name) =>
    errors[name] && <small className="register-field-error">{errors[name]}</small>;

  const inputProps = (name) => ({
    id: name,
    name,
    value: formData[name],
    onChange: handleChange,
    "aria-invalid": Boolean(errors[name]),
  });

  const input = (name, label, props = {}) => (
    <div className="register-field">
      <label htmlFor={name}>{label}</label>
      <input type="text" {...inputProps(name)} {...props} />
      {errorText(name)}
    </div>
  );

  // options: strings, or [value, text] pairs
  const select = (name, label, options, placeholder) => (
    <div className="register-field">
      <label htmlFor={name}>{label}</label>
      <select {...inputProps(name)}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => {
          const [value, text] = Array.isArray(o) ? o : [o, o];
          return <option key={value} value={value}>{text}</option>;
        })}
      </select>
      {errorText(name)}
    </div>
  );

  const picker = (name, label, noun, list) => (
    <div className="register-field">
      <label htmlFor={name}>{label}</label>
      <SearchPicker
        id={name}
        noun={noun}
        list={list}
        value={formData[name]}
        invalid={Boolean(errors[name])}
        onSelect={(value) => handleChange({ target: { name, value } })}
      />
      {errorText(name)}
    </div>
  );

  const radios = (name, label, options, extraClass = "") => (
    <div className="register-field">
      <span className="register-field-label" id={`${name}-label`}>{label}</span>
      <div className={`residence-options ${extraClass}`} role="radiogroup" aria-labelledby={`${name}-label`}>
        {options.map((o) => (
          <label key={o} className={`residence-option ${formData[name] === o ? "selected" : ""}`}>
            <input type="radio" name={name} value={o} checked={formData[name] === o} onChange={handleChange} />
            <span>{o}</span>
          </label>
        ))}
      </div>
      {errorText(name)}
    </div>
  );

  const password = (name, label, placeholder, showStrength) => (
    <div className="register-field">
      <label htmlFor={name}>{label}</label>
      <div className="register-password-wrap">
        <input {...inputProps(name)} type={visible[name] ? "text" : "password"} placeholder={placeholder} />
        <button
          type="button"
          className="register-password-toggle"
          onClick={() => setVisible((v) => ({ ...v, [name]: !v[name] }))}
          aria-label={visible[name] ? "Hide password" : "Show password"}
        >
          {visible[name] ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
      {showStrength && formData[name] && (
        <div className="password-strength-bar">
          <div className="strength-indicators">
            {[1, 2, 3].map((n) => (
              <span key={n} className={`bar ${strength.score >= n ? `active-${n}` : ""}`} />
            ))}
          </div>
          <span className="strength-label" style={{ color: strength.color }}>{strength.label} password</span>
        </div>
      )}
      {errorText(name)}
    </div>
  );

  const sectionTitle = (number, title, spaced) => (
    <div className={`register-section-title ${spaced ? "register-section-spaced" : ""}`}>
      <span>{number}</span>
      <h3>{title}</h3>
    </div>
  );

  const successCard = registeredData && (
    <div className="register-success-card" role="status">
      <div className="success-icon-badge"><CheckCircle2 size={42} /></div>
      <h2>Registration Submitted! 🎉</h2>
      <p className="success-subtext">
        Thank you, <strong>{registeredData.fullName}</strong>! Your{" "}
        {registeredData.role === "alumni" ? "alumni" : "student volunteer"} account has been created.
      </p>
      <div className="app-id-box" style={{ background: "#FFF7ED", border: "1.5px solid #FED7AA" }}>
        <span className="app-id-title" style={{ color: "#C2410C" }}>⏳ Pending Admin Approval</span>
        <p style={{ fontSize: 13.5, color: "#7C2D12", marginTop: 6, lineHeight: 1.6 }}>
          Your account is now awaiting review by the Maatram admin team. Once approved, you can log in
          using your <strong>email</strong> and password on the sign-in page.
        </p>
      </div>
      {registeredData.applicationId && (
        <div className="app-id-box">
          <span className="app-id-title">Your Application ID</span>
          <div className="app-id-display">
            <span className="app-id-number">{registeredData.applicationId}</span>
            <button type="button" className="app-id-copy-btn" onClick={handleCopyId} aria-label="Copy Application ID">
              {copied ? <><Check size={16} /> Copied!</> : <><Copy size={16} /> Copy ID</>}
            </button>
          </div>
        </div>
      )}
      <div className="app-id-instruction">
        <Sparkles size={18} className="instruction-icon" />
        <span>
          You will receive access after the admin verifies your profile. Then sign in at the{" "}
          <strong>Login page</strong> using your email and password.
        </span>
      </div>
      <Link
        to="/login"
        onClick={goToLogin}
        className="register-submit proceed-btn"
        style={{ display: "inline-flex", alignItems: "center", gap: 8, textDecoration: "none" }}
      >
        Go to Sign In Page <ArrowRight size={19} />
      </Link>
    </div>
  );

  return (
    <div className="flip-scene">
      <main className={`register-page ${flipClass}`}>
        <div className="register-shell">
          <aside className="register-sidebar" aria-label="Transformation through education">
            <div className="register-sidebar-image-wrap">
              <img src={transformationTree} alt="Transformation through education" className="register-sidebar-image" />
            </div>
            <div className="register-sidebar-logo" aria-label="Maatram Foundation">
              <MaatramLogo size="L" showTagline={false} />
            </div>
          </aside>

          <section className="register-form-panel">
            <div className="register-form-inner">
              <div className="register-mobile-brand">
                <MaatramLogo size="sm" showTagline={true} />
              </div>

              {registeredData ? successCard : (
                <>
                  <div className="register-form-heading">
                    <h2>{isAlumni ? "Alumni" : "Student Volunteer"} Registration</h2>
                  </div>

                  <div className="role-switch" style={{ marginBottom: 20 }}>
                    {["student", "alumni"].map((role) => (
                      <button
                        key={role}
                        type="button"
                        className={`role-btn ${formData.role === role ? "active" : ""}`}
                        onClick={() => setFormData((p) => ({ ...p, role }))}
                      >
                        {role === "student" ? <><GraduationCap size={16} /> Student</> : "🎓 Alumni"}
                      </button>
                    ))}
                  </div>

                  <div className="register-quick-fill">
                    <button type="button" className="register-quick-fill-btn" onClick={handleFastFill}>
                      <Zap size={14} /> Fill Details
                    </button>
                  </div>

                  {apiError && <div className="register-alert register-alert-error" role="alert">{apiError}</div>}

                  <form className="register-form" onSubmit={handleSubmit} noValidate>
                    {sectionTitle("01", "Personal Information")}
                    {input("fullName", "Full Name", { placeholder: "e.g. Your Name" })}
                    <div className="register-field-grid">
                      {input("email", "Email Address", { type: "email", placeholder: "Email Id" })}
                      {input("phone", "Mobile Number", { type: "tel", placeholder: "10-digit number", maxLength: 10 })}
                    </div>
                    {input("dob", "Date of Birth", { type: "date", max: new Date().toISOString().split("T")[0] })}
                    {radios("gender", "Gender", ["Male", "Female", "Other"], "gender-options")}
                    <div className="register-field-grid">
                      {select("bloodGroup", "Blood Group", bloodGroups, "Select blood group")}
                      {input("pincode", "Pincode", { inputMode: "numeric", placeholder: "6-digit pincode", maxLength: 6 })}
                    </div>

                    {sectionTitle("02", `College & ${isAlumni ? "Professional" : "Academic"} Details`, true)}
                    {picker("college", "College / Institution", "college", colleges)}
                    {formData.college === "Other" &&
                      input("customCollege", "Type your college name", { placeholder: "College name" })}
                    {radios("residence", "Stay Type", ["Day Scholar", "Hostel"])}
                    <div className="register-field-grid">
                      {select("zone", "Operating Zone", zones)}
                      {select("batch", "Academic Batch", [
                        ...batches.map((b) => [b, b.replace("-", " - ")]),
                        ["Other", "Other (Type Custom Batch)"],
                      ])}
                    </div>
                    {formData.batch === "Other" &&
                      input("customBatch", "Type Your Custom Batch *", { placeholder: "e.g. 2019-2023 or 2018-2022" })}

                    {isAlumni ? (
                      <>
                        <div className="register-field-grid">
                          {input("graduationYear", "Graduation Year", { placeholder: "e.g. 2027" })}
                          {select("district", "District", districts)}
                        </div>
                        {input("organization", "Current Company / Organization", { placeholder: "e.g. Infosys, Ashok Leyland" })}
                        {input("designation", "Designation / Job Role", { placeholder: "e.g. Software Engineer, Project Manager" })}
                      </>
                    ) : (
                      <>
                        {picker("department", "Department", "department", departments)}
                        {formData.department === "Other" &&
                          input("customDepartment", "Type your department name", { placeholder: "Department name" })}
                        {input("regNumber", "Maatram ID No", { placeholder: "e.g. MAA001" })}
                        <div className="register-field-grid">
                          {select("year", "Academic Year", years)}
                          {select("district", "District", districts)}
                        </div>
                      </>
                    )}

                    {sectionTitle("03", "Account Security", true)}
                    {password("studentPassword", "Create Password", "At least 8 characters", true)}
                    {password("confirmPassword", "Confirm Password", "Re-Enter password")}

                    {/* Brevo Email OTP Verification */}
                    <div style={{ margin: "12px 0", padding: "14px 16px", borderRadius: 12, border: "1.5px solid #E2E8F0", background: "#FFFFFF" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <div>
                          <strong style={{ fontSize: 13.5, color: "#171717" }}>Email Verification OTP</strong>
                          <div style={{ fontSize: 12, color: "#64748B" }}>
                            {regOtpVerified ? "✓ Email verified successfully" : "Verify your email before creating your account."}
                          </div>
                        </div>
                        {!regOtpVerified && (
                          <button
                            type="button"
                            onClick={handleSendRegOtp}
                            disabled={otpBusy}
                            style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: "#F5C518", color: "#171717", fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}
                          >
                            {otpBusy ? "Sending..." : regOtpSent ? "Resend OTP" : "Send Verification OTP"}
                          </button>
                        )}
                      </div>
                      {regOtpSent && !regOtpVerified && (
                        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                          <input
                            type="text"
                            maxLength={6}
                            placeholder="Enter 6-digit OTP"
                            value={regOtp}
                            onChange={(e) => setRegOtp(e.target.value)}
                            style={{ flex: 1, padding: "9px 12px", borderRadius: 8, border: "1.5px solid #CBD5E1", fontSize: 14, fontWeight: 700 }}
                          />
                          <button
                            type="button"
                            onClick={handleVerifyRegOtp}
                            disabled={otpBusy}
                            style={{ padding: "9px 16px", borderRadius: 8, border: "none", background: "#171717", color: "#FFFFFF", fontWeight: 700, fontSize: 13, cursor: "pointer" }}
                          >
                            {otpBusy ? "Checking..." : "Verify OTP"}
                          </button>
                        </div>
                      )}
                      {otpNotice && (
                        <div style={{ marginTop: 8, fontSize: 12.5, fontWeight: 700, color: "#15803D" }}>
                          {otpNotice}
                        </div>
                      )}
                      {otpError && (
                        <div style={{ marginTop: 8, fontSize: 12.5, fontWeight: 700, color: "#DC2626" }}>
                          {otpError}
                        </div>
                      )}
                    </div>

                    <div className="register-consent-wrap">
                      <label className="register-checkbox-label">
                        <input type="checkbox" name="agreeTerms" checked={formData.agreeTerms} onChange={handleChange} />
                        <span>
                          I agree to Maatram Foundation's <button type="button" className="conduct-link" onClick={openConduct}>Code of Conduct</button>.
                        </span>
                      </label>
                      {errorText("agreeTerms")}
                    </div>

                    {apiError && (
                      <div className="register-alert register-alert-error" role="alert" style={{ marginBottom: 12 }}>
                        {apiError}
                      </div>
                    )}

                    <button type="submit" className="register-submit" disabled={isSubmitting} aria-busy={isSubmitting}>
                      {isSubmitting ? "Submitting..." : (
                        <>
                          {isAlumni ? "Submit Alumni Application" : "Create Student Account"}
                          <ArrowRight size={19} />
                        </>
                      )}
                    </button>
                  </form>

                  <style>{conductCss}</style>
                  <dialog ref={conductRef} className="conduct-dialog" aria-labelledby="conduct-title">
                    <div className="conduct-body">
                      <h3 id="conduct-title">Code of Conduct &amp; Privacy Policy</h3>
                      <p>Maatram Foundation, for students and alumni</p>
                      <ol>
                        {conduct.map(([title, text]) => (
                          <li key={title}><strong>{title}:</strong> {text}</li>
                        ))}
                      </ol>
                    </div>
                    <div className="conduct-actions">
                      <button type="button" className="conduct-close" onClick={() => conductRef.current.close()}>Close</button>
                      <button type="button" className="register-submit" onClick={acceptConduct}>I Agree</button>
                    </div>
                  </dialog>

                  <p className="register-signin-link">
                    Already have an account?{" "}
                    <Link to="/login" onClick={goToLogin}>Sign in here</Link>
                  </p>
                </>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}