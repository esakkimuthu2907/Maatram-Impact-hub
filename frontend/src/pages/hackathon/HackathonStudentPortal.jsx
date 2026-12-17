// frontend/src/pages/hackathon/HackathonStudentPortal.jsx
import React, { useState } from "react";
import {
  Plus, Send, Download, Lock,
  Trash2, Edit3, Eye, Upload, X, BookOpen, List,
} from "lucide-react";
import { hackathonAPI } from "../../api/hackathonAPI";
import { useApp } from "../../context/AppContext";
import HackathonProblemBook from "./HackathonProblemBook";
import HackathonProgressTracker from "./HackathonProgressTracker";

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

  const [teamForm, setTeamForm] = useState({
    teamName: "",
    collegeName: user?.college || "",
    department: user?.department || "",
    mentorName: "",
    mentorEmail: "",
    mentorPhone: "",
  });
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [busy, setBusy] = useState(false);

  // Problem filter & detail modal
  const [psMode, setPsMode] = useState("book"); // book | list
  const [psSearch, setPsSearch] = useState("");
  const [psTheme, setPsTheme] = useState("All");
  const [psTrack, setPsTrack] = useState("All");
  const [activePs, setActivePs] = useState(null);

  // Enrollment form (required before creating a team)
  const [enrollForm, setEnrollForm] = useState({
    fullName: user?.fullName || "",
    phone: user?.phone || "",
    gender: user?.gender || "Male",
    college: user?.college || "",
    registerNumber: user?.regNumber || user?.registerNumber || "",
    department: user?.department || "Computer Science & Engineering",
    yearOfStudy: user?.yearOfStudy || "III Year",
    termsAccepted: false,
  });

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

  const handleEnroll = async (e) => {
    e.preventDefault();
    if (!enrollForm.termsAccepted) return showToast("Please accept the Hackathon Rules & Terms.", "error");
    try {
      setBusy(true);
      const res = await hackathonAPI.enrollStudent(enrollForm);
      showToast(res.message || "Enrollment completed! You can now create your team.");
      await refresh();
    } catch (err) {
      showToast(err.message || "Enrollment failed", "error");
    } finally {
      setBusy(false);
    }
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

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      const res = await hackathonAPI.createTeam({
        teamName: teamForm.teamName,
        collegeName: teamForm.collegeName,
        department: teamForm.department,
        mentor: { name: teamForm.mentorName, email: teamForm.mentorEmail, phone: teamForm.mentorPhone },
      });
      showToast(res.message || "Team created!");
      await refresh();
    } catch (err) {
      showToast(err.message || "Failed to create team", "error");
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
          <button className={`mh-subtab ${teamSub === "invites" ? "active" : ""}`} onClick={() => setTeamSub("invites")}>
            Members &amp; Invitations {myInvitations.length > 0 ? `(${myInvitations.length})` : ""}
          </button>
        </div>

        {teamSub === "details" && (
          !team ? (
            !hackathonEnrolled ? (
              <div className="mh-card">
                <span className="mh-badge yellow" style={{ marginBottom: 8 }}>Step 1 Required Before Team Creation</span>
                <h2 style={{ margin: "0 0 6px" }}>Complete Hackathon Registration</h2>
                <p style={{ margin: "0 0 18px", color: "#6B7280", fontSize: 13.5 }}>
                  You can generate a Team ID only after completing your Maatram HackForge registration.
                </p>
                <form onSubmit={handleEnroll} className="mh-form-grid">
                  <div className="mh-field"><label>Full Name *</label><input className="mh-input" required value={enrollForm.fullName} onChange={(e) => setEnrollForm({ ...enrollForm, fullName: e.target.value })} /></div>
                  <div className="mh-field"><label>Mobile Number *</label><input className="mh-input" required value={enrollForm.phone} onChange={(e) => setEnrollForm({ ...enrollForm, phone: e.target.value })} /></div>
                  <div className="mh-field"><label>College Name *</label><input className="mh-input" required value={enrollForm.college} onChange={(e) => setEnrollForm({ ...enrollForm, college: e.target.value })} /></div>
                  <div className="mh-field"><label>Register Number *</label><input className="mh-input" required value={enrollForm.registerNumber} onChange={(e) => setEnrollForm({ ...enrollForm, registerNumber: e.target.value })} /></div>
                  <div className="mh-field"><label>Department *</label><input className="mh-input" required value={enrollForm.department} onChange={(e) => setEnrollForm({ ...enrollForm, department: e.target.value })} /></div>
                  <div className="mh-field">
                    <label>Year of Study *</label>
                    <select className="mh-select" value={enrollForm.yearOfStudy} onChange={(e) => setEnrollForm({ ...enrollForm, yearOfStudy: e.target.value })}>
                      <option>I Year</option><option>II Year</option><option>III Year</option><option>IV Year</option>
                    </select>
                  </div>
                  <div className="mh-field">
                    <label>Gender *</label>
                    <select className="mh-select" value={enrollForm.gender} onChange={(e) => setEnrollForm({ ...enrollForm, gender: e.target.value })}>
                      <option>Male</option><option>Female</option><option>Other</option>
                    </select>
                  </div>
                  <div className="mh-field full" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <input id="enroll-terms" type="checkbox" checked={enrollForm.termsAccepted} onChange={(e) => setEnrollForm({ ...enrollForm, termsAccepted: e.target.checked })} />
                    <label htmlFor="enroll-terms" style={{ margin: 0, cursor: "pointer" }}>I agree to the Maatram HackForge 2026–27 Rules &amp; Eligibility</label>
                  </div>
                  <div className="mh-field full">
                    <button type="submit" className="mh-btn mh-btn-primary" disabled={busy}>
                      {busy ? "Enrolling..." : "Complete Hackathon Registration"}
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="mh-card">
                <h2 style={{ margin: "0 0 6px" }}>Create Your Hackathon Team</h2>
                <p style={{ margin: "0 0 18px", color: "#6B7280", fontSize: 13.5 }}>
                  A unique Team ID ({settings.edition || "MH26"}-0001) will be generated automatically.
                </p>
                <form onSubmit={handleCreateTeam} className="mh-form-grid">
                  <div className="mh-field">
                    <label>Team Name *</label>
                    <input className="mh-input" required value={teamForm.teamName} onChange={(e) => setTeamForm({ ...teamForm, teamName: e.target.value })} placeholder="e.g. AMBIFY" />
                  </div>
                  <div className="mh-field">
                    <label>College Name *</label>
                    <input className="mh-input" required value={teamForm.collegeName} onChange={(e) => setTeamForm({ ...teamForm, collegeName: e.target.value })} />
                  </div>
                  <div className="mh-field">
                    <label>Department *</label>
                    <input className="mh-input" required value={teamForm.department} onChange={(e) => setTeamForm({ ...teamForm, department: e.target.value })} />
                  </div>
                  <div className="mh-field">
                    <label>Mentor Name</label>
                    <input className="mh-input" value={teamForm.mentorName} onChange={(e) => setTeamForm({ ...teamForm, mentorName: e.target.value })} />
                  </div>
                  <div className="mh-field">
                    <label>Mentor Email</label>
                    <input className="mh-input" type="email" value={teamForm.mentorEmail} onChange={(e) => setTeamForm({ ...teamForm, mentorEmail: e.target.value })} />
                  </div>
                  <div className="mh-field">
                    <label>Mentor Phone</label>
                    <input className="mh-input" value={teamForm.mentorPhone} onChange={(e) => setTeamForm({ ...teamForm, mentorPhone: e.target.value })} />
                  </div>
                  <div className="mh-field full">
                    <button type="submit" className="mh-btn mh-btn-primary" disabled={busy}>
                      <Plus size={15} /> {busy ? "Creating..." : "Create Team & Generate Team ID"}
                    </button>
                  </div>
                </form>
              </div>
            )
          ) : (
            <div>
              <h2 style={{ margin: "0 0 14px", fontSize: 22, fontWeight: 800 }}>Team Detail</h2>

              {/* SIH-Style 4 Gradient Banner Cards */}
              <div className="mh-sih-cards">
                <div className="mh-sih-card blue">
                  <div className="mh-sih-card-label">Team Name</div>
                  <div className="mh-sih-card-val">{team.teamName}</div>
                </div>
                <div className="mh-sih-card green">
                  <div className="mh-sih-card-label">Team Leader Name</div>
                  <div className="mh-sih-card-val">{team.leaderName}</div>
                </div>
                <div className="mh-sih-card purple">
                  <div className="mh-sih-card-label">Team ID</div>
                  <div className="mh-sih-card-val">{team.teamId}</div>
                </div>
                <div className="mh-sih-card cyan">
                  <div className="mh-sih-card-label">College Name</div>
                  <div className="mh-sih-card-val" style={{ fontSize: 15 }}>{team.collegeName}</div>
                </div>
              </div>

              {/* Team Members Table */}
              <div className="mh-card" style={{ marginBottom: 18 }}>
                <h3 style={{ margin: "0 0 12px", color: "#4338CA", fontSize: 15 }}>Team Members</h3>
                <div className="mh-table-wrap">
                  <table className="mh-table">
                    <thead>
                      <tr>
                        <th>Member Role</th>
                        <th>Member Name</th>
                        <th>Member Email</th>
                        <th>Member Phone</th>
                        <th>Member Gender</th>
                      </tr>
                    </thead>
                    <tbody>
                      {members.map((m) => (
                        <tr key={m.id}>
                          <td><b>{m.role === "Team Leader" ? "LEADER" : "TEAM_MEMBER"}</b></td>
                          <td>{m.name}</td>
                          <td>{m.email}</td>
                          <td>{m.phone || "—"}</td>
                          <td>{m.gender || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mentor Card */}
              <div className="mh-card">
                <h3 style={{ margin: "0 0 10px", fontSize: 15 }}>Mentor Details</h3>
                <div className="mh-card-grid-3" style={{ marginBottom: 0 }}>
                  <div><small style={{ color: "#6B7280" }}>Mentor Name</small><div><b>{team.mentor?.name || "Not Assigned"}</b></div></div>
                  <div><small style={{ color: "#6B7280" }}>Email</small><div><b>{team.mentor?.email || "—"}</b></div></div>
                  <div><small style={{ color: "#6B7280" }}>Phone</small><div><b>{team.mentor?.phone || "—"}</b></div></div>
                </div>
              </div>
            </div>
          )
        )}

        {/* 10-stage progress tracker drawn as a flow diagram */}
        {teamSub === "progress" && <HackathonProgressTracker stages={stages} />}

        {teamSub === "invites" && (
          <div className="mh-card">
            {myInvitations.length > 0 && (
              <div style={{ marginBottom: 18, padding: 14, background: "#FFFBEB", borderRadius: 10, border: "1px solid #FDE68A" }}>
                <h4 style={{ margin: "0 0 8px" }}>Pending Invitations for You</h4>
                {myInvitations.map((inv) => (
                  <div key={inv.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0" }}>
                    <span><b>{inv.teamName}</b> ({inv.teamId})</span>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button className="mh-btn mh-btn-success" disabled={busy} onClick={() => handleRespondInvite(inv.id, "Accepted")}>Accept</button>
                      <button className="mh-btn mh-btn-danger" disabled={busy} onClick={() => handleRespondInvite(inv.id, "Declined")}>Decline</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <h3 style={{ margin: "0 0 12px" }}>Invite Team Members</h3>
            {team && isLeader ? (
              <form onSubmit={handleInvite} style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
                <input className="mh-input" style={{ flex: "1 1 220px" }} type="email" required placeholder="Verified member email..." value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
                <input className="mh-input" style={{ flex: "1 1 160px" }} placeholder="Name (optional)" value={inviteName} onChange={(e) => setInviteName(e.target.value)} />
                <button type="submit" className="mh-btn mh-btn-primary" disabled={busy}><Send size={14} /> Invite</button>
              </form>
            ) : (
              <p style={{ color: "#6B7280", fontSize: 13 }}>Only Team Leaders can invite new members after creating a team.</p>
            )}

            <div className="mh-table-wrap">
              <table className="mh-table">
                <thead><tr><th>Email</th><th>Name</th><th>Status</th><th>Sent</th></tr></thead>
                <tbody>
                  {sentInvitations.length === 0 ? (
                    <tr><td colSpan={4} style={{ textAlign: "center", color: "#6B7280" }}>No invitations sent yet.</td></tr>
                  ) : (
                    sentInvitations.map((i) => (
                      <tr key={i.id}>
                        <td>{i.inviteeEmail}</td>
                        <td>{i.inviteeName}</td>
                        <td><span className={`mh-badge ${i.status === "Accepted" ? "green" : i.status === "Declined" ? "red" : "orange"}`}>{i.status}</span></td>
                        <td>{new Date(i.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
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
                    <td><span className="mh-badge yellow">{p.problemCode}</span></td>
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
                  <span className="mh-badge yellow">{activePs.problemCode} · {activePs.category} · {activePs.domain}</span>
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

            <h3 style={{ margin: "0 0 12px" }}>Open Admin Time Slots</h3>
            <div className="mh-card-grid-2">
              {availabilitySlots.map((sl) => {
                const booked = sl.bookedTeamIds?.includes(team?.teamId);
                const full = (sl.bookedTeamIds?.length || 0) >= sl.capacity;
                return (
                  <div key={sl.id} className="mh-card" style={{ borderColor: booked ? "#16A34A" : "#E5E7EB" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                      <span className="mh-badge yellow">{sl.phase === "phase2_meeting" ? "Phase 2 Meeting" : "Phase 1 Presentation"}</span>
                      <span className="mh-badge blue">{sl.bookedTeamIds?.length || 0}/{sl.capacity}</span>
                    </div>
                    <div style={{ fontWeight: 800 }}>{sl.date} · {sl.startTime} – {sl.endTime}</div>
                    <div style={{ fontSize: 12.5, color: "#6B7280", margin: "4px 0 12px" }}>{sl.venue}</div>
                    <button className={`mh-btn ${booked ? "mh-btn-success" : "mh-btn-primary"}`} disabled={busy || booked || full || !sl.isOpen} onClick={() => handleBookSlot(sl.id, sl.phase)}>
                      {booked ? "✓ Confirmed" : full ? "Slot Full" : "Book Slot"}
                    </button>
                  </div>
                );
              })}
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

  /* ============================================================================
   * 5. RESULTS & PROFILE (Phase 1 Result, Final Results, Notifications, Profile)
   * ============================================================================ */
  return (
    <div>
      <div className="mh-subtabs">
        <button className={`mh-subtab ${resSub === "p1result" ? "active" : ""}`} onClick={() => setResSub("p1result")}>Phase 1 Results</button>
        <button className={`mh-subtab ${resSub === "final" ? "active" : ""}`} onClick={() => setResSub("final")}>Final Results &amp; Certificates</button>
        <button className={`mh-subtab ${resSub === "notifications" ? "active" : ""}`} onClick={() => setResSub("notifications")}>Notifications ({notifications.length})</button>
        <button className={`mh-subtab ${resSub === "profile" ? "active" : ""}`} onClick={() => setResSub("profile")}>My Profile</button>
      </div>

      {resSub === "p1result" && (
        <div className="mh-card">
          {!settings.phase1ResultsPublished || !phase1Result ? (
            <p style={{ color: "#6B7280" }}>Phase 1 results have not been published yet.</p>
          ) : (
            <div className={`mh-accent-card ${phase1Result.decision === "Selected" ? "green" : "orange"}`}>
              <div className="mh-accent-label">Phase 1 Result</div>
              <div className="mh-accent-val">{phase1Result.decision}</div>
              <p>{phase1Result.remarks || ""}</p>
            </div>
          )}
        </div>
      )}

      {resSub === "final" && (
        <div className="mh-card">
          {!settings.finalResultsPublished || !finalResult ? (
            <p style={{ color: "#6B7280" }}>Final results have not been published yet.</p>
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
      )}

      {resSub === "notifications" && (
        <div className="mh-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <h4 style={{ margin: 0 }}>Hackathon Notifications</h4>
            {notifications.some((n) => !n.read) && (
              <button className="mh-btn mh-btn-ghost" onClick={async () => { await hackathonAPI.markNotificationsRead(); refresh(); }}>
                Mark All Read
              </button>
            )}
          </div>
          {notifications.length === 0 ? <p style={{ color: "#6B7280" }}>No notifications yet.</p> : notifications.map((n) => (
            <div key={n.id} style={{ padding: "10px 8px", borderBottom: "1px solid #E5E7EB", background: n.read ? "transparent" : "#FFFBEB" }}>
              <b>{n.title}</b> {!n.read && <span className="mh-badge yellow">New</span>} <small style={{ color: "#6B7280" }}>({new Date(n.createdAt).toLocaleString()})</small>
              <div style={{ fontSize: 13, color: "#4B5563" }}>{n.message}</div>
            </div>
          ))}
        </div>
      )}

      {resSub === "profile" && (
        <div className="mh-card">
          <div className="mh-card-grid-3" style={{ marginBottom: 0 }}>
            <div className="mh-accent-card yellow"><div className="mh-accent-label">Full Name</div><div className="mh-accent-val">{user?.fullName || user?.name}</div></div>
            <div className="mh-accent-card blue"><div className="mh-accent-label">Email</div><div className="mh-accent-val" style={{ fontSize: 15 }}>{user?.email}</div></div>
            <div className="mh-accent-card green"><div className="mh-accent-label">College</div><div className="mh-accent-val" style={{ fontSize: 15 }}>{user?.college || "—"}</div></div>
          </div>
        </div>
      )}
    </div>
  );
}