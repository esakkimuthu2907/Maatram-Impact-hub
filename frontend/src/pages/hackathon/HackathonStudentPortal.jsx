// frontend/src/pages/hackathon/HackathonStudentPortal.jsx
import React, { useState, useRef, useEffect } from "react";
import {
  Send, Download, Lock,
  Edit3, Eye, Upload, X, BookOpen, List,
  ArrowLeft, ArrowRight, Contact, Landmark, FileText, Flame, Lightbulb, User, Users,
  Check, Camera, Video, Paperclip, Presentation, Menu, Calendar, Copy,
} from "lucide-react";
import { hackathonAPI } from "../../api/hackathonAPI";
import { useApp } from "../../context/AppContext";
import HackathonProblemBook from "./HackathonProblemBook";
import HackathonProgressTracker from "./HackathonProgressTracker";

/* ============================================================================
 * TEAM REGISTRATION FORM
 * ============================================================================ */
const TR_STYLES = `
.tr-root { --ink:#17130a; --gold:#f5c518; --ember:#e8590c; --line:#e8e3d6; --muted:#6b6558; }
.tr-root *, .tr-root *::before { box-sizing:border-box; }
.tr-panel { background:#fff; border:1px solid var(--line); border-radius:18px; padding:26px; box-shadow:0 18px 45px -22px rgba(23,19,10,.35); min-width:0; }
.tr-panel h3 { display:flex; align-items:center; gap:8px; margin:26px 0 14px; font-size:16px; font-weight:800; }
.tr-panel h3:first-child { margin-top:0; }
.tr-panel h3 svg { color:var(--ember); }
.tr-hint { margin:-8px 0 14px; color:var(--muted); font-size:13px; }
.tr-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; }
.tr-field { display:flex; flex-direction:column; gap:6px; min-width:0; }
.tr-field.wide { grid-column:1/-1; }
.tr-label { font-size:12.5px; font-weight:700; color:#3d382d; }
.tr-root em { color:var(--ember); font-style:normal; }
.tr-field input, .tr-field select, .tr-field textarea { width:100%; border:1.5px solid var(--line); border-radius:11px; background:#fff; padding:11px 13px; font:500 14px inherit; font-family:inherit; color:var(--ink); transition:border-color .15s, box-shadow .15s; }
.tr-field textarea { resize:vertical; }
.tr-field input:focus, .tr-field select:focus, .tr-field textarea:focus { outline:none; border-color:var(--gold); background:#fff; box-shadow:0 0 0 4px rgba(245,197,24,.25); }
.tr-field input[readonly] { background:#fff; color:var(--muted); }
.tr-field .tr-big { font-size:20px; font-weight:800; letter-spacing:.02em; }
.tr-field .tr-big::placeholder { font-size:14px; font-weight:500; letter-spacing:normal; }
.tr-field.bad input, .tr-field.bad select, .tr-field.bad textarea { border-color:#dc2626; }
.tr-sizes { border:0; margin:22px 0 0; padding:0; display:grid; grid-template-columns:repeat(3,1fr); gap:10px; }
.tr-sizes legend { font-size:12.5px; font-weight:700; margin-bottom:8px; padding:0; }
.tr-sizes label { background:#fff; color:#000; position:relative; border:1.5px solid var(--line); border-radius:14px; padding:12px; text-align:center; cursor:pointer; transition:transform .15s; }
.tr-sizes label:hover { transform:translateY(-2px); }
.tr-sizes label.on { border-color:#000; background:#000; color:#fff; }
.tr-sizes label:focus-within { box-shadow:0 0 0 4px rgba(0,0,0,.18); }
.tr-sizes input { position:absolute; opacity:0; }
.tr-sizes b { display:block; font-size:28px; font-weight:900; line-height:1.1; }
.tr-sizes span { font-size:12px; font-weight:700; }
.tr-member { border:1.5px solid var(--line); border-radius:14px; margin-bottom:10px; }
.tr-member .tr-grid { padding:4px 14px 16px; }
.tr-terms { display:flex; gap:9px; align-items:center; font-size:13.5px; font-weight:700; cursor:pointer; }
.tr-terms input { width:17px; height:17px; accent-color:var(--ember); }
.tr-actions { display:flex; gap:10px; margin-top:24px; }
.tr-actions button { display:flex; align-items:center; justify-content:center; gap:8px; border-radius:12px; padding:13px 20px; font:800 14px inherit; font-family:inherit; cursor:pointer; }
.tr-back { border:1.5px solid var(--line); background:#fff; color:var(--ink); }
.tr-next { flex:1; border:0; background:linear-gradient(100deg,#f5c518,#ff9f1c); color:var(--ink); box-shadow:0 10px 22px -10px rgba(232,89,12,.7); }
.tr-next:disabled { opacity:.55; cursor:not-allowed; box-shadow:none; }
.tr-member { padding:14px; }
.tr-member h4 { margin:0 0 10px; font-size:14px; }
@container (max-width:520px) { .tr-panel { padding:16px; } .tr-grid { grid-template-columns:minmax(0,1fr); } }
`;

const DEPARTMENTS = ["CSE", "IT", "AI & DS", "AI & ML", "ECE", "EEE", "Mechanical", "Civil", "Biomedical", "Other"];
const YEARS = ["First Year", "Second Year", "Third Year", "Final Year"];
const GENDERS = ["Male", "Female", "Other"];
const OLD_YEARS = { "First Year": "I Year", "Second Year": "II Year", "Third Year": "III Year", "Final Year": "IV Year" };
const emptyMember = () => ({ fullName: "", email: "", phone: "", maatramId: "", gender: "", department: "", yearOfStudy: "" });
const cleanPhone = (v) => v.replace(/[\s-]/g, "").replace(/^(\+91|91(?=\d{10}$)|0)/, "");

