// frontend/src/pages/student/ContributionsPage.jsx
import React, { useState, useEffect } from "react";
import {
  Clock,
  Award,
  PlusCircle,
  FileCheck,
  ShieldCheck,
  Download,
  Coins,
  Share2,
  Star,
  Camera,
  Building2,
  CheckCircle2,
  Save,
} from "lucide-react";

import { useApp } from "../../context/AppContext";
import { usersAPI } from "../../api/usersAPI";
import { hoursAPI } from "../../api/hoursAPI";
import EventFeedbackModal from "../../components/common/EventFeedbackModal";
import CameraGpsCaptureModal from "../../components/common/CameraGpsCaptureModal";
import "./StudentDashboard.css";
import "./OpportunityDetailPage.css";

const BLACK = "#334155";

// true when the value is a real, readable date
const isValidDate = (v) => Boolean(v) && !Number.isNaN(new Date(v).getTime());

// The server can send the same points transaction more than once.
// Keep one row per identical transaction, preferring the copy that has a valid date.
const dedupePoints = (rows) => {
  const byKey = new Map();
  for (const t of Array.isArray(rows) ? rows : []) {
    const key = [t.type, t.points, t.reason, t.adminRemarks || ""].join("|");
    const kept = byKey.get(key);
    if (!kept || (!isValidDate(kept.createdAt) && isValidDate(t.createdAt))) byKey.set(key, t);
  }
  return [...byKey.values()];
};

