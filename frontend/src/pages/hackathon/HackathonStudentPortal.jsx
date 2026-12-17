// frontend/src/pages/hackathon/HackathonStudentPortal.jsx
import React, { useState, useRef } from "react";
import {
  Send, Download, Lock,
  Trash2, Edit3, Eye, Upload, X, BookOpen, List,
  ArrowLeft, ArrowRight, Contact, Landmark, FileText, Flame, Lightbulb, User, Users,
} from "lucide-react";
import { hackathonAPI } from "../../api/hackathonAPI";
import { useApp } from "../../context/AppContext";
import HackathonProblemBook from "./HackathonProblemBook";
import HackathonProgressTracker from "./HackathonProgressTracker";

/* ============================================================================
 * TEAM REGISTRATION FORM
 * ============================================================================ */
const TR_STYLES = `
.tr-root { --ink:#17130a; --gold:#f5c518; --ember:#e8590c; --line:#e8e3d6; --muted:#6b6558;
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

export default function HackathonStudentPortal({ cat, setCat, meData, problems, refresh }) {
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

  // Sub-tabs inside each of the 5 sidebar categories
  const [teamSub, setTeamSub] = useState("details");       // details | progress | invites
  const [subTab, setSubTab] = useState("phase1");          // phase1 | drafts | submitted | phase2
  const [schedSub, setSchedSub] = useState("slots");       // slots | presentation | meetings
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
    notes: "",
  });

  const [p1Form, setP1Form] = useState({
    id: null, problemId: "", projectTitle: "", problemDescription: "",
    proposedSolution: "", innovation: "", methodology: "", technologyUsed: "",
    expectedOutcomes: "", socialImpact: "", feasibility: "", documents: [],
  });
  const [p1Preview, setP1Preview] = useState(false);

  const [p2Form, setP2Form] = useState({
    id: null, projectTitle: "", updatedProblemStatement: "", detailedSolution: "",
    technicalArchitecture: "", systemDesign: "", technologiesUsed: "",
    prototypeDescription: "", expectedImpact: "", futureScope: "", demoVideoLink: "", documents: [],
  });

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

  const handleSavePhase1 = async (isDraft) => {
    try {
      setBusy(true);
      const res = await hackathonAPI.savePhase1({ ...p1Form, isDraft });
      showToast(res.message || "Saved!");
      await refresh();
      setSubTab(isDraft ? "drafts" : "submitted");
    } catch (err) {
      showToast(err.message || "Failed to save Phase 1", "error");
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
        <div className="mh-subtabs">
          <button className={`mh-subtab ${teamSub === "details" ? "active" : ""}`} onClick={() => setTeamSub("details")}>
            Team Details &amp; Mentor
          </button>
          <button className={`mh-subtab ${teamSub === "progress" ? "active" : ""}`} onClick={() => setTeamSub("progress")}>
            10-Stage Progress Tracker
          </button>
        </div>

        {teamSub === "details" && (
          !team ? (
            <TeamRegistrationForm problems={problems} enrolled={hackathonEnrolled} refresh={refresh} />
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

    return (
      <div>
        <div className="mh-card" style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>Maatram HackForge 2026–27 Problem Statements ({list.length})</h2>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button type="button" className={`mh-btn ${psMode === "book" ? "mh-btn-primary" : "mh-btn-ghost"}`} onClick={() => setPsMode("book")}>
                <BookOpen size={14} /> Catalogue Book
              </button>
              <button type="button" className={`mh-btn ${psMode === "list" ? "mh-btn-primary" : "mh-btn-ghost"}`} onClick={() => setPsMode("list")}>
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
   * 3. IDEA SUBMISSION (Phase 1, Drafts, Submitted & Tracking, Phase 2)
   * ============================================================================ */
  if (cat === "submission") {
    return (
      <div>
        <div className="mh-subtabs">
          <button className={`mh-subtab ${subTab === "phase1" ? "active" : ""}`} onClick={() => setSubTab("phase1")}>Phase 1 Submission</button>
          <button className={`mh-subtab ${subTab === "drafts" ? "active" : ""}`} onClick={() => setSubTab("drafts")}>Draft Ideas ({phase1Drafts.length})</button>
          <button className={`mh-subtab ${subTab === "submitted" ? "active" : ""}`} onClick={() => setSubTab("submitted")}>Submitted &amp; Tracking ({phase1Submissions.length})</button>
          <button className={`mh-subtab ${subTab === "phase2" ? "active" : ""}`} onClick={() => setSubTab("phase2")}>
            {phase2Unlocked ? "Phase 2 Submission" : "🔒 Phase 2"}
          </button>
        </div>

        {subTab === "phase1" && (
          !team ? <div className="mh-card">Create or join a team in <b>Team &amp; Mentor</b> first.</div> : (
            <div className="mh-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <h2 style={{ margin: 0 }}>Phase 1 – Idea Submission ({team.teamId})</h2>
                <button className="mh-btn mh-btn-ghost" onClick={() => setP1Preview((v) => !v)}><Eye size={14} /> {p1Preview ? "Edit" : "Preview"}</button>
              </div>
              {p1Preview ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div><b>Problem:</b> {p1Form.problemId}</div>
                  <div><b>Project Title:</b> {p1Form.projectTitle}</div>
                  <div><b>Proposed Solution:</b> {p1Form.proposedSolution}</div>
                  <div><b>Technologies:</b> {p1Form.technologyUsed}</div>
                </div>
              ) : (
                <div className="mh-form-grid">
                  <div className="mh-field full">
                    <label>Selected Problem Statement *</label>
                    <select className="mh-select" value={p1Form.problemId} onChange={(e) => setP1Form({ ...p1Form, problemId: e.target.value })}>
                      <option value="">Select Problem Statement...</option>
                      {(problems || []).map((p) => <option key={p.id} value={p.id}>{p.problemCode} — {p.title}</option>)}
                    </select>
                  </div>
                  <div className="mh-field full"><label>Project Title *</label><input className="mh-input" value={p1Form.projectTitle} onChange={(e) => setP1Form({ ...p1Form, projectTitle: e.target.value })} /></div>
                  <div className="mh-field full"><label>Problem Description</label><textarea className="mh-textarea" rows={2} value={p1Form.problemDescription} onChange={(e) => setP1Form({ ...p1Form, problemDescription: e.target.value })} /></div>
                  <div className="mh-field full"><label>Proposed Solution *</label><textarea className="mh-textarea" rows={3} value={p1Form.proposedSolution} onChange={(e) => setP1Form({ ...p1Form, proposedSolution: e.target.value })} /></div>
                  <div className="mh-field"><label>Innovation &amp; Uniqueness</label><input className="mh-input" value={p1Form.innovation} onChange={(e) => setP1Form({ ...p1Form, innovation: e.target.value })} /></div>
                  <div className="mh-field"><label>Technology Used</label><input className="mh-input" value={p1Form.technologyUsed} onChange={(e) => setP1Form({ ...p1Form, technologyUsed: e.target.value })} /></div>
                  <div className="mh-field"><label>Expected Outcomes</label><input className="mh-input" value={p1Form.expectedOutcomes} onChange={(e) => setP1Form({ ...p1Form, expectedOutcomes: e.target.value })} /></div>
                  <div className="mh-field"><label>Social Impact</label><input className="mh-input" value={p1Form.socialImpact} onChange={(e) => setP1Form({ ...p1Form, socialImpact: e.target.value })} /></div>
                  <div className="mh-field full">
                    <label>Supporting Documents (PDF, PPT/PPTX, Images)</label>
                    <input type="file" multiple accept=".pdf,.ppt,.pptx,image/*" onChange={(e) => handleFileAttach(e, setP1Form)} />
                    {p1Form.documents.length > 0 && <div style={{ fontSize: 12, color: "#16A34A" }}>Attached: {p1Form.documents.map((d) => d.name).join(", ")}</div>}
                  </div>
                  {isLeader && (
                    <div className="mh-field full" style={{ display: "flex", flexDirection: "row", gap: 10 }}>
                      <button type="button" className="mh-btn mh-btn-ghost" disabled={busy} onClick={() => handleSavePhase1(true)}>Save Draft</button>
                      <button type="button" className="mh-btn mh-btn-primary" disabled={busy} onClick={() => handleSavePhase1(false)}><Upload size={14} /> Submit Final Proposal</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        )}

        {subTab === "drafts" && (
          <div className="mh-card">
            <h3 style={{ margin: "0 0 12px" }}>Draft Ideas ({phase1Drafts.length})</h3>
            {phase1Drafts.length === 0 ? <p style={{ color: "#6B7280" }}>No saved drafts.</p> : phase1Drafts.map((d) => (
              <div key={d.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: 12, border: "1px solid #E5E7EB", borderRadius: 10, marginBottom: 8 }}>
                <div><b>{d.projectTitle || "Untitled Draft"}</b> <span style={{ fontSize: 12, color: "#6B7280" }}>({d.submissionId})</span></div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="mh-btn mh-btn-primary" onClick={() => { setP1Form(d); setSubTab("phase1"); }}><Edit3 size={13} /> Edit</button>
                  <button className="mh-btn mh-btn-danger" onClick={async () => { await hackathonAPI.deletePhase1Draft(d.id); refresh(); }}><Trash2 size={13} /></button>
                </div>
              </div>
            ))}
          </div>
        )}

        {subTab === "submitted" && (
          <div className="mh-card">
            <h3 style={{ margin: "0 0 12px" }}>Submitted Proposals &amp; Tracking</h3>
            <div className="mh-table-wrap" style={{ marginBottom: 16 }}>
              <table className="mh-table">
                <thead><tr><th>Submission ID</th><th>Project Title</th><th>Problem</th><th>Date</th><th>Status</th></tr></thead>
                <tbody>
                  {phase1Submissions.length === 0 ? (
                    <tr><td colSpan={5} style={{ textAlign: "center", color: "#6B7280" }}>No final proposals submitted yet.</td></tr>
                  ) : phase1Submissions.map((s) => (
                    <tr key={s.id}>
                      <td><b>{s.submissionId}</b></td><td>{s.projectTitle}</td><td>{s.problemCode}</td>
                      <td>{s.submittedAt ? new Date(s.submittedAt).toLocaleString() : "—"}</td>
                      <td><span className="mh-badge yellow">{s.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {trackingHistory.map((h) => (
              <div key={h.id} style={{ padding: "8px 12px", borderLeft: "3px solid #F5C518", background: "#FFFBEB", marginBottom: 8, borderRadius: 6, fontSize: 13 }}>
                <b>{h.phase} · {h.status}</b> ({h.submissionId}) — {h.note} <span style={{ color: "#6B7280" }}>· {new Date(h.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}

        {subTab === "phase2" && (
          !phase2Unlocked ? (
            <div className="mh-card" style={{ textAlign: "center", padding: 36 }}>
              <Lock size={34} color="#9CA3AF" style={{ marginBottom: 8 }} />
              <h3>Phase 2 Locked</h3>
              <p style={{ color: "#6B7280" }}>Unlocked automatically once your team is marked Selected in published Phase 1 results.</p>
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
    return (
      <div>
        <div className="mh-subtabs">
          <button className={`mh-subtab ${schedSub === "slots" ? "active" : ""}`} onClick={() => setSchedSub("slots")}>Availability Slots</button>
          <button className={`mh-subtab ${schedSub === "presentation" ? "active" : ""}`} onClick={() => setSchedSub("presentation")}>Presentation Schedule ({schedules.length})</button>
          <button className={`mh-subtab ${schedSub === "meetings" ? "active" : ""}`} onClick={() => setSchedSub("meetings")}>Meeting Schedule ({meetings.length})</button>
        </div>

        {schedSub === "slots" && (
          <div>
            {/* Student Availability Asking Form for Fixing a Meeting / Presentation */}
            <div className="mh-card" style={{ marginBottom: 18 }}>
              <h3 style={{ margin: "0 0 6px" }}>Submit Your Team Availability (For Meeting / Presentation)</h3>
              <p style={{ margin: "0 0 14px", fontSize: 13, color: "#6B7280" }}>
                Let the Admin &amp; Mentor know your team&apos;s available date and time to schedule your presentation or review meeting.
              </p>
              <form onSubmit={handleRequestAvailability} className="mh-form-grid">
                <div className="mh-field">
                  <label>Session Type *</label>
                  <select className="mh-select" value={availReq.phase} onChange={(e) => setAvailReq({ ...availReq, phase: e.target.value })}>
                    <option value="phase1">Phase 1 Presentation</option>
                    <option value="phase2_meeting">Phase 2 Mentor / Evaluator Meeting</option>
                  </select>
                </div>
                <div className="mh-field">
                  <label>Preferred Mode</label>
                  <select className="mh-select" value={availReq.mode} onChange={(e) => setAvailReq({ ...availReq, mode: e.target.value })}>
                    <option>Online (Google Meet)</option>
                    <option>In-Person (Maatram Hall)</option>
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
                <div className="mh-field full">
                  <button type="submit" className="mh-btn mh-btn-primary" disabled={busy || !team}>
                    <Send size={14} /> {busy ? "Submitting..." : "Submit Availability"}
                  </button>
                </div>
              </form>

              {teamAvailability.length > 0 && (
                <div style={{ marginTop: 14, borderTop: "1px solid #E5E7EB", paddingTop: 12 }}>
                  <b style={{ fontSize: 13 }}>Your Submitted Availability ({teamAvailability.length}):</b>
                  {teamAvailability.map((a) => (
                    <div key={a.id} style={{ fontSize: 13, marginTop: 6, color: "#374151" }}>
                      • <b>{a.date}</b> ({a.startTime}) · {a.venue} {a.notes ? `— ${a.notes}` : ""}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {schedSub === "presentation" && (
          <div className="mh-card">
            {schedules.length === 0 ? <p style={{ color: "#6B7280" }}>No presentation schedule published yet.</p> : schedules.map((s) => (
              <div key={s.id} className="mh-accent-card yellow" style={{ marginBottom: 10 }}>
                <b>{s.date} · {s.time}</b> — {s.venue} {s.meetingLink && <a href={s.meetingLink} target="_blank" rel="noreferrer">(Join Link)</a>}
              </div>
            ))}
          </div>
        )}

        {schedSub === "meetings" && (
          <div className="mh-card">
            {meetings.length === 0 ? <p style={{ color: "#6B7280" }}>No meetings scheduled yet.</p> : meetings.map((m) => (
              <div key={m.id} className="mh-accent-card blue" style={{ marginBottom: 10 }}>
                <b>{m.date} · {m.time}</b> — {m.venue} · {m.mentorName}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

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

      <div className="mh-card">
        <h3 style={{ margin: "0 0 10px" }}>Final Results &amp; Certificates</h3>
        {!settings.finalResultsPublished || !finalResult ? (
          <p style={{ color: "#6B7280", margin: 0 }}>Final results have not been published yet.</p>
        ) : (
          <>
            <div className="mh-card-grid-3">
              <div className="mh-accent-card yellow"><div className="mh-accent-label">Achievement</div><div className="mh-accent-val">{finalResult.achievement}</div></div>
              <div className="mh-accent-card green"><div className="mh-accent-label">Rank</div><div className="mh-accent-val">#{finalResult.rank || "—"}</div></div>
              <div className="mh-accent-card blue"><div className="mh-accent-label">Score</div><div className="mh-accent-val">{finalResult.score}</div></div>
            </div>
            {certificates.map((c) => (
              <div key={c.id} className="mh-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#FFFBEB" }}>
                <span><b>{c.certificateId}</b> · {c.achievement}</span>
                <button className="mh-btn mh-btn-primary" onClick={() => window.print()}><Download size={14} /> Download Certificate</button>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}