function TeamRegistrationForm({ problems = [], enrolled, refresh }) {
  const { user, showToast } = useApp();
  const [form, setForm] = useState({
    teamName: "",
    leaderName: user?.fullName || user?.name || "",
    leaderEmail: user?.email || "",
    leaderPhone: user?.phone || "",
    leaderMaatramId: user?.regNumber || user?.registerNumber || "",
    college: user?.college || "",
    department: DEPARTMENTS.includes(user?.department) ? user.department : "",
    yearOfStudy: YEARS.includes(user?.yearOfStudy) ? user.yearOfStudy : "",
    gender: GENDERS.includes(user?.gender) ? user.gender : "",
    problemStatement: "",
    totalMembers: 4,
  });
  const [others, setOthers] = useState(() => Array.from({ length: 5 }, emptyMember)); // Members 2–6
  const [step, setStep] = useState(1);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const enrolledRef = useRef(enrolled);
  const [problem, setProblem] = useState(""); // shown on the form, not only as a toast
  const [done, setDone] = useState(null); // team the server accepted
  const members = others.slice(0, form.totalMembers - 1);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const setMember = (i, key) => (e) =>
    setOthers(others.map((m, j) => (j === i ? { ...m, [key]: e.target.value } : m)));

  const findError = (atStep) => {
    const list = atStep === 1 ? [] : members;
    const leader = { email: form.leaderEmail, phone: form.leaderPhone, maatramId: form.leaderMaatramId };
    const textKeys = ["teamName", "leaderName", "leaderMaatramId", "college", "problemStatement"];
    const names = { teamName: "Team Name", leaderName: "Team Leader Name", leaderMaatramId: "Maatram ID", college: "College Name", problemStatement: "Problem Statement" };
    const missing = textKeys.find((k) => !form[k].trim());
    if (missing) return `Please fill in: ${names[missing]}.`;
    if (list.some((m) => Object.values(m).some((v) => !v.trim()))) {
      return "Please fill every field for each team member.";
    }
    if (!form.gender || !form.department || !form.yearOfStudy) return "Please select Gender, Department and Year of Study.";
    const seen = { email: new Set(), phone: new Set(), maatramId: new Set() };
    for (const [i, m] of [leader, ...list].entries()) {
      const who = i === 0 ? "Team Leader" : `Member ${i + 1}`;
      const email = m.email.trim().toLowerCase();
      const phone = cleanPhone(m.phone);
      const maatramId = m.maatramId.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return `${who}: enter a valid email address.`;
      if (!/^[6-9]\d{9}$/.test(phone)) return `${who}: enter a 10-digit mobile number.`;
      if (seen.email.has(email) || seen.phone.has(phone) || seen.maatramId.has(maatramId)) {
        return `${who}: email, mobile number or Maatram ID is already used by another member.`;
      }
      seen.email.add(email);
      seen.phone.add(phone);
      seen.maatramId.add(maatramId);
    }
    return atStep === 1 || accepted ? "" : "Please accept the Hackathon Rules & Terms.";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const error = findError(step);
    setProblem(error);
    if (error) return showToast(error, "error");
    if (step === 1) return setStep(2);
    const leader = {
      name: form.leaderName.trim(),
      email: form.leaderEmail.trim(),
      phone: cleanPhone(form.leaderPhone),
      maatramId: form.leaderMaatramId.trim(),
      gender: form.gender,
      department: form.department,
      yearOfStudy: form.yearOfStudy,
    };
    const payload = {
      teamName: form.teamName.trim(),
      collegeName: form.college.trim(),
      department: form.department,
      mentor: { name: "", email: "", phone: "" }, // the old form always sent this
      leader,
      problemStatement: form.problemStatement.trim(),
      totalMembers: form.totalMembers,
      members: members.map((m) => ({ ...m, email: m.email.trim(), phone: cleanPhone(m.phone) })),
    };
    let stage = "Registration";
    try {
      setBusy(true);
      if (!enrolledRef.current) {
        try {
          const enrolRes = await hackathonAPI.enrollStudent({
            fullName: leader.name,
            phone: leader.phone,
            gender: form.gender,
            college: payload.collegeName,
            registerNumber: leader.maatramId,
            department: form.department,
            yearOfStudy: OLD_YEARS[form.yearOfStudy], // same values the old form sent
            termsAccepted: true,
          });
          if (enrolRes?.success === false) throw new Error(enrolRes.message);
        } catch (err) {
          if (!/already/i.test(err.message || "")) throw err;
        }
        enrolledRef.current = true;
      }
      stage = "Team creation";
      const res = await hackathonAPI.createTeam(payload);
      if (res?.success === false) throw new Error(res.message);
      showToast(res?.message || "Team registered!");
      setDone({ ...payload, leaderName: leader.name, ...(res?.data?.team || res?.data) });
      await refresh();
    } catch (err) {
      const message = `${stage} failed: ${err.response?.data?.message || err.message || "no reason given by the server"}`;
      setProblem(message);
      showToast(message, "error");
    } finally {
      setBusy(false);
    }
  };

  const fillDummyData = () => {
    const firstProblem = problems[0]
      ? `${problems[0].problemCode}: ${problems[0].title}`
      : "MH26-01: AI-Driven Community Learning Platform";
    const rand = Math.floor(10 + Math.random() * 89);
    setForm((prev) => ({
      ...prev,
      teamName: prev.teamName || `Innovators ${rand}`,
      leaderName: prev.leaderName || user?.fullName || user?.name || "Esakkimuthu S",
      leaderEmail: user?.email || prev.leaderEmail || `leader${rand}@maatram.org`,
      leaderPhone: cleanPhone(prev.leaderPhone || "") || "9876543210",
      leaderMaatramId: prev.leaderMaatramId || "MAA002",
      college: prev.college || "Velammal Engineering College",
      gender: prev.gender || "Male",
      department: prev.department || "CSE",
      yearOfStudy: prev.yearOfStudy || "Third Year",
      problemStatement: prev.problemStatement || firstProblem,
      totalMembers: 4,
    }));
    setOthers([
      { fullName: "Kavya R", email: `kavya.${rand}@maatram.org`, phone: "9876543211", maatramId: `MAA1${rand}1`, gender: "Female", department: "CSE", yearOfStudy: "Third Year" },
      { fullName: "Arjun M", email: `arjun.${rand}@maatram.org`, phone: "9876543212", maatramId: `MAA1${rand}2`, gender: "Male", department: "IT", yearOfStudy: "Third Year" },
      { fullName: "Divya S", email: `divya.${rand}@maatram.org`, phone: "9876543213", maatramId: `MAA1${rand}3`, gender: "Female", department: "AI & DS", yearOfStudy: "Second Year" },
      { fullName: "Praveen K", email: `praveen.${rand}@maatram.org`, phone: "9876543214", maatramId: `MAA1${rand}4`, gender: "Male", department: "ECE", yearOfStudy: "Second Year" },
      { fullName: "Sneha V", email: `sneha.${rand}@maatram.org`, phone: "9876543215", maatramId: `MAA1${rand}5`, gender: "Female", department: "AI & ML", yearOfStudy: "Second Year" },
    ]);
    setAccepted(true);
    setProblem("");
    showToast("Dummy team data filled for testing!");
  };

  if (done) return <TeamDetail team={done} members={[]} isLeader={true} refresh={refresh} />;

  const field = (label, value, onChange, props = {}, wide = false) => (
    <label className={`tr-field ${wide ? "wide" : ""}`}>
      <span className="tr-label">{label} <em>*</em></span>
      <input required value={value} onChange={onChange} {...props} />
    </label>
  );
  const dropdown = (label, value, onChange, options) => (
    <label className="tr-field">
      <span className="tr-label">{label} <em>*</em></span>
      <select required value={value} onChange={onChange}>
        <option value="">Select...</option>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );

  return (
    <div className="tr-root">
      <style>{TR_STYLES}</style>
      <form className="tr-panel" onSubmit={handleSubmit} noValidate>
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
          <button
            type="button"
            onClick={fillDummyData}
            style={{
              background: "#FFFBEB",
              border: "1.5px dashed #F59E0B",
              color: "#92400E",
              borderRadius: 10,
              padding: "7px 14px",
              fontSize: 12.5,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            ⚡ Quick Fill Dummy Data
          </button>
        </div>
        {step === 1 ? (
          <>
            <h3><Flame size={18} /> Team identity</h3>
            <div className="tr-grid">
              {field("Team Name", form.teamName, set("teamName"), { className: "tr-big", placeholder: "e.g. Marvel minds" }, true)}
            </div>

            <h3><User size={18} /> Team leader</h3>
            <div className="tr-grid">
              {field("Team Leader Name", form.leaderName, set("leaderName"))}
              {field("Team Leader Email Address", form.leaderEmail, set("leaderEmail"), { type: "email", readOnly: Boolean(user?.email) })}
              {field("Team Leader Mobile Number", form.leaderPhone, set("leaderPhone"), { type: "tel" })}
              {field("Team Leader Maatram ID", form.leaderMaatramId, set("leaderMaatramId"))}
              {field("College / Institution Name", form.college, set("college"), {}, true)}
              {dropdown("Gender", form.gender, set("gender"), GENDERS)}
              {dropdown("Department", form.department, set("department"), DEPARTMENTS)}
              {dropdown("Year of Study", form.yearOfStudy, set("yearOfStudy"), YEARS)}
            </div>

            <h3><Lightbulb size={18} /> Your challenge</h3>
            <div className="tr-grid">
              <label className="tr-field wide">
                <span className="tr-label">Problem Statement <em>*</em></span>
                <select required value={form.problemStatement} onChange={set("problemStatement")}>
                  <option value="">{problems.length ? "Pick a problem statement..." : "No problem statements loaded yet"}</option>
                  {problems.map((p) => (
                    <option key={p.id} value={`${p.problemCode}: ${p.title}`}>{p.problemCode} — {p.title}</option>
                  ))}
                </select>
              </label>
            </div>

            <fieldset className="tr-sizes">
              <legend>Total Number of Team Members <em>*</em></legend>
              {[4, 5, 6].map((n) => (
                <label key={n} className={form.totalMembers === n ? "on" : ""}>
                  <input type="radio" name="totalMembers" checked={form.totalMembers === n} onChange={() => setForm({ ...form, totalMembers: n })} />
                  <b>{n}</b>
                  <span>Members</span>
                </label>
              ))}
            </fieldset>
          </>
        ) : (
          <>
            <h3><Users size={18} /> Team members</h3>
            <p className="tr-hint">You are Member 1. Add the other {members.length} below.</p>
            {members.map((m, i) => (
              <div key={i} className="tr-member">
                <h4>Member {i + 2}</h4>
                <div className="tr-grid">
                  {field("Full Name", m.fullName, setMember(i, "fullName"), {}, true)}
                  {field("Email Address", m.email, setMember(i, "email"), { type: "email" })}
                  {field("Mobile Number", m.phone, setMember(i, "phone"), { type: "tel" })}
                  {field("Maatram ID", m.maatramId, setMember(i, "maatramId"))}
                  {dropdown("Gender", m.gender, setMember(i, "gender"), GENDERS)}
                  {dropdown("Department", m.department, setMember(i, "department"), DEPARTMENTS)}
                  {dropdown("Year of Study", m.yearOfStudy, setMember(i, "yearOfStudy"), YEARS)}
                </div>
              </div>
            ))}
            <label className="tr-terms">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
              I agree to the Maatram HackForge 2026–27 Rules &amp; Eligibility
            </label>
          </>
        )}

        {problem && (
          <p role="alert" style={{ margin: "18px 0 0", padding: 12, borderRadius: 10, background: "#FEF2F2", color: "#B91C1C", fontWeight: 700, fontSize: 13 }}>
            {problem}
          </p>
        )}

        <div className="tr-actions">
          {step === 2 && (
            <button type="button" className="tr-back" disabled={busy} onClick={() => setStep(1)}>
              <ArrowLeft size={16} /> Back
            </button>
          )}
          {/* distinct keys stop a "Continue" click from also submitting */}
          <button key={step} type="submit" className="tr-next" disabled={busy}>
            {step === 1 ? <>Continue <ArrowRight size={16} /></> : busy ? "Registering..." : "Register Team"}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
 * TEAM DETAIL PAGE (shown once the team is registered)
 * ============================================================================ */
const TD_STYLES = `
.td-root { container-type:inline-size; min-width:0; }
.td-title { margin:0 0 18px; font-size:28px; font-weight:800; color:#333; }
.td-cards { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:22px; margin-bottom:26px; }
.td-card { position:relative; overflow:hidden; min-height:94px; padding:12px 12px 14px; color:#fff; box-shadow:0 4px 14px rgba(0,0,0,.18); }
.td-card b { display:block; position:relative; font-size:18px; margin-bottom:10px; }
.td-card span { display:block; position:relative; font-size:14px; overflow-wrap:anywhere; }
.td-card svg { position:absolute; right:22px; top:10px; width:74px; height:74px; opacity:.22; }
.td-blue { background:linear-gradient(160deg,#04e0f5,#1b3fe0); }
.td-yellow { background:linear-gradient(160deg,#FEF9C3,#FDE047); color:#17130a; border:1px solid #FACC15; }
.td-green { background:linear-gradient(160deg,#aee94f,#43931f); }
.td-purple { background:linear-gradient(160deg,#c86dd7,#3023ae); }
.td-heading { margin:0 0 12px; font-size:17px; font-weight:800; color:#5136b3; }
.td-info { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; background:#fff; padding:14px; margin-bottom:22px; border:1px solid #e5e7eb; }
.td-info .wide { grid-column:1/-1; }
.td-info small { display:block; color:#6b7280; }
.td-info b { overflow-wrap:anywhere; }
.td-scroll { overflow-x:auto; margin-bottom:22px; }
.td-table { width:100%; border-collapse:collapse; font-size:13px; background:#ffffff; }
.td-table th, .td-table td { text-align:left; padding:10px 8px; border:1px solid #eceff3; white-space:nowrap; }
.td-table th { background:#333030; color:#fff; border-color:#fff; }
.td-table tbody tr { background:#ffffff; }
@container (max-width:900px) { .td-cards { grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; } }
@container (max-width:520px) { .td-cards, .td-info { grid-template-columns:minmax(0,1fr); } }
`;

export function TeamDetail({ team, members, isLeader = false, refresh }) {
  const { showToast } = useApp();
  const [editingMentor, setEditingMentor] = useState(false);
  const [savingMentor, setSavingMentor] = useState(false);
  const [mentorForm, setMentorForm] = useState({
    name: team.mentor?.name || "",
    designation: team.mentor?.designation || "",
    organization: team.mentor?.organization || team.mentor?.institution || "",
    email: team.mentor?.email || "",
    phone: team.mentor?.phone || "",
  });

  const mentorUpdatesUsed = Number(team.mentorUpdateCount || 0);
  const mentorEditsRemaining = Math.max(0, 2 - mentorUpdatesUsed);

  const handleSaveMentor = async (e) => {
    e.preventDefault();
    if (!mentorForm.name.trim() || !mentorForm.designation.trim() || !mentorForm.organization.trim() || !mentorForm.email.trim() || !mentorForm.phone.trim()) {
      return showToast("Please fill Mentor Name, Designation, Organization, Email, and Phone.", "error");
    }
    try {
      setSavingMentor(true);
      const res = await hackathonAPI.updateTeam(team.teamId, {
        mentor: {
          name: mentorForm.name.trim(),
          designation: mentorForm.designation.trim(),
          organization: mentorForm.organization.trim(),
          email: mentorForm.email.trim(),
          phone: mentorForm.phone.trim(),
        },
      });
      if (res?.success === false) throw new Error(res.message);
      showToast(`Mentor details saved! (${Math.max(0, 2 - (mentorUpdatesUsed + 1))} edit remaining)`);
      setEditingMentor(false);
      if (refresh) await refresh();
    } catch (err) {
      showToast(err.response?.data?.message || err.message || "Failed to save mentor details", "error");
    } finally {
      setSavingMentor(false);
    }
  };
  // Combine the server's member list with the details saved at registration (matched by email)
  const key = (m) => String(m?.email || "").trim().toLowerCase();
  const saved = [
    ...(team.leader ? [{ ...team.leader, role: "Team Leader" }] : []),
    ...(Array.isArray(team.members) ? team.members.filter((m) => m && typeof m === "object") : []),
  ];
  const rows = [
    ...members.map((m) => ({ ...saved.find((x) => key(x) === key(m)), ...m })),
    ...saved.filter((x) => !members.some((m) => key(m) === key(x))),
  ].sort((a, b) => Number(b.role === "Team Leader") - Number(a.role === "Team Leader"));

  const cards = [
    { label: "Team Name", value: team.teamName, color: "td-green", icon: Contact },
    { label: "Team Leader Name", value: team.leaderName || team.leader?.name, color: "td-green", icon: Users },
    { label: "Team ID", value: team.teamId, color: "td-green", icon: Landmark },
    { label: "College Name", value: team.collegeName, color: "td-green", icon: FileText },
  ];

  return (
    <div className="td-root">
      <style>{TD_STYLES}</style>
      <h2 className="td-title">Team Detail</h2>

      <div className="td-cards">
        {cards.map(({ label, value, color, icon: Icon }) => (
          <div key={label} className={`td-card ${color}`}>
            <Icon />
            <b>{label}</b>
            <span>{value || "—"}</span>
          </div>
        ))}
      </div>

      <div className="td-info" style={{ gridTemplateColumns: "1fr" }}>
        <div className="wide"><small>Problem Statement</small><b>{team.problemStatement || "—"}</b></div>
      </div>

      <h3 className="td-heading">Team Members</h3>
      <div className="td-scroll">
        <table className="td-table">
          <thead>
            <tr>
              {["Member Role", "Member Name", "Maatram ID", "Member Email", "Member Phone", "Member Gender", "Department", "Year"].map((h) => <th key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((m, i) => (
              <tr key={m.id || m.email || i}>
                <td>{m.role === "Team Leader" ? "LEADER" : "TEAM_MEMBER"}</td>
                <td>{m.name || m.fullName || "—"}</td>
                <td>{m.maatramId || m.registerNumber || "—"}</td>
                <td>{m.email || "—"}</td>
                <td>{m.phone || "—"}</td>
                <td>{m.gender || "—"}</td>
                <td>{m.department || "—"}</td>
                <td>{m.yearOfStudy || m.year || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mh-card" style={{ background: "#ffffff" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 15 }}>Mentor Details</h3>
            <small style={{ color: "#6B7280" }}>
              {mentorEditsRemaining > 0
                ? `Student can add/edit mentor up to 2 times (${mentorEditsRemaining} of 2 remaining)`
                : "Mentor details locked (2/2 updates used)"}
            </small>
          </div>
          {isLeader && mentorEditsRemaining > 0 && !editingMentor && (
            <button
              type="button"
              className="mh-btn mh-btn-primary"
              onClick={() => {
                setMentorForm({
                  name: team.mentor?.name || "",
                  designation: team.mentor?.designation || "",
                  organization: team.mentor?.organization || team.mentor?.institution || "",
                  email: team.mentor?.email || "",
                  phone: team.mentor?.phone || "",
                });
                setEditingMentor(true);
              }}
            >
              <Edit3 size={14} /> {team.mentor?.name ? "Edit Mentor" : "Add Mentor"} ({mentorEditsRemaining} left)
            </button>
          )}
          {mentorEditsRemaining === 0 && (
            <span className="mh-badge orange"><Lock size={12} /> Locked (2/2 used)</span>
          )}
        </div>

        {editingMentor ? (
          <form onSubmit={handleSaveMentor} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
            <input
              className="mh-input"
              required
              placeholder="Mentor Name *"
              value={mentorForm.name}
              onChange={(e) => setMentorForm((p) => ({ ...p, name: e.target.value }))}
            />
            <input
              className="mh-input"
              required
              placeholder="Designation *"
              value={mentorForm.designation}
              onChange={(e) => setMentorForm((p) => ({ ...p, designation: e.target.value }))}
            />
            <input
              className="mh-input"
              required
              placeholder="Organization *"
              value={mentorForm.organization}
              onChange={(e) => setMentorForm((p) => ({ ...p, organization: e.target.value }))}
            />
            <input
              className="mh-input"
              type="email"
              required
              placeholder="Mentor Email *"
              value={mentorForm.email}
              onChange={(e) => setMentorForm((p) => ({ ...p, email: e.target.value }))}
            />
            <input
              className="mh-input"
              type="tel"
              required
              placeholder="Mentor Phone *"
              value={mentorForm.phone}
              onChange={(e) => setMentorForm((p) => ({ ...p, phone: e.target.value }))}
            />
            <div style={{ gridColumn: "1 / -1", display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button type="button" className="mh-btn mh-btn-ghost" disabled={savingMentor} onClick={() => setEditingMentor(false)}>
                Cancel
              </button>
              <button type="submit" className="mh-btn mh-btn-primary" disabled={savingMentor}>
                {savingMentor ? "Saving..." : "Save Mentor"}
              </button>
            </div>
          </form>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 14 }}>
            <div><small style={{ color: "#6B7280" }}>Mentor Name</small><div><b>{team.mentor?.name || "Not Assigned"}</b></div></div>
            <div><small style={{ color: "#6B7280" }}>Designation</small><div><b>{team.mentor?.designation || "—"}</b></div></div>
            <div><small style={{ color: "#6B7280" }}>Organization</small><div><b>{team.mentor?.organization || team.mentor?.institution || "—"}</b></div></div>
            <div><small style={{ color: "#6B7280" }}>Email</small><div><b>{team.mentor?.email || "—"}</b></div></div>
            <div><small style={{ color: "#6B7280" }}>Phone</small><div><b>{team.mentor?.phone || "—"}</b></div></div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * IDEA SUBMISSION — inner sidebar styles + Phase 1 form defaults
 * ============================================================================ */
const HS_STYLES = `
.hs-content { min-width:0; }
.up-zone { position:relative; display:flex; align-items:center; gap:14px; padding:16px 18px; border:2px dashed #E5E7EB; border-radius:14px; background:#fff; cursor:pointer; transition:border-color .15s, background .15s; }
.up-zone:hover, .up-zone.drag { border-color:#F5C518; background:#fff; }
.up-zone:focus-within { box-shadow:0 0 0 4px rgba(245,197,24,.3); }
.up-zone.off { opacity:.5; cursor:not-allowed; }
.up-zone input { position:absolute; inset:0; width:100%; height:100%; opacity:0; cursor:pointer; }
.up-zone.off input { cursor:not-allowed; }
.up-icon { display:grid; place-items:center; flex:none; width:44px; height:44px; border-radius:12px; background:#fff; border:1px solid #E5E7EB; color:#17130a; }
.up-text { display:flex; flex-direction:column; gap:2px; min-width:0; flex:1; }
.up-text b { font-size:14px; font-weight:600; font-family:inherit; letter-spacing:normal; color:#1F2937; }
.up-text small { font-size:12px; font-weight:500; font-family:inherit; color:#6B7280; }
.up-btn { flex:none; padding:8px 14px; border-radius:9px; background:#17130a; color:#fff; font:700 12.5px inherit; font-family:inherit; }
.up-chip { display:flex; align-items:center; gap:10px; padding:10px 12px; border:1px solid #BBF7D0; background:#F0FDF4; border-radius:12px; }
.up-ok { display:grid; place-items:center; flex:none; width:24px; height:24px; border-radius:50%; background:#16A34A; color:#fff; }
.up-name { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:700; font-size:13px; color:#14532D; }
.up-size { flex:none; font-size:12px; color:#6B7280; }
.up-chip button { display:grid; place-items:center; border:0; background:transparent; color:#6B7280; cursor:pointer; padding:5px; border-radius:7px; }
.up-chip button:hover { background:#FEE2E2; color:#B91C1C; }
.up-list { display:flex; flex-direction:column; gap:8px; margin-top:8px; }
.tk-hero { position:relative; background:#fff; border:1px solid #E5E7EB; border-top:4px solid #F5C518; border-radius:18px; padding:14px 20px 16px; box-shadow:0 14px 34px -22px rgba(23,19,10,.35); }
.tk-hero-top { display:flex; justify-content:space-between; align-items:flex-start; gap:14px; flex-wrap:wrap; }
.tk-hero-left { display:flex; align-items:center; gap:14px; min-width:0; }
.tk-check { display:grid; place-items:center; flex:none; width:38px; height:38px; border-radius:50%; background:#16A34A; color:#fff; box-shadow:0 0 0 5px #DCFCE7; }
.tk-hero h2 { margin:0; font-size:20px; font-weight:800; color:#17130a; }
.tk-sub { margin:3px 0 0; color:#6B7280; font-size:13.5px; }
.tk-status { padding:6px 14px; border-radius:999px; background:#FFF3B8; border:1px solid #F5C518; color:#7A5B00; font-weight:800; font-size:12.5px; }
.tk-id { display:flex; align-items:center; gap:12px; flex-wrap:wrap; margin-top:12px; padding:6px 12px; border:1px dashed #D1D5DB; border-radius:12px; }
.tk-id small { color:#6B7280; font-size:12px; }
.tk-id b { font-size:16px; letter-spacing:.03em; color:#17130a; }
.tk-copy { display:inline-flex; align-items:center; gap:6px; margin-left:auto; padding:5px 10px; border:1px solid #E5E7EB; border-radius:9px; background:#fff; font:700 12.5px inherit; font-family:inherit; color:#17130a; cursor:pointer; }
.tk-copy:hover { border-color:#F5C518; }
.tk-steps { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); margin-top:14px; }
.tk-step { position:relative; text-align:center; padding:0 6px; }
.tk-step::before { content:""; position:absolute; top:13px; left:-50%; width:100%; height:3px; background:#E5E7EB; }
.tk-step:first-child::before { display:none; }
.tk-step.done::before, .tk-step.current::before { background:#F5C518; }
.tk-node { position:relative; z-index:1; display:grid; place-items:center; width:28px; height:28px; margin:0 auto 4px; border-radius:50%; background:#fff; border:3px solid #E5E7EB; color:#9CA3AF; font-weight:800; font-size:12px; }
.tk-step.done .tk-node { background:#16A34A; border-color:#16A34A; color:#fff; }
.tk-step.current .tk-node { border-color:#F5C518; color:#17130a; box-shadow:0 0 0 4px #FFF3B8; }
.tk-step b { display:block; font-size:13px; color:#17130a; }
.tk-step small { display:block; margin-top:0; font-size:11.5px; color:#6B7280; overflow-wrap:anywhere; }
.tk-tiles { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; }
.tk-tile { display:flex; gap:12px; align-items:flex-start; padding:16px; background:#fff; border:1px solid #E5E7EB; border-radius:16px; min-width:0; }
.tk-tile.wide { grid-column:1/-1; }
.tk-tile { transition:transform .2s ease, box-shadow .2s ease, border-color .2s ease; animation:tk-rise .45s ease both; }
.tk-tile:nth-child(1) { animation-delay:.05s; }
.tk-tile:nth-child(2) { animation-delay:.12s; }
.tk-tile:nth-child(3) { animation-delay:.19s; }
.tk-tile:nth-child(4) { animation-delay:.26s; }
.tk-tile:hover { transform:translateY(-3px); border-color:#F5C518; box-shadow:0 12px 24px -14px rgba(23,19,10,.35); }
.tk-tile-ico { transition:background .2s ease, color .2s ease, border-color .2s ease, transform .2s ease; }
.tk-tile:hover .tk-tile-ico { background:#F5C518; border-color:#F5C518; transform:scale(1.08); }
@keyframes tk-rise { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }
@media (prefers-reduced-motion:reduce) { .tk-tile { animation:none; transition:none; } .tk-tile:hover, .tk-tile:hover .tk-tile-ico { transform:none; } }
.tk-tile-ico { display:grid; place-items:center; flex:none; width:38px; height:38px; border-radius:11px; background:#fff; border:1px solid #E5E7EB; color:#17130a; }
.tk-tile small { display:block; font-size:12px; color:#6B7280; margin-bottom:2px; }
.tk-tile b { font-size:14.5px; color:#17130a; overflow-wrap:anywhere; }
.tk-feed { background:#fff; border:1px solid #E5E7EB; border-radius:18px; padding:22px 24px; }
.tk-feed-head { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-bottom:6px; }
.tk-feed-head h3 { margin:0; font-size:17px; font-weight:800; }
.tk-link { border:0; background:transparent; color:#6B7280; font:700 12.5px inherit; font-family:inherit; cursor:pointer; text-decoration:underline; text-underline-offset:3px; }
.tk-link:hover { color:#17130a; }
.tk-list { list-style:none; margin:14px 0 0; padding:0; }
.tk-list li { position:relative; display:flex; gap:14px; padding-bottom:16px; }
.tk-list li:last-child { padding-bottom:0; }
.tk-list li::before { content:""; position:absolute; left:15px; top:34px; bottom:-2px; width:2px; background:#F3E7A6; }
.tk-list li:last-child::before { display:none; }
.tk-dot { display:grid; place-items:center; flex:none; width:32px; height:32px; border-radius:50%; background:#F5C518; color:#17130a; }
.tk-dot.ok { background:#16A34A; color:#fff; }
.tk-dot.muted { background:#F3F4F6; color:#9CA3AF; }
.tk-item { flex:1; min-width:0; padding:10px 14px; border:1px solid #EEF0F3; border-radius:12px; background:#fff; }
.tk-item b { display:block; font-size:14px; color:#17130a; }
.tk-item p { margin:2px 0 4px; font-size:13px; color:#374151; }
.tk-item small { font-size:12px; color:#6B7280; }
.tk-list li.draft .tk-item { background:#FAFAFA; }
@media (max-width:900px) { .tk-tiles { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media (max-width:640px) {
  .tk-tiles { grid-template-columns:minmax(0,1fr); }
  .tk-steps { grid-template-columns:repeat(2,minmax(0,1fr)); row-gap:18px; }
  .tk-step::before { display:none; }
  .tk-copy { margin-left:0; }
}
@media (max-width:560px) { .up-btn { display:none; } }
`;


const EMPTY_P1 = { id: null, problemId: "", ppt: null, documents: [], groupPhoto: null, prototypeVideo: null };

const EMPTY_P2 = {
  id: null, projectTitle: "", updatedProblemStatement: "", detailedSolution: "",
  technicalArchitecture: "", systemDesign: "", technologiesUsed: "",
  prototypeDescription: "", expectedImpact: "", futureScope: "", demoVideoLink: "", documents: [],
};

const readFile = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve({ name: file.name, type: file.type, size: file.size, dataUrl: r.result });
    r.onerror = reject;
    r.readAsDataURL(file);
  });

// Keep the total upload under what the server accepts (files travel as base64, ~37% bigger).
// Set this a little below your server's body limit, e.g. limit "50mb" -> 30 here.
const MAX_TOTAL_MB = 30;
const p1Bytes = (f) => [f.ppt, f.groupPhoto, f.prototypeVideo, ...(f.documents || [])].reduce((n, d) => n + (d?.size || 0), 0);

// shrink a big photo before upload: max 1600px, JPEG 80%
const compressImage = (file, maxDim = 1600, quality = 0.8) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const dataUrl = c.toDataURL("image/jpeg", quality);
      resolve({ name: file.name.replace(/\.[^.]+$/, "") + ".jpg", type: "image/jpeg", size: Math.round(dataUrl.length * 0.75), dataUrl });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read image")); };
    img.src = url;
  });

// does a dropped file match an <input accept="..."> list?
const matchesAccept = (file, accept) =>
  !accept || accept.split(",").some((a) => {
    const t = a.trim().toLowerCase();
    if (t.startsWith(".")) return file.name.toLowerCase().endsWith(t);
    if (t.endsWith("/*")) return file.type.startsWith(t.slice(0, -1));
    return file.type === t;
  });

const fmtSize = (n = 0) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function HackathonStudentPortal({ cat, setCat, meData, problems, refresh, subTab: subTabProp, setSubTab: setSubTabProp, teamSub: teamSubProp, setTeamSub: setTeamSubProp, onToggleSidebar }) {
  const { user, showToast } = useApp();
  const {
    settings = {},
    hackathonEnrolled = false,
    team,
    members = [],
    sentInvitations = [],
    myInvitations = [],
    phase1Drafts = [],
    phase1Submissions = [],
    phase2Submissions = [],
    trackingHistory = [],
    availabilitySlots = [],
    teamAvailability = [],
    schedules = [],
    meetings = [],
    phase1Result,
    phase2Unlocked,
    finalResult,
    certificates = [],
    notifications = [],
    stages = [],
  } = meData || {};

  const uId = String(user?.id || user?._id || "");
  const isLeader = !team || team.leaderId === uId || user?.role === "admin";

  /* ---------- Admin open/close switches (Hackathon Settings) ----------
   * When the admin sets Registration / Phase 1 / Phase 2 to "Closed",
   * the matching student page is replaced by a locked screen.
   * The latest settings are re-checked every 30 seconds and when the tab regains focus,
   * so students do not have to reload the page. */
  const [liveSettings, setLiveSettings] = useState(null);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await hackathonAPI.getPublicData();
        const s = r?.data?.settings || r?.settings;
        if (alive && s) setLiveSettings(s);
      } catch {
        /* keep the last known settings */
      }
    };
    load();
    const t = setInterval(load, 30000);
    window.addEventListener("focus", load);
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener("focus", load);
    };
  }, []);
  // live value first, then what /hackathon/me returned. Only an explicit `false` locks.
  const flag = (k) => liveSettings?.[k] ?? settings[k];
  const phase1Locked = flag("phase1Open") === false;
  const registrationLocked = flag("registrationOpen") === false;
  const phase2Locked = flag("phase2Open") === false;
  // Admin "Phase 2 = Open" opens it for students. Admin "Closed" locks it.
  // If the setting is not available yet, fall back to the team's own Phase 1 selection.
  const phase2Access = flag("phase2Open") === true || (Boolean(phase2Unlocked) && !phase2Locked);
  const lockCard = (title, text) => (
    <div className="mh-card" style={{ textAlign: "center", padding: 40 }}>
      <Lock size={34} color="#9CA3AF" style={{ marginBottom: 8 }} />
      <h3 style={{ margin: "0 0 6px" }}>{title}</h3>
      <p style={{ color: "#6B7280", margin: 0 }}>{text}</p>
    </div>
  );

  // Sub-tabs inside each of the 5 sidebar categories
  const [localTeamSub, setLocalTeamSub] = useState("details"); // details | progress — controlled by the sidebar when the shell passes it in
  const teamSub = teamSubProp ?? localTeamSub;
  const setTeamSub = setTeamSubProp ?? setLocalTeamSub;
  // phase1 | phase2 — controlled by the main sidebar when the shell passes it in
  const [localSub, setLocalSub] = useState("phase1");
  const subTab = subTabProp ?? localSub;
  const setSubTab = setSubTabProp ?? setLocalSub;
  const [showAvailForm, setShowAvailForm] = useState(false); // re-open the availability form after a submission
  const [resSub, setResSub] = useState("p1result");        // p1result | final | notifications | profile

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [busy, setBusy] = useState(false);

  // Problem filter & detail modal
  const [psMode, setPsMode] = useState("book"); // book | list
  const [psSearch, setPsSearch] = useState("");
  const [psTheme, setPsTheme] = useState("All");
  const [psTrack, setPsTrack] = useState("All");
  const [activePs, setActivePs] = useState(null);

  // Student Availability Asking Form
  const [availReq, setAvailReq] = useState({
    phase: "phase2_meeting",
    preferredDate: "",
    preferredTime: "10:00 AM - 11:00 AM",
    alternateDate: "",
    mode: "Online (Google Meet)",
    session: "Forenoon", // Forenoon | Afternoon
    notes: "",
  });

  const [p1Form, setP1Form] = useState(EMPTY_P1);
  const [p2Form, setP2Form] = useState(EMPTY_P2);
  const [showDrafts, setShowDrafts] = useState(false); // draft saves are hidden in the tracking list by default
  const [p1Error, setP1Error] = useState("");   // shown right above the Submit button
  const [localP1, setLocalP1] = useState(null); // submission just accepted, shown even before the server list refreshes

  // A saved Phase 1 draft lives in the same form: load it back whenever the page opens
  const latestDraft = [...phase1Drafts].sort(
    (a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
  )[0];
  const draftLoaded = useRef(null);
  useEffect(() => {
    if (!latestDraft || draftLoaded.current === latestDraft.id) return;
    draftLoaded.current = latestDraft.id;
    setP1Form((cur) => ({
      ...EMPTY_P1,
      ...latestDraft,
      documents: latestDraft.documents || [],
      problemId: cur.problemId || latestDraft.problemId || "",
    }));
  }, [latestDraft]);

  /* ---------- file helpers ---------- */

  // single file slot: ppt / groupPhoto / prototypeVideo
  const attachOne = async (file, key, maxMB) => {
    if (!file) return;
    if (file.size > maxMB * 1024 * 1024) return showToast(`${file.name} exceeds ${maxMB}MB limit`, "error");
    try {
      const doc = key === "groupPhoto" && file.type.startsWith("image/")
        ? await compressImage(file).catch(() => readFile(file))
        : await readFile(file);
      setP1Form((p) => ({ ...p, [key]: doc }));
    } catch {
      showToast(`Could not read ${file.name}`, "error");
    }
  };

  // up to 5 supporting documents (Phase 1)
  const attachDocs = async (files) => {
    const room = 5 - p1Form.documents.length;
    if (files.length > room) showToast(`You can attach only 5 documents (${Math.max(room, 0)} slot(s) left)`, "error");
    const ok = files.slice(0, Math.max(room, 0)).filter((f) => {
      if (f.size > 5 * 1024 * 1024) { showToast(`${f.name} exceeds 5MB limit`, "error"); return false; }
      return true;
    });
    try {
      const docs = await Promise.all(ok.map(readFile));
      setP1Form((p) => ({ ...p, documents: [...p.documents, ...docs] }));
    } catch {
      showToast("Could not read one of the files", "error");
    }
  };

  const removeDoc = (i) => setP1Form((p) => ({ ...p, documents: p.documents.filter((_, j) => j !== i) }));

  // Phase 2 documents (unchanged behaviour)
  const handleFileAttach = (e, setter) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      if (file.size > 5 * 1024 * 1024) {
        showToast(`${file.name} exceeds 5MB limit`, "error");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setter((prev) => ({
          ...prev,
          documents: [...(prev.documents || []), { name: file.name, type: file.type, size: file.size, dataUrl: reader.result }],
        }));
      };
      reader.readAsDataURL(file);
    });
  };

  /* ---------- handlers ---------- */

  const handleRequestAvailability = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      const res = await hackathonAPI.requestAvailability(availReq);
      showToast(res.message || "Availability submitted!");
      setAvailReq((p) => ({ ...p, preferredDate: "", alternateDate: "", notes: "" }));
      await refresh();
    } catch (err) {
      showToast(err.message || "Failed to submit availability", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!team) return;
    try {
      setBusy(true);
      const res = await hackathonAPI.inviteMember(team.teamId, { email: inviteEmail, name: inviteName });
      showToast(res.message || "Invitation sent!");
      setInviteEmail("");
      setInviteName("");
      await refresh();
    } catch (err) {
      showToast(err.message || "Failed to invite", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleRespondInvite = async (invId, decision) => {
    try {
      setBusy(true);
      const res = await hackathonAPI.respondInvitation(invId, decision);
      showToast(res.message || `Invitation ${decision}`);
      await refresh();
    } catch (err) {
      showToast(err.message || "Failed to respond", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleSavePhase1 = async (isDraft = false) => {
    const picked = (problems || []).find((p) => String(p.id) === String(p1Form.problemId));
    const fail = (msg) => { setP1Error(msg); showToast(msg, "error"); };
    setP1Error("");

    if (phase1Locked) return fail("Phase 1 is locked by the admin. Submissions are closed.");
    if (!team) return fail("Create your team first (Team & Mentor).");
    // every field is optional, but a completely empty form has nothing to save
    const empty = !p1Form.problemId && !p1Form.ppt && !p1Form.groupPhoto && !p1Form.prototypeVideo && p1Form.documents.length === 0;
    if (empty) return fail(isDraft ? "Add something to the form before saving a draft." : "Add at least one item (problem statement or a file) before submitting.");

    const totalMB = p1Bytes(p1Form) / 1048576;
    if (totalMB > MAX_TOTAL_MB) {
      return fail(`Your files total ${totalMB.toFixed(1)} MB. Keep the total under ${MAX_TOTAL_MB} MB (use a shorter or compressed video, or a smaller PPT).`);
    }

    try {
      setBusy(true);
      const res = await hackathonAPI.savePhase1({
        ...p1Form,
        projectTitle: picked?.title || p1Form.projectTitle || "",
        // the server used to require these text fields; keep them filled so it accepts the new form
        problemDescription: picked?.description || p1Form.problemDescription || "",
        proposedSolution: p1Form.proposedSolution || "Refer to the attached PPT.",
        teamName: team.teamName,
        teamId: team.teamId,
        leaderName: team.leaderName || team.leader?.name,
        leaderEmail: team.leader?.email || user?.email,
        collegeName: team.collegeName,
        leaderPhone: team.leader?.phone,
        isDraft,
      });
      if (res?.success === false) throw new Error(res.message || "The server rejected the submission.");
      showToast(res?.message || (isDraft ? "Draft saved!" : "Phase 1 submitted!"));

      if (isDraft) {
        // stay on the same form; remember the draft id so the next save updates it
        const savedId = res?.data?.id ?? res?.data?.draft?.id ?? res?.data?.submission?.id;
        if (savedId) setP1Form((p) => ({ ...p, id: savedId }));
        await refresh();
      } else {
        const d = res?.data?.submission || res?.data || {};
        setLocalP1({
          id: d.id,
          submissionId: d.submissionId || d.id || "—",
          projectTitle: picked?.title || d.projectTitle || "",
          problemCode: picked?.problemCode || d.problemCode || "",
          status: d.status || "Submitted",
          submittedAt: d.submittedAt || new Date().toISOString(),
        });
        setP1Form(EMPTY_P1);
        setSubTab("phase1"); // the tracking view opens straight away
        try { await refresh(); } catch { /* the local copy above keeps the tracking view on screen */ }
      }
    } catch (err) {
      const status = err.response?.status;
      const msg = err.response?.data?.message || err.message || "";
      fail(
        status === 413 || /too large/i.test(msg)
          ? `The server rejected the upload as too large (${(p1Bytes(p1Form) / 1048576).toFixed(1)} MB). Use smaller files, or ask the admin to raise the server upload limit.`
          : msg || "Could not submit. Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleBookSlot = async (slotId, phase) => {
    try {
      setBusy(true);
      const res = await hackathonAPI.bookAvailability({ slotId, phase });
      showToast(res.message || "Slot booked!");
      await refresh();
    } catch (err) {
      showToast(err.message || "Failed to book slot", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleSavePhase2 = async (isDraft) => {
    if (phase2Locked) return showToast("Phase 2 is locked by the admin. Submissions are closed.", "error");
    try {
      setBusy(true);
      const res = await hackathonAPI.savePhase2({ ...p2Form, isDraft });
      showToast(res.message || "Phase 2 saved!");
      await refresh();
    } catch (err) {
      showToast(err.message || "Failed to save Phase 2", "error");
    } finally {
      setBusy(false);
    }
  };

  /* ============================================================================
   * 1. TEAM & MENTOR (SIH Team Detail + Progress + Invitations)
   * ============================================================================ */
  if (cat === "team") {
    return (
      <div>
        {teamSub === "details" && (
          !team ? (
            registrationLocked
              ? lockCard("Registration is closed", "Team registration is currently closed by the admin.")
              : <TeamRegistrationForm problems={problems} enrolled={hackathonEnrolled} refresh={refresh} />
          ) : (
            <TeamDetail team={team} members={members} isLeader={isLeader} refresh={refresh} />
          )
        )}

        {/* 10-stage progress tracker drawn as a flow diagram */}
        {teamSub === "progress" && <HackathonProgressTracker stages={stages} />}
      </div>
    );
  }

  /* ============================================================================
   * 2. PROBLEM STATEMENTS (All 29 Official HackForge 2026-27 Statements)
   * ============================================================================ */
  if (cat === "problems") {
    const themes = ["All", ...new Set((problems || []).map((p) => p.domain))];
    const tracks = ["All", "Software", "Hardware"];
    const list = (problems || []).filter((p) => {
      if (psTheme !== "All" && p.domain !== psTheme) return false;
      if (psTrack !== "All" && p.category !== psTrack) return false;
      if (psSearch && !`${p.problemCode} ${p.title} ${p.domain}`.toLowerCase().includes(psSearch.toLowerCase())) return false;
      return true;
    });
    // compact header: less padding and smaller title/buttons so the card is shorter
    const compactBtn = { padding: "5px 12px", minHeight: 0, fontSize: 13 };

    return (
      <div>
        <div className="mh-card" style={{ marginBottom: 10, padding: "8px 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: psMode === "list" ? 8 : 0 }}>
            <h2 style={{ margin: 0, fontSize: 16 }}>Maatram HackForge 2026–27 Problem Statements ({list.length})</h2>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button type="button" style={compactBtn} className={`mh-btn ${psMode === "book" ? "mh-btn-primary" : "mh-btn-ghost"}`} onClick={() => setPsMode("book")}>
                <BookOpen size={14} /> Catalogue Book
              </button>
              <button type="button" style={compactBtn} className={`mh-btn ${psMode === "list" ? "mh-btn-primary" : "mh-btn-ghost"}`} onClick={() => setPsMode("list")}>
                <List size={14} /> Table View
              </button>
            </div>
          </div>
          {psMode === "list" && (
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <input className="mh-input" style={{ flex: "1 1 240px" }} placeholder="Search by ID (e.g. MH26-01) or title..." value={psSearch} onChange={(e) => setPsSearch(e.target.value)} />
              <select className="mh-select" style={{ width: 220 }} value={psTheme} onChange={(e) => setPsTheme(e.target.value)}>
                {themes.map((t) => <option key={t} value={t}>{t === "All" ? "All Themes" : t}</option>)}
              </select>
              <select className="mh-select" style={{ width: 150 }} value={psTrack} onChange={(e) => setPsTrack(e.target.value)}>
                {tracks.map((tr) => <option key={tr} value={tr}>{tr === "All" ? "All Tracks" : tr}</option>)}
              </select>
            </div>
          )}
        </div>

        {psMode === "book" ? (
          <HackathonProblemBook
            problems={problems || []}
            onSelect={(p) => {
              setP1Form((f) => ({ ...f, problemId: p.id }));
              setCat("submission");
              setSubTab("phase1");
            }}
          />
        ) : (
          <div className="mh-table-wrap">
            <table className="mh-table">
              <thead>
                <tr><th>ID</th><th>Track</th><th>Problem Statement</th><th>Theme</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id}>
                    <td><span className="mh-badge yellow" style={{ background: "#000", color: "#fff", borderColor: "#000" }}>{p.problemCode}</span></td>
                    <td><span className={`mh-badge ${p.category === "Hardware" ? "purple" : "blue"}`}>{p.category}</span></td>
                    <td><b>{p.title}</b></td>
                    <td>{p.domain}</td>
                    <td style={{ display: "flex", gap: 6 }}>
                      <button className="mh-btn mh-btn-ghost" onClick={() => setActivePs(p)}><Eye size={13} /> Details</button>
                      <button className="mh-btn mh-btn-primary" onClick={() => { setP1Form((f) => ({ ...f, problemId: p.id })); setCat("submission"); setSubTab("phase1"); }}>
                        Select
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activePs && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={() => setActivePs(null)}>
            <div className="mh-card" style={{ maxWidth: 680, width: "100%", maxHeight: "86vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 12 }}>
                <div>
                  <span className="mh-badge yellow" style={{ background: "#000", color: "#fff", borderColor: "#000" }}>{activePs.problemCode} · {activePs.category} · {activePs.domain}</span>
                  <h2 style={{ margin: "6px 0 0", fontSize: 19 }}>{activePs.title}</h2>
                </div>
                <button className="mh-btn mh-btn-ghost" onClick={() => setActivePs(null)}><X size={16} /></button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13.5, lineHeight: 1.6 }}>
                <div><b>Background:</b> {activePs.background}</div>
                <div><b>The Challenge:</b> {activePs.description}</div>
                {activePs.challenges && <div><b>Key Requirements:</b> {activePs.challenges}</div>}
                <div><b>Expected Solution:</b> {activePs.expectedSolution}</div>
                {activePs.starterKit && <div><b>Starter Kit:</b> {activePs.starterKit}</div>}
              </div>
              <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button className="mh-btn mh-btn-ghost" onClick={() => setActivePs(null)}>Close</button>
                <button className="mh-btn mh-btn-primary" onClick={() => { setP1Form((f) => ({ ...f, problemId: activePs.id })); setActivePs(null); setCat("submission"); setSubTab("phase1"); }}>
                  Use in Phase 1 Submission
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ============================================================================
   * 3. IDEA SUBMISSION (sub-pages are chosen from the main left sidebar)
   * ============================================================================ */
  if (cat === "submission") {
    // Auto-filled, read-only team details
    const leaderInfo = {
      teamName: team?.teamName,
      teamId: team?.teamId,
      leaderName: team?.leaderName || team?.leader?.name || user?.fullName || user?.name,
      email: team?.leader?.email || user?.email,
      college: team?.collegeName,
      phone: team?.leader?.phone || user?.phone,
    };
    const ro = { className: "mh-input", readOnly: true, style: { background: "#F9FAFB", color: "#4B5563" } };

    // Latest submitted Phase 1 proposal (drives the tracking view)
    const latestP1 = [...phase1Submissions].sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0))[0] || localP1;
    const fmtDate = (d) => (d ? new Date(d).toLocaleString() : "—");
    const timeline = trackingHistory.length
      ? trackingHistory
      : latestP1
        ? [{ id: "submitted", phase: "Phase 1", status: "Submitted", note: "Your proposal was received.", createdAt: latestP1.submittedAt }]
        : [];

    const p1TotalMB = p1Bytes(p1Form) / 1048576;

    // same menu button as the top bar, so the sidebar can be opened/closed from this page too
    const menuBtn = onToggleSidebar ? (
      <button type="button" className="mhx-toggle" title="Open or close sidebar" aria-label="Toggle sidebar" onClick={onToggleSidebar}>
        <Menu size={18} />
      </button>
    ) : null;

    const isDraftEntry = (h) => /draft/i.test(`${h.status || ""} ${h.note || ""}`);
    const mainTimeline = timeline.filter((h) => !isDraftEntry(h));
    const draftCount = timeline.length - mainTimeline.length;
    const shownTimeline = showDrafts ? timeline : mainTimeline;
    const resultOut = Boolean(settings.phase1ResultsPublished && phase1Result);
    const steps = latestP1 ? [
      { label: "Submitted", note: fmtDate(latestP1.submittedAt), state: "done" },
      { label: "Under review", note: resultOut ? "Completed" : "In progress", state: resultOut ? "done" : "current" },
      { label: "Result", note: resultOut ? phase1Result.decision : "Not published yet", state: resultOut ? "done" : "todo" },
      { label: "Phase 2", note: phase2Unlocked ? "Unlocked" : "Locked", state: phase2Unlocked ? "done" : "todo" },
    ] : [];
    const copyId = async () => {
      try { await navigator.clipboard.writeText(String(latestP1.submissionId)); showToast("Submission ID copied"); }
      catch { showToast("Could not copy. Select the ID and copy it.", "error"); }
    };

    const dropzone = ({ accept, multiple = false, disabled = false, Icon, title, hint, onFiles }) => (
      <label
        className={`up-zone ${disabled ? "off" : ""}`}
        onDragOver={(e) => { e.preventDefault(); if (!disabled) e.currentTarget.classList.add("drag"); }}
        onDragLeave={(e) => e.currentTarget.classList.remove("drag")}
        onDrop={(e) => {
          e.preventDefault();
          e.currentTarget.classList.remove("drag");
          if (disabled) return;
          const all = Array.from(e.dataTransfer.files || []);
          const good = all.filter((f) => matchesAccept(f, accept));
          if (good.length < all.length) showToast("Some files were skipped: unsupported file type.", "error");
          if (good.length) onFiles(multiple ? good : good.slice(0, 1));
        }}
      >
        <input
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          onChange={(e) => { const f = Array.from(e.target.files || []); e.target.value = ""; if (f.length) onFiles(f); }}
        />
        <span className="up-icon"><Icon size={20} /></span>
        <span className="up-text"><b>{title}</b><small>{hint}</small></span>
        <span className="up-btn">Browse</span>
      </label>
    );

    const chip = (d, onRemove) => (
      <div className="up-chip">
        <span className="up-ok"><Check size={14} /></span>
        <span className="up-name" title={d.name}>{d.name}</span>
        <span className="up-size">{fmtSize(d.size)}</span>
        <button type="button" aria-label={`Remove ${d.name}`} onClick={onRemove}><X size={14} /></button>
      </div>
    );

    const fileSlot = (label, key, accept, maxMB, hint, Icon) => (
      <div className="mh-field full">
        <label>{label}</label>
        {p1Form[key]
          ? chip(p1Form[key], () => setP1Form((p) => ({ ...p, [key]: null })))
          : dropzone({ accept, Icon, title: `Upload ${label}`, hint, onFiles: (fs) => attachOne(fs[0], key, maxMB) })}
      </div>
    );

    return (
      <div className="hs-content">
        <style>{HS_STYLES}</style>
        {subTab === "phase1" && (
          !team ? <div className="mh-card">Create or join a team in <b>Team &amp; Mentor</b> first.</div> : latestP1 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="tk-hero">
                <div className="tk-hero-top">
                  <div className="tk-hero-left">
                    <span className="tk-check"><Check size={20} strokeWidth={3} /></span>
                    <div>
                      <h2>Phase 1 submitted</h2>
                    </div>
                  </div>
                  <span className="tk-status">{latestP1.status || "Submitted"}</span>
                </div>

                <div className="tk-id">
                  <small>Submission ID</small>
                  <b>{latestP1.submissionId || "—"}</b>
                  <button type="button" className="tk-copy" onClick={copyId}><Copy size={14} /> Copy</button>
                </div>

                <div className="tk-steps">
                  {steps.map((st, i) => (
                    <div key={st.label} className={`tk-step ${st.state}`}>
                      <span className="tk-node">
                        {st.state === "done" ? <Check size={14} strokeWidth={3} /> : st.label === "Phase 2" ? <Lock size={12} /> : i + 1}
                      </span>
                      <b>{st.label}</b>
                      <small>{st.note}</small>
                    </div>
                  ))}
                </div>
              </div>

              <div className="tk-tiles">
                <div className="tk-tile wide">
                  <span className="tk-tile-ico"><FileText size={18} /></span>
                  <div><small>Project title</small><b>{latestP1.projectTitle || "—"}</b></div>
                </div>
                <div className="tk-tile">
                  <span className="tk-tile-ico"><Lightbulb size={18} /></span>
                  <div><small>Problem statement</small><b>{latestP1.problemCode || "—"}</b></div>
                </div>
                <div className="tk-tile">
                  <span className="tk-tile-ico"><Calendar size={18} /></span>
                  <div><small>Submitted on</small><b>{fmtDate(latestP1.submittedAt)}</b></div>
                </div>
                <div className="tk-tile">
                  <span className="tk-tile-ico"><Users size={18} /></span>
                  <div><small>Team</small><b>{team.teamName} ({team.teamId})</b></div>
                </div>
              </div>

              <div className="tk-feed">
                <div className="tk-feed-head">
                  <h3>Activity</h3>
                  {draftCount > 0 && (
                    <button type="button" className="tk-link" onClick={() => setShowDrafts((v) => !v)}>
                      {showDrafts ? "Hide draft saves" : `Show draft saves (${draftCount})`}
                    </button>
                  )}
                </div>
                <ol className="tk-list">
                  {shownTimeline.map((h, i) => {
                    const draft = isDraftEntry(h);
                    const ok = /submitted|selected/i.test(h.status || "") && !draft;
                    return (
                      <li key={h.id || i} className={draft ? "draft" : ""}>
                        <span className={`tk-dot ${draft ? "muted" : ok ? "ok" : ""}`}>
                          {draft ? <Edit3 size={14} /> : ok ? <Check size={16} strokeWidth={3} /> : <FileText size={14} />}
                        </span>
                        <div className="tk-item">
                          <b>{h.phase} · {h.status}</b>
                          {h.note && <p>{h.note}</p>}
                          <small>{fmtDate(h.createdAt)}</small>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
          ) : phase1Locked ? (
            lockCard("Phase 1 is locked", "Submissions are closed right now. Please wait for the admin to open it.")
          ) : (
            <div className="mh-card">
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>{menuBtn}<h2 style={{ margin: 0 }}>Phase 1 – Idea Submission</h2></div>
              <div className="mh-form-grid">
                <div className="mh-field full">
                  <label>Pick a Problem Statement</label>
                  <select className="mh-select" value={p1Form.problemId} onChange={(e) => setP1Form({ ...p1Form, problemId: e.target.value })}>
                    <option value="">Select Problem Statement...</option>
                    {(problems || []).map((p) => <option key={p.id} value={p.id}>{p.problemCode} — {p.title}</option>)}
                  </select>
                </div>

                <div className="mh-field"><label>Team Name</label><input {...ro} value={leaderInfo.teamName || ""} /></div>
                <div className="mh-field"><label>Team ID</label><input {...ro} value={leaderInfo.teamId || ""} /></div>
                <div className="mh-field"><label>Team Lead Name</label><input {...ro} value={leaderInfo.leaderName || ""} /></div>
                <div className="mh-field"><label>Email ID</label><input {...ro} value={leaderInfo.email || ""} /></div>
                <div className="mh-field"><label>College Name</label><input {...ro} value={leaderInfo.college || ""} /></div>
                <div className="mh-field"><label>Lead Phone Number</label><input {...ro} value={leaderInfo.phone || ""} /></div>

                {fileSlot("PPT", "ppt", ".ppt,.pptx,.pdf", 10, "PPT / PPTX / PDF · max 10MB", Presentation)}

                <div className="mh-field full">
                  <label>Documents (max 5)</label>
                  {dropzone({
                    multiple: true,
                    disabled: p1Form.documents.length >= 5,
                    accept: ".pdf,.doc,.docx,.ppt,.pptx,image/*",
                    Icon: Paperclip,
                    title: p1Form.documents.length >= 5 ? "Document limit reached" : "Upload supporting documents",
                    hint: `PDF, DOC, PPT or images · max 5MB each · ${p1Form.documents.length} / 5 attached`,
                    onFiles: attachDocs,
                  })}
                  {p1Form.documents.length > 0 && (
                    <div className="up-list">
                      {p1Form.documents.map((d, i) => <React.Fragment key={`${d.name}-${i}`}>{chip(d, () => removeDoc(i))}</React.Fragment>)}
                    </div>
                  )}
                </div>

                {fileSlot("Group Photo", "groupPhoto", "image/*", 5, "JPG / PNG · max 5MB", Camera)}
                {fileSlot("Prototype Video", "prototypeVideo", "video/*", 25, "MP4 / WebM · max 25MB", Video)}

                {isLeader && (
                  <>
                    {p1Error && (
                      <div className="mh-field full" role="alert" style={{ padding: 12, borderRadius: 10, background: "#FEF2F2", color: "#B91C1C", fontWeight: 700, fontSize: 13 }}>
                        {p1Error}
                      </div>
                    )}
                    <div className="mh-field full" style={{ fontSize: 12.5, color: p1TotalMB > MAX_TOTAL_MB ? "#B91C1C" : "#6B7280", fontWeight: p1TotalMB > MAX_TOTAL_MB ? 700 : 500 }}>
                      Total upload size: {p1TotalMB.toFixed(1)} MB / {MAX_TOTAL_MB} MB
                    </div>
                    <div className="mh-field full" style={{ display: "flex", flexDirection: "row", gap: 10 }}>
                      <button type="button" className="mh-btn mh-btn-ghost" disabled={busy} onClick={() => handleSavePhase1(true)}>Save Draft</button>
                      <button type="button" className="mh-btn mh-btn-primary" disabled={busy} onClick={() => handleSavePhase1(false)}>
                        <Upload size={14} /> {busy ? "Saving..." : "Submit Final Proposal"}
                      </button>
                      {p1Form.id && <span style={{ alignSelf: "center", fontSize: 12.5, color: "#6B7280" }}>Draft saved here. It stays in this form until you submit.</span>}
                    </div>
                  </>
                )}
              </div>
            </div>
          )
        )}

        {subTab === "phase2" && (
          !phase2Access ? (
            <div className="mh-card" style={{ textAlign: "center", padding: 36 }}>
              <Lock size={34} color="#9CA3AF" style={{ marginBottom: 8 }} />
              <h3>{phase2Locked ? "Phase 2 Closed" : "Phase 2 Locked"}</h3>
              <p style={{ color: "#6B7280" }}>
                {phase2Locked
                  ? "Phase 2 submissions are currently closed by the admin."
                  : "Phase 2 will open once the admin opens it for students."}
              </p>
            </div>
          ) : (
            <div className="mh-card">
              <h3 style={{ margin: "0 0 12px" }}>Phase 2 – Detailed Project Submission</h3>
              <div className="mh-form-grid">
                <div className="mh-field"><label>Project Title *</label><input className="mh-input" value={p2Form.projectTitle} onChange={(e) => setP2Form({ ...p2Form, projectTitle: e.target.value })} /></div>
                <div className="mh-field"><label>Demo Video Link</label><input className="mh-input" value={p2Form.demoVideoLink} onChange={(e) => setP2Form({ ...p2Form, demoVideoLink: e.target.value })} /></div>
                <div className="mh-field full"><label>Detailed Solution</label><textarea className="mh-textarea" rows={3} value={p2Form.detailedSolution} onChange={(e) => setP2Form({ ...p2Form, detailedSolution: e.target.value })} /></div>
                <div className="mh-field"><label>Technical Architecture</label><input className="mh-input" value={p2Form.technicalArchitecture} onChange={(e) => setP2Form({ ...p2Form, technicalArchitecture: e.target.value })} /></div>
                <div className="mh-field"><label>Technologies Used</label><input className="mh-input" value={p2Form.technologiesUsed} onChange={(e) => setP2Form({ ...p2Form, technologiesUsed: e.target.value })} /></div>
                <div className="mh-field full">
                  <label>Detailed Report PDF / PPT / Diagram</label>
                  <input type="file" multiple accept=".pdf,.ppt,.pptx,image/*" onChange={(e) => handleFileAttach(e, setP2Form)} />
                </div>
                {isLeader && (
                  <div className="mh-field full" style={{ display: "flex", flexDirection: "row", gap: 10 }}>
                    <button type="button" className="mh-btn mh-btn-ghost" disabled={busy} onClick={() => handleSavePhase2(true)}>Save Draft</button>
                    <button type="button" className="mh-btn mh-btn-primary" disabled={busy} onClick={() => handleSavePhase2(false)}>Submit Phase 2</button>
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </div>
    );
  }

  /* ============================================================================
   * 4. SCHEDULES & SLOTS (Availability Slots, Presentation, Meetings)
   * ============================================================================ */
  if (cat === "schedules") {
    // latest published presentation slot; before that, the availability the team just sent
    const slot = schedules[schedules.length - 1];
    const sent = teamAvailability[teamAvailability.length - 1];
    const info = slot
      ? { date: slot.date, time: slot.time, link: slot.meetingLink, session: slot.session }
      : sent
        ? { date: sent.date, time: sent.startTime, link: "", session: sent.session }
        : null;
    const sessionName = info ? info.session || (/pm/i.test(info.time || "") ? "Afternoon" : "Forenoon") : "";
    const showForm = !info || showAvailForm;

    const rows = info ? [
      ["Team Name", team?.teamName || "—"],
      ["Team ID", team?.teamId || "—"],
      ["Team Lead Name", team?.leaderName || team?.leader?.name || user?.fullName || user?.name || "—"],
      ["Date", info.date || "—"],
      ["Timing", info.time || "—"],
      ["Session", sessionName],
      ["Slot Timing", slot ? [slot.date, slot.time].filter(Boolean).join(" · ") || "—" : "Waiting for the admin to assign a slot"],
      ["Meeting Link", info.link ? <a href={info.link} target="_blank" rel="noreferrer" style={{ color: "#2563EB", overflowWrap: "anywhere" }}>{info.link}</a> : "Will be shared once your slot is confirmed"],
    ] : [];

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {showForm ? (
          <div className="mh-card">
            <h3 style={{ margin: "0 0 14px" }}>Submit Your Team Availability</h3>
            <form
              onSubmit={async (e) => {
                await handleRequestAvailability(e);
                setShowAvailForm(false);
              }}
              style={{ display: "flex", flexDirection: "column", gap: 14 }}
            >
              <div className="mh-field">
                <label>Session Type *</label>
                <select className="mh-select" value={availReq.phase} onChange={(e) => setAvailReq({ ...availReq, phase: e.target.value })}>
                  <option value="phase1">Phase 1 Presentation</option>
                  <option value="phase2_meeting">Phase 2 Mentor / Evaluator Meeting</option>
                </select>
              </div>
              <div className="mh-field">
                <label>Preferred Session</label>
                <select className="mh-select" value={availReq.session} onChange={(e) => setAvailReq({ ...availReq, session: e.target.value })}>
                  <option>Forenoon</option>
                  <option>Afternoon</option>
                </select>
              </div>
              <div className="mh-field">
                <label>Preferred Date *</label>
                <input className="mh-input" type="date" required value={availReq.preferredDate} onChange={(e) => setAvailReq({ ...availReq, preferredDate: e.target.value })} />
              </div>
              <div className="mh-field">
                <label>Preferred Time Window *</label>
                <input className="mh-input" required value={availReq.preferredTime} onChange={(e) => setAvailReq({ ...availReq, preferredTime: e.target.value })} placeholder="e.g. 10:00 AM - 12:00 PM" />
              </div>
              <div className="mh-field">
                <label>Alternate Date (Optional)</label>
                <input className="mh-input" type="date" value={availReq.alternateDate} onChange={(e) => setAvailReq({ ...availReq, alternateDate: e.target.value })} />
              </div>
              <div className="mh-field">
                <label>Notes / College Exam Constraints</label>
                <input className="mh-input" value={availReq.notes} onChange={(e) => setAvailReq({ ...availReq, notes: e.target.value })} placeholder="Any timing note for coordinator..." />
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <button type="submit" className="mh-btn mh-btn-primary" disabled={busy || !team}>
                  <Send size={14} /> {busy ? "Submitting..." : "Submit Availability"}
                </button>
                {info && <button type="button" className="mh-btn mh-btn-ghost" onClick={() => setShowAvailForm(false)}>Cancel</button>}
              </div>
            </form>
          </div>
        ) : (
          <div className="mh-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Presentation Slot Details</h3>
              <span
                className={`mh-badge ${slot ? "green" : "yellow"}`}
                style={slot ? undefined : { background: "#1E3A8A", borderColor: "#1E3A8A", color: "#FFFFFF" }}
              >
                {slot ? "Scheduled" : "Availability submitted"}
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {rows.map(([label, value]) => (
                <div key={label} style={{ display: "flex", gap: 16, padding: "11px 0", borderBottom: "1px solid #F3F4F6", fontSize: 14 }}>
                  <span style={{ flex: "0 0 130px", color: "#111827", fontWeight: 700 }}>{label}</span>
                  <b style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere", color: "#4B5563", fontWeight: 500 }}>{value}</b>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
              {info.link ? (
                <a className="mh-btn mh-btn-primary" href={info.link} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>
                  <Video size={14} /> Join Meeting
                </a>
              ) : (
                <button type="button" className="mh-btn mh-btn-primary" disabled title="The meeting link is not shared yet">
                  <Video size={14} /> Join Meeting
                </button>
              )}
              <button type="button" className="mh-btn mh-btn-ghost" onClick={() => setShowAvailForm(true)}>Change availability</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ============================================================================
   * 5. RESULTS
   * ============================================================================ */
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="mh-card">
        <h3 style={{ margin: "0 0 10px" }}>Phase 1 Results</h3>
        {!settings.phase1ResultsPublished || !phase1Result ? (
          <p style={{ color: "#6B7280", margin: 0 }}>Phase 1 results have not been published yet.</p>
        ) : (
          <div className={`mh-accent-card ${phase1Result.decision === "Selected" ? "green" : "orange"}`}>
            <div className="mh-accent-label">Phase 1 Result</div>
            <div className="mh-accent-val">{phase1Result.decision}</div>
            <p>{phase1Result.remarks || ""}</p>
          </div>
        )}
      </div>

      {/* E-Certificates appear only once the final results are approved and published */}
      {settings.finalResultsPublished && finalResult && (
        <div className="mh-card">
          <h3 style={{ margin: "0 0 10px" }}>E-Certificates</h3>
          <div className="mh-card-grid-3">
            <div className="mh-accent-card yellow"><div className="mh-accent-label">Achievement</div><div className="mh-accent-val">{finalResult.achievement}</div></div>
            <div className="mh-accent-card green"><div className="mh-accent-label">Rank</div><div className="mh-accent-val">#{finalResult.rank || "—"}</div></div>
            <div className="mh-accent-card blue"><div className="mh-accent-label">Score</div><div className="mh-accent-val">{finalResult.score}</div></div>
          </div>
          {certificates.length === 0 ? (
            <p style={{ color: "#6B7280", margin: "12px 0 0" }}>Your E-Certificate is being prepared.</p>
          ) : certificates.map((c) => (
            <div key={c.id} className="mh-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, background: "#FFFBEB" }}>
              <span><b>{c.certificateId}</b> · {c.achievement}</span>
              <button className="mh-btn mh-btn-primary" onClick={() => window.print()}><Download size={14} /> Download E-Certificate</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}