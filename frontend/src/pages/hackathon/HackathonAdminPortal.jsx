// frontend/src/pages/hackathon/HackathonAdminPortal.jsx
import React, { useState, useEffect } from "react";
import {
  Plus, Download, CheckCircle2, Trash2, Award, Megaphone, Edit3,
  Database, GraduationCap, Users, Building2, UserCheck, FileText, Clock, Trophy, Rocket,
} from "lucide-react";
import { hackathonAPI } from "../../api/hackathonAPI";
import { useApp } from "../../context/AppContext";

/**
 * Category order for the admin portal. "Teams & Users" is FIRST.
 * Use this in the parent page so the tab order and the default tab live in one place:
 *
 *   import HackathonAdminPortal, { ADMIN_CATEGORIES, DEFAULT_ADMIN_CATEGORY } from "./HackathonAdminPortal";
 *   const [cat, setCat] = useState(DEFAULT_ADMIN_CATEGORY);
 *   ADMIN_CATEGORIES.map((c) => <button key={c.key} onClick={() => setCat(c.key)}>{c.label}</button>)
 *   <HackathonAdminPortal cat={cat} overview={overview} refresh={refresh} />
 */
export const ADMIN_CATEGORIES = [
  { key: "teams", label: "Teams & Users" },
  { key: "overview", label: "Overview & Reports" },
  { key: "problems", label: "Problems & Settings" },
  { key: "submissions", label: "Submissions & Reviews" },
  { key: "schedules", label: "Schedules & Results" },
];
export const DEFAULT_ADMIN_CATEGORY = "teams";

/* Overview page styles */
const KPI_CSS = `
.ov-page { --y: 245, 197, 24; --b: 37, 99, 235; --ink: #111827; --mute: #6B7280; display: flex; flex-direction: column; gap: 36px; }
.ov-page *, .ov-page *::before, .ov-page *::after { box-sizing: border-box; }
.ov-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }

.ov-hero {
  position: relative; overflow: hidden; display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 24px;
  padding: 32px; border-radius: 22px; color: #fff;
  background: linear-gradient(135deg, #1E3A8A, #2563EB);
  box-shadow: 0 18px 40px rgba(var(--b), .28);
}
.ov-hero h1 { margin: 0; font-size: 30px; font-weight: 800; line-height: 1.2; color: #fff; }

.ov-head { display: flex; align-items: center; gap: 14px; margin-bottom: 18px; }
.ov-head h2 { margin: 0; font-size: 20px; font-weight: 800; color: var(--ink); }
.ov-tag { padding: 4px 10px; border-radius: 8px; font-size: 12px; font-weight: 700; background: #1F2937; color: #fff; }
.ov-head::after { content: ""; flex: 1; height: 1px; background: linear-gradient(90deg, #E5E7EB, transparent); }

.kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px; }
.kpi-card {
  --c: var(--y);
  position: relative; overflow: hidden; width: 100%; min-width: 0; font: inherit; text-align: left; cursor: pointer;
  display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 24px 22px;
  background: #fff; border: 1px solid rgba(var(--c), .45); border-radius: 18px;
  box-shadow: 0 4px 14px rgba(17,24,39,.05); transition: transform .25s ease, box-shadow .25s ease;
  animation: kpi-in .45s ease both;
}
.kpi-card::before { content: ""; position: absolute; top: 0; left: 0; right: 0; height: 5px; background: linear-gradient(90deg, rgb(var(--c)), rgba(var(--c), .45)); }
.kpi-card:hover { transform: translateY(-5px); box-shadow: 0 16px 30px rgba(17,24,39,.11); }
.kpi-card.selected { --c: var(--b); border: 2px solid rgb(var(--c)); }
.kpi-card:focus-visible { outline: 3px solid rgb(var(--c)); outline-offset: 2px; }
.kpi-label { font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--mute); }
.kpi-value { margin-top: 8px; font-size: 38px; font-weight: 800; line-height: 1; color: var(--ink); font-variant-numeric: tabular-nums; }
.kpi-icon {
  flex-shrink: 0; width: 52px; height: 52px; border-radius: 15px; display: grid; place-items: center; color: #fff;
  background: linear-gradient(135deg, rgba(var(--c), .8), rgb(var(--c))); box-shadow: 0 8px 18px rgba(var(--c), .35);
}

.ov-panel { padding: 24px; background: #fff; border: 1px solid #E5E7EB; border-radius: 18px; box-shadow: 0 4px 14px rgba(17,24,39,.05); }

.kpi-card.report { flex-direction: column; align-items: stretch; justify-content: flex-start; gap: 0; cursor: default; }
.ov-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.kpi-name { margin-top: 16px; min-height: 44px; font-size: 17px; font-weight: 800; line-height: 1.3; color: var(--ink); }
.kpi-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px; margin-top: 16px; padding: 11px 18px;
  font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; border: 0; border-radius: 11px;
  background: rgb(var(--c, var(--y))); color: var(--ink); box-shadow: 0 6px 14px rgba(var(--c, var(--y)), .3); transition: filter .2s ease;
}
.kpi-btn:hover { filter: brightness(.94); }
.kpi-card.selected .kpi-btn { color: #fff; }

.ov-split { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 20px; align-items: start; }
.ov-field { display: block; margin-bottom: 14px; font-size: 13px; font-weight: 700; color: var(--ink); }
.ov-input { display: block; width: 100%; margin-top: 7px; padding: 12px 14px; font: inherit; font-weight: 400; color: var(--ink); background: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 11px; resize: vertical; }
.ov-input:focus { outline: none; background: #fff; border-color: rgb(var(--b)); box-shadow: 0 0 0 4px rgba(var(--b), .14); }
.ov-panel .kpi-btn { width: 100%; margin-top: 2px; }
.ov-sub { margin: 0 0 14px; font-size: 15px; font-weight: 700; color: var(--ink); }
.ov-empty { padding: 34px 16px; text-align: center; color: var(--mute); border: 2px dashed #E5E7EB; border-radius: 14px; }
.ov-item {
  --c: var(--y);
  display: flex; align-items: center; gap: 16px; margin-bottom: 12px; padding: 14px 16px; cursor: pointer;
  background: #fff; border: 1px solid rgba(var(--c), .45); border-left: 5px solid rgb(var(--c)); border-radius: 14px; transition: box-shadow .25s ease;
}
.ov-item:hover { box-shadow: 0 10px 22px rgba(17,24,39,.09); }
.ov-item.selected { --c: var(--b); }
.ov-item .kpi-icon { width: 44px; height: 44px; border-radius: 13px; }
.ov-del { display: grid; place-items: center; width: 34px; height: 34px; cursor: pointer; color: #DC2626; background: #FEF2F2; border: 0; border-radius: 10px; }
.ov-del:disabled { opacity: .4; cursor: default; }

@keyframes kpi-in { from { opacity: 0; translate: 0 10px; } to { opacity: 1; translate: 0 0; } }
@media (max-width: 1024px) { .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ov-split { grid-template-columns: 1fr; } }
@media (max-width: 560px) { .kpi-grid { grid-template-columns: 1fr; } .ov-hero { padding: 24px; } }
@media (prefers-reduced-motion: reduce) { .kpi-card { animation: none; } .kpi-card { transition: none; } }
`;