export default function ContributionsPage() {
  const {
    user,
    certificates = [],
    hourLogs = [],
    fetchCertificates,
    fetchHourLogs,
    submitHourLog,
    openLinkedInShare,
    openCertificate,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState("hours"); // 'hours' | 'certificates' | 'points'
  const [showLogModal, setShowLogModal] = useState(false);
  const [pointsHistory, setPointsHistory] = useState([]);
  const [submittingHours, setSubmittingHours] = useState(false);
  // Feedback unlock state
  const [selectedFeedbackCert, setSelectedFeedbackCert] = useState(null);
  const [unlockedCerts, setUnlockedCerts] = useState(new Set());

  const [newLog, setNewLog] = useState({
    draftId: "",
    eventTitle: "",
    category: "School Visits",
    date: new Date().toISOString().split("T")[0],
    timeline: "09:00 AM - 01:00 PM",
    submittedHours: 4,
    schoolName: "",
    schoolLocation: "",
    schoolContact: "",
    evidenceRemarks: "",
  });
  const [capturedPhotos, setCapturedPhotos] = useState({
    start: null,
    mid: null,
    end: null,
    school_info: null,
    activity: null,
    other: null,
  });
  const [draftSaving, setDraftSaving] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState("");
  const [captureStage, setCaptureStage] = useState(null);

  useEffect(() => {
    fetchCertificates?.();
    fetchHourLogs?.();
    const fetchPoints = async () => {
      try {
        const res = await usersAPI.getPointsHistory();
        if (res && res.data) {
          setPointsHistory(dedupePoints(res.data));
        }
      } catch (err) { }
    };
    fetchPoints();
  }, [fetchCertificates, fetchHourLogs]);

  const totalPoints = user?.points ?? 0;
  const verifiedHours = user?.totalHours ?? 0;

  const resetLogForm = () => {
    setNewLog({
      draftId: "",
      eventTitle: "",
      category: "School Visits",
      date: new Date().toISOString().split("T")[0],
      timeline: "09:00 AM - 01:00 PM",
      submittedHours: 4,
      schoolName: "",
      schoolLocation: "",
      schoolContact: "",
      evidenceRemarks: "",
    });
    setCapturedPhotos({
      start: null,
      mid: null,
      end: null,
      school_info: null,
      activity: null,
      other: null,
    });
    setDraftSavedAt("");
  };

  const handleOpenNewVisit = () => {
    resetLogForm();
    setShowLogModal(true);
  };

  const handleResumeDraft = (log) => {
    setNewLog({
      draftId: log.id || log._id,
      eventTitle: log.eventTitle || "",
      category: log.eventCategory || "School Visits",
      date: log.participationDate || new Date().toISOString().split("T")[0],
      timeline: log.timeline || "09:00 AM - 01:00 PM",
      submittedHours: log.submittedHours || 4,
      schoolName: log.schoolName || "",
      schoolLocation: log.schoolLocation || "",
      schoolContact: log.schoolContact || "",
      evidenceRemarks: log.evidenceRemarks || "",
    });
    setCapturedPhotos({
      start: log.startPhoto || null,
      mid: log.midPhoto || null,
      end: log.endPhoto || null,
      school_info: log.schoolInfoPhoto || null,
      activity: log.activityPhoto || null,
      other: log.otherPhoto || null,
    });
    setDraftSavedAt("Saved draft loaded");
    setShowLogModal(true);
  };

  const ensureDraftSaved = async (silent = false) => {
    if (!newLog.eventTitle?.trim()) {
      if (!silent) showToast("Please fill Event Name & Category in the first row first.", "error");
      return null;
    }
    try {
      setDraftSaving(true);
      const res = await hoursAPI.saveDraft(newLog);
      const saved = res?.data || res;
      const savedId = saved?.id || saved?._id;
      if (savedId) {
        setNewLog((p) => ({ ...p, draftId: savedId }));
        setDraftSavedAt(`Draft saved at ${new Date().toLocaleTimeString()}`);
        fetchHourLogs?.();
      }
      return savedId;
    } catch (err) {
      if (!silent) showToast(err.message || "Could not save draft", "error");
      return null;
    } finally {
      setDraftSaving(false);
    }
  };

  const handleOpenCameraSlot = async (key, label) => {
    if (key === "mid" && !capturedPhotos.start?.imageData) {
      showToast("Please capture 1. School Entrance (with GPS) photo first.", "error");
      return;
    }
    if (key === "end" && (!capturedPhotos.start?.imageData || !capturedPhotos.mid?.imageData)) {
      showToast("Please capture School Entrance and Mid Guidance photos before End Time.", "error");
      return;
    }
    let id = newLog.draftId;
    if (!id) {
      id = await ensureDraftSaved(false);
      if (!id) return;
    }
    setCaptureStage({ key, label });
  };

  const handleCameraCaptured = async (gpsPayload) => {
    if (!captureStage) return;
    const { key, label } = captureStage;
    try {
      let id = newLog.draftId;
      if (!id) {
        id = await ensureDraftSaved(false);
        if (!id) return;
      }
      const res = await hoursAPI.capturePhoto(id, {
        stage: key,
        ...gpsPayload,
      });
      const updated = res?.data || res;
      setCapturedPhotos({
        start: updated?.startPhoto || (key === "start" ? gpsPayload : capturedPhotos.start),
        mid: updated?.midPhoto || (key === "mid" ? gpsPayload : capturedPhotos.mid),
        end: updated?.endPhoto || (key === "end" ? gpsPayload : capturedPhotos.end),
        school_info: updated?.schoolInfoPhoto || (key === "school_info" ? gpsPayload : capturedPhotos.school_info),
        activity: updated?.activityPhoto || (key === "activity" ? gpsPayload : capturedPhotos.activity),
        other: updated?.otherPhoto || (key === "other" ? gpsPayload : capturedPhotos.other),
      });
      setCaptureStage(null);
      fetchHourLogs?.();
      showToast(`${label} GPS photo captured & saved!`);
    } catch (err) {
      showToast(err.message || "Failed to save captured GPS photo", "error");
    }
  };

  const handleLogSubmit = async (e) => {
    e.preventDefault();
    if (!newLog.eventTitle.trim()) {
      showToast("Please enter an Event Name", "error");
      return;
    }
    if (!newLog.schoolName.trim()) {
      showToast("Please enter School Name", "error");
      return;
    }
    if (!capturedPhotos.start?.imageData || !capturedPhotos.mid?.imageData || !capturedPhotos.end?.imageData) {
      showToast("Please capture all 3 required GPS photos: School Entrance, Mid Guidance, and End Time.", "error");
      return;
    }
    try {
      setSubmittingHours(true);
      await submitHourLog(newLog);
      setShowLogModal(false);
      resetLogForm();
      fetchHourLogs?.();
      showToast("School visit & GPS photos submitted for admin verification!");
    } catch (err) {
      showToast(err.message || "Could not submit hours", "error");
    } finally {
      setSubmittingHours(false);
    }
  };

  const labelStyle = { display: "block", fontSize: 13, fontWeight: 700, color: BLACK, marginBottom: 5 };
  const inputStyle = { width: "100%", padding: "9px 12px", borderRadius: 8, border: "1px solid #94A3B8", fontSize: 14, color: BLACK, background: "#FFFFFF" };

  return (
    <div
      className="dashboard-container contrib-page"
      style={{
        width: "100%",
        maxWidth: "100%",
        margin: 0,
        padding: "16px 24px 40px",
        background: "#FFFFFF",
        minHeight: "100%",
        color: BLACK,
      }}
    >
      <style>{`
        /* Use the full left-to-right width of the page */
        .contrib-page { max-width: 100% !important; width: 100% !important; margin: 0 !important; }

        /* Dark, clearly visible text */
        .contrib-page .stat-label,
        .contrib-page .stat-value,
        .contrib-page .stat-subtext { color: #334155 !important; }
        .contrib-page .stat-label { font-weight: 800 !important; }
        .contrib-page .stat-value { font-weight: 800 !important; }
        .contrib-page .stat-subtext { font-weight: 700 !important; }
        .contrib-page .stat-period-tag { font-weight: 700 !important; display: inline-block !important; width: fit-content !important; align-self: flex-start !important; padding: 2px 6px !important; }

        .contrib-table thead tr,
        .contrib-table thead th {
          background: #000000 !important;
          color: #FFFFFF !important;
        }
        .contrib-table th,
        .contrib-table td {
          text-align: center !important;
          color: #334155;
        }
        .contrib-table thead th { color: #FFFFFF !important; }
      `}</style>

      {/* ─── BANNER ──────────────────────────────────────────────────────── */}
      <div
        style={{
          background: "linear-gradient(105deg, #FFD42A 0%, #FDC830 55%, #F9B62E 100%)",
          borderRadius: 20,
          padding: "20px 24px",
          color: "#333333",
          boxShadow: "0 8px 24px rgba(249, 182, 46, 0.25)",
          marginBottom: 20,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <div style={{ flex: "1 1 320px", minWidth: 260 }}>
          <div style={{ marginBottom: 6 }}>
            <h1 style={{ fontSize: "clamp(20px, 2.4vw, 26px)", fontWeight: 800, margin: 0, letterSpacing: "-0.02em", color: "#333333" }}>
              My Contributions & Achievements
            </h1>
          </div>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 500, color: "#333333", lineHeight: 1.4 }}>
            Official record of verified field hours, community certificates, and impact points.
          </p>
        </div>

        <div>
          <button
            onClick={handleOpenNewVisit}
            style={{
              background: "#3A3A3A",
              color: "#FFFFFF",
              border: "none",
              borderRadius: 12,
              padding: "10px 26px",
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              boxShadow: "0 4px 12px rgba(0, 0, 0, 0.1)",
              transition: "transform 0.15s ease",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.transform = "translateY(-1px)")}
            onMouseLeave={(e) => (e.currentTarget.style.transform = "translateY(0)")}
          >
            <PlusCircle size={16} color="#FFFFFF" /> Log Service Hours
          </button>
        </div>
      </div>

      {/* ─── SUMMARY STATS ROW ───────────────────────────────────────────── */}
      <div className="stats-grid" style={{ marginBottom: 20 }}>
        <div className="stat-card" style={{ border: "1px solid #CBD5E1" }}>
          <div className="stat-icon-wrap blue">
            <Clock size={22} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Total Verified Hours</span>
            <div className="stat-value-row">
              <span className="stat-value">{verifiedHours}</span>
              <span className="stat-subtext">hrs</span>
            </div>
            <span className="stat-period-tag" style={{ color: "#075985", background: "#E0F2FE" }}>
              ✓ Official Audited Record
            </span>
          </div>
        </div>

        <div className="stat-card" style={{ border: "1px solid #CBD5E1" }}>
          <div className="stat-icon-wrap yellow">
            <Award size={22} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Impact Points Earned</span>
            <div className="stat-value-row">
              <span className="stat-value">{totalPoints}</span>
              <span className="stat-subtext">pts</span>
            </div>
            <span className="stat-period-tag" style={{ color: "#854D0E", background: "#FEF9C3" }}>
              Tier: {user?.tier || "Bronze"}
            </span>
          </div>
        </div>

        <div className="stat-card" style={{ border: "1px solid #CBD5E1" }}>
          <div className="stat-icon-wrap green">
            <ShieldCheck size={22} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Official Certificates</span>
            <div className="stat-value-row">
              <span className="stat-value">{certificates.length}</span>
              <span className="stat-subtext">issued</span>
            </div>
            <span className="stat-period-tag" style={{ color: "#166534", background: "#DCFCE7" }}>
              Verified Credentials
            </span>
          </div>
        </div>

        <div className="stat-card" style={{ border: "1px solid #CBD5E1" }}>
          <div className="stat-icon-wrap purple">
            <FileCheck size={22} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Completed Drives</span>
            <div className="stat-value-row">
              <span className="stat-value">{user?.completedEventsCount || 0}</span>
              <span className="stat-subtext">drives</span>
            </div>
            <span className="stat-period-tag" style={{ color: "#3730A3", background: "#EEF2FF" }}>
              Community Service
            </span>
          </div>
        </div>
      </div>

      {/* ─── TAB NAVIGATION (Recognition Badges removed) ─────────────────── */}
      <div
        style={{
          display: "flex",
          gap: 8,
          borderBottom: "2px solid #CBD5E1",
          marginBottom: 20,
          flexWrap: "wrap",
          overflow: "visible",
        }}
      >
        {[
          { key: "hours", label: "Hours Audit Log", icon: Clock },
          { key: "certificates", label: `Certificates (${certificates.length})`, icon: ShieldCheck },
          { key: "points", label: `Points History (${pointsHistory.length})`, icon: Coins },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 16px",
                border: "none",
                background: "transparent",
                color: BLACK,
                fontWeight: isActive ? 800 : 700,
                fontSize: 14.5,
                cursor: "pointer",
                borderBottom: isActive ? "3px solid #334155" : "3px solid transparent",
                marginBottom: -2,
                transition: "all 0.15s ease",
                whiteSpace: "nowrap",
              }}
            >
              <Icon size={16} color={BLACK} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ─── TAB 1: HOURS LOG ────────────────────────────────────────────── */}
      {activeTab === "hours" && (
        <div style={{ background: "#FFFFFF", borderRadius: 16, border: "1px solid #CBD5E1", overflow: "hidden" }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid #CBD5E1", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: BLACK }}>
              Volunteering Hours Submissions & Audits
            </h3>
            <span style={{ fontSize: 14, color: BLACK, fontWeight: 800 }}>{hourLogs.length} Records</span>
          </div>

          {hourLogs.length === 0 ? (
            <div style={{ padding: "48px 24px", textAlign: "center", color: BLACK }}>
              <Clock size={36} color="#64748B" style={{ marginBottom: 12 }} />
              <h4 style={{ margin: "0 0 6px", color: BLACK, fontSize: 16, fontWeight: 800 }}>No hours logged yet</h4>
              <p style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 500, color: BLACK }}>
                Participate in an event or log your community field hours for administrative audit.
              </p>
              <button
                onClick={() => setShowLogModal(true)}
                style={{
                  background: "linear-gradient(90deg, #FFE360 0%, #FFC504 100%)",
                  color: "#3B2410",
                  border: "none",
                  borderRadius: 10,
                  padding: "8px 18px",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Log First Hours
              </button>
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="contrib-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, textAlign: "left" }}>
                <thead>
                  <tr style={{ background: "#000000", borderBottom: "1px solid #000000", color: "#FFFFFF", fontWeight: 700 }}>
                    <th style={{ padding: "12px 16px" }}>Event / Activity</th>
                    <th style={{ padding: "12px 16px" }}>Category</th>
                    <th style={{ padding: "12px 16px" }}>Date</th>
                    <th style={{ padding: "12px 16px" }}>Submitted</th>
                    <th style={{ padding: "12px 16px" }}>Verified</th>
                    <th style={{ padding: "12px 16px" }}>Status</th>
                    <th style={{ padding: "12px 16px", textAlign: "right" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {hourLogs.map((log) => {
                    const isVer = log.verificationStatus === "Verified";
                    const isRej = log.verificationStatus === "Rejected";
                    const isDraft = log.verificationStatus === "Draft" || log.verificationStatus === "In Progress";
                    const badgeBg = isVer ? "#DCFCE7" : isRej ? "#FEE2E2" : isDraft ? "#DBEAFE" : "#FEF3C7";
                    const badgeCol = isVer ? "#166534" : isRej ? "#991B1B" : isDraft ? "#1E40AF" : "#92400E";

                    return (
                      <tr key={log.id || log._id} style={{ borderBottom: "1px solid #CBD5E1" }}>
                        <td style={{ padding: "14px 16px", fontWeight: 700, color: BLACK }}>
                          {log.eventTitle}
                          {log.schoolName && <div style={{ fontSize: 12, color: "#64748B", fontWeight: 500 }}>{log.schoolName}</div>}
                        </td>
                        <td style={{ padding: "14px 16px", color: BLACK, fontWeight: 600 }}>{log.eventCategory}</td>
                        <td style={{ padding: "14px 16px", color: BLACK, fontWeight: 600 }}>{log.participationDate}</td>
                        <td style={{ padding: "14px 16px", color: BLACK, fontWeight: 700 }}>{log.submittedHours ? `${log.submittedHours} hrs` : "Tracking"}</td>
                        <td style={{ padding: "14px 16px", fontWeight: 800, color: BLACK }}>{log.verifiedHours || 0} hrs</td>
                        <td style={{ padding: "14px 16px" }}>
                          <span
                            style={{
                              background: badgeBg,
                              color: badgeCol,
                              padding: "4px 10px",
                              borderRadius: 12,
                              fontSize: 12.5,
                              fontWeight: 800,
                              display: "inline-block",
                            }}
                          >
                            {log.verificationStatus || "Pending"}
                          </span>
                        </td>
                        <td style={{ padding: "14px 16px", textAlign: "right" }}>
                          {isDraft ? (
                            <button
                              type="button"
                              onClick={() => handleResumeDraft(log)}
                              style={{
                                background: "#2563EB",
                                color: "#FFFFFF",
                                border: "none",
                                borderRadius: 8,
                                padding: "6px 12px",
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              Resume Visit
                            </button>
                          ) : (
                            <span style={{ fontSize: 12, color: "#64748B", fontWeight: 600 }}>
                              {log.pointsAwarded ? `+${log.pointsAwarded} pts` : "—"}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ─── TAB 2: CERTIFICATES ─────────────────────────────────────────── */}
      {activeTab === "certificates" && (
        <div style={{ background: "#FFFFFF", borderRadius: 16, border: "1px solid #CBD5E1", padding: "20px" }}>
          <div style={{ marginBottom: 16 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: BLACK }}>
              Official Volunteering Certificates
            </h3>
          </div>

          {certificates.length === 0 ? (
            <div style={{ padding: "48px 24px", textAlign: "center", color: BLACK }}>
              <ShieldCheck size={40} color="#64748B" style={{ marginBottom: 12 }} />
              <h4 style={{ margin: "0 0 6px", color: BLACK, fontSize: 16, fontWeight: 800 }}>
                No certificates issued yet
              </h4>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 500, color: BLACK }}>
                Complete a volunteering drive to automatically receive your signed official certificate!
              </p>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 16 }}>
              {certificates.map((cert) => (
                <div
                  key={cert.certificateId || cert.id}
                  style={{
                    background: "#FFFFFF",
                    border: "1.5px solid #CBD5E1",
                    borderRadius: 14,
                    padding: "16px 18px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                      <span
                        style={{
                          background: "#EEF2FF",
                          color: "#3730A3",
                          padding: "3px 8px",
                          borderRadius: 8,
                          fontSize: 11.5,
                          fontWeight: 800,
                        }}
                      >
                        {cert.certificateId}
                      </span>
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: BLACK }}>{cert.issueDate}</span>
                    </div>

                    <h4 style={{ margin: "0 0 6px", fontSize: 15, fontWeight: 800, color: BLACK }}>
                      {cert.eventTitle}
                    </h4>
                    <p style={{ margin: "0 0 12px", fontSize: 13, fontWeight: 500, color: BLACK }}>
                      Verified Hours: <strong>{cert.verifiedHours} hrs</strong> &bull; Points: <strong>+{cert.pointsAwarded || 50} pts</strong>
                    </p>
                  </div>

                  <div style={{ display: "flex", gap: 8, paddingTop: 12, borderTop: "1px solid #CBD5E1" }}>
                    {(!cert.unlocked && !cert.feedbackSubmitted && !unlockedCerts.has(cert.certificateId || cert.eventId)) ? (
                      /* Locked — feedback required */
                      <button
                        onClick={() => setSelectedFeedbackCert(cert)}
                        style={{
                          flex: 1,
                          background: "#FACC15",
                          color: "#000000",
                          border: "none",
                          borderRadius: 8,
                          padding: "9px 12px",
                          fontSize: 12.5,
                          fontWeight: 900,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                          boxShadow: "0 3px 8px rgba(234,179,8,0.3)",
                        }}
                      >
                        <Star size={13} fill="#000" color="#000" /> Submit Feedback to Unlock
                      </button>
                    ) : (
                      /* Unlocked */
                      <>
                        <button
                          onClick={() => openCertificate?.(cert)}
                          style={{
                            flex: 1,
                            background: "#1D4ED8",
                            color: "#FFFFFF",
                            border: "none",
                            borderRadius: 8,
                            padding: "7px 12px",
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 6,
                          }}
                        >
                          <Download size={13} /> View / Save
                        </button>
                        <button
                          onClick={() => openLinkedInShare?.(cert)}
                          style={{
                            background: "#0A66C2",
                            color: "#FFFFFF",
                            border: "none",
                            borderRadius: 8,
                            padding: "7px 12px",
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 6,
                          }}
                        >
                          <Share2 size={13} /> LinkedIn
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── TAB 3: POINTS HISTORY ──────────────────────────────────────── */}
      {activeTab === "points" && (
        <div style={{ background: "#FFFFFF", borderRadius: 16, border: "1px solid #CBD5E1", overflow: "hidden" }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid #CBD5E1", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: BLACK }}>
              Points Ledger & Audit History
            </h3>
            <span style={{ fontSize: 14, color: BLACK, fontWeight: 800 }}>Total Balance: {totalPoints} pts</span>
          </div>

          {pointsHistory.length === 0 ? (
            <div style={{ padding: "48px 24px", textAlign: "center", color: BLACK }}>
              <Coins size={36} color="#64748B" style={{ marginBottom: 12 }} />
              <h4 style={{ margin: "0 0 6px", color: BLACK, fontSize: 16, fontWeight: 800 }}>No transactions yet</h4>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 500, color: BLACK }}>
                Points earned from volunteer drives and activities will be listed here chronologically.
              </p>
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="contrib-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, textAlign: "left" }}>
                <thead>
                  <tr style={{ background: "#000000", borderBottom: "1px solid #000000", color: "#FFFFFF", fontWeight: 700 }}>
                    <th style={{ padding: "12px 16px" }}>Type</th>
                    <th style={{ padding: "12px 16px" }}>Points</th>
                    <th style={{ padding: "12px 16px" }}>Activity / Reason</th>
                    <th style={{ padding: "12px 16px" }}>Admin Remarks</th>
                    <th style={{ padding: "12px 16px" }}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {pointsHistory.map((tx, i) => {
                    const isCredit = tx.type === "CREDIT";
                    return (
                      <tr key={tx.id || tx._id || i} style={{ borderBottom: "1px solid #CBD5E1" }}>
                        <td style={{ padding: "12px 16px" }}>
                          <span
                            style={{
                              background: isCredit ? "#DCFCE7" : "#FEE2E2",
                              color: isCredit ? "#166534" : "#991B1B",
                              padding: "3px 8px",
                              borderRadius: 8,
                              fontSize: 12,
                              fontWeight: 800,
                            }}
                          >
                            {tx.type}
                          </span>
                        </td>
                        <td style={{ padding: "12px 16px", fontWeight: 800, color: isCredit ? "#166534" : "#991B1B", fontSize: 14.5 }}>
                          {isCredit ? `+${tx.points}` : `-${tx.points}`} pts
                        </td>
                        <td style={{ padding: "12px 16px", color: BLACK, fontWeight: 700 }}>{tx.reason}</td>
                        <td style={{ padding: "12px 16px", color: BLACK, fontSize: 14, fontWeight: 600 }}>{tx.adminRemarks || "Verified"}</td>
                        <td style={{ padding: "12px 16px", color: BLACK, fontSize: 14, fontWeight: 700 }}>
                          {isValidDate(tx.createdAt) ? new Date(tx.createdAt).toLocaleDateString() : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ─── SUBMIT SCHOOL VISIT DETAILS MODAL (CAMERA + GPS ONLY) ────── */}
      {showLogModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 3000,
            padding: 14,
          }}
        >
          <div
            style={{
              background: "#FFFFFF",
              borderRadius: 20,
              maxWidth: 780,
              width: "100%",
              maxHeight: "92vh",
              overflowY: "auto",
              padding: "22px 26px",
              boxShadow: "0 24px 50px rgba(15, 23, 42, 0.28)",
              color: "#0F172A",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, background: "#DBEAFE", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Building2 size={22} color="#1D4ED8" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: "#0F172A" }}>Submit School Visit Details</h3>
                  <p style={{ margin: "2px 0 0", fontSize: 13, color: "#475569", fontWeight: 500 }}>
                    Log your school visit and capture live GPS camera photos to track your contribution
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLogModal(false)}
                style={{ background: "none", border: "none", fontSize: 20, color: "#475569", cursor: "pointer", padding: 4 }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleLogSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                <div>
                  <label style={labelStyle}>Event Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Career Guidance Program"
                    value={newLog.eventTitle}
                    onChange={(e) => setNewLog({ ...newLog, eventTitle: e.target.value })}
                    onBlur={() => { if (newLog.eventTitle.trim()) ensureDraftSaved(true); }}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Category *</label>
                  <select
                    value={newLog.category}
                    onChange={(e) => setNewLog({ ...newLog, category: e.target.value })}
                    onBlur={() => { if (newLog.eventTitle.trim()) ensureDraftSaved(true); }}
                    style={inputStyle}
                  >
                    <option value="School Visits">School Visits</option>
                    <option value="Sangamam">Sangamam</option>
                    <option value="Admissions">Admissions</option>
                    <option value="Outside Events">Outside Events</option>
                    <option value="Karpom Karpipom">Karpom Karpipom</option>
                    <option value="Special Projects">Special Projects</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
                <div>
                  <label style={labelStyle}>Expected Hours *</label>
                  <input
                    type="number"
                    min="0.5"
                    max="24"
                    step="0.5"
                    required
                    value={newLog.submittedHours}
                    onChange={(e) => setNewLog({ ...newLog, submittedHours: Number(e.target.value) })}
                    onBlur={() => { if (newLog.eventTitle.trim()) ensureDraftSaved(true); }}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Date *</label>
                  <input
                    type="date"
                    required
                    value={newLog.date}
                    onChange={(e) => setNewLog({ ...newLog, date: e.target.value })}
                    onBlur={() => { if (newLog.eventTitle.trim()) ensureDraftSaved(true); }}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Timeline *</label>
                  <select
                    value={newLog.timeline}
                    onChange={(e) => setNewLog({ ...newLog, timeline: e.target.value })}
                    onBlur={() => { if (newLog.eventTitle.trim()) ensureDraftSaved(true); }}
                    style={inputStyle}
                  >
                    <option value="09:00 AM - 01:00 PM">09:00 AM - 01:00 PM</option>
                    <option value="01:30 PM - 05:30 PM">01:30 PM - 05:30 PM</option>
                    <option value="09:00 AM - 04:30 PM">09:00 AM - 04:30 PM</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, padding: "8px 12px", borderRadius: 10, background: "#EFF6FF", border: "1px solid #DBEAFE" }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: "#1E40AF" }}>
                  {draftSaving
                    ? "Saving draft..."
                    : draftSavedAt || (newLog.draftId ? "Draft saved — capture entrance GPS photo to start visit tracking" : "Fill the first row above to auto-save as Draft")}
                </span>
                <button
                  type="button"
                  onClick={() => ensureDraftSaved(false)}
                  disabled={draftSaving}
                  style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "5px 12px", borderRadius: 7, border: "1px solid #93C5FD", background: "#FFFFFF", color: "#1D4ED8", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                >
                  <Save size={13} /> Save Draft
                </button>
              </div>

              <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 14, fontWeight: 800, color: "#0F172A" }}>
                    <Camera size={17} color="#2563EB" /> Capture Photos (Camera + GPS Only)
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: "#64748B" }}>
                    Entrance, Mid &amp; End photos required
                  </span>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10 }}>
                  {[
                    { key: "start", title: "1. School Entrance", sub: "(with GPS) *" },
                    { key: "mid", title: "2. Mid Guidance", sub: "(Inside School) *" },
                    { key: "end", title: "3. End Time", sub: "(Outside School) *" },
                    { key: "school_info", title: "4. School Details", sub: "(Info / Board)" },
                    { key: "activity", title: "5. Activity Photos", sub: "(Optional)" },
                    { key: "other", title: "6. Others", sub: "(Optional)" },
                  ].map((slot) => {
                    const photo = capturedPhotos[slot.key];
                    return (
                      <div
                        key={slot.key}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 10,
                          padding: "10px 12px",
                          borderRadius: 12,
                          border: `1.5px dashed ${photo?.imageData ? "#16A34A" : "#93C5FD"}`,
                          background: photo?.imageData ? "#F0FDF4" : "#F8FAFC",
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 12.5, fontWeight: 700, color: "#0F172A" }}>{slot.title}</div>
                          <div style={{ fontSize: 11.5, color: photo?.imageData ? "#15803D" : "#64748B", fontWeight: 600 }}>
                            {photo?.imageData ? `Captured (${Number(photo.lat).toFixed(3)}, ${Number(photo.lng).toFixed(3)})` : slot.sub}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenCameraSlot(slot.key, slot.title)}
                          style={{
                            flexShrink: 0,
                            padding: "7px 10px",
                            borderRadius: 9,
                            border: "1px solid #BFDBFE",
                            background: photo?.imageData ? "#DCFCE7" : "#FFFFFF",
                            color: photo?.imageData ? "#166534" : "#1D4ED8",
                            fontSize: 11.5,
                            fontWeight: 700,
                            cursor: "pointer",
                            display: "inline-flex",
                            flexDirection: "column",
                            alignItems: "center",
                            gap: 2,
                          }}
                        >
                          {photo?.imageData ? <CheckCircle2 size={16} /> : <Camera size={16} />}
                          <span>{photo?.imageData ? "Retake" : "Capture"}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ background: "#EFF6FF", border: "1px solid #DBEAFE", borderRadius: 14, padding: "14px 16px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontSize: 13.5, color: "#1E3A8A", marginBottom: 10 }}>
                  <Building2 size={16} color="#2563EB" /> School Details
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                  <div>
                    <label style={labelStyle}>School Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="Enter school name"
                      value={newLog.schoolName}
                      onChange={(e) => setNewLog({ ...newLog, schoolName: e.target.value })}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Location / Address</label>
                    <input
                      type="text"
                      placeholder="Enter address"
                      value={newLog.schoolLocation}
                      onChange={(e) => setNewLog({ ...newLog, schoolLocation: e.target.value })}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Contact Number</label>
                    <input
                      type="tel"
                      placeholder="Enter contact number"
                      value={newLog.schoolContact}
                      onChange={(e) => setNewLog({ ...newLog, schoolContact: e.target.value })}
                      style={inputStyle}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label style={labelStyle}>Visit Summary / Remarks</label>
                <textarea
                  rows={2}
                  placeholder="Briefly describe the guidance session or notes..."
                  value={newLog.evidenceRemarks}
                  onChange={(e) => setNewLog({ ...newLog, evidenceRemarks: e.target.value })}
                  style={{ ...inputStyle, resize: "vertical" }}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
                <button
                  type="button"
                  onClick={() => setShowLogModal(false)}
                  style={{
                    background: "#FFFFFF",
                    color: "#334155",
                    border: "1px solid #CBD5E1",
                    borderRadius: 10,
                    padding: "10px 18px",
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingHours}
                  style={{
                    background: "#2563EB",
                    color: "#FFFFFF",
                    border: "none",
                    borderRadius: 10,
                    padding: "10px 22px",
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {submittingHours ? "Submitting..." : "Submit School Visit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CameraGpsCaptureModal
        isOpen={Boolean(captureStage)}
        stageLabel={captureStage?.label || "Capture Photo"}
        onClose={() => setCaptureStage(null)}
        onCaptureComplete={handleCameraCaptured}
      />

      {/* FEEDBACK MODAL — submit feedback to unlock certificate */}
      <EventFeedbackModal
        isOpen={Boolean(selectedFeedbackCert)}
        certificate={selectedFeedbackCert}
        onClose={() => setSelectedFeedbackCert(null)}
        onFeedbackSuccess={(unlockedCert) => {
          setUnlockedCerts((prev) => {
            const next = new Set(prev);
            if (unlockedCert.certificateId) next.add(unlockedCert.certificateId);
            if (unlockedCert.eventId) next.add(unlockedCert.eventId);
            return next;
          });
          showToast("🎉 Certificate unlocked! Feedback submitted successfully.");
          setSelectedFeedbackCert(null);
          setTimeout(() => openCertificate?.(unlockedCert), 400);
        }}
      />
    </div>
  );
}