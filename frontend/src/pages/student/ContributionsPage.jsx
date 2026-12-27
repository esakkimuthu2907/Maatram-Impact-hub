// frontend/src/pages/student/ContributionsPage.jsx
import React, { useState, useEffect, useRef } from "react";
import { Clock, Award, PlusCircle, FileCheck, ShieldCheck, Download, Coins, Share2, Star, Upload, X, Save, Building2, Camera, CheckCircle2 } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { usersAPI } from "../../api/usersAPI";
import { hoursAPI } from "../../api/hoursAPI";
import EventFeedbackModal from "../../components/common/EventFeedbackModal";
import CameraGpsCaptureModal from "../../components/common/CameraGpsCaptureModal";
import "./StudentDashboard.css";
import "./OpportunityDetailPage.css";

const BLACK = "#334155";
const today = () => new Date().toISOString().split("T")[0];
const emptyLog = () => ({ draftId: "", eventTitle: "", category: "School Visits", date: today(), timeline: "09:00 AM - 01:00 PM", submittedHours: 4, schoolName: "", schoolLocation: "", schoolContact: "", evidenceRemarks: "" });
const isValidDate = (v) => Boolean(v) && !Number.isNaN(new Date(v).getTime());

// Keep one row per identical transaction, preferring the copy with a valid date
const dedupePoints = (rows) => {
  const byKey = new Map();
  for (const t of Array.isArray(rows) ? rows : []) {
    const key = [t.type, t.points, t.reason, t.adminRemarks || ""].join("|");
    const kept = byKey.get(key);
    if (!kept || (!isValidDate(kept.createdAt) && isValidDate(t.createdAt))) byKey.set(key, t);
  }
  return [...byKey.values()];
};

const panel = { background: "#FFF", borderRadius: 16, border: "1px solid #CBD5E1", overflow: "hidden" };
const head = { padding: "16px 20px", borderBottom: "1px solid #CBD5E1", display: "flex", justifyContent: "space-between", alignItems: "center" };
const h3 = { margin: 0, fontSize: 16, fontWeight: 800, color: BLACK };
const td = { padding: "13px 16px", fontWeight: 700 };
const pill = (background, color) => ({ background, color, padding: "4px 10px", borderRadius: 12, fontSize: 12, fontWeight: 800, display: "inline-block" });
const button = (background, color = "#FFF") => ({ background, color, border: "none", borderRadius: 8, padding: "7px 12px", fontSize: 12.5, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 });

const Empty = ({ icon: Icon, title, text, children }) => (
  <div style={{ padding: "48px 24px", textAlign: "center" }}>
    <Icon size={38} color="#64748B" />
    <h4 style={{ margin: "12px 0 6px", fontSize: 16, fontWeight: 800 }}>{title}</h4>
    <p style={{ margin: "0 0 16px", fontSize: 14 }}>{text}</p>
    {children}
  </div>
);

const Table = ({ heads, children }) => (
  <div style={{ overflowX: "auto" }}>
    <table className="contrib-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
      <thead><tr>{heads.map((h) => <th key={h} style={{ padding: "12px 16px" }}>{h}</th>)}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);

