// frontend/src/pages/hackathon/HackathonMentorEvaluator.jsx
import React, { useState, useEffect } from "react";
import { Send, CheckCircle2, FileText, Users, Star } from "lucide-react";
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

  return (
    <div>
      <div className="mh-card" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: "0 0 4px" }}>Evaluator Portal — Assigned Submissions ({data.submissions.length})</h2>
        <p style={{ margin: 0, color: "#6B7280", fontSize: 13 }}>Review assigned team proposals, download documents, and submit criteria scores.</p>
      </div>

      {activeSub && (
        <div className="mh-card" style={{ marginBottom: 18, border: "2px solid #F5C518" }}>
          <h3 style={{ margin: "0 0 10px" }}>Evaluating {activeSub.submissionId} — {activeSub.projectTitle} ({activeSub.teamId})</h3>
          <p style={{ fontSize: 13, color: "#4B5563" }}>{activeSub.proposedSolution || activeSub.detailedSolution}</p>
          {activeSub.documents?.length > 0 && (
            <div style={{ marginBottom: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
              {activeSub.documents.map((d, i) => (
                <a key={i} href={d.dataUrl} download={d.name} className="mh-btn mh-btn-ghost">
                  <FileText size={13} /> {d.name}
                </a>
              ))}
            </div>
          )}
          <div className="mh-form-grid" style={{ marginBottom: 12 }}>
            {criteriaList.map((c) => (
              <div key={c.id} className="mh-field">
                <label>{c.name} (Max {c.maxScore})</label>
                <input
                  type="number"
                  min={0}
                  max={c.maxScore}
                  className="mh-input"
                  value={scores[c.name] ?? ""}
                  onChange={(e) => setScores({ ...scores, [c.name]: Number(e.target.value) })}
                />
              </div>
            ))}
            <div className="mh-field full">
              <label>Evaluator Feedback</label>
              <textarea className="mh-textarea" rows={2} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button className="mh-btn mh-btn-ghost" onClick={() => setActiveSub(null)}>Cancel</button>
            <button className="mh-btn mh-btn-ghost" onClick={() => handleSave(true)}>Save Draft</button>
            <button className="mh-btn mh-btn-primary" onClick={() => handleSave(false)}><CheckCircle2 size={14} /> Submit Evaluation</button>
          </div>
        </div>
      )}

      <div className="mh-table-wrap">
        <table className="mh-table">
          <thead><tr><th>Submission ID</th><th>Team ID</th><th>Project Title</th><th>Phase</th><th>My Score</th><th>Action</th></tr></thead>
          <tbody>
            {data.submissions.length === 0 ? (
              <tr><td colSpan={6} style={{ textAlign: "center", color: "#6B7280" }}>No submissions assigned to you yet.</td></tr>
            ) : (
              data.submissions.map((s) => (
                <tr key={s.submissionId}>
                  <td><b>{s.submissionId}</b></td>
                  <td>{s.teamId}</td>
                  <td>{s.projectTitle}</td>
                  <td><span className="mh-badge purple">{s.phase}</span></td>
                  <td>{s.myEvaluation ? `${s.myEvaluation.totalScore} (${s.myEvaluation.status})` : "Pending"}</td>
                  <td><button className="mh-btn mh-btn-primary" onClick={() => openEval(s)}><Star size={13} /> Evaluate</button></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
