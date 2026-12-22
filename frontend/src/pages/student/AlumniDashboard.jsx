import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Star,
  Users,
  Zap,
  ChevronRight,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import { eventsAPI } from "../../api/eventsAPI";
import "./StudentDashboard.css";

/* ─── Shared style tokens ─────────────────────────────────────────── */
const YELLOW_GRADIENT = "linear-gradient(135deg, #FFD529 0%, #FDC82D 55%, #F9B72B 100%)";
const BAR_GRADIENT = "linear-gradient(90deg, #FFD629, #F59E0B)";

const sectionCard = {
  position: "relative",
  overflow: "hidden",
  background: "linear-gradient(180deg, #FFFDF3 0%, #FFFFFF 40%)",
  borderRadius: 28,
  border: "1px solid #F3E3A3",
  boxShadow: "0 12px 40px rgba(249,183,43,0.22)",
  padding: "30px 34px 34px",
  marginBottom: 28,
};

const topBar = {
  position: "absolute",
  left: 0,
  top: 0,
  height: 6,
  width: "100%",
  background: BAR_GRADIENT,
};

const iconBox = {
  width: 48,
  height: 48,
  borderRadius: 14,
  background: "#0B0B0B",
  color: "#FFD629",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flex: "none",
};

const sectionTitle = {
  fontSize: "1.6rem",
  fontWeight: 900,
  color: "#0B0B0B",
  margin: 0,
  letterSpacing: "-0.3px",
};

const countPill = {
  background: "linear-gradient(135deg, #FFD629, #FBBF24)",
  color: "#3B2A00",
  fontSize: 13,
  fontWeight: 800,
  padding: "8px 16px",
  borderRadius: 20,
  boxShadow: "0 4px 12px rgba(249,183,43,0.4)",
};

/* ─── Opportunity card (Event Date / Venue / Availability / Register) ─ */
const tagStyle = {
  background: "#EEF2F7",
  color: "#334155",
  fontSize: 12.5,
  fontWeight: 700,
  padding: "6px 12px",
  borderRadius: 10,
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
};

const infoRow = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  fontSize: 14,
  color: "#64748B",
};

function DriveCard({ opp }) {
  const id = opp.id || opp._id;
  const needed = Number(opp.volunteersNeeded || opp.slots || 0);
  const registered = Number(opp.registeredCount ?? opp.applicantsCount ?? 0);
  const left = needed > 0 ? Math.max(needed - registered, 0) : null;
  const percent = needed > 0 ? Math.min(100, Math.max(0, (left / needed) * 100)) : 100;
  const lowSlots = left !== null && left <= 3;
  const availColor = lowSlots ? "#DC2626" : "#16A34A";
  const barColor = lowSlots ? "#EF4444" : "#22C55E";

  return (
    <div
      style={{
        background: "#fff",
        border: "1.5px solid #F5C518",
        borderRadius: 22,
        padding: 20,
        display: "flex",
        flexDirection: "column",
        gap: 14,
        boxShadow: "0 8px 24px rgba(249,183,43,0.25)",
      }}
    >
      <h3 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: "#0B0B0B" }}>{opp.title}</h3>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <span style={tagStyle}>{opp.category || "School Visits"}</span>
        <span style={tagStyle}>{opp.mode || "Offline"}</span>
        <span style={tagStyle}>
          <Zap size={13} /> +{opp.points ?? 50} pts
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={infoRow}>
          <Calendar size={16} color="#6366F1" />
          <span>
            Event Date: <strong style={{ color: "#0F172A" }}>{opp.date || "Upcoming"}</strong>
          </span>
        </div>
        <div style={infoRow}>
          <MapPin size={16} color="#EF4444" />
          <span>
            Venue: <strong style={{ color: "#0F172A" }}>{opp.location || "Tamil Nadu"}</strong>
          </span>
        </div>
        <div style={infoRow}>
          <Clock size={16} color="#F59E0B" />
          <span>
            Volunteering Credit:{" "}
            <strong style={{ color: "#0F172A" }}>{opp.credit ?? opp.hours ?? 4} hrs</strong>
          </span>
        </div>
      </div>

      <div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, marginBottom: 8 }}>
          <span style={{ color: "#64748B" }}>Availability</span>
          <strong style={{ color: availColor }}>{left !== null ? `${left} left` : "Open"}</strong>
        </div>
        <div style={{ height: 8, borderRadius: 8, background: "#E2E8F0", overflow: "hidden" }}>
          <div style={{ width: `${percent}%`, height: "100%", background: barColor, borderRadius: 8 }} />
        </div>
      </div>

      <div style={{ borderTop: "1px solid #EEF2F7", paddingTop: 14, display: "flex", gap: 10, marginTop: "auto" }}>
        <Link
          to={`/opportunities/${id}`}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            padding: "11px 18px",
            borderRadius: 12,
            border: "1.5px solid #1D4ED8",
            color: "#1D4ED8",
            background: "#fff",
            fontWeight: 700,
            fontSize: 14,
            textDecoration: "none",
          }}
        >
          <Eye size={16} /> Preview
        </Link>
        <Link
          to={`/opportunities/${id}`}
          style={{
            flex: 1,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            padding: "11px 18px",
            borderRadius: 12,
            background: YELLOW_GRADIENT,
            color: "#0B0B0B",
            fontWeight: 800,
            fontSize: 14.5,
            textDecoration: "none",
            boxShadow: "0 6px 16px rgba(249,183,43,0.4)",
          }}
        >
          Register <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}