export default function HackathonAdminPortal({ cat = DEFAULT_ADMIN_CATEGORY, overview, refresh }) {
  const { showToast } = useApp();
  const {
    kpis = {},
    settings = {},
    problemStatements = [],
    teams = [],
    phase1Submissions = [],
    phase2Submissions = [],
    evaluations = [],
    availabilitySlots = [],
    teamAvailability = [],
    presentationSchedules = [],
    meetings = [],
    announcements = [],
    users = [],
  } = overview || {};

  const [activeKpi, setActiveKpi] = useState(null); // clicked dashboard card (turns blue)

  // Sub-tabs inside the 5 Admin categories
  const [psSub, setPsSub] = useState("problems");   // problems | settings
  const [sbSub, setSbSub] = useState("phase1");     // phase1 | phase2 | evaluations
  const [scSub, setScSub] = useState("slots");      // slots | presched | meetsched | p1results | finalresults

  const emptyPs = { id: null, title: "", domain: "Maatram Community", category: "Software", description: "", expectedSolution: "", starterKit: "", selectionLimit: 25 };
  const [psForm, setPsForm] = useState(emptyPs);
  const [slotForm, setSlotForm] = useState({ phase: "phase1", date: "2027-01-26", startTime: "10:00 AM", endTime: "11:00 AM", capacity: 5, venue: "Innovation Hall A" });
  const [schedForm, setSchedForm] = useState({ teamId: "", date: "2027-01-26", time: "10:00 AM", venue: "Innovation Hall A", meetingLink: "", evaluatorName: "" });
  const [annForm, setAnnForm] = useState({ title: "", message: "", priority: "normal" });
  const [pendingAnns, setPendingAnns] = useState([]); // shown instantly while the server saves
  const [removedAnnIds, setRemovedAnnIds] = useState([]); // hidden instantly while the server deletes
  const [settingsForm, setSettingsForm] = useState(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  // Keep the form in sync with the latest saved settings from the server
  // (fixes the form staying blank/"Closed" when overview loads after first render)
  useEffect(() => {
    setSettingsForm(settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(settings)]);

  const saveSettings = async () => {
    const payload = {
      ...settingsForm,
      minTeamSize: Number(settingsForm.minTeamSize ?? 2),
      maxTeamSize: Number(settingsForm.maxTeamSize ?? 6),
      registrationOpen: !!settingsForm.registrationOpen,
      phase1Open: !!settingsForm.phase1Open,
      phase2Open: !!settingsForm.phase2Open,
      allowCrossCollege: !!settingsForm.allowCrossCollege,
    };
    if (payload.minTeamSize > payload.maxTeamSize) {
      showToast("Min team size cannot be greater than max team size", "error");
      return;
    }
    setSavingSettings(true);
    try {
      await hackathonAPI.updateSettings({ settings: payload });
      showToast("Settings saved! Students now see the updated access.");
      await refresh();
    } catch (err) {
      showToast(err?.message || "Could not save settings. Try again.", "error");
    } finally {
      setSavingSettings(false);
    }
  };

  const accessField = (key, label) => (
    <div className="mh-field">
      <label>
        {label}{" "}
        <span className={`mh-badge ${settingsForm[key] ? "green" : "red"}`} style={{ marginLeft: 6 }}>
          {settingsForm[key] ? "Open for students" : "Locked"}
        </span>
      </label>
      <select className="mh-select" value={String(!!settingsForm[key])} onChange={(e) => setSettingsForm({ ...settingsForm, [key]: e.target.value === "true" })}>
        <option value="true">Open</option>
        <option value="false">Closed</option>
      </select>
    </div>
  );
  const [evalAssign, setEvalAssign] = useState({});
  const [mentorAssign, setMentorAssign] = useState({});
  const [p1Decisions, setP1Decisions] = useState({});
  const [finalForms, setFinalForms] = useState({});

  const exportCsv = (filename, headers, rows) => {
    const csv = [headers.join(","), ...rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  };

  // Publish instantly: show the announcement at once, then save it in the background
  const publishAnnouncement = async () => {
    const draft = { ...annForm, title: annForm.title.trim(), message: annForm.message.trim() };
    if (!draft.title || !draft.message) return showToast("Enter a title and a message", "error");

    const temp = { ...draft, id: `temp-${Date.now()}`, sending: true, temp: true };
    setPendingAnns((list) => [temp, ...list]);
    setAnnForm({ title: "", message: "", priority: "normal" });

    try {
      await hackathonAPI.publishAnnouncement(draft);
      setPendingAnns((list) => list.map((a) => (a.id === temp.id ? { ...a, sending: false } : a)));
      showToast("Published!");
      await Promise.resolve(refresh()).catch(() => showToast("Sent. Reload the page to update the list.", "error"));
    } catch (err) {
      showToast(err?.message || "Could not publish. Please try again.", "error");
      setAnnForm((form) => (form.title || form.message ? form : draft)); // give the text back
    } finally {
      setPendingAnns((list) => list.filter((a) => a.id !== temp.id));
    }
  };

  // Delete instantly: hide it at once, bring it back only if the server fails
  const deleteAnnouncement = async (id) => {
    setRemovedAnnIds((ids) => [...ids, id]);
    try {
      await hackathonAPI.deleteAnnouncement(id);
      showToast("Deleted!");
      await Promise.resolve(refresh()).catch(() => { });
    } catch (err) {
      setRemovedAnnIds((ids) => ids.filter((x) => x !== id));
      showToast(err?.message || "Could not delete. Please try again.", "error");
    }
  };

  /* ── 1. TEAMS & USERS (FIRST) ── Teams & Mentors on top, Students & Registrations below ── */
  if (cat === "teams") {
    const students = users.filter((u) => !["admin", "super_admin"].includes((u.role || "").toLowerCase()));
    return (
      <div>
        {/* Section 1: Teams & Mentors (first) */}
        <h3 style={{ margin: "0 0 12px" }}>Teams &amp; Mentors ({teams.length})</h3>
        <div className="mh-table-wrap" style={{ marginBottom: 28 }}>
          <table className="mh-table">
            <thead><tr><th>Team ID</th><th>Team Name</th><th>College</th><th>Leader</th><th>Members</th><th>Mentor</th><th>Assign Mentor</th><th>Delete</th></tr></thead>
            <tbody>
              {teams.map((t) => (
                <tr key={t.teamId}>
                  <td><span className="mh-badge yellow">{t.teamId}</span></td>
                  <td><b>{t.teamName}</b></td><td>{t.collegeName}</td><td>{t.leaderName}</td><td>{t.members?.length || 0}</td><td>{t.mentor?.name || "Unassigned"}</td>
                  <td>
                    <div style={{ display: "flex", gap: 6 }}>
                      <input className="mh-input" style={{ width: 150 }} placeholder="Mentor email" value={mentorAssign[t.teamId] || ""} onChange={(e) => setMentorAssign({ ...mentorAssign, [t.teamId]: e.target.value })} />
                      <button className="mh-btn mh-btn-primary" onClick={async () => { await hackathonAPI.assignMentor({ teamId: t.teamId, mentorName: mentorAssign[t.teamId], mentorEmail: mentorAssign[t.teamId] }); showToast("Mentor assigned!"); refresh(); }}>Assign</button>
                    </div>
                  </td>
                  <td>
                    <button className="mh-btn mh-btn-danger" onClick={async () => { if (window.confirm(`Delete team ${t.teamId}?`)) { await hackathonAPI.deleteTeam(t.teamId); showToast("Team deleted!"); refresh(); } }}>
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Section 2: Students & Registrations (below) */}
        <h3 style={{ margin: "0 0 12px" }}>Students &amp; Registrations ({students.length})</h3>
        <div className="mh-table-wrap">
          <table className="mh-table">
            <thead><tr><th>Name</th><th>Email</th><th>College</th><th>Department</th><th>Role</th></tr></thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id || s._id}><td><b>{s.fullName || s.name}</b></td><td>{s.email}</td><td>{s.college || "—"}</td><td>{s.department || "—"}</td><td><span className="mh-badge blue">{s.role || "student"}</span></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  /* ── 2. OVERVIEW & REPORTS ── */
  if (cat === "overview") {
    const totalTeams = kpis.totalTeams || 0;
    const allAnnouncements = [...pendingAnns, ...announcements].filter((a) => !removedAnnIds.includes(a.id));
    const reports = [
      {
        name: "Team Registration Report", Icon: Users,
        download: () => exportCsv("teams_report.csv", ["TeamID", "TeamName", "College", "Leader", "Phase2Unlocked"], teams.map((t) => [t.teamId, t.teamName, t.collegeName, t.leaderName, t.phase2Unlocked]))
      },
      {
        name: "Phase 1 Submission Report", Icon: FileText,
        download: () => exportCsv("phase1_submissions.csv", ["SubmissionID", "TeamID", "Title", "Status"], phase1Submissions.map((s) => [s.submissionId, s.teamId, s.projectTitle, s.status]))
      },
      {
        name: "Evaluation Score Report", Icon: Trophy,
        download: () => exportCsv("evaluations_report.csv", ["SubmissionID", "TeamID", "Evaluator", "Score", "Status"], evaluations.map((e) => [e.submissionId, e.teamId, e.evaluatorName, e.totalScore, e.status]))
      },
      {
        name: "Full Master Report (DB)", Icon: Database,
        download: async () => { const r = await hackathonAPI.exportAdminCsv(); if (r?.csv) { const blob = new Blob([r.csv], { type: "text/csv;charset=utf-8;" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = r.filename || "hackforge_report.csv"; a.click(); showToast("Master CSV exported!"); } }
      },
    ];

    return (
      <div className="ov-page">
        <style>{KPI_CSS}</style>

        <header className="ov-hero">
          <div>
            <h1>Hackathon Control Center</h1>
          </div>
        </header>

        <section>
          <div className="ov-head"><span className="ov-tag ov-mono">01</span><h2>Dashboard Overview</h2></div>
          <div className="kpi-grid">
            {[
              ["Registered Students", kpis.totalStudents || 0, GraduationCap],
              ["Total Teams", totalTeams, Users],
              ["Colleges", kpis.totalColleges || 0, Building2],
              ["Mentors", kpis.totalMentors || 0, UserCheck],
              ["Phase 1 Submissions", kpis.phase1Submissions || 0, FileText],
              ["Pending Evaluations", kpis.pendingEvaluations || 0, Clock],
              ["Selected Teams", kpis.selectedTeams || 0, Trophy],
              ["Phase 2 Submissions", kpis.phase2Submissions || 0, Rocket],
            ].map(([lbl, val, Icon], i) => (
              <button type="button" key={lbl} className={`kpi-card ${activeKpi === lbl ? "selected" : ""}`} aria-pressed={activeKpi === lbl} onClick={() => setActiveKpi(activeKpi === lbl ? null : lbl)} style={{ animationDelay: `${i * 50}ms` }}>
                <div>
                  <div className="kpi-label">{lbl}</div>
                  <div className="kpi-value">{val}</div>
                </div>
                <div className="kpi-icon"><Icon size={24} /></div>
              </button>
            ))}
          </div>
        </section>

        <section>
          <div className="ov-head"><span className="ov-tag ov-mono">02</span><h2>Reports &amp; Export</h2></div>
          <div className="kpi-grid">
            {reports.map(({ name, Icon, download }, i) => (
              <div key={name} className={`kpi-card report ${activeKpi === name ? "selected" : ""}`} style={{ animationDelay: `${i * 50}ms` }} onClick={() => setActiveKpi(name)}>
                <div className="ov-row">
                  <div className="kpi-icon"><Icon size={24} /></div>
                </div>
                <div className="kpi-name">{name}</div>
                <button type="button" className="kpi-btn" aria-label={`Download ${name}`} onClick={download}><Download size={15} /> Download</button>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="ov-head"><span className="ov-tag ov-mono">03</span><h2>Announcements</h2></div>
          <div className="ov-split">
            <div className="ov-panel">
              <h3 className="ov-sub">Publish Announcement</h3>
              <label className="ov-field">Title<input className="ov-input" placeholder="Short headline" value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} /></label>
              <label className="ov-field">Message<textarea className="ov-input" rows={4} placeholder="Write your update" value={annForm.message} onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })} /></label>
              <button type="button" className="kpi-btn" onClick={publishAnnouncement}><Megaphone size={15} /> Publish</button>
            </div>
            <div className="ov-panel">
              <h3 className="ov-sub">Published Announcements ({allAnnouncements.length})</h3>
              {allAnnouncements.length === 0 && <div className="ov-empty">No announcements published yet.</div>}
              {allAnnouncements.map((a) => (
                <div key={a.id} className={`ov-item ${activeKpi === a.id ? "selected" : ""}`} onClick={() => setActiveKpi(activeKpi === a.id ? null : a.id)}>
                  <div className="kpi-icon"><Megaphone size={20} /></div>
                  <div style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}><b>{a.title}</b>{a.sending && <span style={{ marginLeft: 8, fontSize: 12, color: "#6B7280" }}>Sending…</span>}<div style={{ color: "#6B7280", marginTop: 4 }}>{a.message}</div></div>
                  <button type="button" className="ov-del" aria-label="Delete announcement" disabled={a.temp} onClick={(e) => { e.stopPropagation(); deleteAnnouncement(a.id); }}><Trash2 size={15} /></button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    );
  }

  /* ── 3. PROBLEMS & SETTINGS ── */
  if (cat === "problems") {
    return (
      <div>
        <div className="mh-subtabs">
          <button className={`mh-subtab ${psSub === "problems" ? "active" : ""}`} onClick={() => setPsSub("problems")}>Problem Statements ({problemStatements.length})</button>
          <button className={`mh-subtab ${psSub === "settings" ? "active" : ""}`} onClick={() => setPsSub("settings")}>Hackathon Settings</button>
        </div>

        {psSub === "problems" ? (
          <div>
            <div className="mh-card" style={{ marginBottom: 16 }}>
              <h3 style={{ margin: "0 0 12px" }}>{psForm.id ? `Edit Problem Statement (${psForm.problemCode || psForm.id})` : "Add Problem Statement"}</h3>
              <div className="mh-form-grid">
                <div className="mh-field"><label>Title *</label><input className="mh-input" value={psForm.title} onChange={(e) => setPsForm({ ...psForm, title: e.target.value })} /></div>
                <div className="mh-field"><label>Theme</label><input className="mh-input" value={psForm.domain} onChange={(e) => setPsForm({ ...psForm, domain: e.target.value })} /></div>
                <div className="mh-field"><label>Track</label><select className="mh-select" value={psForm.category} onChange={(e) => setPsForm({ ...psForm, category: e.target.value })}><option>Software</option><option>Hardware</option></select></div>
                <div className="mh-field"><label>Selection Limit</label><input className="mh-input" type="number" value={psForm.selectionLimit} onChange={(e) => setPsForm({ ...psForm, selectionLimit: e.target.value })} /></div>
                <div className="mh-field full"><label>Challenge Description</label><textarea className="mh-textarea" rows={2} value={psForm.description} onChange={(e) => setPsForm({ ...psForm, description: e.target.value })} /></div>
                <div className="mh-field"><label>Expected Solution</label><input className="mh-input" value={psForm.expectedSolution || ""} onChange={(e) => setPsForm({ ...psForm, expectedSolution: e.target.value })} /></div>
                <div className="mh-field"><label>Starter Kit</label><input className="mh-input" value={psForm.starterKit || ""} onChange={(e) => setPsForm({ ...psForm, starterKit: e.target.value })} /></div>
                <div className="mh-field full" style={{ display: "flex", flexDirection: "row", gap: 8 }}>
                  <button
                    className="mh-btn mh-btn-primary"
                    onClick={async () => {
                      if (psForm.id) {
                        await hackathonAPI.updateProblem(psForm.id, psForm);
                        showToast("Problem statement updated!");
                      } else {
                        await hackathonAPI.createProblem(psForm);
                        showToast("Problem statement added!");
                      }
                      setPsForm(emptyPs);
                      refresh();
                    }}
                  >
                    <Plus size={14} /> {psForm.id ? "Save Changes" : "Add Problem Statement"}
                  </button>
                  {psForm.id && (
                    <button className="mh-btn mh-btn-ghost" onClick={() => setPsForm(emptyPs)}>
                      Cancel Edit
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className="mh-table-wrap">
              <table className="mh-table">
                <thead><tr><th>ID</th><th>Track</th><th>Title</th><th>Theme</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {problemStatements.map((p) => (
                    <tr key={p.id}>
                      <td><span className="mh-badge yellow">{p.problemCode}</span></td>
                      <td>{p.category}</td><td><b>{p.title}</b></td><td>{p.domain}</td>
                      <td><span className={`mh-badge ${p.published ? "green" : "grey"}`}>{p.published ? "Published" : "Draft"}</span></td>
                      <td style={{ display: "flex", gap: 6 }}>
                        <button className="mh-btn mh-btn-ghost" onClick={() => setPsForm(p)}><Edit3 size={13} /> Edit</button>
                        <button className="mh-btn mh-btn-ghost" onClick={async () => { await hackathonAPI.updateProblem(p.id, { published: !p.published }); refresh(); }}>{p.published ? "Unpublish" : "Publish"}</button>
                        <button className="mh-btn mh-btn-danger" onClick={async () => { await hackathonAPI.deleteProblem(p.id); showToast("Deleted!"); refresh(); }}><Trash2 size={13} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="mh-card">
            <h3 style={{ margin: "0 0 12px" }}>Hackathon Configuration</h3>
            <div className="mh-form-grid">
              <div className="mh-field"><label>Min Team Size</label><input className="mh-input" type="number" value={settingsForm.minTeamSize ?? 2} onChange={(e) => setSettingsForm({ ...settingsForm, minTeamSize: Number(e.target.value) })} /></div>
              <div className="mh-field"><label>Max Team Size</label><input className="mh-input" type="number" value={settingsForm.maxTeamSize ?? 6} onChange={(e) => setSettingsForm({ ...settingsForm, maxTeamSize: Number(e.target.value) })} /></div>
              {accessField("registrationOpen", "Registration")}
              {accessField("phase1Open", "Phase 1")}
              {accessField("phase2Open", "Phase 2")}
              <div className="mh-field"><label>Allow Cross-College</label><select className="mh-select" value={String(!!settingsForm.allowCrossCollege)} onChange={(e) => setSettingsForm({ ...settingsForm, allowCrossCollege: e.target.value === "true" })}><option value="true">Yes</option><option value="false">No</option></select></div>
              <div className="mh-field full"><button className="mh-btn mh-btn-primary" disabled={savingSettings} onClick={saveSettings}>{savingSettings ? "Saving..." : "Save Settings"}</button></div>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ── 4. SUBMISSIONS & REVIEWS ── */
  if (cat === "submissions") {
    const isP2 = sbSub === "phase2";
    const list = isP2 ? phase2Submissions : phase1Submissions;
    return (
      <div>
        <div className="mh-subtabs">
          <button className={`mh-subtab ${sbSub === "phase1" ? "active" : ""}`} onClick={() => setSbSub("phase1")}>Phase 1 Submissions ({phase1Submissions.length})</button>
          <button className={`mh-subtab ${sbSub === "phase2" ? "active" : ""}`} onClick={() => setSbSub("phase2")}>Phase 2 Submissions ({phase2Submissions.length})</button>
          <button className={`mh-subtab ${sbSub === "evaluations" ? "active" : ""}`} onClick={() => setSbSub("evaluations")}>Evaluations ({evaluations.length})</button>
        </div>

        {sbSub === "evaluations" ? (
          <div className="mh-table-wrap">
            <table className="mh-table">
              <thead><tr><th>Submission</th><th>Team</th><th>Phase</th><th>Evaluator</th><th>Score</th><th>Status</th><th>Feedback</th></tr></thead>
              <tbody>
                {evaluations.map((ev) => (
                  <tr key={ev.id}><td><b>{ev.submissionId}</b></td><td>{ev.teamId}</td><td>{ev.phase}</td><td>{ev.evaluatorName}</td><td><b>{ev.totalScore}</b></td><td><span className="mh-badge green">{ev.status}</span></td><td>{ev.feedback || "—"}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mh-table-wrap">
            <table className="mh-table">
              <thead><tr><th>Sub ID</th><th>Team</th><th>Project Title</th><th>Status</th><th>Update Status</th><th>Assign Evaluator</th></tr></thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.submissionId}>
                    <td><b>{s.submissionId}</b></td><td>{s.teamId} ({s.teamName})</td><td>{s.projectTitle}</td>
                    <td><span className="mh-badge blue">{s.status}</span></td>
                    <td>
                      <select className="mh-select" value={s.status} onChange={async (e) => { await hackathonAPI.reviewSubmission(s.submissionId, { status: e.target.value, phase: isP2 ? "phase2" : "phase1" }); showToast("Updated!"); refresh(); }}>
                        {["Submitted", "Verification Pending", "Verified", "Under Review", "Shortlisted", "Rejected", "Selected"].map((st) => <option key={st} value={st}>{st}</option>)}
                      </select>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <input className="mh-input" style={{ width: 150 }} placeholder="Evaluator email" value={evalAssign[s.submissionId] || ""} onChange={(e) => setEvalAssign({ ...evalAssign, [s.submissionId]: e.target.value })} />
                        <button className="mh-btn mh-btn-primary" onClick={async () => { const email = (evalAssign[s.submissionId] || "").trim(); if (!email) return showToast("Enter evaluator email", "error"); await hackathonAPI.assignEvaluator({ teamId: s.teamId, submissionId: s.submissionId, phase: isP2 ? "phase2" : "phase1", evaluatorEmail: email, evaluatorName: email }); await hackathonAPI.reviewSubmission(s.submissionId, { evaluatorEmail: email, evaluatorName: email, phase: isP2 ? "phase2" : "phase1" }); showToast("Evaluator assigned!"); refresh(); }}>Assign</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  /* ── 5. SCHEDULES & RESULTS ── */
  return (
    <div>
      <div className="mh-subtabs">
        <button className={`mh-subtab ${scSub === "slots" ? "active" : ""}`} onClick={() => setScSub("slots")}>Availability Slots</button>
        <button className={`mh-subtab ${scSub === "presched" ? "active" : ""}`} onClick={() => setScSub("presched")}>Presentation Schedules</button>
        <button className={`mh-subtab ${scSub === "meetsched" ? "active" : ""}`} onClick={() => setScSub("meetsched")}>Meeting Schedules</button>
        <button className={`mh-subtab ${scSub === "p1results" ? "active" : ""}`} onClick={() => setScSub("p1results")}>Phase 1 Results</button>
        <button className={`mh-subtab ${scSub === "finalresults" ? "active" : ""}`} onClick={() => setScSub("finalresults")}>Final Results &amp; Certificates</button>
      </div>

      {scSub === "slots" && (
        <div>
          <div className="mh-card" style={{ marginBottom: 16 }}>
            <h3 style={{ margin: "0 0 12px" }}>Create Availability Slot</h3>
            <div className="mh-form-grid">
              <div className="mh-field"><label>Phase</label><select className="mh-select" value={slotForm.phase} onChange={(e) => setSlotForm({ ...slotForm, phase: e.target.value })}><option value="phase1">Phase 1 Presentation</option><option value="phase2_meeting">Phase 2 Meeting</option></select></div>
              <div className="mh-field"><label>Date</label><input className="mh-input" type="date" value={slotForm.date} onChange={(e) => setSlotForm({ ...slotForm, date: e.target.value })} /></div>
              <div className="mh-field"><label>Start Time</label><input className="mh-input" value={slotForm.startTime} onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })} /></div>
              <div className="mh-field"><label>End Time</label><input className="mh-input" value={slotForm.endTime} onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })} /></div>
              <div className="mh-field"><label>Capacity</label><input className="mh-input" type="number" value={slotForm.capacity} onChange={(e) => setSlotForm({ ...slotForm, capacity: e.target.value })} /></div>
              <div className="mh-field"><label>Venue</label><input className="mh-input" value={slotForm.venue} onChange={(e) => setSlotForm({ ...slotForm, venue: e.target.value })} /></div>
              <div className="mh-field full"><button className="mh-btn mh-btn-primary" onClick={async () => { await hackathonAPI.createSlot(slotForm); showToast("Slot created!"); refresh(); }}>Create Slot</button></div>
            </div>
          </div>
          <div className="mh-card" style={{ marginBottom: 16 }}>
            <h3 style={{ margin: "0 0 10px" }}>Student Availability Submissions ({teamAvailability.length})</h3>
            <div className="mh-table-wrap">
              <table className="mh-table">
                <thead><tr><th>Team</th><th>Type</th><th>Preferred Date</th><th>Time</th><th>Mode &amp; Notes</th><th>Action</th></tr></thead>
                <tbody>
                  {teamAvailability.length === 0 ? (
                    <tr><td colSpan={6} style={{ textAlign: "center", color: "#6B7280" }}>No student availability submitted yet.</td></tr>
                  ) : teamAvailability.map((a) => (
                    <tr key={a.id}>
                      <td><b>{a.teamId}</b> ({a.teamName})</td>
                      <td>{a.phase === "phase2_meeting" ? "Meeting" : "Presentation"}</td>
                      <td>{a.date}</td><td>{a.startTime}</td><td>{a.venue} {a.notes ? `· ${a.notes}` : ""}</td>
                      <td>
                        <button className="mh-btn mh-btn-primary" onClick={() => { setSchedForm({ ...schedForm, teamId: a.teamId, date: a.date, time: a.startTime, venue: a.venue }); setScSub(a.phase === "phase2_meeting" ? "meetsched" : "presched"); }}>
                          Fix Schedule
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mh-table-wrap">
            <table className="mh-table">
              <thead><tr><th>Phase</th><th>Date</th><th>Time</th><th>Booked</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {availabilitySlots.map((sl) => (
                  <tr key={sl.id}>
                    <td>{sl.phase}</td><td>{sl.date}</td><td>{sl.startTime} - {sl.endTime}</td><td>{sl.bookedTeamIds?.length || 0}/{sl.capacity}</td>
                    <td><span className={`mh-badge ${sl.isOpen ? "green" : "red"}`}>{sl.isOpen ? "Open" : "Closed"}</span></td>
                    <td style={{ display: "flex", gap: 6 }}>
                      <button className="mh-btn mh-btn-ghost" onClick={async () => { await hackathonAPI.updateSlot(sl.id, { isOpen: !sl.isOpen }); refresh(); }}>{sl.isOpen ? "Close" : "Reopen"}</button>
                      <button className="mh-btn mh-btn-danger" onClick={async () => { await hackathonAPI.deleteSlot(sl.id); showToast("Slot deleted!"); refresh(); }}><Trash2 size={13} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(scSub === "presched" || scSub === "meetsched") && (
        <div>
          <div className="mh-card" style={{ marginBottom: 16 }}>
            <h3 style={{ margin: "0 0 12px" }}>Assign {scSub === "meetsched" ? "Meeting" : "Presentation"} Schedule</h3>
            <div className="mh-form-grid">
              <div className="mh-field"><label>Team *</label><select className="mh-select" value={schedForm.teamId} onChange={(e) => setSchedForm({ ...schedForm, teamId: e.target.value })}><option value="">Select Team...</option>{teams.map((t) => <option key={t.teamId} value={t.teamId}>{t.teamId} — {t.teamName}</option>)}</select></div>
              <div className="mh-field"><label>Date</label><input className="mh-input" type="date" value={schedForm.date} onChange={(e) => setSchedForm({ ...schedForm, date: e.target.value })} /></div>
              <div className="mh-field"><label>Time</label><input className="mh-input" value={schedForm.time} onChange={(e) => setSchedForm({ ...schedForm, time: e.target.value })} /></div>
              <div className="mh-field"><label>Venue</label><input className="mh-input" value={schedForm.venue} onChange={(e) => setSchedForm({ ...schedForm, venue: e.target.value })} /></div>
              <div className="mh-field"><label>Online Link</label><input className="mh-input" value={schedForm.meetingLink} onChange={(e) => setSchedForm({ ...schedForm, meetingLink: e.target.value })} /></div>
              <div className="mh-field"><label>Evaluator / Mentor</label><input className="mh-input" value={schedForm.evaluatorName} onChange={(e) => setSchedForm({ ...schedForm, evaluatorName: e.target.value })} /></div>
              <div className="mh-field full"><button className="mh-btn mh-btn-primary" onClick={async () => { await hackathonAPI.assignSchedule({ ...schedForm, type: scSub === "meetsched" ? "meeting" : "presentation" }); showToast("Schedule published!"); refresh(); }}>Publish Schedule</button></div>
            </div>
          </div>
          <div className="mh-table-wrap">
            <table className="mh-table">
              <thead><tr><th>Team</th><th>Date</th><th>Time</th><th>Venue</th><th>Link</th><th>Delete</th></tr></thead>
              <tbody>
                {(scSub === "meetsched" ? meetings : presentationSchedules).map((s) => (
                  <tr key={s.id}>
                    <td><b>{s.teamId}</b></td><td>{s.date}</td><td>{s.time}</td><td>{s.venue}</td><td>{s.meetingLink || "—"}</td>
                    <td>
                      <button className="mh-btn mh-btn-danger" onClick={async () => { await hackathonAPI.deleteSchedule(scSub === "meetsched" ? "meeting" : "presentation", s.id); showToast("Deleted!"); refresh(); }}>
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {scSub === "p1results" && (
        <div className="mh-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <h3 style={{ margin: 0 }}>Phase 1 Results &amp; Phase 2 Access Control</h3>
            <button className="mh-btn mh-btn-primary" onClick={async () => { const decisions = teams.map((t) => ({ teamId: t.teamId, decision: p1Decisions[t.teamId] || (t.phase2Unlocked ? "Selected" : "Not Selected") })); const res = await hackathonAPI.publishPhase1Results({ decisions, publish: true }); showToast(res.message); refresh(); }}>
              <CheckCircle2 size={14} /> Publish Phase 1 Results
            </button>
          </div>
          <div className="mh-table-wrap">
            <table className="mh-table">
              <thead><tr><th>Team ID</th><th>Team Name</th><th>Phase 2 Access</th><th>Decision</th></tr></thead>
              <tbody>
                {teams.map((t) => (
                  <tr key={t.teamId}>
                    <td><b>{t.teamId}</b></td><td>{t.teamName}</td>
                    <td><span className={`mh-badge ${t.phase2Unlocked ? "green" : "grey"}`}>{t.phase2Unlocked ? "Unlocked" : "Locked"}</span></td>
                    <td>
                      <select className="mh-select" value={p1Decisions[t.teamId] || (t.phase2Unlocked ? "Selected" : "Not Selected")} onChange={(e) => setP1Decisions({ ...p1Decisions, [t.teamId]: e.target.value })}>
                        <option value="Selected">Selected (Unlock Phase 2)</option>
                        <option value="Not Selected">Not Selected</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {scSub === "finalresults" && (
        <div className="mh-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <h3 style={{ margin: 0 }}>Final Results &amp; Certificates</h3>
            <button className="mh-btn mh-btn-primary" onClick={async () => { const results = teams.map((t, i) => ({ teamId: t.teamId, rank: finalForms[t.teamId]?.rank || i + 1, score: finalForms[t.teamId]?.score || 90 - i * 5, achievement: finalForms[t.teamId]?.achievement || (i === 0 ? "Winner" : "Finalist") })); const res = await hackathonAPI.publishFinalResults({ results, publish: true }); showToast(res.message); refresh(); }}>
              <Award size={14} /> Publish Final Results &amp; Certificates
            </button>
          </div>
          <div className="mh-table-wrap">
            <table className="mh-table">
              <thead><tr><th>Team ID</th><th>Team Name</th><th>Rank</th><th>Score</th><th>Achievement</th></tr></thead>
              <tbody>
                {teams.map((t, i) => (
                  <tr key={t.teamId}>
                    <td><b>{t.teamId}</b></td><td>{t.teamName}</td>
                    <td><input className="mh-input" style={{ width: 70 }} type="number" defaultValue={i + 1} onChange={(e) => setFinalForms({ ...finalForms, [t.teamId]: { ...finalForms[t.teamId], rank: e.target.value } })} /></td>
                    <td><input className="mh-input" style={{ width: 80 }} type="number" defaultValue={90 - i * 5} onChange={(e) => setFinalForms({ ...finalForms, [t.teamId]: { ...finalForms[t.teamId], score: e.target.value } })} /></td>
                    <td><input className="mh-input" defaultValue={i === 0 ? "Winner" : "Finalist"} onChange={(e) => setFinalForms({ ...finalForms, [t.teamId]: { ...finalForms[t.teamId], achievement: e.target.value } })} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}