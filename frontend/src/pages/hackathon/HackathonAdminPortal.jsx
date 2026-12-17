// frontend/src/pages/hackathon/HackathonAdminPortal.jsx
import React, { useState } from "react";
import { Plus, Download, CheckCircle2, Trash2, Award, Megaphone, Edit3 } from "lucide-react";
import { hackathonAPI } from "../../api/hackathonAPI";
import { useApp } from "../../context/AppContext";

export default function HackathonAdminPortal({ cat, overview, refresh }) {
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
    auditLogs = [],
    users = [],
  } = overview || {};

  // Sub-tabs inside the 5 Admin categories
  const [ovSub, setOvSub] = useState("kpis");       // kpis | reports | announcements | audit
  const [tmSub, setTmSub] = useState("teams");      // teams | students
  const [psSub, setPsSub] = useState("problems");   // problems | settings
  const [sbSub, setSbSub] = useState("phase1");     // phase1 | phase2 | evaluations
  const [scSub, setScSub] = useState("slots");      // slots | presched | meetsched | p1results | finalresults

  const [psForm, setPsForm] = useState({ id: null, title: "", domain: "Maatram Community", category: "Software", description: "", expectedSolution: "", starterKit: "", selectionLimit: 25 });
  const [slotForm, setSlotForm] = useState({ phase: "phase1", date: "2027-01-26", startTime: "10:00 AM", endTime: "11:00 AM", capacity: 5, venue: "Innovation Hall A" });
  const [schedForm, setSchedForm] = useState({ teamId: "", date: "2027-01-26", time: "10:00 AM", venue: "Innovation Hall A", meetingLink: "", evaluatorName: "" });
  const [annForm, setAnnForm] = useState({ title: "", message: "", priority: "normal" });
  const [settingsForm, setSettingsForm] = useState(settings);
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

  /* ── 1. OVERVIEW & REPORTS ── */
  if (cat === "overview") {
    return (
      <div>
        <div className="mh-subtabs">
          <button className={`mh-subtab ${ovSub === "kpis" ? "active" : ""}`} onClick={() => setOvSub("kpis")}>Dashboard Overview</button>
          <button className={`mh-subtab ${ovSub === "reports" ? "active" : ""}`} onClick={() => setOvSub("reports")}>Reports &amp; Export</button>
          <button className={`mh-subtab ${ovSub === "announcements" ? "active" : ""}`} onClick={() => setOvSub("announcements")}>Announcements</button>
          <button className={`mh-subtab ${ovSub === "audit" ? "active" : ""}`} onClick={() => setOvSub("audit")}>Audit Logs</button>
        </div>

        {ovSub === "kpis" && (
          <div className="mh-card-grid-4">
            {[
              ["Registered Students", kpis.totalStudents || 0, "yellow"],
              ["Total Teams", kpis.totalTeams || 0, "blue"],
              ["Colleges", kpis.totalColleges || 0, "green"],
              ["Mentors", kpis.totalMentors || 0, "purple"],
              ["Phase 1 Submissions", kpis.phase1Submissions || 0, "blue"],
              ["Pending Evaluations", kpis.pendingEvaluations || 0, "orange"],
              ["Selected Teams", kpis.selectedTeams || 0, "green"],
              ["Phase 2 Submissions", kpis.phase2Submissions || 0, "purple"],
            ].map(([lbl, val, tone]) => (
              <div key={lbl} className={`mh-accent-card ${tone}`}>
                <div className="mh-accent-label">{lbl}</div>
                <div className="mh-accent-val">{val}</div>
              </div>
            ))}
          </div>
        )}

        {ovSub === "reports" && (
          <div className="mh-card">
            <h3 style={{ margin: "0 0 12px" }}>Export CSV Reports</h3>
            <div className="mh-card-grid-3" style={{ marginBottom: 0 }}>
              <button className="mh-btn mh-btn-ghost" onClick={() => exportCsv("teams_report.csv", ["TeamID", "TeamName", "College", "Leader", "Phase2Unlocked"], teams.map((t) => [t.teamId, t.teamName, t.collegeName, t.leaderName, t.phase2Unlocked]))}>
                <Download size={14} /> Team Registration Report
              </button>
              <button className="mh-btn mh-btn-ghost" onClick={() => exportCsv("phase1_submissions.csv", ["SubmissionID", "TeamID", "Title", "Status"], phase1Submissions.map((s) => [s.submissionId, s.teamId, s.projectTitle, s.status]))}>
                <Download size={14} /> Phase 1 Submission Report
              </button>
              <button className="mh-btn mh-btn-ghost" onClick={() => exportCsv("evaluations_report.csv", ["SubmissionID", "TeamID", "Evaluator", "Score", "Status"], evaluations.map((e) => [e.submissionId, e.teamId, e.evaluatorName, e.totalScore, e.status]))}>
                <Download size={14} /> Evaluation Score Report
              </button>
              <button className="mh-btn mh-btn-primary" onClick={async () => { const r = await hackathonAPI.exportAdminCsv(); if (r?.csv) { const blob = new Blob([r.csv], { type: "text/csv;charset=utf-8;" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = r.filename || "hackforge_report.csv"; a.click(); showToast("Master CSV exported!"); } }}>
                <Download size={14} /> Full Master Report (DB)
              </button>
            </div>
          </div>
        )}

        {ovSub === "announcements" && (
          <div className="mh-card">
            <h3 style={{ margin: "0 0 12px" }}>Publish Announcement</h3>
            <div className="mh-form-grid" style={{ marginBottom: 16 }}>
              <div className="mh-field full"><label>Title</label><input className="mh-input" value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} /></div>
              <div className="mh-field full"><label>Message</label><textarea className="mh-textarea" rows={2} value={annForm.message} onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })} /></div>
              <div className="mh-field full"><button className="mh-btn mh-btn-primary" onClick={async () => { await hackathonAPI.publishAnnouncement(annForm); showToast("Published!"); setAnnForm({ title: "", message: "", priority: "normal" }); refresh(); }}><Megaphone size={14} /> Publish</button></div>
            </div>
            {announcements.map((a) => (
              <div key={a.id} style={{ padding: 10, borderBottom: "1px solid #E5E7EB", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span><b>{a.title}</b> — {a.message}</span>
                <button className="mh-btn mh-btn-danger" onClick={async () => { await hackathonAPI.deleteAnnouncement(a.id); showToast("Deleted!"); refresh(); }}><Trash2 size={13} /></button>
              </div>
            ))}
          </div>
        )}

        {ovSub === "audit" && (
          <div className="mh-table-wrap">
            <table className="mh-table">
              <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
              <tbody>
                {auditLogs.map((a) => (
                  <tr key={a.id}><td>{new Date(a.createdAt).toLocaleString()}</td><td>{a.actorName}</td><td><b>{a.action}</b></td><td>{a.entityId}</td><td>{a.details}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  /* ── 2. TEAMS & USERS ── */
  if (cat === "teams") {
    const students = users.filter((u) => !["admin", "super_admin"].includes((u.role || "").toLowerCase()));
    return (
      <div>
        <div className="mh-subtabs">
          <button className={`mh-subtab ${tmSub === "teams" ? "active" : ""}`} onClick={() => setTmSub("teams")}>Teams &amp; Mentors ({teams.length})</button>
          <button className={`mh-subtab ${tmSub === "students" ? "active" : ""}`} onClick={() => setTmSub("students")}>Students &amp; Registrations ({students.length})</button>
        </div>

        {tmSub === "teams" ? (
          <div className="mh-table-wrap">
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
        ) : (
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
        )}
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
                      setPsForm({ id: null, title: "", domain: "Maatram Community", category: "Software", description: "", expectedSolution: "", starterKit: "", selectionLimit: 25 });
                      refresh();
                    }}
                  >
                    <Plus size={14} /> {psForm.id ? "Save Changes" : "Add Problem Statement"}
                  </button>
                  {psForm.id && (
                    <button className="mh-btn mh-btn-ghost" onClick={() => setPsForm({ id: null, title: "", domain: "Maatram Community", category: "Software", description: "", expectedSolution: "", starterKit: "", selectionLimit: 25 })}>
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
              <div className="mh-field"><label>Registration Open</label><select className="mh-select" value={String(settingsForm.registrationOpen)} onChange={(e) => setSettingsForm({ ...settingsForm, registrationOpen: e.target.value === "true" })}><option value="true">Open</option><option value="false">Closed</option></select></div>
              <div className="mh-field"><label>Phase 1 Open</label><select className="mh-select" value={String(settingsForm.phase1Open)} onChange={(e) => setSettingsForm({ ...settingsForm, phase1Open: e.target.value === "true" })}><option value="true">Open</option><option value="false">Closed</option></select></div>
              <div className="mh-field"><label>Phase 2 Open</label><select className="mh-select" value={String(settingsForm.phase2Open)} onChange={(e) => setSettingsForm({ ...settingsForm, phase2Open: e.target.value === "true" })}><option value="true">Open</option><option value="false">Closed</option></select></div>
              <div className="mh-field"><label>Allow Cross-College</label><select className="mh-select" value={String(settingsForm.allowCrossCollege)} onChange={(e) => setSettingsForm({ ...settingsForm, allowCrossCollege: e.target.value === "true" })}><option value="true">Yes</option><option value="false">No</option></select></div>
              <div className="mh-field full"><button className="mh-btn mh-btn-primary" onClick={async () => { await hackathonAPI.updateSettings({ settings: settingsForm }); showToast("Settings saved!"); refresh(); }}>Save Settings</button></div>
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
