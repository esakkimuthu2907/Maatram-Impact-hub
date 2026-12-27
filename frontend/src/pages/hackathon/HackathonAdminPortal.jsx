// frontend/src/pages/hackathon/HackathonAdminPortal.jsx
import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import {
  Plus, Download, CheckCircle2, Trash2, Award, Megaphone, Edit3,
  Database, GraduationCap, Users, Building2, UserCheck, FileText, Clock, Trophy, Rocket,
  Eye, ArrowLeft, Search, SquareUser, Landmark, Minus, Play, ExternalLink, X,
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

/* Blue pill used for Team ID and Role */
const PILL_STYLE = {
  display: "inline-block", minWidth: 50, padding: "2px 7px", borderRadius: 999, textAlign: "center",
  fontSize: 11, fontWeight: 700, color: "#fff", border: "1px solid #194079",
  background: "linear-gradient(135deg, #2F66B3, #194079)", boxShadow: "0 2px 5px rgba(25,64,121,.3)",
};

/* Hackathon Settings styles: yellow and black */
const CFG_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
.cfg { --ink: #262A33; --mute: #6F7480; --line: #ECEAE3; --sun: #F5C518; overflow: hidden; color: var(--ink); background: #fff; border: 1px solid var(--line); border-radius: 26px; box-shadow: 0 24px 50px -24px rgba(122,95,0,.28); }
.cfg, .cfg h3, .cfg p, .cfg button, .cfg input { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; }
.cfg *, .cfg *::before, .cfg *::after { box-sizing: border-box; }
.cfg-head { position: relative; overflow: hidden; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; padding: 34px 32px; background: linear-gradient(120deg, #FFD84D, var(--sun) 70%); }
.cfg-head::after { content: ""; position: absolute; right: -60px; top: -110px; width: 260px; height: 260px; border: 38px solid rgba(255,255,255,.22); border-radius: 50%; pointer-events: none; }
.cfg-head h3 { margin: 0; font-size: 28px; font-weight: 800; letter-spacing: -.02em; color: var(--ink); }
.cfg-head p { margin: 8px 0 0; font-size: 14px; font-weight: 500; color: var(--ink); }
.cfg-count { position: relative; z-index: 1; padding: 10px 18px; font-size: 13px; font-weight: 700; color: var(--ink); background: #fff; border-radius: 999px; box-shadow: 0 8px 18px rgba(122,95,0,.18); }
.cfg-body { padding: 10px 32px 6px; }
.cfg-section { margin: 24px 0 14px; font-size: 18px; font-weight: 800; letter-spacing: -.01em; color: var(--ink); }
.cfg-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; }
.cfg-row { display: flex; flex-direction: column; justify-content: space-between; gap: 20px; padding: 22px; background: #fff; border: 1.5px solid var(--line); border-radius: 20px; transition: transform .2s ease, border-color .2s ease, box-shadow .2s ease; }
.cfg-row:hover { transform: translateY(-3px); border-color: var(--sun); box-shadow: 0 14px 26px -12px rgba(122,95,0,.25); }
.cfg-row.on { background: linear-gradient(160deg, #F0FBF2, #fff 75%); border-color: #A9E3B6; }
.cfg-name { font-size: 17px; font-weight: 800; letter-spacing: -.01em; color: var(--ink); }
.cfg-help { margin-top: 6px; font-size: 13px; font-weight: 500; line-height: 1.5; color: var(--mute); }
.cfg-stepper { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px; background: #FAF8F1; border-radius: 16px; }
.cfg-stepper button { display: grid; place-items: center; flex: 0 0 42px; min-width: 0; margin: 0; padding: 0; line-height: 1; width: 42px; height: 42px; font-size: 22px; font-weight: 700; color: var(--ink); cursor: pointer; background: var(--sun); border: 0; border-radius: 12px; }
.cfg-stepper button:disabled { opacity: .4; cursor: default; }
.cfg-stepper input { flex: 1; min-width: 0; height: 42px; font-size: 24px; font-weight: 800; text-align: center; color: var(--ink); background: transparent; border: 0; }
.cfg-toggle { display: flex; flex-direction: row-reverse; align-items: center; justify-content: space-between; width: 100%; padding: 14px 0 0; font-size: 14px; font-weight: 700; color: var(--ink); cursor: pointer; background: none; border: 0; border-top: 1px solid var(--line); }
.cfg-toggle i { position: relative; width: 58px; height: 32px; background: #F87171; border-radius: 999px; transition: background .2s ease; }
.cfg-toggle i::after { content: ""; position: absolute; top: 4px; left: 4px; width: 24px; height: 24px; background: #fff; border-radius: 50%; box-shadow: 0 2px 5px rgba(0,0,0,.2); transition: left .2s ease; }
.cfg-toggle[aria-checked="true"] i { background: #28B94A; }
.cfg-toggle[aria-checked="true"] i::after { left: 30px; }
.cfg-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 12px; margin-top: 28px; padding: 20px 32px; background: #FAF8F1; border-top: 1px solid var(--line); }
.cfg-note { margin-right: auto; font-size: 13px; font-weight: 700; color: var(--mute); }
.cfg-btn { padding: 14px 28px; font-size: 14px; font-weight: 800; cursor: pointer; border-radius: 999px; }
.cfg-reset { color: var(--ink); background: #fff; border: 1.5px solid var(--line); }
.cfg-save { min-width: 210px; color: var(--ink); background: var(--sun); border: 0; box-shadow: 0 10px 22px -6px rgba(245,197,24,.7); }
.cfg-btn:disabled { opacity: .5; cursor: default; }
.cfg button:focus-visible, .cfg input:focus-visible { outline: 3px solid var(--ink); outline-offset: 2px; }
@media (max-width: 560px) { .cfg-head, .cfg-body { padding-left: 18px; padding-right: 18px; } .cfg-save { width: 100%; } }
@media (prefers-reduced-motion: reduce) { .cfg-row, .cfg-toggle i, .cfg-toggle i::after { transition: none; } }
`;

/* Team detail page styles */
const TEAM_CSS = `
.td-table th, .td-table td { border: 1px solid #EEF0F3; }
.td-bar { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 18px; }
.td-cards { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px; margin-bottom: 24px; }
.td-card { position: relative; overflow: hidden; padding: 16px 12px; min-height: 90px; color: #fff; background: linear-gradient(160deg, #A3E048, #43901F); box-shadow: 0 8px 18px rgba(17,24,39,.14); overflow-wrap: anywhere; }
.td-card b { display: block; margin-bottom: 12px; font-size: 16px; }
.td-card svg { position: absolute; right: 16px; top: 14px; opacity: .25; }
.td-box { padding: 16px 18px; margin-bottom: 24px; background: #fff; border: 1px solid #E5E7EB; border-radius: 12px; }
.td-mentor { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 14px; margin-top: 16px; overflow-wrap: anywhere; }
.td-label { margin-bottom: 4px; font-size: 12px; color: #6B7280; }
@media (max-width: 1024px) { .td-cards, .td-mentor { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 560px) { .td-cards, .td-mentor { grid-template-columns: 1fr; } }
`;

/* Full details of one team */
function TeamDetail({ team, teams, users, problemStatements, onSelect, onBack }) {
  const lower = (v) => String(v || "").trim().toLowerCase();

  // Build the member list: leader first, and each person only once
  const rows = [];
  const seen = new Map();
  const addMember = (m, isLeader) => {
    if (!m) return;
    const u = typeof m.user === "object" && m.user ? m.user : {};
    const email = m.email || m.memberEmail || u.email || "";
    const profile = users.find((x) => email && lower(x.email) === lower(email)) || {};
    const pick = (...keys) => [m, u, profile].flatMap((o) => keys.map((k) => o[k])).find(Boolean);
    const row = {
      role: isLeader || lower(m.role).includes("leader") ? "LEADER" : "TEAM_MEMBER",
      name: pick("name", "fullName", "memberName"),
      maatramId: pick("maatramId", "maatramID"),
      email,
      phone: pick("phone", "mobile", "phoneNumber", "memberPhone"),
      gender: pick("gender", "memberGender"),
      department: pick("department"),
      year: pick("year", "yearOfStudy"),
    };
    const key = lower(row.email || row.maatramId || row.name);
    if (!key) return;
    const old = seen.get(key);
    if (old) {
      Object.keys(row).forEach((k) => { if (!old[k]) old[k] = row[k]; });
      return;
    }
    seen.set(key, row);
    rows.push(row);
  };

  const members = team.members || [];
  const isLeaderEntry = (m) => lower(m.role).includes("leader") || (team.leaderEmail && lower(m.email) === lower(team.leaderEmail)) || lower(m.name || m.fullName || m.memberName) === lower(team.leaderName);
  const leader = members.find(isLeaderEntry) || team.leader || { name: team.leaderName, email: team.leaderEmail };
  addMember(leader, true);
  members.filter((m) => m !== leader).forEach((m) => addMember(m, false));

  const ref = team.problemStatement || team.selectedProblem || team.problemStatementId || team.problemId;
  const refId = typeof ref === "object" && ref ? ref.id || ref._id || ref.problemCode : ref;
  const problem = problemStatements.find((p) => refId && [p.id, p._id, p.problemCode].includes(refId)) || (typeof ref === "object" ? ref : null);
  const problemText = problem ? [problem.problemCode, problem.title].filter(Boolean).join(": ") : ref;

  const mentor = team.mentor || {};

  return (
    <div>
      <style>{TEAM_CSS}</style>
      <div className="td-bar">
        <button type="button" className="mh-btn mh-btn-ghost" onClick={onBack}><ArrowLeft size={14} /> Back to Teams</button>
        <select className="mh-select" style={{ width: "auto", minWidth: 260 }} aria-label="Choose team" value={team.teamId} onChange={(e) => onSelect(e.target.value)}>
          {teams.map((t) => <option key={t.teamId} value={t.teamId}>{t.teamName} ({t.teamId})</option>)}
        </select>
      </div>

      <h2 style={{ margin: "0 0 18px" }}>Team Detail</h2>

      <div className="td-cards">
        {[
          ["Team Name", team.teamName, SquareUser],
          ["Team Leader Name", team.leaderName, Users],
          ["Team ID", team.teamId, Landmark],
          ["College Name", team.collegeName, FileText],
        ].map(([label, value, Icon]) => (
          <div key={label} className="td-card"><Icon size={60} /><b>{label}</b><span>{value || "—"}</span></div>
        ))}
      </div>

      <div className="td-box">
        <div className="td-label">Problem Statement</div>
        <b>{problemText || "Not Selected"}</b>
      </div>

      <h3 style={{ margin: "0 0 12px", color: "#4F35B0" }}>Team Members</h3>
      <div className="mh-table-wrap" style={{ marginBottom: 24 }}>
        <table className="mh-table td-table">
          <thead><tr><th>Member Role</th><th>Member Name</th><th>Maatram ID</th><th>Member Email</th><th>Member Phone</th><th>Member Gender</th><th>Department</th><th>Year</th></tr></thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.email || m.maatramId || m.name}>
                <td>{m.role}</td><td>{m.name || "—"}</td><td>{m.maatramId || "—"}</td><td>{m.email || "—"}</td><td>{m.phone || "—"}</td><td>{m.gender || "—"}</td><td>{m.department || "—"}</td><td>{m.year || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="td-box">
        <b>Mentor Details</b>
        <div className="td-label" style={{ marginTop: 6 }}>
          Student can add/edit mentor up to 2 times{team.mentorEditCount != null && ` (${Math.max(0, 2 - team.mentorEditCount)} of 2 remaining)`}
        </div>
        <div className="td-mentor">
          {[
            ["Mentor Name", mentor.name || "Not Assigned"],
            ["Designation", mentor.designation],
            ["Organization", mentor.organization],
            ["Email", mentor.email],
            ["Phone", mentor.phone],
          ].map(([label, value]) => (
            <div key={label}><div className="td-label">{label}</div><b>{value || "—"}</b></div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Submissions board ── */
const FILE_BASE = ""; // if uploads are served by your backend, put its address here, e.g. "http://localhost:5000"
const STATUSES = ["Submitted", "Verification Pending", "Verified", "Under Review", "Shortlisted", "Rejected", "Selected"];
const TONES = { Submitted: "#2563EB", "Verification Pending": "#B45309", Verified: "#0F766E", "Under Review": "#7C3AED", Shortlisted: "#A16207", Rejected: "#DC2626", Selected: "#15803D" };

// Finds every file or link saved on a submission, whatever the field is called
function findFiles(sub) {
  const found = new Map();
  const walk = (value, path, name, depth) => {
    if (typeof value === "string") {
      let url = value.trim();
      if (/^(www\.|github\.com|youtu\.be|youtube\.com|drive\.google\.com)/i.test(url)) url = `https://${url}`;
      if (!/^(https?:\/\/|\/|uploads\/)\S+$/i.test(url)) return;
      if (/^\/?uploads\//i.test(url)) url = `${FILE_BASE}/${url.replace(/^\//, "")}`;
      const hint = `${path} ${name || ""} ${url}`.toLowerCase();
      const type = /video|youtu|vimeo|\.(mp4|webm|mov)\b/.test(hint) ? "video"
        : /github|gitlab|repo/.test(hint) ? "code"
          : /doc|ppt|report|file|pdf|abstract|presentation|drive\.google|\.zip/.test(hint) ? "doc" : "link";
      const field = path.split(".").filter((k) => !/^(\d+|url|path|link)$/i.test(k)).pop() || "File";
      const label = name || field.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\s*url$/i, "").replace(/^./, (c) => c.toUpperCase());
      found.set(url, { url, type, label });
    } else if (value && typeof value === "object" && depth < 4) {
      const own = value.originalName || value.fileName || value.filename || value.name;
      Object.entries(value).forEach(([k, v]) => {
        if (!/^(user|team|leader|members|mentor|avatar|photo)/i.test(k)) walk(v, path ? `${path}.${k}` : k, own, depth + 1);
      });
    }
  };
  walk(sub, "", "", 0);
  return [...found.values()];
}

function Preview({ file }) {
  const { url, type, label } = file;
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/);
  const drive = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  const embed = yt ? `https://www.youtube.com/embed/${yt[1]}` : drive ? `https://drive.google.com/file/d/${drive[1]}/preview` : vimeo ? `https://player.vimeo.com/video/${vimeo[1]}` : /\.pdf(\?|#|$)/i.test(url) ? url : null;
  if (embed) return <iframe className="sb-frame" src={embed} title={label} allow="fullscreen; encrypted-media" allowFullScreen />;
  if (type === "video" && /\.(mp4|webm|mov)(\?|#|$)/i.test(url)) return <video className="sb-frame" src={url} controls />;
  return <div className="sb-empty">No preview for this file type. Use “Open in new tab” to view it.</div>;
}

const SB_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
.sb { color: #262A33; }
.sb, .sb button, .sb input, .sb select, .sb h3 { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; }
.sb * { box-sizing: border-box; }
.sb-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 14px; margin-bottom: 18px; }
.sb-stat { padding: 18px 20px; background: #fff; border: 1px solid #ECEAE3; border-radius: 18px; font-size: 13px; font-weight: 700; color: #6F7480; }
.sb-stat b { display: block; font-size: 32px; font-weight: 800; color: #262A33; }
.sb-stat:first-child { background: linear-gradient(120deg, #FFD84D, #FACF33); border: 0; color: #262A33; }
.sb-tools { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 18px; }
.sb-input { min-width: 0; padding: 11px 16px; font-size: 14px; color: #262A33; background: #fff; border: 1.5px solid #ECEAE3; border-radius: 12px; }
.sb-grow { flex: 1 1 220px; }
.sb-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 11px 18px; font-size: 13px; font-weight: 800; color: #262A33; text-decoration: none; cursor: pointer; background: #FACF33; border: 0; border-radius: 12px; }
.sb-btn.ghost { background: #fff; border: 1.5px solid #ECEAE3; }
.sb-btn:disabled { opacity: .45; cursor: default; }
.sb-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 370px), 1fr)); gap: 18px; }
.sb-card { display: flex; flex-direction: column; gap: 14px; padding: 22px; background: #fff; border: 1px solid #ECEAE3; border-top: 5px solid var(--tone); border-radius: 20px; box-shadow: 0 14px 30px -22px rgba(38,42,51,.4); }
.sb-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
.sb-pill { padding: 5px 12px; font-size: 12px; font-weight: 800; color: var(--tone); border: 1.5px solid var(--tone); border-radius: 999px; }
.sb-card h3 { margin: 0; font-size: 18px; font-weight: 800; line-height: 1.35; overflow-wrap: anywhere; }
.sb-mute { font-size: 13px; font-weight: 600; color: #6F7480; }
.sb-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 14px; }
.sb-add { padding: 9px 14px; font-size: 13px; font-weight: 800; color: #262A33; cursor: pointer; background: #FACF33; border: 0; border-radius: 999px; }
.sb-add option { background: #fff; }
.sb-tag { display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; font-size: 13px; font-weight: 800; color: var(--tone); cursor: pointer; background: #fff; border: 1.5px solid var(--tone); border-radius: 999px; }
.sb-clear { padding: 8px; font-size: 13px; font-weight: 700; color: #6F7480; text-decoration: underline; cursor: pointer; background: none; border: 0; }
.sb-total { margin-left: auto; }
.sb-list { overflow-x: auto; background: #fff; border: 1px solid #ECEAE3; border-radius: 18px; }
.sb-line { display: grid; grid-template-columns: 110px minmax(160px, 1fr) minmax(220px, 1.6fr) 170px 100px 90px; align-items: center; gap: 14px; min-width: 960px; padding: 12px 18px; border-top: 1px solid #F1EFE8; font-size: 14px; }
.sb-line:first-child { border-top: 0; color: #fff; background: #171717; font-weight: 800; }
.sb-line .sb-input { padding: 8px 12px; }
.sb-line .sb-btn { padding: 9px 14px; }
.sb-line:not(:first-child):hover { background: #FFFBEA; }
.sb-title { padding: 0; font-size: 14px; font-weight: 800; text-align: left; color: #262A33; cursor: pointer; background: none; border: 0; overflow-wrap: anywhere; }
.sb-icons { display: flex; gap: 6px; }
.sb-icons .sb-btn { padding: 8px 10px; }
.sb-pager { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-top: 16px; }
.sb-overlay { position: fixed; inset: 0; z-index: 1000; display: flex; justify-content: flex-end; background: rgba(38,42,51,.55); }
.sb-drawer { width: min(760px, 100%); height: 100%; overflow-y: auto; padding: 26px; background: #fff; }
.sb-frame { width: 100%; height: 440px; margin-top: 14px; background: #F4F2EC; border: 0; border-radius: 16px; }
.sb-empty { margin-top: 14px; padding: 34px 18px; text-align: center; color: #6F7480; border: 2px dashed #ECEAE3; border-radius: 16px; }
`;

function SubmissionsBoard({ list, phase, evaluations, refresh, showToast, exportCsv }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState([]); // picked statuses, empty means all
  const [sort, setSort] = useState("new");
  const [emails, setEmails] = useState({});
  const [open, setOpen] = useState(null); // { id, url }
  const [view, setView] = useState("list");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const items = list.map((s) => ({ ...s, files: findFiles(s) }));
  const q = query.trim().toLowerCase();
  const shown = items
    .filter((s) => (!status.length || status.includes(s.status)) && [s.submissionId, s.teamId, s.teamName, s.projectTitle].join(" ").toLowerCase().includes(q))
    .sort((a, b) => sort === "title" ? String(a.projectTitle || "").localeCompare(String(b.projectTitle || "")) : String(b.submissionId).localeCompare(String(a.submissionId), undefined, { numeric: true }));
  const pages = Math.max(1, Math.ceil(shown.length / size));
  const at = Math.min(page, pages);
  const rows = shown.slice((at - 1) * size, at * size);
  const reset = (setter) => (value) => { setter(value); setPage(1); };
  const current = items.find((s) => s.submissionId === open?.id);
  const pos = shown.findIndex((s) => s.submissionId === open?.id);
  const statusSelect = (s) => <select className="sb-input" aria-label="Update status" value={s.status} onChange={(e) => { const next = e.target.value; run(() => hackathonAPI.reviewSubmission(s.submissionId, { status: next, phase }), "Updated!"); }}>{STATUSES.map((v) => <option key={v}>{v}</option>)}</select>;
  const assignBox = (s) => (
    <div className="sb-row" style={{ flexWrap: "nowrap" }}>
      <input className="sb-input sb-grow" type="email" aria-label="Evaluator email" placeholder={s.evaluatorName || "Evaluator email"} value={emails[s.submissionId] || ""} onChange={(e) => setEmails({ ...emails, [s.submissionId]: e.target.value })} />
      <button type="button" className="sb-btn" onClick={() => assign(s)}>Assign</button>
    </div>
  );
  const file = current?.files.find((f) => f.url === open.url) || current?.files[0];

  const run = async (action, done) => {
    try { await action(); showToast(done); await refresh(); }
    catch (err) { showToast(err?.message || "Something went wrong. Try again.", "error"); }
  };
  const assign = (s) => {
    const email = (emails[s.submissionId] || "").trim();
    if (!email) return showToast("Enter evaluator email", "error");
    return run(async () => {
      await hackathonAPI.assignEvaluator({ teamId: s.teamId, submissionId: s.submissionId, phase, evaluatorEmail: email, evaluatorName: email });
      await hackathonAPI.reviewSubmission(s.submissionId, { evaluatorEmail: email, evaluatorName: email, phase });
    }, "Evaluator assigned!");
  };

  return (
    <div className="sb">
      <style>{SB_CSS}</style>
      <div className="sb-stats">
        {[["Total submissions", items.length], ["Awaiting review", items.filter((s) => ["Submitted", "Verification Pending", "Under Review"].includes(s.status)).length], ["Shortlisted or selected", items.filter((s) => ["Shortlisted", "Selected"].includes(s.status)).length], ["With demo video", items.filter((s) => s.files.some((f) => f.type === "video")).length]].map(([label, n]) => (
          <div key={label} className="sb-stat"><b>{n}</b>{label}</div>
        ))}
      </div>
      <div className="sb-chips">
        <select className="sb-add" aria-label="Add status filter" value="" onChange={(e) => e.target.value && reset(setStatus)([...status, e.target.value])}>
          <option value="">+ Add status filter</option>
          {STATUSES.filter((v) => !status.includes(v)).map((v) => <option key={v} value={v}>{v} ({items.filter((s) => s.status === v).length})</option>)}
        </select>
        {status.map((v) => <button type="button" key={v} className="sb-tag" style={{ "--tone": TONES[v] }} aria-label={`Remove ${v} filter`} onClick={() => reset(setStatus)(status.filter((x) => x !== v))}>{v} <X size={14} /></button>)}
        {status.length > 0 && <button type="button" className="sb-clear" onClick={() => reset(setStatus)([])}>Clear all</button>}
        <span className="sb-mute sb-total">{shown.length} of {items.length} shown</span>
      </div>
      <div className="sb-tools">
        <input className="sb-input sb-grow" type="search" aria-label="Search submissions" placeholder="Search by project, team or ID" value={query} onChange={(e) => reset(setQuery)(e.target.value)} />
        <select className="sb-input" aria-label="Sort" value={sort} onChange={(e) => reset(setSort)(e.target.value)}><option value="new">Latest ID first</option><option value="title">Title A to Z</option></select>
        <button type="button" className="sb-btn ghost" disabled={!shown.length} onClick={() => exportCsv(`${phase}_submissions.csv`, ["SubmissionID", "TeamID", "Team", "Title", "Status"], shown.map((s) => [s.submissionId, s.teamId, s.teamName, s.projectTitle, s.status]))}><Download size={15} /> Export CSV</button>
        <button type="button" className="sb-btn ghost" onClick={() => setView(view === "list" ? "cards" : "list")}>{view === "list" ? "Card view" : "List view"}</button>
      </div>

      {!shown.length && <div className="sb-empty">{items.length ? "No submissions match your search." : "No submissions yet."}</div>}
      {view === "list" && rows.length > 0 && (
        <div className="sb-list">
          <div className="sb-line"><span>ID</span><span>Team name</span><span>Project title</span><span>Status</span><span>Files</span><span>Evaluator</span></div>
          {rows.map((s) => {
            const video = s.files.find((f) => f.type === "video");
            const doc = s.files.find((f) => f.type === "doc");
            return (
              <div key={s.submissionId} className="sb-line">
                <span className="sb-mute">{s.submissionId}</span>
                <div><b>{s.teamName || "—"}</b><div className="sb-mute">{s.teamId}</div></div>
                <button type="button" className="sb-title" onClick={() => setOpen({ id: s.submissionId })}>{s.projectTitle || "Untitled project"}</button>
                <span className="sb-pill" style={{ "--tone": TONES[s.status] || "#6F7480", justifySelf: "start" }}>{s.status}</span>
                <div className="sb-icons">
                  <button type="button" className="sb-btn ghost" title="Document" aria-label="Document" disabled={!doc} onClick={() => setOpen({ id: s.submissionId, url: doc.url })}><FileText size={15} /></button>
                  <button type="button" className="sb-btn ghost" title="Demo video" aria-label="Demo video" disabled={!video} onClick={() => setOpen({ id: s.submissionId, url: video.url })}><Play size={15} /></button>
                </div>
                <button type="button" className="sb-btn" title={s.evaluatorName || "Not assigned"} onClick={() => setOpen({ id: s.submissionId })}>Assign</button>
              </div>
            );
          })}
        </div>
      )}
      {view === "cards" && <div className="sb-cards">
        {rows.map((s) => {
          const scores = evaluations.filter((e) => e.submissionId === s.submissionId);
          const video = s.files.find((f) => f.type === "video");
          const doc = s.files.find((f) => f.type === "doc");
          return (
            <article key={s.submissionId} className="sb-card" style={{ "--tone": TONES[s.status] || "#6F7480" }}>
              <div className="sb-row"><span className="sb-mute">{s.submissionId}</span><span className="sb-pill">{s.status}</span></div>
              <h3>{s.projectTitle || "Untitled project"}</h3>
              <div className="sb-mute">{s.teamName} ({s.teamId}){scores.length > 0 && ` • Score: ${scores.map((e) => e.totalScore).join(", ")}`}</div>
              <div className="sb-row" style={{ justifyContent: "flex-start" }}>
                <button type="button" className="sb-btn ghost" disabled={!doc} onClick={() => setOpen({ id: s.submissionId, url: doc.url })}><FileText size={15} /> Document</button>
                <button type="button" className="sb-btn ghost" disabled={!video} onClick={() => setOpen({ id: s.submissionId, url: video.url })}><Play size={15} /> Demo video</button>
                <button type="button" className="sb-btn ghost" onClick={() => setOpen({ id: s.submissionId })}><Eye size={15} /> All details</button>
              </div>
              {statusSelect(s)}
              {assignBox(s)}
            </article>
          );
        })}
      </div>}

      {shown.length > 0 && (
        <div className="sb-pager">
          <span className="sb-mute">Showing {(at - 1) * size + 1} to {Math.min(at * size, shown.length)} of {shown.length}</span>
          <div className="sb-row">
            <select className="sb-input" aria-label="Rows per page" value={size} onChange={(e) => reset(setSize)(Number(e.target.value))}>{[25, 50, 100].map((n) => <option key={n} value={n}>{n} per page</option>)}</select>
            <button type="button" className="sb-btn ghost" disabled={at === 1} onClick={() => setPage(at - 1)}>Previous</button>
            <span className="sb-mute">Page {at} of {pages}</span>
            <button type="button" className="sb-btn ghost" disabled={at === pages} onClick={() => setPage(at + 1)}>Next</button>
          </div>
        </div>
      )}

      {current && (
        <div className="sb-overlay" onClick={() => setOpen(null)}>
          <div className="sb-drawer" role="dialog" aria-modal="true" aria-label="Submission details" onClick={(e) => e.stopPropagation()}>
            <div className="sb-row" style={{ flexWrap: "nowrap" }}>
              <h3 style={{ margin: 0 }}>{current.projectTitle || "Untitled project"}</h3>
              <button type="button" className="sb-btn ghost" aria-label="Close" onClick={() => setOpen(null)}><X size={16} /></button>
            </div>
            <p className="sb-mute">{current.submissionId} • {current.teamName} ({current.teamId})</p>
            <div className="sb-tools">
              <button type="button" className="sb-btn ghost" disabled={pos <= 0} onClick={() => setOpen({ id: shown[pos - 1].submissionId })}>Previous submission</button>
              <button type="button" className="sb-btn ghost" disabled={pos < 0 || pos >= shown.length - 1} onClick={() => setOpen({ id: shown[pos + 1].submissionId })}>Next submission</button>
              {statusSelect(current)}
            </div>
            <div style={{ marginBottom: 14 }}>{assignBox(current)}</div>
            {(current.description || current.abstract || current.summary) && <p style={{ lineHeight: 1.6 }}>{current.description || current.abstract || current.summary}</p>}
            <div className="sb-row" style={{ justifyContent: "flex-start" }}>
              {current.files.map((f) => <button type="button" key={f.url} className={`sb-btn ${f.url === file.url ? "" : "ghost"}`} onClick={() => setOpen({ id: current.submissionId, url: f.url })}>{f.label}</button>)}
            </div>
            {file ? (
              <>
                <Preview key={file.url} file={file} />
                <a className="sb-btn" style={{ marginTop: 14 }} href={file.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} /> Open in new tab</a>
              </>
            ) : <div className="sb-empty">This team has not attached any documents or videos.</div>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Sessions, team queue and Phase 1 results ── */
const toMin = (t) => {
  const x = String(t || "").match(/(\d{1,2})[:.](\d{2})\s*(am|pm)?/i);
  if (!x) return null;
  const h = x[3] ? (Number(x[1]) % 12) + (x[3].toLowerCase() === "pm" ? 12 : 0) : Number(x[1]);
  return h * 60 + Number(x[2]);
};
const toTime = (n) => `${String(Math.floor(n / 60) % 12 || 12).padStart(2, "0")}:${String(n % 60).padStart(2, "0")} ${n < 720 ? "AM" : "PM"}`;
const SESSIONS = { FN: { label: "Forenoon", start: 600, end: 780 }, AN: { label: "Afternoon", start: 840, end: 1050 } }; // change session hours here
const sessionOf = (t) => (toMin(t) === null ? "" : toMin(t) < 720 ? "FN" : "AN");

function Pager({ page, total, set }) {
  const pages = Math.max(1, Math.ceil(total / 25));
  return (
    <div className="sb-pager">
      <span className="sb-mute">{total} teams, page {page} of {pages}</span>
      <div className="sb-icons">
        <button type="button" className="sb-btn ghost" disabled={page <= 1} onClick={() => set(page - 1)}>Previous</button>
        <button type="button" className="sb-btn ghost" disabled={page >= pages} onClick={() => set(page + 1)}>Next</button>
      </div>
    </div>
  );
}

function TeamQueue({ waiting, booked, onFix, refresh, showToast }) {
  const [f, setF] = useState({ q: "", date: "", session: "" });
  const [page, setPage] = useState(1);
  const [auto, setAuto] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => { setF({ ...f, [key]: e.target.value }); setPage(1); setAuto(null); };
  const list = waiting
    .filter((r) => (!f.date || String(r.date).slice(0, 10) === f.date) && (!f.session || sessionOf(r.startTime) === f.session) && `${r.teamId} ${r.teamName}`.toLowerCase().includes(f.q.trim().toLowerCase()))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || (toMin(a.startTime) ?? 0) - (toMin(b.startTime) ?? 0));
  const at = Math.min(page, Math.max(1, Math.ceil(list.length / 25)));

  // Give each team the next free time in the chosen session
  const plan = [];
  if (auto && f.date && f.session) {
    const length = Math.max(5, Number(auto.minutes) || 15);
    const taken = booked.filter((b) => String(b.date).slice(0, 10) === f.date && b.venue === auto.venue).map((b) => toMin(b.time));
    let t = SESSIONS[f.session].start;
    for (const r of list) {
      while (taken.some((x) => x !== null && Math.abs(x - t) < length)) t += length;
      if (t + length > SESSIONS[f.session].end) break;
      plan.push({ r, time: `${toTime(t)} - ${toTime(t + length)}` });
      t += length;
    }
  }

  const publishAll = async () => {
    if (!window.confirm(`Publish ${plan.length} schedules on ${f.date}?`)) return;
    setBusy(true);
    let failed = 0;
    for (const { r, time } of plan) {
      try { await hackathonAPI.assignSchedule({ teamId: r.teamId, type: "presentation", date: f.date, time, venue: auto.venue, meetingLink: auto.meetingLink, evaluatorName: auto.evaluatorName }); }
      catch { failed += 1; }
    }
    showToast(failed ? `${failed} schedules failed. They are still in the waiting list.` : `${plan.length} schedules published!`, failed ? "error" : undefined);
    await refresh();
    setAuto(null);
    setBusy(false);
  };

  return (
    <div className="pl-box" style={{ marginBottom: 18 }}>
      <h3 style={{ margin: "0 0 12px" }}>Teams waiting ({waiting.length})</h3>
      <div className="sb-tools">
        <input className="sb-input sb-grow" type="search" aria-label="Search team" placeholder="Search team name or ID" value={f.q} onChange={set("q")} />
        <input className="sb-input" type="date" aria-label="Preferred date" value={f.date} onChange={set("date")} />
        <select className="sb-input" aria-label="Session" value={f.session} onChange={set("session")}><option value="">Both sessions</option><option value="FN">Forenoon</option><option value="AN">Afternoon</option></select>
        <button type="button" className="sb-btn" style={{ color: "#fff", background: "#28B94A" }} disabled={!f.date || !f.session || !list.length} onClick={() => setAuto({ minutes: 15, venue: "Online (Google Meet)", meetingLink: "", evaluatorName: "" })}>Schedule many</button>
      </div>
      {(!f.date || !f.session) && <div className="sb-mute">Choose a date and a session to schedule many teams at once.</div>}

      {auto && (
        <div className="pl-item pl-green" style={{ display: "block" }}>
          <div className="sb-tools">
            {[["minutes", "Minutes per team", "number"], ["venue", "Venue", "text"], ["meetingLink", "Meeting link", "url"], ["evaluatorName", "Evaluator", "text"]].map(([key, label, type]) => (
              <label key={key} className="pl-field sb-grow">{label}<input className="sb-input" type={type} value={auto[key]} onChange={(e) => setAuto({ ...auto, [key]: e.target.value })} /></label>
            ))}
          </div>
          <div style={{ maxHeight: 200, overflowY: "auto", marginBottom: 12 }}>
            {plan.map(({ r, time }) => <div key={r.id} className="sb-mute">{time}: {r.teamName} ({r.teamId})</div>)}
          </div>
          <b>{plan.length} of {list.length} teams fit in this session.</b>
          <div className="sb-icons" style={{ marginTop: 10 }}>
            <button type="button" className="sb-btn" disabled={busy || !plan.length} onClick={publishAll}>{busy ? "Publishing…" : `Publish ${plan.length} schedules`}</button>
            <button type="button" className="sb-btn ghost" disabled={busy} onClick={() => setAuto(null)}>Cancel</button>
          </div>
        </div>
      )}

      {list.slice((at - 1) * 25, at * 25).map((r) => (
        <div key={r.id} className="pl-item pl-red">
          <div><b>{r.teamName} ({r.teamId})</b><div className="sb-mute">{String(r.date).slice(0, 10)} • {SESSIONS[sessionOf(r.startTime)]?.label} {r.startTime}</div></div>
          <button type="button" className="sb-btn" onClick={() => onFix(r)}>Fix schedule</button>
        </div>
      ))}
      {!list.length && <div className="sb-empty">No waiting teams match.</div>}
      <Pager page={at} total={list.length} set={setPage} />
    </div>
  );
}

function ResultsBoard({ teams, evaluations, decisions, setDecisions, refresh, showToast }) {
  const [q, setQ] = useState("");
  const [show, setShow] = useState("");
  const [top, setTop] = useState("");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);

  const rows = teams.map((t) => {
    const marks = evaluations.filter((e) => e.teamId === t.teamId && !/2/.test(String(e.phase))).map((e) => Number(e.totalScore)).filter(Number.isFinite);
    return { ...t, score: marks.length ? Math.round(marks.reduce((a, b) => a + b, 0) / marks.length) : null, decision: decisions[t.teamId] || (t.phase2Unlocked ? "Selected" : "Not Selected") };
  }).sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  const selected = rows.filter((r) => r.decision === "Selected").length;
  const list = rows.filter((r) => (!show || r.decision === show) && `${r.teamId} ${r.teamName}`.toLowerCase().includes(q.trim().toLowerCase()));
  const at = Math.min(page, Math.max(1, Math.ceil(list.length / 25)));

  const pickTop = () => {
    const n = Number(top);
    if (!(n > 0)) return showToast("Enter how many teams to select", "error");
    setDecisions(Object.fromEntries(rows.map((r, i) => [r.teamId, i < n && r.score !== null ? "Selected" : "Not Selected"])));
  };
  const publish = async () => {
    if (!window.confirm(`Publish results? ${selected} teams get Phase 2 access and ${rows.length - selected} do not.`)) return;
    setBusy(true);
    try {
      const res = await hackathonAPI.publishPhase1Results({ decisions: rows.map((r) => ({ teamId: r.teamId, decision: r.decision })), publish: true });
      showToast(res?.message || "Results published!");
      await refresh();
    } catch (err) { showToast(err?.message || "Could not publish. Try again.", "error"); }
    finally { setBusy(false); }
  };

  return (
    <div className="sb">
      <style>{SB_CSS + PL_CSS}</style>
      <div className="sb-stats">
        <div className="sb-stat"><b>{rows.length}</b>Total teams</div>
        <div className="sb-stat"><b style={{ color: "#15803D" }}>{selected}</b>Selected for Phase 2</div>
        <div className="sb-stat"><b style={{ color: "#DC2626" }}>{rows.length - selected}</b>Not selected</div>
      </div>
      <div className="sb-tools">
        <input className="sb-input sb-grow" type="search" aria-label="Search team" placeholder="Search team name or ID" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <select className="sb-input" aria-label="Show" value={show} onChange={(e) => { setShow(e.target.value); setPage(1); }}><option value="">All teams</option><option>Selected</option><option>Not Selected</option></select>
        <input className="sb-input" style={{ width: 110 }} type="number" min="1" aria-label="Number of top teams" placeholder="Top N" value={top} onChange={(e) => setTop(e.target.value)} />
        <button type="button" className="sb-btn ghost" onClick={pickTop}>Select top scores</button>
        <button type="button" className="sb-btn" disabled={busy || !rows.length} onClick={publish}><CheckCircle2 size={15} /> {busy ? "Publishing…" : "Publish results"}</button>
      </div>
      {list.slice((at - 1) * 25, at * 25).map((r) => {
        const yes = r.decision === "Selected";
        return (
          <div key={r.teamId} className={`pl-item ${yes ? "pl-green" : "pl-red"}`}>
            <div><b>{r.teamName} ({r.teamId})</b><div className="sb-mute">Score: {r.score ?? "not evaluated"} • Phase 2 {r.phase2Unlocked ? "unlocked" : "locked"}</div></div>
            <button type="button" className="sb-btn" style={{ minWidth: 130, color: "#fff", background: yes ? "#28B94A" : "#EF5350" }} aria-pressed={yes} onClick={() => setDecisions({ ...decisions, [r.teamId]: yes ? "Not Selected" : "Selected" })}>{r.decision}</button>
          </div>
        );
      })}
      <Pager page={at} total={list.length} set={setPage} />
    </div>
  );
}

/* ── Schedule planner ── */
const PL_CSS = `
.pl-box { padding: 20px; background: #fff; border: 1px solid #ECEAE3; border-radius: 20px; }
.pl-item { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; padding: 14px; background: #fff; border: 1px solid #ECEAE3; border-left: 6px solid var(--tone); border-radius: 14px; }
.pl-green { --tone: #28B94A; }
.pl-red { --tone: #EF5350; }
.pl-bar { height: 8px; overflow: hidden; background: #F1EFE8; border-radius: 99px; }
.pl-bar i { display: block; height: 100%; background: var(--tone); }
.pl-field { display: block; margin-bottom: 12px; font-size: 13px; font-weight: 800; }
.pl-field .sb-input { display: block; width: 100%; margin-top: 6px; }
`;

function Planner({ mode, teams, requests, slots, presentations, refresh, showToast }) {
  const day = (d) => String(d || "").slice(0, 10);
  const only = mode === "presched"; // the schedules tab
  const booked = presentations.map((s) => ({ ...s, type: "presentation" }));
  const asked = requests.map((r) => ({ ...r, done: booked.find((b) => b.teamId === r.teamId) }));
  const latest = new Map();
  [...asked].sort((a, b) => String(a.updatedAt || a.createdAt || "").localeCompare(String(b.updatedAt || b.createdAt || ""))).forEach((r) => latest.set(r.teamId, r));
  const waiting = [...latest.values()].filter((r) => !r.done);

  const date = day(waiting[0]?.date) || new Date().toLocaleDateString("en-CA"); // default date for new forms
  const [form, setForm] = useState(null);   // schedule being fixed
  const [slot, setSlot] = useState(null);   // slot being created
  const [busy, setBusy] = useState(false);

  const nice = (d) => (d ? new Date(`${day(d)}T00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "—");

  const run = async (action, done) => {
    setBusy(true);
    try { const res = await action(); showToast(done); await refresh(); return res ?? true; }
    catch (err) { showToast(err?.message || "Something went wrong. Try again.", "error"); return false; }
    finally { setBusy(false); }
  };
  const startSchedule = (r) => setForm({ teamId: r?.teamId || "", type: "presentation", date: day(r?.date) || date, time: toMin(r?.startTime) === null ? "10:00 AM" : toTime(toMin(r.startTime)), minutes: 15, venue: r?.venue || "Innovation Hall A", meetingLink: "", evaluatorName: "" });
  const publish = async () => {
    if (!form.teamId || !form.date || !form.time) return showToast("Choose a team, date and time", "error");
    const clash = booked.find((b) => day(b.date) === form.date && toMin(b.time) === toMin(form.time) && b.venue === form.venue);
    if (clash && !window.confirm(`${clash.teamId} already has this time and venue. Publish anyway?`)) return;
    const { minutes, ...data } = form;
    const start = toMin(data.time);
    if (start !== null) data.time = `${toTime(start)} - ${toTime(start + (Number(minutes) || 15))}`;
    if (await run(() => hackathonAPI.assignSchedule(data), "Schedule published!")) setForm(null);
  };
  const input = (obj, set, key, label, type = "text") => (
    <label className="pl-field">{label}<input className="sb-input" type={type} value={obj[key]} onChange={(e) => set({ ...obj, [key]: e.target.value })} /></label>
  );

  const fixed = (b) => (
    <div key={`${b.type}-${b.id}`} className="pl-item pl-green">
      <div>
        <b>{teams.find((t) => t.teamId === b.teamId)?.teamName || b.teamId} ({b.teamId})</b>
        <div className="sb-mute">{nice(b.date)} • {b.time} • {b.venue}</div>
        {/^https?:\/\//i.test(b.meetingLink || "") && <a href={b.meetingLink} target="_blank" rel="noopener noreferrer">Join link</a>}
      </div>
      <button type="button" className="sb-btn ghost" style={{ color: "#DC2626" }} aria-label="Delete schedule" onClick={() => window.confirm(`Delete the schedule for ${b.teamId}?`) && run(() => hackathonAPI.deleteSchedule(b.type, b.id), "Deleted!")}><Trash2 size={15} /></button>
    </div>
  );

  return (
    <div className="sb">
      <style>{SB_CSS + PL_CSS}</style>
      <div className="sb-stats">
        <div className="sb-stat pl-red"><b style={{ color: "#DC2626" }}>{waiting.length}</b>Waiting to be scheduled</div>
        <div className="sb-stat"><b style={{ color: "#15803D" }}>{booked.length}</b>Scheduled</div>
        <div className="sb-stat"><b>{slots.filter((s) => s.isOpen).length}</b>Open slots</div>
      </div>
      <div className="sb-tools">
        <button type="button" className="sb-btn" onClick={() => startSchedule()}><Plus size={15} /> New schedule</button>
        {!only && <button type="button" className="sb-btn ghost" onClick={() => setSlot({ phase: "phase1", date, startTime: "10:00 AM", endTime: "11:00 AM", capacity: 5, venue: "Innovation Hall A" })}><Plus size={15} /> New slot</button>}
      </div>

      <TeamQueue waiting={waiting} booked={booked} onFix={startSchedule} refresh={refresh} showToast={showToast} />

      {only ? (
        <div className="pl-box"><h3 style={{ margin: 0 }}>All presentation schedules ({booked.length})</h3>{booked.map(fixed)}</div>
      ) : (
        <div className="sb-cards">
          {slots.map((sl) => {
            const used = sl.bookedTeamIds?.length || 0;
            return (
              <div key={sl.id} className={`sb-card ${sl.isOpen ? "pl-green" : "pl-red"}`}>
                <div className="sb-row"><b>{nice(sl.date)}</b><span className="sb-pill">{sl.isOpen ? "Open" : "Closed"}</span></div>
                <div className="sb-mute">Presentation • {sl.startTime} to {sl.endTime}</div>
                <div className="pl-bar"><i style={{ width: `${Math.min(100, (used / (sl.capacity || 1)) * 100)}%` }} /></div>
                <div className="sb-row">
                  <span className="sb-mute">{used} of {sl.capacity} booked</span>
                  <div className="sb-icons">
                    <button type="button" className="sb-btn" style={{ color: "#fff", background: sl.isOpen ? "#EF5350" : "#28B94A" }} disabled={busy} onClick={() => run(() => hackathonAPI.updateSlot(sl.id, { isOpen: !sl.isOpen }), sl.isOpen ? "Slot closed" : "Slot reopened")}>{sl.isOpen ? "Close" : "Reopen"}</button>
                    <button type="button" className="sb-btn ghost" aria-label="Delete slot" onClick={() => window.confirm("Delete this slot?") && run(() => hackathonAPI.deleteSlot(sl.id), "Slot deleted!")}><Trash2 size={15} /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(form || slot) && (
        <div className="sb-overlay" onClick={() => { setForm(null); setSlot(null); }}>
          <div className="sb-drawer" style={{ width: "min(440px, 100%)" }} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="sb-row" style={{ marginBottom: 16 }}>
              <h3 style={{ margin: 0 }}>{form ? "Fix schedule" : "Create slot"}</h3>
              <button type="button" className="sb-btn ghost" aria-label="Close" onClick={() => { setForm(null); setSlot(null); }}><X size={16} /></button>
            </div>
            {form ? (
              <>
                <label className="pl-field">Team<select className="sb-input" value={form.teamId} onChange={(e) => setForm({ ...form, teamId: e.target.value })}><option value="">Select team...</option>{teams.map((t) => <option key={t.teamId} value={t.teamId}>{t.teamId} — {t.teamName}</option>)}</select></label>
                {input(form, setForm, "date", "Date", "date")}
                <label className="pl-field">Session<select className="sb-input" value={sessionOf(form.time)} onChange={(e) => e.target.value && setForm({ ...form, time: toTime(SESSIONS[e.target.value].start) })}><option value="">Select session...</option><option value="FN">Forenoon</option><option value="AN">Afternoon</option></select></label>
                {input(form, setForm, "time", "Start time")}
                {input(form, setForm, "minutes", "Slot length (minutes)", "number")}
                {input(form, setForm, "venue", "Venue")}
                {input(form, setForm, "meetingLink", "Online link", "url")}
                {input(form, setForm, "evaluatorName", "Evaluator or mentor")}
                <button type="button" className="sb-btn" style={{ width: "100%", color: "#fff", background: "#28B94A" }} disabled={busy} onClick={publish}>{busy ? "Publishing…" : "Publish schedule"}</button>
              </>
            ) : (
              <>
                {input(slot, setSlot, "date", "Date", "date")}
                {input(slot, setSlot, "startTime", "Start time")}
                {input(slot, setSlot, "endTime", "End time")}
                {input(slot, setSlot, "capacity", "Capacity", "number")}
                {input(slot, setSlot, "venue", "Venue")}
                <button type="button" className="sb-btn" style={{ width: "100%" }} disabled={busy} onClick={async () => { if (await run(() => hackathonAPI.createSlot(slot), "Slot created!")) setSlot(null); }}>Create slot</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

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
    announcements = [],
    users = [],
  } = overview || {};

  const [activeKpi, setActiveKpi] = useState(null); // clicked dashboard card (turns blue)

  // Teams & Users page
  const [tmSub, setTmSub] = useState("teams");      // teams | students
  const [teamSearch, setTeamSearch] = useState("");
  const [viewTeamId, setViewTeamId] = useState(null); // team whose details are open

  // Teams & Users shows only this component: hide anything the parent page renders above it.
  // Temporary: once the old Team Detail is deleted from the parent page, remove this block.
  const teamsRef = useRef(null);
  useLayoutEffect(() => {
    const root = teamsRef.current;
    if (!root) return undefined;
    const hidden = new Map();
    const hideAbove = () => {
      for (let el = root.previousElementSibling; el; el = el.previousElementSibling) {
        if (el.tagName === "STYLE") continue;
        if (!hidden.has(el)) hidden.set(el, el.style.display);
        el.style.display = "none";
      }
    };
    hideAbove();
    const observer = new MutationObserver(hideAbove); // the old block may load later
    observer.observe(root.parentElement, { childList: true });
    return () => {
      observer.disconnect();
      hidden.forEach((display, el) => { el.style.display = display; });
    };
  }, [cat, viewTeamId]);

  // Sub-tabs inside the 5 Admin categories
  const [psSub, setPsSub] = useState("problems");   // problems | settings
  const [sbSub, setSbSub] = useState("phase1");     // phase1 | phase2 | evaluations
  const [scSub, setScSub] = useState("slots");      // slots | presched | p1results | finalresults

  const emptyPs = { id: null, title: "", domain: "Maatram Community", category: "Software", description: "", expectedSolution: "", starterKit: "", selectionLimit: 25 };
  const [psForm, setPsForm] = useState(emptyPs);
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

  // One on/off row on the Settings page
  const toggleRow = (key, label, help, onText, offText) => {
    const value = !!settingsForm[key];
    return (
      <div className={`cfg-row ${value ? "on" : ""}`}>
        <div>
          <div className="cfg-name">{label}</div>
          <div className="cfg-help">{help}</div>
        </div>
        <button type="button" role="switch" aria-checked={value} aria-label={label} className="cfg-toggle" onClick={() => setSettingsForm({ ...settingsForm, [key]: !value })}>
          <span>{value ? onText : offText}</span><i />
        </button>
      </div>
    );
  };

  // Team size row with - and + buttons
  const sizeRow = (key, label, help, fallback) => {
    const value = Number(settingsForm[key] ?? fallback);
    const set = (next) => setSettingsForm({ ...settingsForm, [key]: next });
    return (
      <div className="cfg-row">
        <div>
          <div className="cfg-name">{label}</div>
          <div className="cfg-help">{help}</div>
        </div>
        <div className="cfg-stepper">
          <button type="button" aria-label={`Decrease ${label}`} disabled={value <= 1} onClick={() => set(value - 1)}><Minus size={20} strokeWidth={3} /></button>
          <input type="number" min="1" aria-label={label} value={value} onChange={(e) => set(Number(e.target.value))} />
          <button type="button" aria-label={`Increase ${label}`} onClick={() => set(value + 1)}><Plus size={20} strokeWidth={3} /></button>
        </div>
      </div>
    );
  };

  const openCount = ["registrationOpen", "phase1Open", "phase2Open"].filter((k) => settingsForm[k]).length;
  const hasChanges = [["minTeamSize", 2], ["maxTeamSize", 6]].some(([k, d]) => Number(settingsForm[k] ?? d) !== Number(settings[k] ?? d))
    || ["registrationOpen", "phase1Open", "phase2Open", "allowCrossCollege"].some((k) => !!settingsForm[k] !== !!settings[k]);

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

  /* ── 1. TEAMS & USERS (FIRST) ── two tabs: Teams & Mentors, Students & Registrations ── */
  if (cat === "teams") {
    const students = users.filter((u) => !["admin", "super_admin"].includes((u.role || "").toLowerCase()));
    const viewTeam = teams.find((t) => t.teamId === viewTeamId);
    if (viewTeam) {
      return (
        <div ref={teamsRef}>
          <TeamDetail team={viewTeam} teams={teams} users={users} problemStatements={problemStatements} onSelect={setViewTeamId} onBack={() => setViewTeamId(null)} />
        </div>
      );
    }

    const query = teamSearch.trim().toLowerCase();
    const shownTeams = teams.filter((t) => (t.teamName || "").toLowerCase().includes(query));

    return (
      <div ref={teamsRef}>
        <div className="mh-subtabs">
          <button className={`mh-subtab ${tmSub === "teams" ? "active" : ""}`} onClick={() => setTmSub("teams")}>Teams &amp; Mentors ({teams.length})</button>
          <button className={`mh-subtab ${tmSub === "students" ? "active" : ""}`} onClick={() => setTmSub("students")}>Students &amp; Registrations ({students.length})</button>
        </div>

        {tmSub === "teams" ? (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 12, color: "#6B7280" }}>
              <Search size={16} />
              <input className="mh-input" type="search" style={{ maxWidth: 320 }} aria-label="Search team name" placeholder="Search team name" value={teamSearch} onChange={(e) => setTeamSearch(e.target.value)} />
              <select className="mh-select" style={{ width: "auto", minWidth: 260 }} aria-label="Choose team" value="" onChange={(e) => setViewTeamId(e.target.value)}>
                <option value="" disabled>Select team...</option>
                {teams.map((t) => <option key={t.teamId} value={t.teamId}>{t.teamName} ({t.teamId})</option>)}
              </select>
            </div>
            <div className="mh-table-wrap">
              <table className="mh-table">
                <thead><tr><th>Team ID</th><th>Team Name</th><th>College</th><th>Leader</th><th>Members</th><th>Mentor</th><th>Assign Mentor</th><th>Details</th><th>Delete</th></tr></thead>
                <tbody>
                  {shownTeams.length === 0 && (
                    <tr><td colSpan={9} style={{ textAlign: "center", color: "#6B7280" }}>No teams found.</td></tr>
                  )}
                  {shownTeams.map((t) => (
                    <tr key={t.teamId}>
                      <td><span style={{ ...PILL_STYLE, color: "#fff", background: "#28B94A", border: "1px solid #28B94A", boxShadow: "none" }}>{t.teamId}</span></td>
                      <td><b>{t.teamName}</b></td><td>{t.collegeName}</td><td>{t.leaderName}</td><td>{t.members?.length || 0}</td><td>{t.mentor?.name || "Unassigned"}</td>
                      <td>
                        <div style={{ display: "flex", gap: 6 }}>
                          <input className="mh-input" style={{ width: 150 }} placeholder="Mentor email" value={mentorAssign[t.teamId] || ""} onChange={(e) => setMentorAssign({ ...mentorAssign, [t.teamId]: e.target.value })} />
                          <button className="mh-btn mh-btn-primary" onClick={async () => { await hackathonAPI.assignMentor({ teamId: t.teamId, mentorName: mentorAssign[t.teamId], mentorEmail: mentorAssign[t.teamId] }); showToast("Mentor assigned!"); refresh(); }}>Assign</button>
                        </div>
                      </td>
                      <td>
                        <button type="button" className="mh-btn mh-btn-ghost" onClick={() => setViewTeamId(t.teamId)}><Eye size={13} /> View</button>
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
          </div>
        ) : (
          <div className="mh-table-wrap">
            <table className="mh-table">
              <thead><tr><th>Name</th><th>Email</th><th>College</th><th>Department</th><th>Role</th></tr></thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id || s._id}><td><b>{s.fullName || s.name}</b></td><td>{s.email}</td><td>{s.college || "—"}</td><td>{s.department || "—"}</td><td><span style={{ ...PILL_STYLE, textTransform: "capitalize" }}>{s.role || "student"}</span></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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
                      <td><span className="mh-badge" style={{ background: "#FACF33", color: "#000", border: "1px solid #FACF33" }}>{p.problemCode}</span></td>
                      <td>{p.category}</td><td><b>{p.title}</b></td><td>{p.domain}</td>
                      <td><span className={`mh-badge ${p.published ? "green" : "grey"}`} style={p.published ? { background: "#28B94A", color: "#fff", border: "1px solid #28B94A" } : undefined}>{p.published ? "Published" : "Draft"}</span></td>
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
          <div className="cfg">
            <style>{CFG_CSS}</style>
            <div className="cfg-head">
              <div>
                <h3>Hackathon Configuration</h3>
                <p>Control team size and student access in one place.</p>
              </div>
              <div className="cfg-count">{openCount} of 3 stages open</div>
            </div>
            <div className="cfg-body">
              <div className="cfg-section">Student access</div>
              <div className="cfg-grid">
                <div className="cfg-grid cfg-stages">
                  {toggleRow("registrationOpen", "Registration", "Students can register for the hackathon", "Open", "Closed")}
                  {toggleRow("phase1Open", "Phase 1", "Students can access Phase 1", "Open", "Closed")}
                  {toggleRow("phase2Open", "Phase 2", "Students can access Phase 2", "Open", "Closed")}
                </div>
              </div>
              <div className="cfg-section">Team rules</div>
              <div className="cfg-grid">
                <div className="cfg-grid">
                  {sizeRow("minTeamSize", "Min Team Size", "Fewest members in a team", 2)}
                  {sizeRow("maxTeamSize", "Max Team Size", "Most members in a team", 6)}
                </div>
                {toggleRow("allowCrossCollege", "Allow Cross-College", "Members can be from different colleges", "Yes", "No")}
              </div>
            </div>
            <div className="cfg-foot">
              <span className="cfg-note" role="status">{hasChanges ? "● You have unsaved changes" : "✓ No unsaved changes"}</span>
              <button type="button" className="cfg-btn cfg-reset" disabled={!hasChanges || savingSettings} onClick={() => setSettingsForm(settings)}>Reset</button>
              <button type="button" className="cfg-btn cfg-save" disabled={savingSettings} onClick={saveSettings}>{savingSettings ? "Saving..." : "Save Settings"}</button>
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
          <SubmissionsBoard key={sbSub} list={list} phase={isP2 ? "phase2" : "phase1"} evaluations={evaluations} refresh={refresh} showToast={showToast} exportCsv={exportCsv} />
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
        <button className={`mh-subtab ${scSub === "p1results" ? "active" : ""}`} onClick={() => setScSub("p1results")}>Phase 1 Results</button>
        <button className={`mh-subtab ${scSub === "finalresults" ? "active" : ""}`} onClick={() => setScSub("finalresults")}>Final Results &amp; Certificates</button>
      </div>

      {["slots", "presched"].includes(scSub) && (
        <Planner key={scSub} mode={scSub} teams={teams} requests={teamAvailability} slots={availabilitySlots} presentations={presentationSchedules} refresh={refresh} showToast={showToast} />
      )}

      {scSub === "p1results" && (
        <ResultsBoard teams={teams} evaluations={evaluations} decisions={p1Decisions} setDecisions={setP1Decisions} refresh={refresh} showToast={showToast} />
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