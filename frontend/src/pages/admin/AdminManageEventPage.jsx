// frontend/src/pages/admin/AdminManageEventPage.jsx
// Simplified Event Command Center
//   1. Compact hero with one-click Alumni supervisor assignment
//   2. Four tabs: Selection · Selected · Attendance · Feedback
//   3. One collapsible Filters panel (Group + Student type incl. "Both" + Status)
//   4. Sticky action bar to approve the selected volunteers
//   5. Single Volunteer modal (profile + personal QR pass)

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft, Sparkles, Users, QrCode, Award, CheckCircle2, XCircle, Calendar,
  MapPin, Clock, Mail, GraduationCap, Star, RefreshCw, Send, Check, X,
  ShieldCheck, AlertCircle, Compass, UserCheck, Eye, Copy, Download,
  SlidersHorizontal, ChevronDown, Search, FileText, ArrowRightLeft,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import { eventsAPI } from "../../api/eventsAPI";
import { adminAPI } from "../../api/adminAPI";
import "./AdminManageEventPage.css";

/* ───────────────────────── constants & helpers ───────────────────────── */

const DEFAULT_ALUMNI_MENTORS = [
  "Sundar R (Senior SDE @ Zoho)",
  "Charles (ALU000 - Student coordinator @ SISCO)",
  "Deepika K (Civil Services Aspirant & Public Policy Fellow)",
  "Karthik M (Product Lead @ Freshworks)",
  "Ananya S (Data Scientist @ Microsoft)",
  "Vignesh P (Operations Lead @ Teach For India)",
  "Direct Admin Supervised",
];

const GROUP_OPTIONS = [
  { key: "all", label: "All" },
  { key: "high", label: "🔥 High repeat" },
  { key: "medium", label: "⚡ Medium repeat" },
  { key: "low", label: "🌱 First-time" },
  { key: "recommended", label: "⭐ AI recommended" },
];

const TYPE_OPTIONS = [
  { key: "both", label: "Both", icon: "👥", hint: "Hosteller + Day Scholar" },
  { key: "hosteller", label: "Hosteller", icon: "🏠", hint: "Staying in hostel" },
  { key: "day", label: "Day Scholar", icon: "🎒", hint: "Commuting daily" },
];

const STATUS_OPTIONS = [
  { key: "all", label: "Any status" },
  { key: "pending", label: "Pending" },
  { key: "selected", label: "Selected" },
];

const residenceOf = (c) => (c.studentType || c.residence || "").toLowerCase();
const isHostel = (c) => residenceOf(c).includes("hostel");
const isDay = (c) => residenceOf(c).includes("day");
const tierOf = (c) => (c.group || "Low").toLowerCase();