// ───── Log visit form ─────
// Timeline is stored as text, e.g. "09:00 AM - 01:00 PM"
const to24 = (t = "") => {
  const m = t.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!m) return "";
  const h = (Number(m[1]) % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0);
  return `${String(h).padStart(2, "0")}:${m[2]}`;
};
const to12 = (t) => {
  if (!t) return "";
  const [h, min] = t.split(":").map(Number);
  return `${String(h % 12 || 12).padStart(2, "0")}:${String(min).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

const PHOTO_KEYS = ["upload1", "upload2", "upload3", "upload4", "upload5"]; // max 5
const GPS_SLOTS = [
  ["start", "1. School Entrance", "(with GPS) *"],
  ["mid", "2. Mid Guidance", "(Inside School) *"],
  ["end", "3. End Time", "(Outside School) *"],
];
const MIN_PHOTOS = 2;

// Each category asks its own details, saved in the existing three fields
const DETAILS = {
  "School Visits": ["School Details", "School Name", "Location / Address", "Contact Number"],
  "Sangamam": ["Sangamam Details", "Sangamam Name", "Venue", "Coordinator Contact"],
  "Admissions": ["Admission Drive Details", "Institution / Camp Name", "Area Covered", "Contact Number"],
  "Outside Events": ["Event Details", "Organiser Name", "Venue", "Organiser Contact"],
  "Karpom Karpipom": ["Session Details", "Centre Name", "Centre Location", "Centre Contact"],
  "Special Projects": ["Project Details", "Project Name", "Project Location", "Mentor Contact"],
};

const Y = "#FACC15", INK = "#1F2937", LINE = "#E5E7EB";
const label = { display: "block", fontSize: 13, fontWeight: 700, marginBottom: 5 };
const input = { width: "100%", boxSizing: "border-box", padding: "11px 13px", borderRadius: 12, border: "1.5px solid #E5E7EB", background: "#FFF", color: INK, fontSize: 14 };
const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 };
const btn = { border: `1px solid ${Y}`, borderRadius: 999, padding: "11px 22px", fontWeight: 700, cursor: "pointer", background: "#FFF", color: INK };

function LogVisitModal({ newLog, setNewLog, photos, setPhotos, onSubmit, onClose, onSaveDraft, draftSaving, draftSavedAt, submitting, showToast, onCapture, onDelete }) {
  const [title, nameLabel, placeLabel, contactLabel] = DETAILS[newLog.category] || DETAILS["School Visits"];
  const used = PHOTO_KEYS.filter((k) => photos[k]?.imageData);


  const [from = "", to = ""] = (newLog.timeline || "").split(" - ");
  const setTime = (start, end) => setNewLog((p) => {
    const a = to24(start), b = to24(end);
    const hours = a && b ? Math.round((minutes(b) - minutes(a)) / 30) / 2 : 0;
    return { ...p, timeline: `${start} - ${end}`, submittedHours: hours > 0 ? hours : p.submittedHours };
  });
  const set = (key, value) => setNewLog((p) => ({ ...p, [key]: value }));

  const field = (text, key, props = {}) => (
    <div>
      <label style={label}>{text}</label>
      <input style={input} value={newLog[key]} onChange={(e) => set(key, e.target.value)} {...props} />
    </div>
  );

  const addFiles = (e) => {
    const files = [...e.target.files].filter((f) => f.type.startsWith("image/"));
    e.target.value = "";
    const free = PHOTO_KEYS.filter((k) => !photos[k]?.imageData);
    if (files.length > free.length) showToast("You can upload a maximum of 5 photos.", "error");
    files.slice(0, free.length).forEach((file, i) => {
      const reader = new FileReader();
      reader.onload = () => setPhotos((p) => ({ ...p, [free[i]]: { imageData: reader.result, isNew: true } }));
      reader.readAsDataURL(file);
    });
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(31,41,55,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 3000, padding: 14 }}>
      <div style={{ background: "#FFF", color: INK, borderRadius: 24, boxShadow: "0 30px 60px rgba(0,0,0,0.3)", width: "100%", maxWidth: 720, maxHeight: "92vh", overflowY: "auto" }}>
        <style>{`.lv input:focus,.lv select:focus,.lv textarea:focus{outline:none;border-color:#EAB308!important;box-shadow:0 0 0 4px rgba(250,204,21,.25)}`}</style>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "22px 28px", background: "linear-gradient(110deg, #FDE047, #FBBF24)" }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 23, fontWeight: 800 }}>Submit Visit Details</h3>
            <p style={{ margin: "4px 0 0", fontSize: 13.5, fontWeight: 600, color: "#422006" }}>Log your contribution and upload photos</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} style={{ width: 36, height: 36, flexShrink: 0, borderRadius: 18, background: "#FFF", border: "none", cursor: "pointer" }}><X size={20} /></button>
        </div>

        <form className="lv" onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 18, padding: "22px 28px 0" }}>
          <div style={grid}>
            {field("Event Name *", "eventTitle", { required: true, placeholder: "e.g. Career Guidance Program" })}
            <div>
              <label style={label}>Category *</label>
              <select style={input} value={newLog.category} onChange={(e) => setNewLog((p) => ({ ...p, category: e.target.value, schoolName: "", schoolLocation: "", schoolContact: "" }))}>
                {Object.keys(DETAILS).map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div style={{ background: "#FEFCE8", border: "1px solid #FDE68A", borderLeft: `5px solid ${Y}`, borderRadius: 16, padding: 16 }}>
            <div style={{ display: "flex", gap: 8, fontWeight: 800, fontSize: 14, marginBottom: 10 }}><Building2 size={16} /> {title}</div>
            <div style={grid}>
              {field(`${nameLabel} *`, "schoolName", { required: true })}
              {field(placeLabel, "schoolLocation")}
              {field(contactLabel, "schoolContact", { type: "tel" })}
            </div>
          </div>

          <div style={{ ...grid, gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
            {field("Expected Hours *", "submittedHours", { type: "number", min: 0.5, max: 24, step: 0.5, required: true })}
            {field("Date *", "date", { type: "date", required: true })}
            <div>
              <label style={label}>Start Time *</label>
              <input type="time" required style={input} value={to24(from)} onChange={(e) => setTime(to12(e.target.value), to)} />
            </div>
            <div>
              <label style={label}>End Time *</label>
              <input type="time" required style={input} value={to24(to)} onChange={(e) => setTime(from, to12(e.target.value))} />
            </div>
          </div>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 14, fontWeight: 800 }}><Camera size={17} color="#CA8A04" /> Capture Photos (Camera + GPS Only)</span>
              <span style={{ fontSize: 12, fontWeight: 600, color: "#64748B" }}>Entrance, Mid &amp; End photos required</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10 }}>
              {GPS_SLOTS.map(([key, name, sub]) => {
                const photo = photos[key];
                const done = Boolean(photo?.imageData);
                return (
                  <div key={key} style={{ display: "flex", flexDirection: "column", textAlign: "center", gap: 10, padding: "16px 12px", borderRadius: 16, border: `2px ${done ? "solid #22C55E" : "dashed #FACC15"}`, background: done ? "#F0FDF4" : "#FFFDF0" }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700 }}>{name}</div>
                      <div style={{ fontSize: 11.5, fontWeight: 600, color: done ? "#15803D" : "#64748B" }}>
                        {done ? `Captured (${Number(photo.lat).toFixed(3)}, ${Number(photo.lng).toFixed(3)})` : sub}
                      </div>
                    </div>
                    <button type="button" onClick={() => onCapture(key, name)} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 18px", borderRadius: 999, border: "none", background: done ? "#DCFCE7" : Y, color: done ? "#166534" : INK, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>
                      {done ? <CheckCircle2 size={16} /> : <Camera size={16} />} {done ? "Retake" : "Capture"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label style={label}>Upload Photos *</label>
            {used.length < 5 && (
              <label style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: 26, border: `2px dashed ${Y}`, borderRadius: 16, background: "#FEFCE8", cursor: "pointer", fontWeight: 700, fontSize: 14 }}>
                <span style={{ width: 46, height: 46, borderRadius: 23, background: Y, display: "flex", alignItems: "center", justifyContent: "center" }}><Upload size={22} /></span> Choose photos
                <span style={{ fontSize: 12, fontWeight: 500, color: "#6B7280" }}>Select several images at once</span>
                <input type="file" accept="image/*" multiple onChange={addFiles} style={{ display: "none" }} />
              </label>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
              {used.map((k, i) => (
                <div key={k} style={{ position: "relative" }}>
                  <img src={photos[k].imageData} alt={`Upload ${i + 1}`} style={{ width: 96, height: 72, objectFit: "cover", borderRadius: 8, border: `1px solid ${LINE}` }} />
                  {photos[k].isNew && (
                    <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos((p) => ({ ...p, [k]: null }))} style={{ position: "absolute", top: -6, right: -6, width: 22, height: 22, padding: 0, borderRadius: 11, border: "none", background: Y, cursor: "pointer" }}><X size={13} /></button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label style={label}>Summary / Remarks</label>
            <textarea rows={2} style={{ ...input, resize: "vertical" }} value={newLog.evidenceRemarks} onChange={(e) => set("evidenceRemarks", e.target.value)} />
          </div>

          <div style={{ position: "sticky", bottom: 0, background: "#FFF", margin: "0 -28px", padding: "14px 28px 18px", borderTop: "1px solid #FEF08A", display: "flex", flexWrap: "wrap", justifyContent: "flex-end", alignItems: "center", gap: 10 }}>
            <span style={{ width: "100%", order: 1, fontSize: 12, color: "#4B5563" }}>{draftSavedAt}</span>
            {newLog.draftId && (
              <button type="button" style={{ ...btn, borderColor: "#FCA5A5", color: "#B91C1C" }} onClick={() => onDelete(newLog.draftId)}>Delete Draft</button>
            )}
            <button type="button" style={btn} disabled={draftSaving} onClick={onSaveDraft}><Save size={13} /> {draftSaving ? "Saving..." : "Save Draft"}</button>
            <button type="button" style={{ ...btn, borderColor: LINE }} onClick={onClose}>Cancel</button>
            <button type="submit" style={{ ...btn, background: Y }} disabled={submitting}>{submitting ? "Submitting..." : "Submit Visit"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ───── Contributions page ─────
export default function ContributionsPage() {
  const { user, certificates = [], hourLogs = [], fetchCertificates, fetchHourLogs, submitHourLog, openLinkedInShare, openCertificate, showToast } = useApp();

  const [activeTab, setActiveTab] = useState("hours");
  const [showLogModal, setShowLogModal] = useState(false);
  const [pointsHistory, setPointsHistory] = useState([]);
  const [submittingHours, setSubmittingHours] = useState(false);
  const [selectedFeedbackCert, setSelectedFeedbackCert] = useState(null);
  const [unlockedCerts, setUnlockedCerts] = useState(new Set());
  const [newLog, setNewLog] = useState(emptyLog);
  const [capturedPhotos, setCapturedPhotos] = useState({});
  const [draftSaving, setDraftSaving] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState("");
  const [captureStage, setCaptureStage] = useState(null);

  useEffect(() => {
    fetchCertificates?.();
    fetchHourLogs?.();
    usersAPI.getPointsHistory()
      .then((res) => res?.data && setPointsHistory(dedupePoints(res.data)))
      .catch(() => { });
  }, [fetchCertificates, fetchHourLogs]);

  const sessionRef = useRef({ id: "", sent: new Set() }); // one per open form
  const queueRef = useRef(Promise.resolve()); // saves run one at a time, so no duplicate drafts

  const resetLogForm = () => {
    sessionRef.current = { id: "", sent: new Set() };
    setNewLog(emptyLog());
    setCapturedPhotos({});
    setDraftSavedAt("");
  };

  const openNewVisit = () => {
    resetLogForm();
    setShowLogModal(true);
  };

  const handleResumeDraft = (log) => {
    sessionRef.current = { id: log.id || log._id, sent: new Set() };
    setNewLog({
      draftId: log.id || log._id,
      eventTitle: log.eventTitle === "Untitled Visit" ? "" : log.eventTitle || "",
      category: log.eventCategory || "School Visits",
      date: log.participationDate || today(),
      timeline: log.timeline || "09:00 AM - 01:00 PM",
      submittedHours: log.submittedHours || 4,
      schoolName: log.schoolName || "",
      schoolLocation: log.schoolLocation || "",
      schoolContact: log.schoolContact || "",
      evidenceRemarks: log.evidenceRemarks || "",
    });
    setCapturedPhotos(Object.fromEntries(["start", "mid", "end", ...PHOTO_KEYS].map((k) => [k, log[`${k}Photo`] || null])));
    setDraftSavedAt("Saved draft loaded");
    setShowLogModal(true);
  };

  const handleDeleteDraft = async (id) => {
    if (!window.confirm("Delete this draft? This cannot be undone.")) return;
    try {
      await queueRef.current;
      await hoursAPI.deleteDraft(id);
      if (newLog.draftId === id) {
        setShowLogModal(false);
        resetLogForm();
      }
      await fetchHourLogs?.();
      showToast("Draft deleted");
    } catch (err) {
      showToast(err.message || "Could not delete draft", "error");
    }
  };

  const hasInput = () => [newLog.eventTitle, newLog.schoolName, newLog.schoolLocation, newLog.schoolContact, newLog.evidenceRemarks].some((v) => v.trim()) || PHOTO_KEYS.some((k) => capturedPhotos[k]?.isNew);

  const saveDraft = (withPhotos = false, silent = false) => {
    const session = sessionRef.current;
    const data = newLog;
    const photos = capturedPhotos;
    const task = queueRef.current.then(async () => {
      try {
        setDraftSaving(true);
        const res = await hoursAPI.saveDraft({ ...data, draftId: session.id, eventTitle: data.eventTitle.trim() || "Untitled Visit" });
        const saved = res?.data || res;
        const id = saved?.id || saved?._id;
        if (!id) throw new Error("Could not save draft");
        session.id = id;
        for (const k of withPhotos ? PHOTO_KEYS : []) {
          const photo = photos[k];
          if (!photo?.isNew || session.sent.has(photo.imageData)) continue;
          await hoursAPI.capturePhoto(id, { stage: k, imageData: photo.imageData });
          session.sent.add(photo.imageData);
          if (sessionRef.current === session) setCapturedPhotos((p) => ({ ...p, [k]: { ...photo, isNew: false } }));
        }
        if (sessionRef.current === session) {
          setNewLog((p) => ({ ...p, draftId: id }));
          setDraftSavedAt(`Draft saved at ${new Date().toLocaleTimeString()}`);
        }
        fetchHourLogs?.();
        return id;
      } catch (err) {
        setDraftSavedAt("Draft not saved");
        if (!silent) showToast(err.message || "Could not save draft", "error");
        return null;
      } finally {
        setDraftSaving(false);
      }
    });
    queueRef.current = task;
    return task;
  };
  const ensureDraftSaved = () => saveDraft();

  // Auto-save typed details shortly after the student stops typing
  const { draftId, ...details } = newLog;
  const detailsKey = JSON.stringify(details);
  useEffect(() => {
    if (!showLogModal || submittingHours || !(sessionRef.current.id || hasInput())) return;
    const timer = setTimeout(() => saveDraft(false, true), 1200);
    return () => clearTimeout(timer);
  }, [detailsKey, showLogModal, submittingHours]);

  // Closing the form keeps everything, photos included
  const handleCloseForm = () => {
    setShowLogModal(false);
    if (sessionRef.current.id || hasInput()) saveDraft(true);
  };

  const handleOpenCameraSlot = async (key, label) => {
    if (key === "mid" && !capturedPhotos.start?.imageData) return showToast("Please capture School Entrance first.", "error");
    if (key === "end" && !(capturedPhotos.start?.imageData && capturedPhotos.mid?.imageData)) return showToast("Please capture Entrance and Mid Guidance first.", "error");
    if (!newLog.draftId && !(await ensureDraftSaved())) return;
    setCaptureStage({ key, label });
  };

  const handleCameraCaptured = async (gpsPayload) => {
    if (!captureStage) return;
    const { key, label } = captureStage;
    try {
      const id = newLog.draftId || (await ensureDraftSaved());
      if (!id) return;
      const res = await hoursAPI.capturePhoto(id, { stage: key, ...gpsPayload });
      const updated = res?.data || res;
      setCapturedPhotos((prev) => ({ ...prev, [key]: updated?.[`${key}Photo`] || gpsPayload }));
      setCaptureStage(null);
      fetchHourLogs?.();
      showToast(`${label} GPS photo captured & saved!`);
    } catch (err) {
      showToast(err.message || "Failed to save captured GPS photo", "error");
    }
  };

  const handleLogSubmit = async (e) => {
    e.preventDefault();
    if (!newLog.eventTitle.trim() || !newLog.schoolName.trim()) return showToast("Please fill all required details.", "error");
    if (["start", "mid", "end"].some((k) => !capturedPhotos[k]?.imageData)) return showToast("Please capture Entrance, Mid and End GPS photos.", "error");
    if (PHOTO_KEYS.filter((k) => capturedPhotos[k]?.imageData).length < MIN_PHOTOS) return showToast("Please upload at least 2 photos.", "error");
    const [start, end] = newLog.timeline.split(" - ").map(to24);
    if (!start || !end || end <= start) return showToast("End Time must be after Start Time.", "error");
    try {
      setSubmittingHours(true);
      const id = await saveDraft(true);
      if (!id) return;
      await submitHourLog({ ...newLog, draftId: id });
      setShowLogModal(false);
      resetLogForm();
      fetchHourLogs?.();
      showToast("Visit submitted for admin verification!");
    } catch (err) {
      showToast(err.message || "Could not submit hours", "error");
    } finally {
      setSubmittingHours(false);
    }
  };

  const stats = [
    [Clock, "blue", "Total Verified Hours", user?.totalHours ?? 0, "hrs", "✓ Official Audited Record", "#E0F2FE", "#075985"],
    [Award, "yellow", "Impact Points Earned", user?.points ?? 0, "pts", `Tier: ${user?.tier || "Bronze"}`, "#FEF9C3", "#854D0E"],
    [ShieldCheck, "green", "Official Certificates", certificates.length, "issued", "Verified Credentials", "#DCFCE7", "#166534"],
    [FileCheck, "purple", "Completed Drives", user?.completedEventsCount || 0, "drives", "Community Service", "#EEF2FF", "#3730A3"],
  ];
  const tabs = [
    ["hours", "Hours Audit Log", Clock],
    ["certificates", `Certificates (${certificates.length})`, ShieldCheck],
    ["points", `Points History (${pointsHistory.length})`, Coins],
  ];

  return (
    <div className="dashboard-container contrib-page" style={{ padding: "16px 24px 40px", background: "#FFF", minHeight: "100%", color: BLACK }}>
      <style>{`
        .contrib-page { max-width: 100% !important; width: 100% !important; margin: 0 !important; }
        .contrib-page .stat-label, .contrib-page .stat-value, .contrib-page .stat-subtext { color: #334155 !important; font-weight: 800 !important; }
        .contrib-page .stat-period-tag { font-weight: 700 !important; display: inline-block !important; width: fit-content !important; align-self: flex-start !important; padding: 2px 6px !important; }
        .contrib-table th { background: #000 !important; color: #FFF !important; text-align: center !important; }
        .contrib-table td { text-align: center !important; color: #334155; border-bottom: 1px solid #CBD5E1; }
      `}</style>

      <div style={{ background: "linear-gradient(105deg, #FFD42A, #FDC830 55%, #F9B62E)", borderRadius: 20, padding: "20px 24px", marginBottom: 20, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
        <div>
          <h1 style={{ fontSize: "clamp(20px, 2.4vw, 26px)", fontWeight: 800, margin: "0 0 6px", color: "#333" }}>My Contributions & Achievements</h1>
          <p style={{ margin: 0, fontSize: 14, color: "#333" }}>Official record of verified field hours, community certificates, and impact points.</p>
        </div>
        <button onClick={openNewVisit} style={{ ...button("#3A3A3A"), borderRadius: 12, padding: "10px 26px", fontSize: 14 }}>
          <PlusCircle size={16} /> Log Service Hours
        </button>
      </div>

      <div className="stats-grid" style={{ marginBottom: 20 }}>
        {stats.map(([Icon, tone, label, value, unit, tag, bg, fg]) => (
          <div key={label} className="stat-card" style={{ border: "1px solid #CBD5E1" }}>
            <div className={`stat-icon-wrap ${tone}`}><Icon size={22} /></div>
            <div className="stat-content">
              <span className="stat-label">{label}</span>
              <div className="stat-value-row"><span className="stat-value">{value}</span> <span className="stat-subtext">{unit}</span></div>
              <span className="stat-period-tag" style={{ color: fg, background: bg }}>{tag}</span>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, borderBottom: "2px solid #CBD5E1", marginBottom: 20 }}>
        {tabs.map(([key, label, Icon]) => (
          <button key={key} onClick={() => setActiveTab(key)} style={{ ...button("transparent", BLACK), borderRadius: 0, padding: "10px 16px", fontSize: 14.5, borderBottom: `3px solid ${activeTab === key ? BLACK : "transparent"}`, marginBottom: -2 }}>
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {activeTab === "hours" && (
        <div style={panel}>
          <div style={head}><h3 style={h3}>Volunteering Hours Submissions & Audits</h3><strong>{hourLogs.length} Records</strong></div>
          {hourLogs.length === 0 ? (
            <Empty icon={Clock} title="No hours logged yet" text="Participate in an event or log your community field hours for administrative audit.">
              <button onClick={openNewVisit} style={button("#FFC504", "#3B2410")}>Log First Hours</button>
            </Empty>
          ) : (
            <Table heads={["Event / Activity", "Category", "Date", "Submitted", "Verified", "Status", "Action"]}>
              {hourLogs.map((log) => {
                const status = log.verificationStatus || "Pending";
                const isDraft = status === "Draft" || status === "In Progress";
                const colors = status === "Verified" ? ["#DCFCE7", "#166534"] : status === "Rejected" ? ["#FEE2E2", "#991B1B"] : isDraft ? ["#DBEAFE", "#1E40AF"] : ["#FEF3C7", "#92400E"];
                return (
                  <tr key={log.id || log._id}>
                    <td style={td}>{log.eventTitle}{log.schoolName && <div style={{ fontSize: 12, color: "#64748B" }}>{log.schoolName}</div>}</td>
                    <td style={td}>{log.eventCategory}</td>
                    <td style={td}>{log.participationDate}</td>
                    <td style={td}>{log.submittedHours ? `${log.submittedHours} hrs` : "Tracking"}</td>
                    <td style={td}>{log.verifiedHours || 0} hrs</td>
                    <td style={td}><span style={pill(...colors)}>{status}</span></td>
                    <td style={td}>
                      {isDraft ? (
                        <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                          <button type="button" onClick={() => handleResumeDraft(log)} style={button("#2563EB")}>Resume Visit</button>
                          <button type="button" onClick={() => handleDeleteDraft(log.id || log._id)} style={{ ...button("#FFF", "#B91C1C"), border: "1px solid #FCA5A5" }}>Delete</button>
                        </div>
                      ) : log.pointsAwarded ? `+${log.pointsAwarded} pts` : "—"}
                    </td>
                  </tr>
                );
              })}
            </Table>
          )}
        </div>
      )}

      {activeTab === "certificates" && (
        <div style={{ ...panel, padding: 20 }}>
          <h3 style={{ ...h3, marginBottom: 16 }}>Official Volunteering Certificates</h3>
          {certificates.length === 0 ? (
            <Empty icon={ShieldCheck} title="No certificates issued yet" text="Complete a volunteering drive to automatically receive your signed official certificate!" />
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 16 }}>
              {certificates.map((cert) => {
                const unlocked = cert.unlocked || cert.feedbackSubmitted || unlockedCerts.has(cert.certificateId || cert.eventId);
                return (
                  <div key={cert.certificateId || cert.id} style={{ border: "1.5px solid #CBD5E1", borderRadius: 14, padding: "16px 18px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
                        <span style={pill("#EEF2FF", "#3730A3")}>{cert.certificateId}</span><span>{cert.issueDate}</span>
                      </div>
                      <h4 style={{ margin: "10px 0 6px", fontSize: 15 }}>{cert.eventTitle}</h4>
                      <p style={{ margin: "0 0 12px", fontSize: 13 }}>Verified Hours: <strong>{cert.verifiedHours} hrs</strong> &bull; Points: <strong>+{cert.pointsAwarded || 50} pts</strong></p>
                    </div>
                    <div style={{ display: "flex", gap: 8, paddingTop: 12, borderTop: "1px solid #CBD5E1" }}>
                      {!unlocked ? (
                        <button onClick={() => setSelectedFeedbackCert(cert)} style={{ ...button("#FACC15", "#000"), flex: 1 }}><Star size={13} fill="#000" /> Submit Feedback to Unlock</button>
                      ) : (
                        <>
                          <button onClick={() => openCertificate?.(cert)} style={{ ...button("#1D4ED8"), flex: 1 }}><Download size={13} /> View / Save</button>
                          <button onClick={() => openLinkedInShare?.(cert)} style={button("#0A66C2")}><Share2 size={13} /> LinkedIn</button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "points" && (
        <div style={panel}>
          <div style={head}><h3 style={h3}>Points Ledger & Audit History</h3><strong>Total Balance: {user?.points ?? 0} pts</strong></div>
          {pointsHistory.length === 0 ? (
            <Empty icon={Coins} title="No transactions yet" text="Points earned from volunteer drives and activities will be listed here chronologically." />
          ) : (
            <Table heads={["Type", "Points", "Activity / Reason", "Admin Remarks", "Date"]}>
              {pointsHistory.map((tx, i) => {
                const credit = tx.type === "CREDIT";
                return (
                  <tr key={tx.id || tx._id || i}>
                    <td style={td}><span style={pill(credit ? "#DCFCE7" : "#FEE2E2", credit ? "#166534" : "#991B1B")}>{tx.type}</span></td>
                    <td style={td}>{credit ? "+" : "-"}{tx.points} pts</td>
                    <td style={td}>{tx.reason}</td>
                    <td style={td}>{tx.adminRemarks || "Verified"}</td>
                    <td style={td}>{isValidDate(tx.createdAt) ? new Date(tx.createdAt).toLocaleDateString() : "—"}</td>
                  </tr>
                );
              })}
            </Table>
          )}
        </div>
      )}

      {showLogModal && (
        <LogVisitModal
          newLog={newLog} setNewLog={setNewLog}
          photos={capturedPhotos} setPhotos={setCapturedPhotos}
          onSubmit={handleLogSubmit} onClose={handleCloseForm}
          onSaveDraft={() => saveDraft(true)} onDelete={handleDeleteDraft}
          onCapture={handleOpenCameraSlot} showToast={showToast}
          draftSaving={draftSaving} draftSavedAt={draftSavedAt} submitting={submittingHours}
        />
      )}

      <CameraGpsCaptureModal
        isOpen={Boolean(captureStage)}
        stageLabel={captureStage?.label || "Capture Photo"}
        onClose={() => setCaptureStage(null)}
        onCaptureComplete={handleCameraCaptured}
      />

      <EventFeedbackModal
        isOpen={Boolean(selectedFeedbackCert)}
        certificate={selectedFeedbackCert}
        onClose={() => setSelectedFeedbackCert(null)}
        onFeedbackSuccess={(cert) => {
          setUnlockedCerts((prev) => new Set([...prev, cert.certificateId, cert.eventId].filter(Boolean)));
          showToast("🎉 Certificate unlocked! Feedback submitted successfully.");
          setSelectedFeedbackCert(null);
          setTimeout(() => openCertificate?.(cert), 400);
        }}
      />
    </div>
  );
}