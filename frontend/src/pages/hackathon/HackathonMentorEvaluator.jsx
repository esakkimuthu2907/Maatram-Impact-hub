// frontend/src/pages/hackathon/HackathonMentorEvaluator.jsx
import React, { useState, useEffect } from "react";
import { Send, CheckCircle2, FileText, Users, Star, ExternalLink, Play, Eye } from "lucide-react";
import { hackathonAPI } from "../../api/hackathonAPI";
import { useApp } from "../../context/AppContext";

export function HackathonMentorPortal() {
  const { showToast } = useApp();
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState({});

  const load = async () => {
    try {
      setLoading(true);
      const res = await hackathonAPI.getMentorTeams();
      setTeams(res?.data || []);
    } catch (err) {
      showToast(err.message || "Failed to load mentor teams", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleGuide = async (teamId) => {
    const comment = (notes[teamId] || "").trim();
    if (!comment) return;
    try {
      await hackathonAPI.addMentorGuidance({ teamId, comment });
      showToast("Guidance sent to team!");
      setNotes((p) => ({ ...p, [teamId]: "" }));
      load();
    } catch (err) {
      showToast(err.message || "Failed to send guidance", "error");
    }
  };

  if (loading) return <div className="mh-card">Loading assigned teams...</div>;
  return (
    <div>
      <div className="mh-card" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: "0 0 4px" }}>Mentor Portal — Assigned Teams ({teams.length})</h2>
        <p style={{ margin: 0, color: "#6B7280", fontSize: 13 }}>Track assigned teams, review submissions, and post project guidance.</p>
      </div>
      {teams.length === 0 ? (
        <div className="mh-card">No teams assigned to you yet.</div>
      ) : (
        teams.map((t) => (
          <div key={t.teamId} className="mh-card" style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
              <div>
                <span className="mh-badge yellow">{t.teamId}</span>{" "}
                <strong style={{ fontSize: 16 }}>{t.teamName}</strong>
                <div style={{ fontSize: 12.5, color: "#6B7280", marginTop: 2 }}>{t.collegeName} · Leader: {t.leaderName}</div>
              </div>
              <span className="mh-badge blue">{t.members?.length || 0} Members</span>
            </div>
            <div style={{ fontSize: 13, marginBottom: 10 }}>
              <b>Phase 1 Submissions:</b> {t.phase1Submissions?.map((s) => `${s.projectTitle} (${s.status})`).join(", ") || "None"}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                className="mh-input"
                placeholder="Write project guidance or feedback..."
                value={notes[t.teamId] || ""}
                onChange={(e) => setNotes({ ...notes, [t.teamId]: e.target.value })}
              />
              <button className="mh-btn mh-btn-primary" onClick={() => handleGuide(t.teamId)}>
                <Send size={14} /> Send Guidance
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

export function HackathonEvaluatorPortal() {
  const { showToast } = useApp();
  const [data, setData] = useState({ criteria: { phase1: [], phase2: [] }, submissions: [], history: [] });
  const [loading, setLoading] = useState(true);
  const [activeSub, setActiveSub] = useState(null);
  const [scores, setScores] = useState({});
  const [feedback, setFeedback] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      const res = await hackathonAPI.getEvaluatorAssigned();
      if (res?.data) setData(res.data);
    } catch (err) {
      showToast(err.message || "Failed to load evaluator queue", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openEval = (sub) => {
    setActiveSub(sub);
    setScores(sub.myEvaluation?.scores || {});
    setFeedback(sub.myEvaluation?.feedback || "");
  };

  const handleSave = async (isDraft) => {
    if (!activeSub) return;
    try {
      const res = await hackathonAPI.submitEvaluation({
        submissionId: activeSub.submissionId,
        teamId: activeSub.teamId,
        phase: activeSub.phase,
        scores,
        feedback,
        isDraft,
      });
      showToast(res.message || "Evaluation saved!");
      setActiveSub(null);
      load();
    } catch (err) {
      showToast(err.message || "Failed to submit evaluation", "error");
    }
  };

  if (loading) return <div className="mh-card">Loading assigned submissions...</div>;

  const criteriaList = activeSub ? (data.criteria?.[activeSub.phase] || data.criteria?.phase1 || []) : [];
  const maxTotal = criteriaList.reduce((s, c) => s + (Number(c.maxScore) || 0), 0);
  const currentTotal = criteriaList.reduce((s, c) => s + (Number(scores[c.name]) || 0), 0);

  const collectAttachments = (sub) => {
    if (!sub) return [];
    const list = [];
    const seen = new Set();
    const push = (label, url, kind = "doc") => {
      if (!url || typeof url !== "string" || seen.has(url)) return;
      seen.add(url);
      list.push({ label, url, kind });
    };
    (sub.documents || []).forEach((d, i) => push(d.name || `Document ${i + 1}`, d.dataUrl || d.url, d.type || "doc"));
    (sub.files || []).forEach((f, i) => push(f.label || f.name || `File ${i + 1}`, f.url || f.dataUrl, f.type || "doc"));
    push("Presentation Deck", sub.presentationFile || sub.pptUrl || sub.presentationUrl, "doc");
    push("Proposal / Prototype PDF", sub.prototypePdf || sub.pdfUrl || sub.documentUrl, "doc");
    push("Demo Video", sub.demoVideo || sub.videoUrl, "video");
    push("GitHub Repository", sub.githubLink || sub.githubUrl, "link");
    push("Figma / Prototype Link", sub.figmaLink || sub.figmaUrl, "link");
    push("Google Drive / Docs", sub.driveLink || sub.driveUrl, "link");
    push("Live Deployment", sub.deploymentLink || sub.liveUrl, "link");
    return list;
  };

  const attachments = collectAttachments(activeSub);

  return (
    <div>
      <div className="mh-card" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: "0 0 4px" }}>Evaluator Portal — Assigned Submissions ({data.submissions.length})</h2>
        <p style={{ margin: 0, color: "#6B7280", fontSize: 13 }}>Review assigned team details, inspect all documents &amp; presentations, and submit criteria + presentation points.</p>
      </div>

      {activeSub && (
        <div className="mh-card" style={{ marginBottom: 18, border: "2px solid #F5C518" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
            <div>
              <h3 style={{ margin: "0 0 4px" }}>
                Evaluating {activeSub.submissionId} — {activeSub.projectTitle || activeSub.problemTitle || "Project Submission"}
              </h3>
              <div style={{ fontSize: 13, color: "#4B5563" }}>
                <b>{activeSub.teamName || activeSub.team?.teamName}</b> ({activeSub.teamId}) • {activeSub.collegeName || activeSub.team?.collegeName || "—"} • <span className="mh-badge purple">{activeSub.phase}</span>
              </div>
            </div>
            <div style={{ background: "#FEF9C3", border: "1.5px solid #FACC15", borderRadius: 12, padding: "8px 14px", textAlign: "center" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#854D0E", textTransform: "uppercase" }}>Total Score</div>
              <div style={{ fontSize: 20, fontWeight: 900, color: "#111827" }}>{currentTotal} / {maxTotal}</div>
            </div>
          </div>

          {/* Full Proposal & Solution Details */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12, marginBottom: 14, background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 12, padding: 14 }}>
            {[
              ["Problem Statement", activeSub.problemTitle ? `${activeSub.problemCode ? `${activeSub.problemCode}: ` : ""}${activeSub.problemTitle}` : ""],
              ["Problem Description", activeSub.problemDescription || activeSub.description],
              ["Proposed Solution", activeSub.proposedSolution || activeSub.detailedSolution || activeSub.abstract],
              ["Innovation", activeSub.innovation],
              ["Methodology", activeSub.methodology],
              ["Technology Used", activeSub.technologyUsed || activeSub.techStack],
              ["Expected Outcomes", activeSub.expectedOutcomes],
              ["Social Impact", activeSub.socialImpact],
              ["Feasibility", activeSub.feasibility],
            ].filter(([, val]) => Boolean(val)).map(([lbl, val]) => (
              <div key={lbl}>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#64748B", textTransform: "uppercase", marginBottom: 2 }}>{lbl}</div>
                <div style={{ fontSize: 13, color: "#0F172A", lineHeight: 1.45 }}>{val}</div>
              </div>
            ))}
          </div>

          {/* Team Members */}
          {activeSub.team?.members?.length > 0 && (
            <div style={{ marginBottom: 14, fontSize: 12.5, color: "#334155" }}>
              <b style={{ display: "inline-flex", alignItems: "center", gap: 5, marginRight: 8 }}><Users size={13} /> Team Members:</b>
              {activeSub.team.members.map((m) => `${m.fullName || m.name}${m.role === "LEADER" ? " (Leader)" : ""}`).join(" • ")}
            </div>
          )}

          {/* All Documents, Presentations, Videos & Links */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#0F172A", marginBottom: 8, textTransform: "uppercase" }}>
              Submitted Documents &amp; Links ({attachments.length})
            </div>
            {attachments.length > 0 ? (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {attachments.map((att, i) => (
                  <a
                    key={i}
                    href={att.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={att.url.startsWith("data:") ? att.label : undefined}
                    className="mh-btn mh-btn-ghost"
                  >
                    {att.kind === "video" ? <Play size={13} /> : att.kind === "link" ? <ExternalLink size={13} /> : <FileText size={13} />}
                    {att.label}
                  </a>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: 12.5, color: "#64748B", background: "#F8FAFC", border: "1px dashed #CBD5E1", borderRadius: 10, padding: "10px 14px" }}>
                No documents or links were attached by this team yet.
              </div>
            )}
          </div>

          {/* Scoring Criteria Inputs (including Presentation Quality / Presentation points) */}
          <div className="mh-form-grid" style={{ marginBottom: 12 }}>
            {criteriaList.map((c) => {
              const isPres = /presentation/i.test(c.name);
              return (
                <div key={c.id} className="mh-field" style={isPres ? { background: "#FEFCE8", padding: 10, borderRadius: 10, border: "1.5px solid #FDE047" } : undefined}>
                  <label style={isPres ? { color: "#854D0E", fontWeight: 800 } : undefined}>
                    {c.name} (Max {c.maxScore} pts)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={c.maxScore}
                    className="mh-input"
                    value={scores[c.name] ?? ""}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === "") {
                        const next = { ...scores };
                        delete next[c.name];
                        setScores(next);
                        return;
                      }
                      const clamped = Math.max(0, Math.min(Number(c.maxScore) || 100, Number(raw)));
                      setScores({ ...scores, [c.name]: clamped });
                    }}
                  />
                </div>
              );
            })}
            <div className="mh-field full">
              <label>Evaluator Feedback</label>
              <textarea className="mh-textarea" rows={2} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className="mh-btn mh-btn-ghost" onClick={() => setActiveSub(null)}>Cancel</button>
            <button className="mh-btn mh-btn-ghost" onClick={() => handleSave(true)}>Save Draft</button>
            <button className="mh-btn mh-btn-primary" onClick={() => handleSave(false)}><CheckCircle2 size={14} /> Submit Evaluation ({currentTotal} pts)</button>
          </div>
        </div>
      )}

      <div className="mh-table-wrap">
        <table className="mh-table">
          <thead><tr><th>Submission ID</th><th>Team</th><th>Project Title</th><th>Phase</th><th>Docs</th><th>My Score</th><th>Action</th></tr></thead>
          <tbody>
            {data.submissions.length === 0 ? (
              <tr><td colSpan={7} style={{ textAlign: "center", color: "#6B7280" }}>No submissions assigned to you yet.</td></tr>
            ) : (
              data.submissions.map((s) => {
                const docCount = collectAttachments(s).length;
                return (
                  <tr key={s.submissionId}>
                    <td><b>{s.submissionId}</b></td>
                    <td><b>{s.teamName || s.team?.teamName || s.teamId}</b> <span style={{ color: "#6B7280", fontSize: 12 }}>({s.teamId})</span></td>
                    <td>{s.projectTitle}</td>
                    <td><span className="mh-badge purple">{s.phase}</span></td>
                    <td>{docCount > 0 ? `${docCount} file(s)` : "—"}</td>
                    <td>{s.myEvaluation ? `${s.myEvaluation.totalScore} pts (${s.myEvaluation.status})` : "Pending"}</td>
                    <td><button className="mh-btn mh-btn-primary" onClick={() => openEval(s)}><Eye size={13} /> View &amp; Score</button></td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