/* ── session timer helpers ── */
const parseWhen = (v) => {
  if (!v) return null;
  const d = new Date(v);
  if (!isNaN(d)) return d.getTime();
  const m = String(v).match(/(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!m) return null;
  let h = Number(m[4]);
  if (m[7]) h = (h % 12) + (m[7].toLowerCase() === "pm" ? 12 : 0);
  return new Date(+m[3], +m[2] - 1, +m[1], h, +m[5], +(m[6] || 0)).getTime();
};

const clockToMin = (txt) => {
  const m = String(txt || "").trim().match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  return h * 60 + Number(m[2] || 0);
};

// scheduled end of the meet as a timestamp (null if date/time can't be parsed)
const eventEndMs = (ev) => {
  const day = new Date(String(ev?.date || "").replace(/\(.*?\)/, "").trim());
  if (isNaN(day)) return null;
  const end = clockToMin(String(ev?.time || "").split(/\s*(?:-|–|—|to)\s*/i)[1]);
  if (end === null) return null;
  day.setHours(0, 0, 0, 0);
  return day.getTime() + end * 60000;
};

const fmtHMS = (ms) => {
  const t = Math.max(0, Math.floor(ms / 1000));
  const p = (n) => String(n).padStart(2, "0");
  return `${p(Math.floor(t / 3600))}:${p(Math.floor((t % 3600) / 60))}:${p(t % 60)}`;
};

const fmtClock = (ms) =>
  ms ? new Date(ms).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "—";

const fileSafe = (s) => (s || "File").replace(/[^a-zA-Z0-9]/g, "_");

/* ───────────────────────── small presentational pieces ───────────────────────── */

function Avatar({ person, size = 44 }) {
  const name = person.studentName || "V";
  return (
    <div className="adm-avatar" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {person.avatar ? <img src={person.avatar} alt={name} /> : name.charAt(0).toUpperCase()}
    </div>
  );
}

function Empty({ icon, title, text }) {
  return (
    <div className="adm-empty">
      <div className="adm-empty-icon">{icon}</div>
      <h4>{title}</h4>
      {text && <p>{text}</p>}
    </div>
  );
}

function CandidateCard({ c, selected, onToggle, onOpen }) {
  return (
    <article className={`adm-card ${selected ? "is-selected" : ""} ${c.recommended ? "is-ai" : ""}`}>
      <header className="adm-card-head">
        <Avatar person={c} size={38} />
        <div className="adm-card-id">
          <h4>{c.studentName}</h4>
          <p>{[c.college, c.department].filter(Boolean).join(", ")}</p>
        </div>
        <span className={`adm-match-badge ${c.recommended ? "ai" : "none"}`}>
          {c.recommended ? `AI match #${c.rank}` : "Not ranked"}
        </span>
      </header>

      <div className="adm-mini-stats adm-mini-stats-5">
        <div><b>{c.totalPoints || 0}</b><span>Points</span></div>
        <div><b>{c.completedEventsCount || 0}</b><span>Drives</span></div>
        <div><b>{c.totalHours || 0}</b><span>Hours</span></div>
        <div><b>{typeof c.similarityScore === "number" ? `${Math.round(c.similarityScore * 100)}%` : "—"}</b><span>Fit</span></div>
        <div><b>{c.distanceKm !== undefined && c.distanceKm !== null ? `${c.distanceKm} km` : "—"}</b><span>Away</span></div>
      </div>

      <div className="adm-chips">
        <span className={`adm-chip tier-${tierOf(c)}`}>
          {c.groupLabel || `${c.group || "Low"} repeat`}
        </span>
        <span className="adm-chip neutral">{isHostel(c) ? "Hosteller" : "Day scholar"}</span>
      </div>

      {c.aiRationale && (
        <p className="adm-card-rationale">{c.aiRationale}</p>
      )}

      <footer className="adm-card-actions">
        <button type="button" className="adm-btn ghost" onClick={() => onOpen(c)}>
          View profile
        </button>
        <button
          type="button"
          className={`adm-btn ${selected ? "success" : "dark"}`}
          onClick={() => onToggle(c.applicationId)}
        >
          {selected ? <Check size={14} /> : null}
          {selected ? "Selected" : "Select"}
        </button>
      </footer>
    </article>
  );
}

/* ───────────────────────── main page ───────────────────────── */

export default function AdminManageEventPage() {
  const { id: eventId } = useParams();
  const navigate = useNavigate();
  const { user, updateApplicationStatus } = useApp();
  const isAdmin =
    user?.role === "admin" && (user?.email || "").toLowerCase().trim() === "admin@maatram.org";
  const backPath = isAdmin ? "/admin/events" : "/dashboard";

  // core
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("selection"); // selection | selected | attendance | feedback | applications
  const [appSearch, setAppSearch] = useState("");
  const [appStatusFilter, setAppStatusFilter] = useState("All");
  const [updatingAppId, setUpdatingAppId] = useState(null);

  // toast
  const [toast, setToast] = useState(null);
  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  // buffer management (move volunteer to another existing event)
  const [allEventsList, setAllEventsList] = useState([]);
  const [moveModalVol, setMoveModalVol] = useState(null);
  const [moveTargetId, setMoveTargetId] = useState("");
  const [movingVol, setMovingVol] = useState(false);

  // alumni
  const [alumniList, setAlumniList] = useState([]);
  const [reassigning, setReassigning] = useState(false);

  // AI selection
  const [aiData, setAiData] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [needed, setNeeded] = useState(10);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [applying, setApplying] = useState(false);
  const [rejecting, setRejecting] = useState(false);

  // filters
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [groupFilter, setGroupFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("both");
  const [statusFilter, setStatusFilter] = useState("all");

  // volunteer modal (profile + pass)
  const [modalVolunteer, setModalVolunteer] = useState(null);

  // attendance
  const [qrTokenData, setQrTokenData] = useState(null);
  const [generatingQR, setGeneratingQR] = useState(false);
  const [attendance, setAttendance] = useState([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceSearch, setAttendanceSearch] = useState("");
  const [closing, setClosing] = useState(false);
  const [verifiedHours, setVerifiedHours] = useState(4);
  const [now, setNow] = useState(Date.now());
  const [localLocks, setLocalLocks] = useState({}); // { [recordId]: { at, reason } }

  // feedback
  const [feedbacks, setFeedbacks] = useState([]);
  const [feedbackStats, setFeedbackStats] = useState(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);

  /* ── data loading ── */

  const fetchEventData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await eventsAPI.getById(eventId);
      if (res && res.data) {
        const ev = res.data.data || res.data;
        setEvent(ev);
        setNeeded(Number(ev.volunteersNeeded || ev.requiredVolunteers || 10));
        setAttendance(ev.attendanceRecords || []);
      }
      if (isAdmin) {
        try {
          const [uRes, evRes] = await Promise.all([
            adminAPI.getUsers(),
            eventsAPI.getAll(),
          ]);
          if (uRes && uRes.data) {
            const list = uRes.data.data || uRes.data.users || uRes.data || [];
            setAlumniList(list.filter((u) => (u.role || "").toLowerCase() === "alumni"));
          }
          const evList = evRes?.data?.data || evRes?.data || [];
          if (Array.isArray(evList)) {
            setAllEventsList(
              evList.filter(
                (item) =>
                  String(item._id || item.id) !== String(eventId) &&
                  !item.isDeleted
              )
            );
          }
        } catch (_) { }
      }
    } catch (err) {
      setError(err.message || "Failed to load event data");
    } finally {
      setLoading(false);
    }
  };

  const fetchAI = async (override) => {
    try {
      setAiLoading(true);
      const res = await eventsAPI.getAIRecommendations(eventId, {
        volunteersNeeded: override || needed || 10,
      });
      if (res && res.data) {
        const data = res.data.data || res.data;
        setAiData(data);
        const pre = new Set();
        (data.recommendations || []).forEach((c) => {
          if (c.recommended || c.status === "Approved") pre.add(c.applicationId);
        });
        setSelectedIds(pre);
      }
    } catch (err) {
      const msg = err.message || "Failed to generate AI recommendations";
      if (!isAdmin && msg.toLowerCase().includes("access denied")) {
        setError("Access denied: You can only manage events assigned to you as an Alumni Supervisor.");
      } else {
        showToast(msg, "error");
      }
    } finally {
      setAiLoading(false);
    }
  };

  const fetchAttendance = async () => {
    try {
      setAttendanceLoading(true);
      const res = await eventsAPI.getAttendance(eventId);
      if (res && res.data) setAttendance(res.data.data || res.data || []);
    } catch (err) {
      console.warn("Failed to fetch attendance:", err);
    } finally {
      setAttendanceLoading(false);
    }
  };

  const fetchFeedbacks = async () => {
    if (!eventId) return;
    try {
      setFeedbackLoading(true);
      const res = await eventsAPI.getFeedbacks(eventId);
      if (res && res.data) {
        const d = res.data.data || res.data;
        setFeedbacks(d.feedbacks || []);
        setFeedbackStats(d.stats || null);
      }
    } catch (_) {
      setFeedbacks([]);
    } finally {
      setFeedbackLoading(false);
    }
  };

  useEffect(() => {
    if (eventId) {
      fetchEventData();
      fetchAI();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  // live clock for session timers (only while the Attendance tab is open)
  useEffect(() => {
    if (activeTab !== "attendance") return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [activeTab]);

  // when the scheduled end time passes: lock open sessions and save verified attendance (once)
  const autoSavedRef = useRef(false);
  useEffect(() => {
    if (activeTab !== "attendance" || !event || autoSavedRef.current) return;
    const end = eventEndMs(event);
    if (!end || now < end) return;
    const open = attendance.filter((r) => r.status === "Present" && !(r.checkOutTime || r.lockedAt));
    if (open.length === 0) return;
    autoSavedRef.current = true;
    (async () => {
      try {
        await Promise.all(
          open.map((r) =>
            eventsAPI.lockSession?.(eventId, {
              applicationId: r.applicationId,
              userId: r.userId,
              lockedAt: new Date(end).toISOString(),
              auto: true,
            })
          )
        );
        await adminAPI.verifyAllApprovedAttendance(eventId);
        showToast("Meet ended: sessions auto-locked & attendance saved");
        fetchAttendance();
      } catch (_) { }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, activeTab, event, attendance]);

  /* ── alumni ── */

  const alumniLabel = (a) =>
    `${a.fullName} (${a.designation || a.role || "Alumni Leader"} @ ${a.organization || a.company || "Zoho"})`;

  const alumniOptions = useMemo(() => {
    const fromApi = alumniList.map(alumniLabel);
    const all = [...fromApi, ...DEFAULT_ALUMNI_MENTORS];
    if (event?.assignedAlumni) all.unshift(event.assignedAlumni);
    return [...new Set(all)];
  }, [alumniList, event?.assignedAlumni]);

  const handleReassignAlumni = async (newAlumni) => {
    if (!newAlumni || !isAdmin) return;
    try {
      setReassigning(true);
      const match = alumniList.find((a) => alumniLabel(a) === newAlumni || a.fullName === newAlumni);
      const nextList = match
        ? [
          {
            alumniId: match.id || match._id,
            name: match.fullName,
            email: match.email,
            role: match.designation || "Event Lead & Supervisor",
          },
        ]
        : event?.assignedAlumniList || [];

      setEvent((prev) => (prev ? { ...prev, assignedAlumni: newAlumni, assignedAlumniList: nextList } : prev));
      await eventsAPI.update(eventId, { assignedAlumni: newAlumni, assignedAlumniList: nextList });

      if (match) {
        try {
          await adminAPI.assignWork(match.id || match._id, {
            eventId,
            targetEvent: event.title,
            targetRole: "Event Lead & Supervisor",
            targetDate: event.date || new Date().toISOString().split("T")[0],
            targetDesc: `Lead and supervise on-ground student drive for "${event.title}".`,
          });
        } catch (_) { }
      }
      showToast(`Supervisor set to ${newAlumni}`);
    } catch (err) {
      showToast(err.message || "Failed to update alumni supervisor", "error");
    } finally {
      setReassigning(false);
    }
  };

  /* ── selection handlers ── */

  const toggleSelect = (appId) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(appId) ? next.delete(appId) : next.add(appId);
      return next;
    });

  const selectAllRecommended = () => {
    if (!aiData?.recommendations) return;
    const next = new Set(selectedIds);
    aiData.recommendations.forEach((c) => c.recommended && next.add(c.applicationId));
    setSelectedIds(next);
    showToast(`Selected all ${aiData.counts?.recommended || 0} AI recommended volunteers`);
  };

  const handleApply = async (sendEmail = true) => {
    if (selectedIds.size === 0) return showToast("Please select at least one volunteer.", "error");
    try {
      setApplying(true);
      const res = await eventsAPI.applyAISelection(eventId, {
        selectedApplicationIds: Array.from(selectedIds),
        sendEmail,
      });
      showToast(res.data?.message || `Approved ${selectedIds.size} volunteers!`);
      await fetchEventData();
      await fetchAI();
    } catch (err) {
      showToast(err.message || "Failed to apply selection", "error");
    } finally {
      setApplying(false);
    }
  };

  const handleApproveRejections = async () => {
    const unselectedList = (aiData?.recommendations || []).filter(
      (r) =>
        !selectedIds.has(r.applicationId) &&
        !["approved", "assigned", "completed", "rejected"].includes(String(r.status || "").toLowerCase())
    );
    if (unselectedList.length === 0) {
      return showToast("No unselected applicants remaining to reject.");
    }
    if (!window.confirm(`Manually send Brevo rejection emails to ${unselectedList.length} unselected volunteer(s) for "${event?.title}"?`)) {
      return;
    }
    try {
      setRejecting(true);
      const res = await eventsAPI.approveAndSendRejections(eventId, {
        excludeApplicationIds: Array.from(selectedIds),
      });
      showToast(res?.message || `Rejection emails sent via Brevo to ${unselectedList.length} unselected volunteer(s)!`);
      await fetchEventData();
      await fetchAI();
    } catch (err) {
      showToast(err.message || "Failed to send rejection emails", "error");
    } finally {
      setRejecting(false);
    }
  };

  /* ── QR / attendance handlers ── */

  const downloadQRCode = (elementId, filename = "checkin-qr.png") => {
    try {
      const svg = document.getElementById(elementId);
      if (!svg) return showToast("QR code not ready for download", "error");
      const svgData = new XMLSerializer().serializeToString(svg);
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      const img = new Image();
      img.onload = () => {
        canvas.width = img.width + 60;
        canvas.height = img.height + 60;
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 30, 30);
        const a = document.createElement("a");
        a.download = filename;
        a.href = canvas.toDataURL("image/png");
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        showToast("QR code downloaded!");
      };
      img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgData)));
    } catch (err) {
      showToast("Download failed: " + err.message, "error");
    }
  };

  const handleGenerateQR = async () => {
    try {
      setGeneratingQR(true);
      const res = await eventsAPI.generateQRToken(eventId, 24);
      if (res && res.data) {
        setQrTokenData(res.data.data || res.data);
        showToast("Check-in QR generated!");
      }
    } catch (err) {
      showToast(err.message || "Failed to generate QR Code", "error");
    } finally {
      setGeneratingQR(false);
    }
  };

  const handleInvalidateQR = async () => {
    try {
      await eventsAPI.invalidateQRToken(eventId);
      setQrTokenData(null);
      showToast("QR code invalidated.");
    } catch (err) {
      showToast(err.message || "Failed to invalidate QR Code", "error");
    }
  };

  const handleToggleAttendance = async (userId, applicationId, currentStatus) => {
    const next = currentStatus === "Present" ? "Absent" : "Present";
    try {
      await adminAPI.markVolunteerAttendance(eventId, userId, applicationId, next);
      showToast(`Marked ${next}`);
      fetchAttendance();
    } catch (err) {
      showToast(err.message || "Failed to update attendance", "error");
    }
  };

  const handleVerifyAll = async () => {
    try {
      await adminAPI.verifyAllApprovedAttendance(eventId);
      showToast("All approved volunteers verified!");
      fetchAttendance();
    } catch (err) {
      showToast(err.message || "Failed to verify attendance", "error");
    }
  };

  const handleCloseEvent = async () => {
    if (!window.confirm("Close attendance and distribute completion points to all verified volunteers?")) return;
    try {
      setClosing(true);
      // lock every active session as verified before closing
      await adminAPI.verifyAllApprovedAttendance(eventId).catch(() => { });
      const res = await eventsAPI.closeAttendance(eventId, {
        verifiedHours: Number(verifiedHours),
        pointsAwarded: event?.points || 50,
      });
      showToast(res.data?.message || "Attendance closed & certificates issued!");
      setEvent((prev) => (prev ? { ...prev, status: "Completed", eventStatus: "Completed" } : prev));
      // admin close → every active session is locked as verified
      setLocalLocks((prev) => {
        const next = { ...prev };
        attendance.forEach((r) => {
          const id = r.applicationId || r.userId || r.id;
          if (r.status === "Present" && !next[id]) next[id] = { at: Date.now(), reason: "Closed by admin" };
        });
        return next;
      });
      fetchEventData();
    } catch (err) {
      showToast(err.message || "Failed to close attendance", "error");
    } finally {
      setClosing(false);
    }
  };

  const handleLockSession = async (rec) => {
    const id = rec.applicationId || rec.userId || rec.id;
    const at = Date.now();
    setLocalLocks((prev) => ({ ...prev, [id]: { at, reason: "Manual lock" } }));
    try {
      // optional backend hook — safe to leave unimplemented
      await eventsAPI.lockSession?.(eventId, { applicationId: rec.applicationId, userId: rec.userId, lockedAt: new Date(at).toISOString() });
    } catch (_) { }
    showToast("Time locked & check-out recorded");
  };

  const sendConfirmEmails = async () => {
    try {
      await eventsAPI.confirmSelection(eventId);
      showToast("Confirmation emails sent to selected volunteers!");
    } catch (e) {
      showToast(e.message, "error");
    }
  };

  const sendReminder = async () => {
    try {
      await eventsAPI.sendReminder(eventId);
      showToast("Event reminders sent!");
    } catch (e) {
      showToast(e.message, "error");
    }
  };

  /* ── derived data ── */

  const allApps = useMemo(() => {
    const raw = aiData?.recommendations || [];
    const map = new Map();
    for (const c of raw) {
      const key = String(c.email || c.userId || c.studentName || c.applicationId).toLowerCase().trim();
      const prev = map.get(key);
      if (!prev || (prev.status !== "Approved" && c.status === "Approved")) {
        map.set(key, c);
      }
    }
    return Array.from(map.values()).map((c, idx) => ({ ...c, rank: idx + 1 }));
  }, [aiData]);
  const isChosen = (c) => c.status === "Approved" || selectedIds.has(c.applicationId);

  const matchesType = (c) =>
    typeFilter === "both" ? true : typeFilter === "hosteller" ? isHostel(c) : isDay(c);

  const filteredCandidates = useMemo(() => {
    return allApps.filter((c) => {
      if (groupFilter === "high" && c.group !== "High") return false;
      if (groupFilter === "medium" && c.group !== "Medium") return false;
      if (groupFilter === "low" && c.group !== "Low") return false;
      if (groupFilter === "recommended" && !c.recommended) return false;
      if (statusFilter === "pending" && !(c.status === "Pending" || c.status === "Applied")) return false;
      if (statusFilter === "selected" && !(c.status === "Approved" || selectedIds.has(c.applicationId))) return false;
      return matchesType(c);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allApps, groupFilter, typeFilter, statusFilter, selectedIds]);

  const approvedAll = useMemo(
    () => allApps.filter((c) => c.status === "Approved" || selectedIds.has(c.applicationId)),
    [allApps, selectedIds]
  );

  const approvedShown = useMemo(
    () => approvedAll.filter(matchesType),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [approvedAll, typeFilter]
  );

  const filteredAttendance = useMemo(() => {
    const q = attendanceSearch.trim().toLowerCase();
    if (!q) return attendance;
    return attendance.filter(
      (r) =>
        (r.fullName || r.userName || r.volunteerName || r.studentName || "").toLowerCase().includes(q) ||
        (r.maatramId || r.applicationId || "").toLowerCase().includes(q) ||
        (r.college || "").toLowerCase().includes(q)
    );
  }, [attendance, attendanceSearch]);

  const activeFilterCount =
    (groupFilter !== "all" ? 1 : 0) + (typeFilter !== "both" ? 1 : 0) + (statusFilter !== "all" ? 1 : 0);

  const clearFilters = () => {
    setGroupFilter("all");
    setTypeFilter("both");
    setStatusFilter("all");
  };

  const groupCount = (key) => {
    if (key === "all") return totalApps;
    return aiData?.counts?.[key] || 0;
  };

  /* ── early states ── */

  if (loading && !event) {
    return (
      <div className="adm-manage-page adm-center">
        <RefreshCw size={34} className="adm-spin gold" />
        <h3>Loading event…</h3>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="adm-manage-page adm-center">
        <AlertCircle size={44} className="red" />
        <h3>{error || "Event not found"}</h3>
        <button className="adm-btn ghost" onClick={() => navigate(backPath)}>
          <ArrowLeft size={15} /> {isAdmin ? "Back to events" : "Back to Alumni Dashboard"}
        </button>
      </div>
    );
  }

  const isCompleted = event.status === "Completed" || event.eventStatus === "Completed";
  const requiredCount = Number(event.volunteersNeeded || event.requiredVolunteers || 10);
  const totalApps = aiData?.totalApplicants || event.registeredVolunteers?.length || 0;
  const presentCount = attendance.filter((r) => r.status === "Present").length;
  const progressPct = Math.min(100, Math.round((approvedAll.length / Math.max(requiredCount, 1)) * 100));
  const points = event.points || 50;
  const endMs = eventEndMs(event);
  const plannedHours = Number(event.durationHours) || 4;

  // live / locked session for one attendance record
  const sessionOf = (rec) => {
    const id = rec.applicationId || rec.userId || rec.id;
    const start = parseWhen(rec.checkInAt || rec.checkedInAt || rec.checkInTime || rec.verifiedAt);
    if (rec.status !== "Present" || !start) return null;

    const local = localLocks[id];
    const saved = parseWhen(rec.checkOutTime || rec.lockedAt);
    let lockAt = local?.at || saved || (isCompleted ? endMs || now : null);
    let reason = local?.reason || (saved ? "Locked" : isCompleted ? "Event closed" : null);
    if (!lockAt && endMs && now >= endMs) {
      lockAt = endMs;
      reason = "Auto-locked";
    }
    const stop = Math.min(lockAt || now, endMs || Infinity);
    const elapsed = Math.max(0, stop - start);
    const hours = rec.verifiedHours && lockAt ? Number(rec.verifiedHours) : elapsed / 3600000;
    const pts = Math.round(points * Math.min(1, hours / plannedHours));
    return { start, elapsed, hours, pts, locked: Boolean(lockAt), reason };
  };

  const openMoveModal = (vol) => {
    setMoveModalVol(vol);
    const firstId = allEventsList[0]?._id || allEventsList[0]?.id || "";
    setMoveTargetId(firstId);
  };

  const handleConfirmMove = async (e) => {
    e.preventDefault();
    if (!moveModalVol || !moveTargetId) {
      return showToast("Please select a destination event.", "error");
    }
    const appId = moveModalVol.applicationId || moveModalVol._id || moveModalVol.id;
    try {
      setMovingVol(true);
      const res = await eventsAPI.moveVolunteerToEvent(eventId, {
        applicationId: appId,
        targetEventId: moveTargetId,
      });
      if (res?.success === false) throw new Error(res.message);
      showToast(res?.message || "Volunteer moved to target event!");
      setMoveModalVol(null);
      await Promise.all([fetchEventData(), fetchAI()]);
    } catch (err) {
      showToast(err.message || "Failed to move volunteer.", "error");
    } finally {
      setMovingVol(false);
    }
  };

  const handleReviewApp = async (appId, status, note) => {
    try {
      setUpdatingAppId(appId);
      await updateApplicationStatus(appId, status, note);
      showToast(`Application ${status.toLowerCase()}!`);
      await fetchAI();
    } catch (err) {
      showToast(err.message || "Failed to update application", "error");
    } finally {
      setUpdatingAppId(null);
    }
  };

  const TABS = [
    { key: "applications", label: "Applications", count: totalApps },
    { key: "selection", label: "AI selection", count: totalApps },
    { key: "selected", label: "Selected", count: approvedAll.length },
    {
      key: "attendance", label: "Attendance", count: presentCount,
      onOpen: fetchAttendance,
    },
    {
      key: "feedback", label: "Feedback", count: feedbacks.length || null,
      onOpen: fetchFeedbacks,
    },
  ];

  const avgRating =
    feedbackStats?.averageRating ||
    (feedbacks.length
      ? (feedbacks.reduce((s, f) => s + (Number(f.rating) || 5), 0) / feedbacks.length).toFixed(1)
      : "–");

  const filledBlocks = requiredCount > 0 ? Math.min(10, Math.round((approvedAll.length / requiredCount) * 10)) : 0;

  /* ───────────────────────── render ───────────────────────── */

  return (
    <div className="adm-manage-page">
      {/* Toast */}
      {toast && (
        <div className={`adm-toast ${toast.type}`}>
          {toast.type === "error" ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}
          {toast.msg}
        </div>
      )}

      {/* Top bar */}
      <div className="adm-topbar">
        <button className="adm-btn ghost" onClick={() => navigate(backPath)}>
          <ArrowLeft size={15} /> {isAdmin ? "Events" : "Alumni Dashboard"}
        </button>
        <button
          className="adm-btn ghost"
          onClick={() => {
            fetchEventData();
            fetchAI();
          }}
        >
          <RefreshCw size={14} className={aiLoading ? "adm-spin" : ""} /> Refresh
        </button>
      </div>

      {/* Yellow Ticket-Style Hero Banner */}
      <section className="adm-ticket-hero">
        <div className="adm-ticket-main">
          <h1>{event.title}</h1>
          <div className="adm-ticket-chips">
            <span className="adm-dark-pill"><Calendar size={13} /> {event.date || "Upcoming"}</span>
            <span className="adm-dark-pill"><Clock size={13} /> {event.time || event.slot || "09:00 AM - 01:00 PM"}</span>
            <span className="adm-dark-pill"><MapPin size={13} /> {event.venue || event.location || "Venue TBA"} ({event.mode || "Offline"})</span>
            <span className="adm-dark-pill"><Award size={13} /> {points} points</span>
          </div>

          <div className="adm-ticket-sup">
            <label htmlFor="adm-alumni-select">Alumni supervisor</label>
            {isAdmin ? (
              <select
                id="adm-alumni-select"
                value={event.assignedAlumni || ""}
                onChange={(e) => handleReassignAlumni(e.target.value)}
                disabled={reassigning}
              >
                <option value="" disabled>Select an alumni to assign…</option>
                {alumniOptions.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            ) : (
              <span className="adm-sup-readonly">{event.assignedAlumni || user?.fullName || "Assigned Supervisor"}</span>
            )}
            {reassigning && <RefreshCw size={15} className="adm-spin" />}
            {!reassigning && (event.assignedAlumni || !isAdmin) && (
              <span className="adm-assigned-pill">
                <Check size={12} /> {isAdmin ? "Assigned" : "Supervisor"}
              </span>
            )}
          </div>
        </div>

        <div className="adm-ticket-stub">
          <div className="adm-stub-seats">
            <strong>{approvedAll.length}</strong>
            <span>of {requiredCount} seats filled</span>
          </div>
          <div className="adm-seat-grid" aria-label={`${approvedAll.length} of ${requiredCount} seats filled`}>
            {Array.from({ length: 10 }).map((_, idx) => (
              <span key={idx} className={`adm-seat-box ${idx < filledBlocks ? "filled" : ""}`} />
            ))}
          </div>
          <div className="adm-stub-stats">
            <div><b>{totalApps}</b><span>applicants</span></div>
            <div><b>{aiData?.counts?.high || 0}</b><span>high-repeat</span></div>
            <div><b>{presentCount}</b><span>checked in</span></div>
            <div><b>{isCompleted ? "Completed" : "Active"}</b><span>event status</span></div>
          </div>
        </div>
      </section>

      {/* 2-Day Pre-Event Rejection Reminder & Brevo Dispatch Bar */}
      {(() => {
        const recs = aiData?.recommendations || [];
        const approvedCount = recs.filter((r) => ["approved", "assigned", "completed"].includes(String(r.status || "").toLowerCase())).length;
        const unapprovedCount = recs.filter((r) => !["approved", "assigned", "completed", "rejected"].includes(String(r.status || "").toLowerCase())).length;
        if (approvedCount === 0 || unapprovedCount === 0 || event.rejectionEmailsApprovedSent) return null;
        const evDay = new Date(String(event?.date || "").replace(/\(.*?\)/g, "").trim());
        const daysLeft = !isNaN(evDay) ? Math.round((new Date(evDay.getFullYear(), evDay.getMonth(), evDay.getDate()) - new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())) / 86400000) : null;
        const isUrgent = daysLeft !== null && daysLeft >= 0 && daysLeft <= 2;
        return (
          <div className="adm-rejection-bar">
            <div className="adm-rejection-text">
              <strong>
                {isUrgent ? `${daysLeft} days left. ` : ""}
                {unapprovedCount} applicants are still waiting.
              </strong>{" "}
              {approvedCount} are approved. Send rejection emails when your team is final.
            </div>
            <button
              type="button"
              disabled={rejecting}
              onClick={handleApproveRejections}
              className="adm-btn-reject-outline"
            >
              {rejecting ? "Sending..." : `Approve & send rejection emails (${unapprovedCount})`}
            </button>
          </div>
        );
      })()}

      {/* Minimal Underline Tabs */}
      <nav className="adm-tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={`adm-tab ${activeTab === t.key ? "active" : ""}`}
            onClick={() => {
              setActiveTab(t.key);
              t.onOpen && t.onOpen();
            }}
          >
            {t.label}
            {t.count !== null && t.count !== undefined && <em>{t.count}</em>}
          </button>
        ))}
      </nav>

      {/* ═════════ TAB: APPLICATIONS (PER-EVENT) ═════════ */}
      {activeTab === "applications" && (() => {
        const q = appSearch.trim().toLowerCase();
        const list = allApps.filter((c) => {
          const st = String(c.status || "Pending");
          if (appStatusFilter !== "All" && st.toLowerCase() !== appStatusFilter.toLowerCase()) return false;
          if (!q) return true;
          return (
            String(c.studentName || c.name || "").toLowerCase().includes(q) ||
            String(c.email || "").toLowerCase().includes(q) ||
            String(c.college || "").toLowerCase().includes(q) ||
            String(c.maatramId || c.referenceId || "").toLowerCase().includes(q)
          );
        });
        const pendingCnt = allApps.filter((c) => String(c.status || "Pending").toLowerCase() === "pending").length;
        const statusCounts = {
          All: allApps.length,
          Pending: pendingCnt,
          Approved: allApps.filter((c) => String(c.status || "").toLowerCase() === "approved").length,
          Completed: allApps.filter((c) => String(c.status || "").toLowerCase() === "completed").length,
          Rejected: allApps.filter((c) => String(c.status || "").toLowerCase() === "rejected").length,
        };
        return (
          <section style={{ marginTop: 14 }}>
            <div className="adm-apps-toolbar">
              <div className="adm-apps-search">
                <Search size={15} className="adm-apps-search-ico" />
                <input
                  type="text"
                  value={appSearch}
                  onChange={(e) => setAppSearch(e.target.value)}
                  placeholder="Search by name, email or college"
                />
              </div>
              <div className="adm-apps-pills">
                {["All", "Pending", "Approved", "Completed", "Rejected"].map((st) => {
                  const active = appStatusFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setAppStatusFilter(st)}
                      className={`adm-filter-pill ${active ? "on" : ""}`}
                    >
                      {st} {statusCounts[st]}
                    </button>
                  );
                })}
              </div>
            </div>

            {list.length === 0 ? (
              <div className="adm-empty-box">
                <Users size={36} style={{ marginBottom: 8, opacity: 0.45 }} />
                <h4>No applications found</h4>
                <p>Students who register for this event will appear here.</p>
              </div>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Ref ID</th>
                      <th>Student</th>
                      <th>Department and year</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((c) => {
                      const st = String(c.status || "Pending");
                      const stLow = st.toLowerCase();
                      const appId = c.applicationId || c._id || c.id;
                      const isBusy = updatingAppId === appId;
                      return (
                        <tr key={appId}>
                          <td className="adm-ref-id">
                            {c.maatramId || c.referenceId || String(appId || "").slice(-6).toUpperCase()}
                          </td>
                          <td>
                            <div className="adm-person">
                              <Avatar person={{ studentName: c.studentName || c.name || "Volunteer", profileImage: c.profileImage }} size={34} />
                              <div>
                                <b>{c.studentName || c.name || "Volunteer"}</b>
                                <small>{[c.college, c.email].filter(Boolean).join(", ") || "—"}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="adm-dept-cell">
                              <b>{c.department || "—"}</b>
                              {c.year && <small>{c.year}</small>}
                            </div>
                          </td>
                          <td>
                            <span className={`adm-status-pill ${stLow === "approved" || stLow === "completed" ? "ok" : stLow === "rejected" ? "bad" : "wait"}`}>
                              {stLow === "approved" || stLow === "completed" ? <Check size={12} /> : stLow === "rejected" ? <X size={12} /> : <Clock size={12} />}
                              {st}
                            </span>
                          </td>
                          <td>
                            <div className="adm-row-actions">
                              {stLow !== "approved" && stLow !== "completed" && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleReviewApp(appId, "Approved", "Application approved by event coordinator.")}
                                  className="adm-act-approve"
                                >
                                  {isBusy ? "Saving..." : "Approve"}
                                </button>
                              )}
                              {stLow !== "rejected" && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleReviewApp(appId, "Rejected", "Application declined due to slot capacity.")}
                                  className="adm-act-reject"
                                >
                                  Reject
                                </button>
                              )}
                              {isAdmin && (
                                <button
                                  type="button"
                                  disabled={isBusy || allEventsList.length === 0}
                                  onClick={() => openMoveModal(c)}
                                  title={allEventsList.length === 0 ? "No other events available" : "Move student to another existing event"}
                                  className="adm-act-move"
                                >
                                  <ArrowRightLeft size={13} /> Move to event
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })()}

      {/* ═════════ TAB: AI SELECTION ═════════ */}
      {activeTab === "selection" && (
        <>
          <div className="adm-toolbar">
            <div>
              <h3>AI recommended volunteers</h3>
              <p className="adm-toolbar-sub">{filteredCandidates.length} shown, best match first</p>
            </div>

            <div className="adm-toolbar-actions">
              <label className="adm-needed">
                Needed
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={needed}
                  onChange={(e) => setNeeded(Number(e.target.value))}
                />
              </label>
              <button className="adm-btn ghost" onClick={() => fetchAI(needed)} disabled={aiLoading}>
                <RefreshCw size={14} className={aiLoading ? "adm-spin" : ""} /> Re-run AI
              </button>
              <button className="adm-btn ghost" onClick={selectAllRecommended}>
                <Star size={14} className="gold" /> Select recommended ({aiData?.counts?.recommended || 0})
              </button>
            </div>
          </div>

          {/* Clean Always-Visible Filter Matrix Card */}
          <div className="adm-filter-card">
            <div className="adm-filter-row">
              <span className="adm-filter-lbl">Group</span>
              <div className="adm-seg">
                {GROUP_OPTIONS.map((g) => (
                  <button
                    key={g.key}
                    className={groupFilter === g.key ? "on" : ""}
                    onClick={() => setGroupFilter(g.key)}
                  >
                    {g.label} {groupCount(g.key)}
                  </button>
                ))}
              </div>
            </div>

            <div className="adm-filter-row">
              <span className="adm-filter-lbl">Student type</span>
              <div className="adm-seg">
                {TYPE_OPTIONS.map((t) => (
                  <button
                    key={t.key}
                    className={typeFilter === t.key ? "on" : ""}
                    onClick={() => setTypeFilter(t.key)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="adm-filter-row">
              <span className="adm-filter-lbl">Status</span>
              <div className="adm-seg">
                {STATUS_OPTIONS.map((s) => (
                  <button
                    key={s.key}
                    className={statusFilter === s.key ? "on" : ""}
                    onClick={() => setStatusFilter(s.key)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Candidate grid */}
          {aiLoading ? (
            <div className="adm-center small">
              <RefreshCw size={30} className="adm-spin gold" />
              <p>Running AI volunteer selection…</p>
            </div>
          ) : filteredCandidates.length === 0 ? (
            <Empty icon={<Users size={26} />} title="No candidates match these filters" text="Try resetting the filters." />
          ) : (
            <div className="adm-grid">
              {filteredCandidates.map((c) => (
                <CandidateCard
                  key={c.applicationId}
                  c={c}
                  selected={selectedIds.has(c.applicationId)}
                  onToggle={toggleSelect}
                  onOpen={setModalVolunteer}
                />
              ))}
            </div>
          )}

          {/* Sticky approve bar */}
          {selectedIds.size > 0 && (
            <div className="adm-sticky">
              <div className="adm-sticky-info">
                <b>{selectedIds.size}</b> selected
                <span>· event needs {requiredCount}</span>
              </div>
              <div className="adm-sticky-actions">
                <button className="adm-btn ghost" onClick={() => setSelectedIds(new Set())}>Clear</button>
                <button className="adm-btn ghost" onClick={() => handleApply(false)} disabled={applying}>
                  Approve only
                </button>
                <button className="adm-btn gold" onClick={() => handleApply(true)} disabled={applying}>
                  <CheckCircle2 size={15} /> {applying ? "Approving…" : "Approve & email"}
                </button>
                <button
                  type="button"
                  className="adm-btn ghost"
                  style={{ color: "#FCA5A5", borderColor: "rgba(252,165,165,0.4)" }}
                  onClick={handleApproveRejections}
                  disabled={rejecting}
                >
                  <Mail size={15} /> {rejecting ? "Rejecting…" : "Reject unselected & email"}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* ═════════ TAB: SELECTED ═════════ */}
      {activeTab === "selected" && (
        <>
          <div className="adm-toolbar">
            <div>
              <h3>Selected volunteers ({approvedShown.length})</h3>
            </div>
            <div className="adm-toolbar-actions">
              <div className="adm-seg compact">
                {TYPE_OPTIONS.map((t) => (
                  <button key={t.key} className={typeFilter === t.key ? "on" : ""} onClick={() => setTypeFilter(t.key)}>
                    {t.icon} {t.label}
                  </button>
                ))}
              </div>
              <button className="adm-btn ghost" onClick={sendConfirmEmails}>
                <Mail size={14} /> Confirmation emails
              </button>
              <button className="adm-btn gold" onClick={sendReminder}>
                <Send size={14} /> Send reminder
              </button>
            </div>
          </div>

          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Volunteer</th>
                  <th>Contact</th>
                  <th>College</th>
                  <th>Experience</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {approvedShown.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="adm-td-empty">
                      Nobody selected yet. Pick volunteers in the AI Selection tab.
                    </td>
                  </tr>
                ) : (
                  approvedShown.map((v) => (
                    <tr key={v.applicationId}>
                      <td>
                        <div className="adm-person">
                          <Avatar person={v} size={36} />
                          <div>
                            <b>{v.studentName}</b>
                            <small>{v.maatramId}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span>{v.studentEmail || "—"}</span>
                        <small>{v.studentPhone || "—"}</small>
                      </td>
                      <td>
                        <b>{v.college}</b>
                        <small>{v.department} · {isHostel(v) ? "Hosteller" : "Day Scholar"}</small>
                      </td>
                      <td>
                        <span className="adm-exp-pill">
                          {tierOf(v) === "high" ? "High" : tierOf(v) === "mid" ? "Medium" : "First-time"}
                        </span>
                        <small>{v.totalPoints || 0} points, {v.completedEventsCount || 0} drives</small>
                      </td>
                      <td className="adm-td-right">
                        <div className="adm-row-actions">
                          {isAdmin && (
                            <button
                              type="button"
                              className="adm-act-move"
                              disabled={allEventsList.length === 0}
                              onClick={() => openMoveModal(v)}
                              title="Buffer Management: Move to another existing event"
                            >
                              <ArrowRightLeft size={13} /> Move to event
                            </button>
                          )}
                          <button className="adm-act-move" onClick={() => setModalVolunteer(v)}>
                            Profile & pass
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ═════════ TAB: ATTENDANCE ═════════ */}
      {activeTab === "attendance" && (
        <div className="adm-attendance">
          {/* QR card */}
          <aside className="adm-qr-card">
            <h3>Check-in QR</h3>
            <p>Scans open 10 minutes before start</p>

            <div className="adm-qr-frame">
              {qrTokenData ? (
                <QRCodeSVG
                  id="event-main-qr-svg"
                  value={JSON.stringify({
                    eventId,
                    token: qrTokenData.qrToken || qrTokenData.token,
                    passCode: qrTokenData.checkInCode || event.checkInCode || "MF-PASS",
                    title: event.title,
                  })}
                  size={180}
                  level="H"
                  includeMargin
                />
              ) : (
                <div className="adm-qr-empty">
                  <QrCode size={44} />
                  <span>No active QR</span>
                </div>
              )}
            </div>

            {qrTokenData && (
              <div className="adm-qr-code-center">
                <small>Check-in code</small>
                <strong>{qrTokenData.checkInCode || event.checkInCode || "MF-CHECKIN"}</strong>
                <div className="adm-live">● Live, valid for 24 hours</div>
              </div>
            )}

            <div className="adm-qr-actions-grid">
              {qrTokenData && (
                <>
                  <button
                    className="adm-btn ghost small"
                    onClick={() => {
                      navigator.clipboard.writeText(qrTokenData.checkInCode || event.checkInCode || "MF-CHECKIN");
                      showToast("Code copied!");
                    }}
                  >
                    Copy code
                  </button>
                  <button
                    className="adm-btn ghost small"
                    onClick={() => downloadQRCode("event-main-qr-svg", `${fileSafe(event.title)}_CheckIn_QR.png`)}
                  >
                    Download PNG
                  </button>
                </>
              )}
              <button className="adm-btn gold small" onClick={handleGenerateQR} disabled={generatingQR}>
                {qrTokenData ? "Regenerate" : "Generate QR"}
              </button>
              {qrTokenData && (
                <button className="adm-btn-invalidate" onClick={handleInvalidateQR}>
                  Invalidate
                </button>
              )}
            </div>
          </aside>

          {/* Roster + close event */}
          <div className="adm-attendance-main">
            <div className="adm-toolbar tight">
              <div>
                <h3>Live attendance ({presentCount} checked in)</h3>
                <p>Meet ends {fmtClock(endMs)} · timers auto-lock at end time.</p>
              </div>
              <div className="adm-toolbar-actions">
                <button className="adm-btn ghost" onClick={handleVerifyAll}>
                  <ShieldCheck size={14} /> Verify all
                </button>
              </div>
            </div>

            <div className="adm-search">
              <Search size={15} />
              <input
                type="text"
                placeholder="Search by name, ID or college…"
                value={attendanceSearch}
                onChange={(e) => setAttendanceSearch(e.target.value)}
              />
            </div>

            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Volunteer</th>
                    <th>Status</th>
                    <th>Check-in</th>
                    <th>Session timer</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAttendance.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="adm-td-empty">
                        {attendanceLoading ? "Loading roster…" : "No attendance recorded yet."}
                      </td>
                    </tr>
                  ) : (
                    filteredAttendance.map((rec) => {
                      const present = rec.status === "Present";
                      const ses = sessionOf(rec);
                      return (
                        <tr key={rec.applicationId || rec.userId || rec.id}>
                          <td>
                            <div className="adm-person">
                              <Avatar person={{ studentName: rec.fullName || rec.volunteerName || rec.userName || rec.studentName || "Volunteer", profileImage: rec.profileImage }} size={34} />
                              <div>
                                <b>{rec.fullName || rec.volunteerName || rec.userName || rec.studentName || "Volunteer"}</b>
                                <small>{rec.maatramId || rec.regNumber || "MAA-VOL"}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className={`adm-status-pill ${present ? "ok" : "bad"}`}>
                              {present ? <Check size={12} /> : <X size={12} />}
                              {present ? "Present" : "Absent"}
                            </span>
                          </td>
                          <td>
                            <span>
                              {(() => {
                                const t = parseWhen(rec.checkInAt || rec.checkedInAt || rec.checkInTime || rec.verifiedAt);
                                return t ? fmtClock(t) : rec.checkInTime || "—";
                              })()}
                            </span>
                            <small>{present ? (rec.method || "QR code") : "—"}</small>
                          </td>
                          <td>
                            {ses ? (
                              <div className="adm-session">
                                <span className={`adm-timer ${ses.locked ? "locked" : "live"}`}>
                                  {ses.locked ? "🔒" : <i className="adm-dot" />} {fmtHMS(ses.elapsed)}
                                </span>
                                <small>
                                  {ses.locked ? (ses.reason || "Locked manually") : `${Math.round(ses.hours)} h, about ${ses.pts} points`}
                                </small>
                              </div>
                            ) : (
                              <span className="adm-muted">—</span>
                            )}
                          </td>
                          <td className="adm-td-right">
                            <div className="adm-row-actions">
                              {ses && !ses.locked && (
                                <button
                                  className="adm-btn dark small"
                                  onClick={() => handleLockSession(rec)}
                                  title="Lock Time Manually & Finish Check-Out"
                                >
                                  Lock & check out
                                </button>
                              )}
                              <button
                                className="adm-act-move"
                                onClick={() => handleToggleAttendance(rec.userId, rec.applicationId, rec.status)}
                              >
                                {present ? "Mark absent" : "Mark present"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Close event (replaces the old Points tab) */}
            <div className="adm-close-card">
              <div className="adm-close-text">
                <h4><Award size={17} /> Finish event</h4>
                <p>
                  Adds verified hours, awards <b>{points} points</b> per volunteer, and issues certificates.
                </p>
              </div>
              <label className="adm-needed">
                Hours
                <input
                  type="number"
                  min="1"
                  max="24"
                  value={verifiedHours}
                  onChange={(e) => setVerifiedHours(Number(e.target.value))}
                />
              </label>
              <button className="adm-btn success" onClick={handleCloseEvent} disabled={closing || isCompleted}>
                <Award size={15} /> {isCompleted ? "Event completed" : closing ? "Finishing…" : "Close & award points"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═════════ TAB: FEEDBACK ═════════ */}
      {activeTab === "feedback" && (
        <>
          <div className="adm-toolbar">
            <div>
              <h3>Volunteer feedback</h3>
              <p>Ratings submitted by volunteers to unlock their certificates.</p>
            </div>
            <div className="adm-toolbar-actions">
              {feedbacks.length > 0 && (
                <button
                  className="adm-btn ghost"
                  onClick={() => {
                    const rows = feedbacks.map((f) => ({
                      Name: f.studentName || "Volunteer",
                      College: f.college || "",
                      Department: f.department || "",
                      OverallRating: f.rating || 5,
                      LeadershipRating: f.coordinatorRating || 5,
                      OrganizationRating: f.organizationRating || 5,
                      Recommend: f.recommendRating || "Definitely",
                      Takeaways: f.takeaways || "",
                      Comment: f.comment || "",
                    }));
                    const header = Object.keys(rows[0]).join(",");
                    const body = rows.map((r) =>
                      Object.values(r).map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")
                    );
                    const blob = new Blob([[header, ...body].join("\n")], { type: "text/csv" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `${fileSafe(event.title)}_Feedback.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                    showToast("Feedback exported to CSV!");
                  }}
                >
                  <Download size={14} /> Export CSV
                </button>
              )}
              <button className="adm-btn ghost" onClick={fetchFeedbacks} disabled={feedbackLoading}>
                <RefreshCw size={14} className={feedbackLoading ? "adm-spin" : ""} /> Refresh
              </button>
            </div>
          </div>

          <div className="adm-fb-kpis">
            <div className="adm-fb-kpi">
              <b>{avgRating} / 5</b>
              <span>Overall</span>
            </div>
            <div className="adm-fb-kpi">
              <b>{feedbackStats?.averageCoordinatorRating || "–"} / 5</b>
              <span>Leadership</span>
            </div>
            <div className="adm-fb-kpi">
              <b>{feedbackStats?.averageOrganizationRating || "–"} / 5</b>
              <span>Venue and organisation</span>
            </div>
            <div className="adm-fb-kpi">
              <b>{feedbackStats?.recommendRate ?? "–"}{feedbackStats?.recommendRate !== undefined && "%"}</b>
              <span>Would volunteer again</span>
            </div>
          </div>

          {feedbackLoading ? (
            <div className="adm-center small"><RefreshCw size={28} className="adm-spin gold" /><p>Loading feedback…</p></div>
          ) : feedbacks.length === 0 ? (
            <Empty icon="⭐" title="No reviews yet" text="Reviews appear here once volunteers submit feedback after the event." />
          ) : (
            <div className="adm-feedback-list">
              {feedbacks.map((fb, idx) => {
                const rating = Number(fb.rating) || 5;
                return (
                  <article key={idx} className="adm-feedback">
                    <header>
                      <Avatar person={fb} size={42} />
                      <div className="adm-feedback-id">
                        <h4>{fb.studentName || "Volunteer"}</h4>
                        <p>{fb.college || "—"} • {fb.department || "General"}</p>
                      </div>
                      <div className="adm-stars">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} size={15} color={i < rating ? "#EAB308" : "#CBD5E1"} fill={i < rating ? "#EAB308" : "none"} />
                        ))}
                        <b>{rating}/5</b>
                      </div>
                    </header>
                    <div className="adm-chips">
                      <span className="adm-chip neutral">Leadership {fb.coordinatorRating || 5}/5</span>
                      <span className="adm-chip neutral">Venue {fb.organizationRating || 5}/5</span>
                      {fb.recommendRating && <span className="adm-chip tier-high">👍 {fb.recommendRating}</span>}
                      <span className="adm-muted push">
                        {fb.submittedAt
                          ? new Date(fb.submittedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
                          : "Recent"}
                      </span>
                    </div>
                    {fb.takeaways && <p className="adm-quote blue"><b>Takeaways</b>{fb.takeaways}</p>}
                    {fb.comment && <p className="adm-quote">“{fb.comment}”</p>}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ═════════ MODAL: PROFILE + PASS ═════════ */}
      {modalVolunteer && (() => {
        const v = modalVolunteer;
        const chosen = selectedIds.has(v.applicationId);
        const history = v.past_volunteering_details?.events_breakdown || [];
        return (
          <div className="adm-modal-backdrop" onClick={() => setModalVolunteer(null)}>
            <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
              <header className="adm-modal-head adm-modal-head-yellow">
                <Avatar person={v} size={42} />
                <div className="adm-modal-title">
                  <h3>{v.studentName}</h3>
                  <p>{[v.maatramId, v.college].filter(Boolean).join(", ")}</p>
                </div>
                <button className="adm-icon-btn" onClick={() => setModalVolunteer(null)} aria-label="Close">
                  <X size={20} />
                </button>
              </header>

              <div className="adm-modal-body">
                <div className="adm-info-grid">
                  <div><small>Email</small><b>{v.studentEmail || "—"}</b></div>
                  <div><small>Phone</small><b>{v.studentPhone || "—"}</b></div>
                  <div><small>Department</small><b>{v.department || "General"}</b></div>
                  <div><small>Year</small><b>{v.academicYear || "Final Year"}</b></div>
                </div>

                <div className="adm-panel">
                  <div className="adm-panel-row">
                    <b>Repeat tier</b>
                    <span className={`adm-chip tier-${tierOf(v)}`}>{v.groupLabel || `${v.group || "Low"} repeat`}</span>
                  </div>
                  <p>
                    Volunteered <b>{v.repeatCount || 0} time(s)</b> for this event.
                    {v.locationProximity?.text && <span className="adm-loc"> 📍 {v.locationProximity.text}</span>}
                  </p>
                </div>

                <h4 className="adm-sub">Past volunteering ({history.length})</h4>
                <div className="adm-history">
                  <table>
                    <thead>
                      <tr><th>Event</th><th>Hours</th><th>Points</th><th>Date</th></tr>
                    </thead>
                    <tbody>
                      {history.length ? (
                        history.map((ev, i) => (
                          <tr key={i}>
                            <td><b>{ev.event_name}</b></td>
                            <td>{ev.hours}h</td>
                            <td>{ev.points} pts</td>
                            <td className="adm-muted">{ev.date || "Past"}</td>
                          </tr>
                        ))
                      ) : (
                        <tr><td colSpan="4" className="adm-td-empty">No prior completed events.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {v.aiRationale && (
                  <p className="adm-why big">
                    <Sparkles size={13} /> {v.aiRationale}
                  </p>
                )}

                <div className="adm-row full">
                  <button
                    className={`adm-btn ${chosen ? "ghost" : "gold"} grow`}
                    onClick={() => {
                      toggleSelect(v.applicationId);
                      setModalVolunteer(null);
                    }}
                  >
                    <Check size={15} /> {chosen ? "Remove from selection" : "Select this volunteer"}
                  </button>
                  <button className="adm-btn ghost" onClick={() => setModalVolunteer(null)}>Close</button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Buffer Management: Move Volunteer to Another Existing Event Modal */}
      {moveModalVol && (
        <div className="adm-modal-backdrop" onClick={() => !movingVol && setMoveModalVol(null)}>
          <div className="adm-modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <header className="adm-modal-head adm-modal-head-yellow">
              <div className="adm-modal-title">
                <h3>Move to another event</h3>
                <p>{moveModalVol.studentName || moveModalVol.name}, {moveModalVol.maatramId || "Volunteer"}</p>
              </div>
              <button className="adm-icon-btn" onClick={() => !movingVol && setMoveModalVol(null)} aria-label="Close">
                <X size={20} />
              </button>
            </header>

            <form className="adm-modal-body" onSubmit={handleConfirmMove}>
              <div className="adm-move-current">
                <small>Current event</small>
                <strong>{event?.title}</strong>
                <span>Status: {moveModalVol.status || "Pending"}{moveModalVol.college ? `. ${moveModalVol.college}` : ""}</span>
              </div>

              <label className="adm-move-label">
                Destination event
              </label>
              <select
                value={moveTargetId}
                onChange={(e) => setMoveTargetId(e.target.value)}
                required
                className="adm-move-select"
              >
                {allEventsList.length === 0 ? (
                  <option value="">No other events available</option>
                ) : (
                  allEventsList.map((ev) => (
                    <option key={ev._id || ev.id} value={ev._id || ev.id}>
                      {ev.title}, {ev.date || "Upcoming"}
                    </option>
                  ))
                )}
              </select>
              {moveTargetId && (() => {
                const chosenEv = allEventsList.find((ev) => String(ev._id || ev.id) === String(moveTargetId));
                if (!chosenEv) return null;
                return (
                  <p className="adm-move-slots">{chosenEv.slotsAvailable ?? chosenEv.volunteersNeeded ?? 0} open slots</p>
                );
              })()}

              <div className="adm-row full">
                <button type="button" className="adm-btn ghost" disabled={movingVol} onClick={() => setMoveModalVol(null)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="adm-btn gold grow"
                  disabled={movingVol || !moveTargetId}
                >
                  <ArrowRightLeft size={15} /> {movingVol ? "Moving..." : "Confirm move"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}