export default function AlumniDashboard() {
  const { user, opportunities = [], showToast } = useApp();
  const [assignedWorks, setAssignedWorks] = useState([]);
  const [assignedEvents, setAssignedEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  // Fetch events assigned specifically to this Alumni Supervisor
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoadingEvents(true);
        const res = await eventsAPI.getMyAssigned();
        const list = res?.data?.data || res?.data || [];
        if (active && Array.isArray(list)) {
          setAssignedEvents(list);
        }
      } catch (_) {
        if (active) setAssignedEvents([]);
      } finally {
        if (active) setLoadingEvents(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user?.id, user?._id]);

  // Sync user's assigned works
  useEffect(() => {
    if (user) {
      const works =
        Array.isArray(user.assignedWorks) && user.assignedWorks.length > 0
          ? user.assignedWorks
          : user.assignedEvent && user.assignedEvent !== "Unassigned"
            ? [
              {
                id: "work_primary",
                eventTitle: user.assignedEvent,
                role: user.assignedRole || "Event Lead & Supervisor",
                date: user.assignedDate || "Upcoming",
                description:
                  user.workDescription ||
                  "Event supervision, student coordination, and on-ground impact mentorship.",
                status: "Assigned",
              },
            ]
            : [];
      setAssignedWorks(works);
    }
  }, [user]);

  const handleUpdateStatus = (workId, newStatus) => {
    setUpdatingId(workId);
    setAssignedWorks((prev) =>
      prev.map((w) => (w.id === workId ? { ...w, status: newStatus } : w))
    );
    showToast(`Work status updated to "${newStatus}"!`);
    setUpdatingId(null);
  };

  const totalPoints = Number(user?.points) || 0;
  const totalHours = Number(user?.totalHours) || 0;
  const menteesCount = Number(user?.eventsJoined) || 0;

  const kpis = [
    {
      label: "Supervised Events",
      value: assignedEvents.length > 0 ? assignedEvents.length : assignedWorks.length,
      Icon: Briefcase,
    },
    { label: "Volunteers Guided", value: `${menteesCount}+`, Icon: Users },
    { label: "Leadership Hours", value: `${totalHours} hrs`, Icon: Clock },
    { label: "Impact Points", value: totalPoints, Icon: Star },
  ];

  return (
    <div className="dashboard-container" style={{ paddingBottom: 60, background: "#fff" }}>
      {/* ─── HERO BANNER (yellow) ───────────────────────────────────── */}
      <div
        style={{
          background: YELLOW_GRADIENT,
          borderRadius: 28,
          padding: "28px 32px",
          color: "#151515",
          marginBottom: 28,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 20,
          }}
        >
          <div style={{ maxWidth: 600 }}>
            <h1 style={{ fontSize: "1.85rem", fontWeight: 800, margin: "0 0 16px 0", color: "#151515" }}>
              Welcome, {user?.fullName || "Alumni Leader"}! 👋
            </h1>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link
                to="/connect"
                style={{
                  background: "#151515",
                  color: "#FFD629",
                  fontWeight: 700,
                  fontSize: 13,
                  padding: "9px 18px",
                  borderRadius: 10,
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Users size={15} /> Maatram Connect Feed
              </Link>
              <Link
                to="/opportunities"
                style={{
                  background: "#fff",
                  color: "#151515",
                  fontWeight: 600,
                  fontSize: 13,
                  padding: "9px 18px",
                  borderRadius: 10,
                  textDecoration: "none",
                  border: "1px solid #E2C34A",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Compass size={15} /> Browse Open Drives
              </Link>
            </div>
          </div>

          {/* Alumni ID pill */}
          <div
            style={{
              background: "rgba(255,255,255,0.38)",
              border: "1px solid rgba(255,255,255,0.55)",
              borderRadius: 16,
              padding: "16px 20px",
              textAlign: "center",
              minWidth: 160,
            }}
          >
            <div style={{ fontSize: 11, color: "#3A3A3A", textTransform: "uppercase", fontWeight: 700, letterSpacing: 0.5 }}>
              Alumni ID
            </div>
            <div style={{ fontSize: 22, fontWeight: 900, color: "#151515", letterSpacing: 1, margin: "4px 0" }}>
              {user?.applicationId || "ALU001"}
            </div>
            <div style={{ fontSize: 12, color: "#14532D", fontWeight: 700 }}>● Verified &amp; Active</div>
          </div>
        </div>
      </div>

      {/* ─── KPI METRICS ROW ────────────────────────────────────────── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: 16,
          marginBottom: 28,
        }}
      >
        {kpis.map(({ label, value, Icon }, i) => {
          const first = i === 0;
          return (
            <div
              key={label}
              style={{
                position: "relative",
                overflow: "hidden",
                background: "#fff",
                borderRadius: 22,
                padding: "24px 24px 30px",
                minHeight: 132,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                border: first ? "1px solid #F5C518" : "1px solid #ECECEC",
                boxShadow: first
                  ? "0 8px 30px rgba(249,183,43,0.35)"
                  : "0 2px 8px rgba(0,0,0,0.04)",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 12.5,
                    fontWeight: 800,
                    color: "#4A4A4A",
                    textTransform: "uppercase",
                    letterSpacing: 0.6,
                    marginBottom: 2,
                  }}
                >
                  {label}
                </div>
                <div style={{ fontSize: 46, fontWeight: 900, color: "#0B0B0B", lineHeight: 1.1 }}>{value}</div>
              </div>
              <div
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 16,
                  background: first ? "#0B0B0B" : "#3A3B3F",
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon size={28} />
              </div>
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  bottom: 0,
                  height: 6,
                  width: first ? "100%" : 100,
                  background: BAR_GRADIENT,
                }}
              />
            </div>
          );
        })}
      </div>

      {/* ─── MY SUPERVISED EVENTS ───────────────────────────────────── */}
      <div style={sectionCard}>
        <div style={topBar} />
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 26,
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={iconBox}>
              <ShieldCheck size={26} />
            </div>
            <h2 style={sectionTitle}>My Supervised Events</h2>
          </div>
          <span style={countPill}>{assignedEvents.length} Assigned Event(s)</span>
        </div>

        {loadingEvents ? (
          <div style={{ textAlign: "center", padding: "32px 16px", color: "#64748B", fontSize: 14 }}>
            Loading your assigned events...
          </div>
        ) : assignedEvents.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "36px 20px",
              background: "#F8FAFC",
              borderRadius: 14,
              border: "1.5px dashed #CBD5E1",
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                background: "#E2E8F0",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#64748B",
                marginBottom: 12,
              }}
            >
              <ShieldCheck size={22} />
            </div>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: "#1E293B", margin: "0 0 6px" }}>
              No Events Assigned Yet
            </h3>
            <p style={{ fontSize: 13.5, color: "#64748B", maxWidth: 460, margin: "0 auto" }}>
              When the Admin assigns you as the Alumni Supervisor for a volunteering event, it will appear here with
              full management controls (selection, QR attendance, and feedback).
            </p>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 18 }}>
            {assignedEvents.map((ev) => {
              const evId = ev._id || ev.id;
              const isCompleted = ev.status === "Completed" || ev.eventStatus === "Completed";
              const needed = Number(ev.volunteersNeeded || 10);
              return (
                <div
                  key={evId}
                  style={{
                    background: "#fff",
                    border: "1.5px solid #F1E4B0",
                    borderRadius: 22,
                    padding: 22,
                    display: "flex",
                    flexDirection: "column",
                    gap: 14,
                    boxShadow: "0 8px 24px rgba(0,0,0,0.06)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <span
                      style={{
                        background: "#EFF6FF",
                        color: "#1D4ED8",
                        fontSize: 11,
                        fontWeight: 800,
                        padding: "4px 12px",
                        borderRadius: 20,
                        textTransform: "uppercase",
                        letterSpacing: 0.4,
                      }}
                    >
                      {ev.category || "Volunteering"}
                    </span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        background: isCompleted ? "#DCFCE7" : "#FEF3C7",
                        color: isCompleted ? "#15803D" : "#854D0E",
                        fontSize: 11.5,
                        fontWeight: 800,
                        padding: "4px 12px",
                        borderRadius: 20,
                      }}
                    >
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: "50%",
                          background: isCompleted ? "#16A34A" : "#F59E0B",
                          display: "inline-block",
                        }}
                      />
                      {isCompleted ? "Completed" : "Active Supervisor"}
                    </span>
                  </div>

                  <div>
                    <h3 style={{ fontSize: 20, fontWeight: 900, color: "#0B0B0B", margin: "0 0 8px" }}>{ev.title}</h3>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 16, fontSize: 13, color: "#475569" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                        <Calendar size={14} /> {ev.date || "Upcoming"}
                      </span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                        <MapPin size={14} /> {ev.location || "Chennai"}
                      </span>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, 1fr)",
                      background: "#FFFBEB",
                      borderRadius: 16,
                      padding: "14px 8px",
                      border: "1px solid #FBE9A6",
                      textAlign: "center",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 22, fontWeight: 900, color: "#0B0B0B" }}>{ev.applicantsCount ?? 0}</div>
                      <div style={{ fontSize: 11.5, color: "#64748B", fontWeight: 700 }}>Applicants</div>
                    </div>
                    <div style={{ borderLeft: "1px solid #F1E4B0", borderRight: "1px solid #F1E4B0" }}>
                      <div style={{ fontSize: 22, fontWeight: 900, color: "#004D99" }}>
                        {ev.selectedCount ?? 0}/{needed}
                      </div>
                      <div style={{ fontSize: 11.5, color: "#64748B", fontWeight: 700 }}>Selected</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 22, fontWeight: 900, color: "#16A34A" }}>{ev.checkedInCount ?? 0}</div>
                      <div style={{ fontSize: 11.5, color: "#64748B", fontWeight: 700 }}>Checked In</div>
                    </div>
                  </div>

                  <Link
                    to={`/alumni/events/${evId}/manage`}
                    style={{
                      marginTop: "auto",
                      background: "#0B0B0B",
                      color: "#FFD629",
                      fontWeight: 800,
                      fontSize: 14,
                      padding: "13px 16px",
                      borderRadius: 14,
                      textDecoration: "none",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      textAlign: "center",
                      boxShadow: "0 6px 16px rgba(0,0,0,0.2)",
                    }}
                  >
                    <ShieldCheck size={17} /> Manage Event (Selection, QR &amp; Feedback)
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ─── ASSIGNED WORKS & LEADERSHIP TASKS ──────────────────────── */}
      <div style={sectionCard}>
        <div style={topBar} />
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 26,
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={iconBox}>
              <Briefcase size={25} />
            </div>
            <h2 style={sectionTitle}>Assigned Works &amp; Leadership Tasks</h2>
          </div>
          <span style={countPill}>{assignedWorks.length} Active Work(s)</span>
        </div>

        {assignedWorks.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "40px 20px",
              background: "#F8FAFC",
              borderRadius: 14,
              border: "1.5px dashed #CBD5E1",
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                background: "#E2E8F0",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#64748B",
                marginBottom: 12,
              }}
            >
              <Briefcase size={22} />
            </div>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: "#1E293B", margin: "0 0 6px" }}>
              Ready for Leadership Assignments
            </h3>
            <p style={{ fontSize: 13.5, color: "#64748B", maxWidth: 440, margin: "0 auto 16px" }}>
              You are currently registered as an active Alumni Mentor. When the admin assigns you to supervise or lead
              an upcoming drive, it will immediately appear here!
            </p>
            <Link
              to="/opportunities"
              style={{
                background: "#004D99",
                color: "#fff",
                fontWeight: 700,
                fontSize: 13,
                padding: "8px 18px",
                borderRadius: 8,
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              Browse Open Opportunities <ChevronRight size={14} />
            </Link>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {assignedWorks.map((work) => {
              const status = work.status || "Assigned";
              const isCompleted = status === "Completed";
              const isInProgress = status === "In Progress";

              const matchedEv =
                assignedEvents.find(
                  (ev) =>
                    (work.eventId && String(ev._id || ev.id) === String(work.eventId)) ||
                    (ev.title || "").trim().toLowerCase() === (work.eventTitle || "").trim().toLowerCase()
                ) || null;
              const targetId = work.eventId || matchedEv?._id || matchedEv?.id;

              const btnBase = {
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 7,
                borderRadius: 12,
                padding: "11px 14px",
                fontSize: 13.5,
                fontWeight: 800,
                textDecoration: "none",
                cursor: "pointer",
              };

              return (
                <div
                  key={work.id}
                  style={{
                    position: "relative",
                    overflow: "hidden",
                    background: "#fff",
                    border: "1.5px solid #F1E4B0",
                    borderRadius: 22,
                    padding: "24px 26px 24px 30px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 24,
                    boxShadow: "0 8px 24px rgba(0,0,0,0.06)",
                  }}
                >
                  {/* yellow accent stripe */}
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: 8,
                      background: "linear-gradient(180deg, #FFD629, #F59E0B)",
                    }}
                  />

                  <div style={{ flex: 1, minWidth: 260 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                      <span
                        style={{
                          background: isCompleted ? "#DCFCE7" : isInProgress ? "#FEF9C3" : "#EFF6FF",
                          color: isCompleted ? "#15803D" : isInProgress ? "#854D0E" : "#1D4ED8",
                          fontSize: 11,
                          fontWeight: 800,
                          padding: "4px 12px",
                          borderRadius: 20,
                          textTransform: "uppercase",
                          letterSpacing: 0.4,
                        }}
                      >
                        {status}
                      </span>
                      <span style={{ fontSize: 13, color: "#64748B", display: "flex", alignItems: "center", gap: 5 }}>
                        <Calendar size={14} /> {work.date || "Upcoming Drive"}
                      </span>
                    </div>

                    <h3 style={{ fontSize: 21, fontWeight: 900, color: "#0B0B0B", margin: "0 0 6px" }}>
                      {work.eventTitle}
                    </h3>
                    <div style={{ fontSize: 14.5, fontWeight: 800, color: "#004D99", marginBottom: 10 }}>
                      Role: {work.role}
                    </div>
                    <div
                      style={{
                        background: "#FFFBEB",
                        border: "1px solid #FBE9A6",
                        borderRadius: 12,
                        padding: "10px 14px",
                        fontSize: 13.5,
                        color: "#475569",
                        lineHeight: 1.5,
                      }}
                    >
                      <strong style={{ color: "#0B0B0B" }}>Admin Instructions:</strong>{" "}
                      {work.description ||
                        "Coordinate on-ground logistics, lead student volunteers, and verify drive execution."}
                    </div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 10, width: 230 }}>
                    {status !== "In Progress" && !isCompleted && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(work.id, "In Progress")}
                        style={{
                          ...btnBase,
                          background: "#F59E0B",
                          color: "#fff",
                          border: "none",
                          boxShadow: "0 4px 12px rgba(245,158,11,0.4)",
                        }}
                      >
                        Start Task
                      </button>
                    )}

                    {!isCompleted && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(work.id, "Completed")}
                        style={{
                          ...btnBase,
                          background: "#16A34A",
                          color: "#fff",
                          border: "none",
                          boxShadow: "0 4px 12px rgba(22,163,74,0.35)",
                        }}
                      >
                        <CheckCircle2 size={16} /> Mark Completed
                      </button>
                    )}

                    <Link
                      to="/connect"
                      style={{
                        ...btnBase,
                        background: "#fff",
                        border: "1.5px solid #D6D3C4",
                        color: "#334155",
                      }}
                    >
                      <MessageSquare size={15} /> Coordinate Volunteers
                    </Link>

                    {targetId && (
                      <Link
                        to={`/alumni/events/${targetId}/manage`}
                        style={{
                          ...btnBase,
                          background: "#0B0B0B",
                          color: "#FFD629",
                          boxShadow: "0 6px 16px rgba(0,0,0,0.2)",
                        }}
                      >
                        <ShieldCheck size={16} /> Manage Event
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ─── VOLUNTEERING INITIATIVES OPEN FOR MENTORSHIP ───────────── */}
      <div
        style={{
          background: "#fff",
          borderRadius: 20,
          border: "1px solid #E2E8F0",
          padding: "24px 28px",
          boxShadow: "0 4px 16px rgba(0,0,0,0.03)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 20,
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <div>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 800, color: "#0F172A", margin: 0 }}>
              🌟 Volunteering Initiatives Open for Mentorship
            </h2>
            <p style={{ fontSize: "0.88rem", color: "#64748B", margin: "4px 0 0" }}>
              Join hands with undergraduate student volunteers in social impact drives across schools and rural
              centers.
            </p>
          </div>
          <Link
            to="/opportunities"
            style={{
              color: "#004D99",
              fontWeight: 700,
              fontSize: 13,
              textDecoration: "none",
              display: "flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            View All Drives <ChevronRight size={14} />
          </Link>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 16 }}>
          {opportunities.slice(0, 3).map((opp) => (
            <DriveCard key={opp.id || opp._id} opp={opp} />
          ))}
        </div>
      </div>
    </div>
  );
}