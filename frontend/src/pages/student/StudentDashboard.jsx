import React, { useState, useEffect, useMemo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Clock,
  Calendar,
  Award,
  ArrowRight,
  MapPin,
  CheckCircle2,
  Users,
  Compass,
  ShieldCheck,
  Zap,
  ChevronLeft,
  ChevronRight,
  FileCheck,
  BarChart2,
  ExternalLink,
  Trophy,
  Shield,
  Crown,
  Star,
  Coins,
  Share2,
  Copy,
  Check,
  History,
  Download,
  Eye,
  FileText,
  Filter,
  Search,
  Building2,
  X,
  Plus,
  QrCode,
  Medal,
  CalendarCheck,
  Hourglass,
  Sparkles,
  Image as ImageIcon,
} from "lucide-react";

import { useApp } from "../../context/AppContext";
import { api } from "../../api";
import { usersAPI } from "../../api/usersAPI";
import EventFeedbackModal from "../../components/common/EventFeedbackModal";
import StudentMeetingsPage from "./StudentMeetingsPage";
import "./StudentDashboard.css";

// 6 Tier System
const TIERS_CONFIG = [
  {
    tier: "Bronze",
    name: "Bronze Volunteer",
    minPoints: 50,
    targetPoints: 100,
    color: "#CD7F32",
    milestoneLabel: "100+ pts",
  },
  {
    tier: "Silver",
    name: "Silver Volunteer",
    minPoints: 100,
    targetPoints: 250,
    color: "#94A3B8",
    milestoneLabel: "250+ pts",
  },
  {
    tier: "Gold",
    name: "Gold Volunteer",
    minPoints: 250,
    targetPoints: 500,
    color: "#EAB308",
    milestoneLabel: "500+ pts",
  },
  {
    tier: "Diamond",
    name: "Diamond Volunteer",
    minPoints: 500,
    targetPoints: 1000,
    color: "#06B6D4",
    milestoneLabel: "1000+ pts",
  },
  {
    tier: "Platinum",
    name: "Platinum Volunteer",
    minPoints: 1000,
    targetPoints: 1500,
    color: "#6366F1",
    milestoneLabel: "1500+ pts",
  },
  {
    tier: "Green Gem",
    name: "Green Gem Volunteer",
    minPoints: 1500,
    targetPoints: 2000,
    color: "#10B981",
    milestoneLabel: "2000+ pts",
  },
];


// ─────────────────────────────────────────────────────────────────────────────
// Working student calendar: month navigation, event dots, day selection,
// day-detail list. Uses registered applications + open drives.
// ─────────────────────────────────────────────────────────────────────────────
const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const EVENT_KINDS = {
  completed: { label: "Completed", color: "#16A34A" },
  approved: { label: "Approved", color: "#2563EB" },
  pending: { label: "Pending review", color: "#F59E0B" },
  open: { label: "Open drive", color: "#8B5CF6" },
};

const parseEventDate = (value) => {
  if (!value) return null;
  let d;
  if (value instanceof Date) {
    d = value;
  } else {
    const str = String(value).trim();
    const iso = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (iso) d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    else if (dmy) d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    else d = new Date(str);
  }
  if (isNaN(d.getTime())) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

const dateKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

function DashboardCalendar({ events = [], applications = [], onSelectEvent }) {
  const today = new Date();
  const [viewDate, setViewDate] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState(null);

  // Map: day key -> list of events happening that day
  const eventsByDay = useMemo(() => {
    const map = {};
    const seen = new Set();

    const push = (item) => {
      const d = parseEventDate(item.date);
      if (!d) return;
      const k = dateKey(d);
      (map[k] = map[k] || []).push(item);
    };

    (applications || []).forEach((app) => {
      if (!app || app.status === "Cancelled" || app.status === "Rejected") return;
      const ev = app.opportunity || app.event || {};
      const id = app.opportunityId || app.eventId || ev._id || ev.id || null;
      const title = app.opportunityTitle || ev.title || "Community Drive";
      const done =
        app.status === "Completed" ||
        Boolean(app.pointsAwarded && app.pointsAwarded > 0) ||
        Boolean(app.certificateId) ||
        Boolean(app.completedAt);
      const kind = done ? "completed" : app.status === "Approved" ? "approved" : "pending";

      if (id) seen.add(String(id));
      seen.add(title.toLowerCase());
      push({ id, title, date: app.eventDate || ev.date, kind });
    });

    (events || []).forEach((opp) => {
      if (!opp) return;
      const id = opp.id || opp._id || null;
      const title = opp.title || "Volunteering Drive";
      if ((id && seen.has(String(id))) || seen.has(title.toLowerCase())) return;
      push({ id, title, date: opp.date, kind: "open" });
    });

    return map;
  }, [events, applications]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(new Date(year, month, day));

  const goMonth = (delta) => {
    setViewDate(new Date(year, month + delta, 1));
    setSelectedDate(null);
  };
  const goToday = () => {
    const t = new Date();
    setViewDate(new Date(t.getFullYear(), t.getMonth(), 1));
    setSelectedDate(null);
  };

  const selectedKey = selectedDate ? dateKey(selectedDate) : null;
  const selectedEvents = (selectedKey && eventsByDay[selectedKey]) || [];
  const todayKey = dateKey(today);

  const navBtn = {
    width: 34,
    height: 34,
    borderRadius: "50%",
    border: "1.5px solid #E2E8F0",
    background: "#FFFFFF",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#0F172A",
    fontSize: 16,
    fontWeight: 700,
    lineHeight: 1,
  };

  return (
    <div className="sd-calendar">
      {/* Month header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          marginBottom: 14,
          flexWrap: "wrap",
        }}
      >
        <strong style={{ fontSize: 17, fontWeight: 800, color: "#0F172A" }}>
          {viewDate.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
        </strong>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            type="button"
            onClick={goToday}
            style={{
              padding: "7px 14px",
              borderRadius: 10,
              border: "1.5px solid #FDCB2E",
              background: "#FDCB2E",
              color: "#1C1917",
              fontSize: 12.5,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            Today
          </button>
          <button type="button" aria-label="Previous month" onClick={() => goMonth(-1)} style={navBtn}>
            ‹
          </button>
          <button type="button" aria-label="Next month" onClick={() => goMonth(1)} style={navBtn}>
            ›
          </button>
        </div>
      </div>

      {/* Weekday labels */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 4 }}>
        {WEEKDAY_LABELS.map((w) => (
          <div
            key={w}
            style={{
              textAlign: "center",
              fontSize: 11.5,
              fontWeight: 700,
              color: "#64748B",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
              padding: "6px 0",
            }}
          >
            {w}
          </div>
        ))}
      </div>

      {/* Day grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
        {cells.map((d, i) => {
          if (!d) return <div key={`blank-${i}`} />;
          const k = dateKey(d);
          const dayEvents = eventsByDay[k] || [];
          // Each status fills the date as a coloured circle
          const fillKind = ["completed", "approved", "pending", "open"].find((kind) =>
            dayEvents.some((e) => e.kind === kind)
          );
          const fillColor = fillKind ? EVENT_KINDS[fillKind].color : null;
          const isToday = k === todayKey;
          const isSelected = k === selectedKey;
          const ringColor = isToday ? "#FFD629" : fillColor;

          return (
            <button
              key={k}
              type="button"
              onClick={() => setSelectedDate(isSelected ? null : d)}
              aria-label={`${d.toDateString()}${dayEvents.length ? `, ${dayEvents.length} event(s)` : ""}`}
              aria-pressed={isSelected}
              style={{
                position: "relative",
                height: 46,
                borderRadius: 12,
                border: isSelected ? "1.5px solid #0F172A" : "1.5px solid transparent",
                background: "transparent",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 0,
              }}
            >
              {/* outer ring */}
              <span
                style={{
                  width: 38,
                  height: 38,
                  boxSizing: "border-box",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  border: `2px solid ${ringColor || "transparent"}`,
                }}
              >
                {/* inner filled circle */}
                <span
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: fillColor || "transparent",
                    color: fillColor ? "#FFFFFF" : "#0F172A",
                    fontSize: 13,
                    fontWeight: fillColor || isToday ? 800 : 600,
                  }}
                >
                  {d.getDate()}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px", marginTop: 14 }}>
        {Object.values(EVENT_KINDS).map((kd) => (
          <span
            key={kd.label}
            style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, color: "#64748B", fontWeight: 600 }}
          >
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: kd.color }} />
            {kd.label}
          </span>
        ))}
      </div>

      {/* Details appear only after a date is tapped */}
      {selectedDate && (
        <div style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid #F1F5F9" }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: "#0F172A", marginBottom: 10 }}>
            {selectedDate.toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </div>

          {selectedEvents.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: "#94A3B8" }}>
              No events on this day.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {selectedEvents.map((ev, idx) => (
                <button
                  key={`${ev.id || ev.title}-${idx}`}
                  type="button"
                  onClick={() => onSelectEvent?.(ev)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    textAlign: "left",
                    padding: "10px 14px",
                    borderRadius: 10,
                    border: "1px solid #E2E8F0",
                    borderLeft: `4px solid ${EVENT_KINDS[ev.kind].color}`,
                    background: "#FFFFFF",
                    cursor: ev.id ? "pointer" : "default",
                  }}
                >
                  <span style={{ fontSize: 13.5, fontWeight: 700, color: "#0F172A" }}>
                    {ev.title}
                  </span>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: EVENT_KINDS[ev.kind].color, whiteSpace: "nowrap" }}>
                    {EVENT_KINDS[ev.kind].label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Upcoming Events carousel — rich opportunity cards
// (mode + status badges, points/hours chips, availability bar, Preview /
//  My Application actions)
// ─────────────────────────────────────────────────────────────────────────────
function UpcomingEventsCarousel({
  events = [],
  applications = [],
  onRegister,
  onViewDetails,
  onMyApplication,
  onCheckIn,
}) {
  const scrollRef = useRef(null);
  const scrollByCards = (dir) => {
    scrollRef.current?.scrollBy({ left: dir * 412, behavior: "smooth" });
  };

  const arrowBtn = {
    width: 38,
    height: 38,
    borderRadius: "50%",
    border: "1.5px solid #FBEBB0",
    background: "#FFFFFF",
    color: "#0F172A",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 2px 8px rgba(15,23,42,0.06)",
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18, gap: 12 }}>
        <h2 className="sd-heading"
          style={{
            margin: 0,
            fontFamily: '"Inter", sans-serif',
            fontSize: 28,
            fontWeight: 800,
            color: "#0F172A",
          }}
        >
          Upcoming Events
        </h2>
        {events.length > 1 && (
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" aria-label="Scroll left" onClick={() => scrollByCards(-1)} style={arrowBtn}>
              <ChevronLeft size={18} />
            </button>
            <button type="button" aria-label="Scroll right" onClick={() => scrollByCards(1)} style={arrowBtn}>
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>

      {events.length === 0 ? (
        <div style={{ padding: "36px 20px", textAlign: "center", color: "#64748B", border: "2px dashed #E2E8F0", borderRadius: 20 }}>
          No upcoming events right now. Completed events are available in History.
        </div>
      ) : (
        <div
          ref={scrollRef}
          className="sd-carousel"
          style={{
            display: "flex",
            gap: 24,
            overflowX: "auto",
            scrollSnapType: "x mandatory",
            padding: "6px 4px 24px",
          }}
        >
          {events.map((ev) => (
            <EventCard
              key={ev.id || ev._id || ev.title}
              ev={ev}
              applications={applications}
              width={380}
              onRegister={onRegister}
              onViewDetails={onViewDetails}
              onMyApplication={onMyApplication}
              onCheckIn={onCheckIn}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// Single event card (used in Upcoming Events and in History)
function EventCard({ ev, app: appProp, applications = [], width = 380, compact = false, onRegister, onViewDetails, onMyApplication, onCheckIn }) {
  const findApplication = (e) => {
    const id = String(e.id || e._id || "");
    const title = (e.title || "").toLowerCase();
    return (applications || []).find((a) => {
      if (!a || a.status === "Cancelled" || a.status === "Rejected") return false;
      const aid = String(a.opportunityId || a.eventId || a.opportunity?._id || a.opportunity?.id || "");
      return (id && aid && aid === id) || (a.opportunityTitle || "").toLowerCase() === title;
    });
  };

  const statusOf = (a) => {
    if (!a) return null;
    const done =
      a.status === "Completed" ||
      Boolean(a.pointsAwarded && a.pointsAwarded > 0) ||
      Boolean(a.certificateId) ||
      Boolean(a.completedAt);
    if (done) return { label: "Completed", bg: "#DCFCE7", border: "#86EFAC", color: "#166534" };
    if (a.status === "Rejected") return { label: "Rejected", bg: "#FEE2E2", border: "#FCA5A5", color: "#991B1B" };
    if (a.status === "Cancelled") return { label: "Cancelled", bg: "#F1F5F9", border: "#CBD5E1", color: "#475569" };
    if (a.status === "Approved") return { label: "Approved", bg: "#DBEAFE", border: "#93C5FD", color: "#1E40AF" };
    return { label: "Pending", bg: "#FFEDD5", border: "#FFEDD5", color: "#C2410C" };
  };

  const id = ev.id || ev._id;
  const app = appProp !== undefined ? appProp : findApplication(ev);
  const status = statusOf(app);
  const mode = ev.mode || "Offline";
  const isOnline = mode.toLowerCase() === "online";
  const hours = ev.durationHours || ev.hours;
  const points = ev.points || 50;

  const avail = ev.slotsAvailable !== undefined && ev.slotsAvailable !== null ? Number(ev.slotsAvailable) : null;
  const total = Number(ev.totalSlots ?? ev.slots ?? ev.capacity ?? ev.maxVolunteers) || 0;
  const isFull = avail !== null && avail <= 0;
  const fillPct = isFull ? 100 : total > 0 && avail !== null ? Math.min(100, Math.round(((total - avail) / total) * 100)) : 100;
  const barColor = isFull ? "#EF4444" : "#22C55E";

  return (
    <div
      key={id || ev.title}
      className="sd-event-card"
      style={{
        flex: width ? `0 0 ${width}px` : undefined,
        scrollSnapAlign: "start",
        background: "#FFFFFF",
        borderRadius: 20,
        border: "1.5px solid #FDE9B0",
        boxShadow: "0 10px 30px rgba(15,23,42,0.08)",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Body (no photo) */}
      <div style={{ padding: "18px 18px 16px", display: "flex", flexDirection: "column", flex: 1 }}>
        <div className="sd-card-top">
          <h3 className="sd-card-title">{ev.title}</h3>
          {status && (
            <span
              className="sd-card-status"
              style={{ background: status.bg, borderColor: status.border, color: status.color }}
            >
              {status.label === "Pending" ? <Clock size={14} /> : <CheckCircle2 size={14} />}
              {status.label}
            </span>
          )}
        </div>

        <div className="sd-card-tags">
          {ev.category && <span>{ev.category}</span>}
          <span>{mode}</span>
          <span>
            <Zap size={12} /> +{points} pts
          </span>
        </div>

        {!compact && ev.description && <p className="sd-card-desc">{ev.description}</p>}

        <div className="sd-card-meta">
          {ev.date && (
            <div>
              <Calendar size={15} color="#4F46E5" />
              <span>Event Date: <strong>{ev.date}</strong></span>
            </div>
          )}
          {ev.location && (
            <div>
              <MapPin size={15} color="#EF4444" />
              <span>Venue: <strong>{ev.location}</strong></span>
            </div>
          )}
          {hours ? (
            <div>
              <Clock size={15} color="#D97706" />
              <span>Volunteering Credit: <strong>{hours} hrs</strong></span>
            </div>
          ) : null}
          {app?.createdAt && (
            <div>
              <ShieldCheck size={15} color="#16A34A" />
              <span>
                Submitted on:{" "}
                <strong>
                  {new Date(app.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                </strong>
              </span>
            </div>
          )}
        </div>

        {!compact && avail !== null && (
          <div style={{ marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 6 }}>
              <span style={{ color: "#64748B" }}>Availability</span>
              <strong style={{ color: isFull ? "#EF4444" : "#16A34A" }}>
                {isFull ? "Full" : `${avail} left`}
              </strong>
            </div>
            <div style={{ height: 7, borderRadius: 999, background: "#E2E8F0", overflow: "hidden" }}>
              <div style={{ width: `${fillPct}%`, height: "100%", background: barColor, borderRadius: 999 }} />
            </div>
          </div>
        )}

        <div
          className="sd-card-actions"
          style={{
            display: "flex",
            gap: 10,
            paddingTop: 10,
            marginTop: "auto",
            borderTop: "1px solid #F1F5F9",
          }}
        >
          <button
            type="button"
            onClick={() => onViewDetails?.(ev)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 7,
              background: "#FFFFFF",
              color: "#1D4ED8",
              border: "1.5px solid #2563EB",
              borderRadius: 14,
              padding: "8px 14px",
              fontSize: 14,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            <Eye size={16} /> Preview
          </button>

          {app ? (
            <>
              {(app.status === "Approved" || app.status === "Present" || app.status === "Checked-In") && (
                <button
                  type="button"
                  onClick={() => onCheckIn?.(ev)}
                  title="Check in via QR or view active volunteering hours timer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    background: "#DCFCE7",
                    color: "#166534",
                    border: "1.5px solid #86EFAC",
                    borderRadius: 14,
                    padding: "8px 12px",
                    fontSize: 13,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  <QrCode size={15} /> QR Session
                </button>
              )}
              <button
                type="button"
                onClick={() => onMyApplication?.(app, ev)}
                style={{
                  flex: 1,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 7,
                  background: "linear-gradient(135deg, #FFE566 0%, #FFC400 100%)",
                  color: "#3B2A00",
                  border: "none",
                  borderRadius: 14,
                  padding: "8px 12px",
                  fontSize: 14,
                  fontWeight: 800,
                  cursor: "pointer",
                  boxShadow: "0 6px 16px rgba(234,179,8,0.38)",
                }}
              >
                My Application <ArrowRight size={15} />
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={isFull}
              onClick={() => onRegister?.(ev)}
              style={{
                flex: 1,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 7,
                background: isFull ? "#E2E8F0" : "linear-gradient(135deg, #FFE566 0%, #FFC400 100%)",
                color: isFull ? "#94A3B8" : "#3B2A00",
                border: "none",
                borderRadius: 14,
                padding: "8px 12px",
                fontSize: 14,
                fontWeight: 800,
                cursor: isFull ? "not-allowed" : "pointer",
                boxShadow: isFull ? "none" : "0 6px 16px rgba(234,179,8,0.38)",
              }}
            >
              {isFull ? "Full" : "Register"} {!isFull && <ArrowRight size={15} />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}


// ─────────────────────────────────────────────────────────────────────────────
// Event preview popup (opened from the Preview button on Upcoming Events)
// ─────────────────────────────────────────────────────────────────────────────
function EventPreviewModal({ event, applications = [], onClose, onFullDetails, onRegister, onMyApplication }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!event) return null;

  const id = String(event.id || event._id || "");
  const title = (event.title || "").toLowerCase();
  const app = (applications || []).find((a) => {
    if (!a || a.status === "Cancelled" || a.status === "Rejected") return false;
    const aid = String(a.opportunityId || a.eventId || a.opportunity?._id || a.opportunity?.id || "");
    return (id && aid && aid === id) || (a.opportunityTitle || "").toLowerCase() === title;
  });

  const hours = event.durationHours || event.hours;
  const avail = event.slotsAvailable !== undefined && event.slotsAvailable !== null ? Number(event.slotsAvailable) : null;
  const time =
    event.time ||
    event.timing ||
    (event.startTime && event.endTime ? `${event.startTime} - ${event.endTime}` : "To be announced");

  const infoTile = (icon, label, value) => (
    <div style={{ background: "#F8FAFC", borderRadius: 14, padding: "12px 16px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "#94A3B8", fontWeight: 600, marginBottom: 4 }}>
        {icon} {label}
      </div>
      <div style={{ fontSize: 15, fontWeight: 800, color: "#0F172A" }}>{value}</div>
    </div>
  );

  const chip = (bg, color, children) => (
    <span style={{ background: bg, color, borderRadius: 999, padding: "5px 12px", fontSize: 13.5, fontWeight: 800 }}>
      {children}
    </span>
  );

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15,23,42,0.6)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        zIndex: 1000,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#FFFFFF",
          borderRadius: 28,
          width: "100%",
          maxWidth: 600,
          maxHeight: "92vh",
          overflowY: "auto",
          boxShadow: "0 30px 80px rgba(0,0,0,0.35)",
        }}
      >
        <div style={{ position: "relative", height: 200, background: "#FEF3C7" }}>
          <img
            src={event.image || "https://images.unsplash.com/photo-1559027615-cd4628902d4a?auto=format&fit=crop&w=1000&q=80"}
            alt={event.title}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            style={{
              position: "absolute",
              top: 14,
              right: 14,
              width: 38,
              height: 38,
              borderRadius: "50%",
              border: "none",
              background: "rgba(255,255,255,0.92)",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#0F172A",
            }}
          >
            <X size={18} />
          </button>
          <div style={{ position: "absolute", left: 14, bottom: 12, display: "flex", gap: 8 }}>
            {chip("#EAB308", "#0F172A", `+${event.points || 50}pts`)}
            {hours ? chip("#FFFFFF", "#854D0E", `${hours}h`) : null}
            {chip("#E5E7EB", "#0F172A", event.mode || "Offline")}
          </div>
        </div>

        <div style={{ padding: "22px 28px 24px" }}>
          {event.category && (
            <span
              style={{
                display: "inline-block",
                background: "#FEF3C7",
                color: "#D97706",
                borderRadius: 999,
                padding: "5px 14px",
                fontSize: 13,
                fontWeight: 800,
                marginBottom: 12,
              }}
            >
              {event.category}
            </span>
          )}
          <h3 style={{ margin: "0 0 8px", fontSize: 24, fontWeight: 800, color: "#0F172A" }}>{event.title}</h3>
          {event.description && (
            <p style={{ margin: "0 0 20px", fontSize: 15, lineHeight: 1.65, color: "#64748B" }}>{event.description}</p>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12, marginBottom: 12 }}>
            {infoTile(<Calendar size={15} color="#D97706" />, "Date", event.date || "To be announced")}
            {infoTile(<Clock size={15} color="#F59E0B" />, "Time", time)}
            {infoTile(<ShieldCheck size={15} color="#16A34A" />, "Hours", hours ? `${hours}h verified` : "—")}
            {infoTile(<Users size={15} color="#EC4899" />, "Slots Left", avail !== null ? `${avail} slots` : "—")}
          </div>

          {event.location && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                background: "#F8FAFC",
                borderRadius: 14,
                padding: "14px 16px",
                fontSize: 15,
                fontWeight: 800,
                color: "#0F172A",
              }}
            >
              <MapPin size={16} color="#EF4444" style={{ flexShrink: 0 }} />
              {event.location}
            </div>
          )}
        </div>

        <div style={{ display: "flex", gap: 14, padding: "18px 28px 24px", borderTop: "1px solid #F1F5F9" }}>
          <button
            type="button"
            onClick={() => onFullDetails?.(event)}
            style={{
              flex: 1,
              padding: "14px 16px",
              borderRadius: 14,
              border: "1.5px solid #FBEBB0",
              background: "#F8FAFC",
              color: "#0F172A",
              fontSize: 15,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            Full Details →
          </button>
          <button
            type="button"
            onClick={() => (app ? onMyApplication?.(app, event) : onRegister?.(event))}
            style={{
              flex: 1,
              padding: "14px 16px",
              borderRadius: 14,
              border: "none",
              background: "linear-gradient(135deg, #FFE566 0%, #FFC400 100%)",
              color: "#3B2A00",
              fontSize: 15,
              fontWeight: 800,
              cursor: "pointer",
              boxShadow: "0 8px 20px rgba(234,179,8,0.4)",
            }}
          >
            {app ? "My Application →" : "Register Now"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function StudentDashboard() {
  const {
    user = {},
    opportunities = [],
    applications = [],
    pointsHistory = [],
    certificates = [],
    openCertificate,
    openLinkedInShare,
    applyForOpportunity,
    cancelApplication,
    openQRAttendance,
    showToast,
  } = useApp();

  const navigate = useNavigate();

  // One-click registration: no apply page, registers immediately
  const quickRegister = async (event) => {
    const eventId = event?.id || event?._id;
    if (!eventId) return;
    try {
      await applyForOpportunity(eventId, {
        motivation: "Eager to contribute and volunteer for this drive.",
      });
      showToast(`Registered for "${event.title}"! Application submitted.`);
    } catch (err) {
      showToast(err?.message || "Failed to submit application", "error");
    }
  };

  // Tab navigation state: overview | meetings | certificates | linkedin | points | history
  const [dashboardSection, setDashboardSection] = useState("overview");

  // Event Feedback to Unlock Certificate Modal State
  const [selectedFeedbackCert, setSelectedFeedbackCert] = useState(null);
  const [unlockedCertificates, setUnlockedCertificates] = useState(new Set());

  // Filter state for History section
  const [historyCategory, setHistoryCategory] = useState("All");
  const [historySearch, setHistorySearch] = useState("");
  const [historyStatus, setHistoryStatus] = useState("All");

  // LinkedIn copy & AI 5-post suggestion state
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [aiSuggestionsMap, setAiSuggestionsMap] = useState({});
  const [aiSelectedIdxMap, setAiSelectedIdxMap] = useState({});
  const [aiLoadingId, setAiLoadingId] = useState(null);
  const [sharingPostId, setSharingPostId] = useState(null);

  const generateCertificatePng = async (certObj, fallbackName) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 850;
    const ctx = canvas.getContext("2d");

    // Royal blue gradient background
    const grad = ctx.createLinearGradient(0, 0, 1200, 850);
    grad.addColorStop(0, "#1D42A6");
    grad.addColorStop(0.5, "#1E45AF");
    grad.addColorStop(1, "#13296B");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1200, 850);

    // Outer & inner gold border frames
    ctx.strokeStyle = "#F5C518";
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 24, 1152, 802);
    ctx.strokeStyle = "rgba(245, 197, 24, 0.45)";
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 42, 1116, 766);

    // Top badge
    ctx.fillStyle = "#F5C518";
    ctx.font = "bold 20px Inter, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("MAATRAM FOUNDATION • IMPACT HUB", 600, 115);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 54px Inter, Arial, sans-serif";
    ctx.fillText("CERTIFICATE OF APPRECIATION", 600, 185);

    ctx.fillStyle = "#93C5FD";
    ctx.font = "600 22px Inter, Arial, sans-serif";
    ctx.fillText("THIS CERTIFICATE IS PROUDLY PRESENTED TO", 600, 265);

    // Volunteer name
    const vName = certObj?.volunteerName || fallbackName || "Student Volunteer";
    ctx.fillStyle = "#F5C518";
    ctx.font = "900 56px Inter, Arial, sans-serif";
    ctx.fillText(vName, 600, 355);

    ctx.strokeStyle = "rgba(147, 197, 253, 0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(260, 382);
    ctx.lineTo(940, 382);
    ctx.stroke();

    // Description
    const title = certObj?.eventTitle || "Community Volunteering Initiative";
    const hrs = certObj?.verifiedHours || verifiedHours || 4;
    const dt = certObj?.eventDate || certObj?.issueDate || new Date().toLocaleDateString();
    const cid = certObj?.certificateId || "MF-CERT-2026";

    ctx.fillStyle = "#E2E8F0";
    ctx.font = "500 26px Inter, Arial, sans-serif";
    ctx.fillText(`for active participation and dedication in`, 600, 445);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 32px Inter, Arial, sans-serif";
    ctx.fillText(`"${title}"`, 600, 495);
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "500 22px Inter, Arial, sans-serif";
    ctx.fillText(`Verified Contribution: ${hrs} Hours  •  Date: ${dt}  •  ID: ${cid}`, 600, 560);

    // Draw footer image if available
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
        img.src = "/certificate-footer.png";
      });
      if (img.naturalWidth > 0) {
        const footerW = 1040;
        const footerH = Math.min(180, (img.naturalHeight / img.naturalWidth) * footerW);
        ctx.drawImage(img, (1200 - footerW) / 2, 610, footerW, footerH);
      } else {
        ctx.fillStyle = "#F5C518";
        ctx.font = "bold 22px Inter, Arial, sans-serif";
        ctx.fillText("Sujith Kumar • Founder, Maatram Foundation", 600, 720);
      }
    } catch (_) {}

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    const safeSlug = String(title).replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "Certificate";
    return { blob, filename: `Maatram_Certificate_${safeSlug}.png` };
  };

  const handleGenerateAISuggestions = async (postItem) => {
    try {
      setAiLoadingId(postItem.id);
      const res = await api.post("/chat/linkedin-suggestions", {
        type: postItem.type || "certificate",
        eventTitle: postItem.eventTitle || postItem.headline,
        hours: postItem.hours || verifiedHours || 4,
        points: postItem.points || userPoints || 50,
        date: postItem.cert?.eventDate || postItem.cert?.issueDate || "",
        certificateId: postItem.cert?.certificateId || "",
        volunteerName: user?.fullName || user?.name || "Student Volunteer",
        role: user?.role || "Student Volunteer",
      });
      const list = res?.data?.suggestions;
      if (Array.isArray(list) && list.length > 0) {
        setAiSuggestionsMap((prev) => ({ ...prev, [postItem.id]: { provider: res.data.provider, list } }));
        setAiSelectedIdxMap((prev) => ({ ...prev, [postItem.id]: 0 }));
        showToast(`Generated 5 AI LinkedIn post variations (${res.data.provider === "groq" ? "Groq AI" : res.data.provider === "openai" ? "OpenAI" : "Smart AI"})!`);
      } else {
        throw new Error("No suggestions returned");
      }
    } catch (err) {
      showToast(err.message || "Could not generate AI suggestions", "error");
    } finally {
      setAiLoadingId(null);
    }
  };

  const handleShareLinkedInWithCert = async (postItem, activeContent) => {
    try {
      setSharingPostId(postItem.id);

      const certToRender = postItem.cert || allCertificates?.[0] || {
        volunteerName: user?.fullName || user?.name || "Student Volunteer",
        eventTitle: postItem.eventTitle || "Maatram Volunteering Milestone",
        verifiedHours: verifiedHours || 4,
        issueDate: new Date().toLocaleDateString(),
        certificateId: `MF-IMPACT-${userPoints}PTS`,
      };

      const { blob, filename } = await generateCertificatePng(
        certToRender,
        user?.fullName || user?.name || "Student Volunteer"
      );

      // Copy the Certificate PNG directly to clipboard so Ctrl+V in LinkedIn attaches it immediately
      let imageCopied = false;
      if (blob && navigator.clipboard && typeof window.ClipboardItem !== "undefined") {
        try {
          await navigator.clipboard.write([new window.ClipboardItem({ "image/png": blob })]);
          imageCopied = true;
        } catch (_) {}
      }
      if (!imageCopied) {
        await navigator.clipboard.writeText(activeContent).catch(() => {});
      }

      // Download PNG backup so user can also pick or drag-drop it
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }

      const linkedInUrl = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(activeContent)}`;
      window.open(linkedInUrl, "_blank", "noopener,noreferrer");
      showToast(
        imageCopied
          ? "LinkedIn opened with your post! Certificate image copied to clipboard — press Ctrl+V in LinkedIn (or attach the downloaded PNG) to include your certificate."
          : "LinkedIn opened with your post & Certificate PNG downloaded! Attach the downloaded PNG in LinkedIn."
      );
    } catch (err) {
      showToast("Opened LinkedIn composer with your post content.", "info");
      window.open(`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(activeContent)}`, "_blank", "noopener,noreferrer");
    } finally {
      setSharingPostId(null);
    }
  };

  // Event preview popup
  const [previewEvent, setPreviewEvent] = useState(null);

  // Leaderboard (used for the Leadership Rank stat card)
  const [peerLeaderboard, setPeerLeaderboard] = useState([]);

  useEffect(() => {
    async function loadPeers() {
      try {
        const res = await usersAPI.getLeaderboard();

        if (res?.data && Array.isArray(res.data)) {
          setPeerLeaderboard(res.data);
        }
      } catch (e) {
        console.error("Unable to load leaderboard:", e);
      }
    }

    loadPeers();
  }, []);

  // Unified certificates list: from certificates API + derived from completed applications
  const allCertificates = useMemo(() => {
    const certMap = new Map();
    (certificates || []).forEach((c) => {
      const k = c.certificateId || `${c.eventId}_${c.eventTitle}`;
      certMap.set(k, c);
    });
    (applications || []).forEach((app) => {
      const isCompleted =
        app.status === "Completed" ||
        Boolean(app.pointsAwarded && app.pointsAwarded > 0) ||
        Boolean(app.certificateId) ||
        Boolean(app.completedAt);
      if (isCompleted) {
        const title = app.opportunityTitle || "Volunteering Drive";
        const cId = app.certificateId || `MF-CERT-2026-${String(app.referenceId || "8799").replace(/[^0-9]/g, "") || "8799"}`;
        const k = cId || title;
        if (!certMap.has(k) && !Array.from(certMap.values()).some((c) => (c.eventTitle || "").toLowerCase() === title.toLowerCase())) {
          certMap.set(k, {
            id: cId,
            _id: cId,
            certificateId: cId,
            eventId: app.opportunityId || app.eventId || app._id,
            eventTitle: title,
            eventCategory: app.category || "Maatram Core",
            volunteerName: app.applicantDetails?.name || user?.fullName || "Student Volunteer",
            volunteerEmail: app.applicantDetails?.email || user?.email || "",
            verifiedHours: app.hours || 4,
            pointsAwarded: app.pointsAwarded || 50,
            issueDate: app.eventDate || "15 Nov 2026",
            unlocked: Boolean(app.feedbackSubmitted),
            feedbackSubmitted: Boolean(app.feedbackSubmitted),
            linkedInPost: `🌟 Proud to share that I have completed the volunteering initiative for "${title}" with Maatram Foundation! #MaatramFoundation #Volunteering #SocialImpact`,
          });
        }
      }
    });
    return Array.from(certMap.values()).map((c) => {
      const isUnlocked =
        Boolean(c.unlocked) ||
        Boolean(c.feedbackSubmitted) ||
        unlockedCertificates.has(c.certificateId) ||
        unlockedCertificates.has(c.eventId) ||
        unlockedCertificates.has(c.eventTitle);
      return {
        ...c,
        unlocked: isUnlocked,
        feedbackSubmitted: isUnlocked,
      };
    });
  }, [certificates, applications, user?.fullName, user?.email, unlockedCertificates]);

  // Filter registered upcoming events safely
  const myRegisteredEvents = (applications || []).filter(
    (app) => app?.status !== "Cancelled" && app?.status !== "Rejected"
  );

  // Completed events are archived in History, not shown as "upcoming"
  const isAppDone = (app) =>
    app?.status === "Completed" ||
    Boolean(app?.pointsAwarded && app.pointsAwarded > 0) ||
    Boolean(app?.certificateId) ||
    Boolean(app?.completedAt);

  const upcomingRegisteredEvents = myRegisteredEvents.filter((app) => !isAppDone(app));

  const completedEventIds = new Set();
  const completedEventTitles = new Set();
  (applications || []).forEach((app) => {
    if (!isAppDone(app)) return;
    const cid = app.opportunityId || app.eventId || app.opportunity?._id || app.opportunity?.id;
    if (cid) completedEventIds.add(String(cid));
    if (app.opportunityTitle) completedEventTitles.add(app.opportunityTitle.toLowerCase());
  });

  const activeOpportunities = (opportunities || []).filter((opp) => {
    const oid = String(opp.id || opp._id || "");
    const notCompleted = !(
      (oid && completedEventIds.has(oid)) ||
      completedEventTitles.has((opp.title || "").toLowerCase())
    );
    if (!notCompleted) return false;

    // Filter by student zone & audience
    if (user && user.role !== "admin") {
      const userZone = user.zone || "Zone 1";
      if (Array.isArray(opp.targetZones) && opp.targetZones.length > 0) {
        if (!opp.targetZones.includes(userZone)) return false;
      }
      const aud = opp.targetAudience || "Both";
      const isStudent = user.role === "student" || user.role === "volunteer";
      const isAlumni = user.role === "alumni" || user.role === "Alumni";
      if (aud === "Students" && !isStudent) return false;
      if (aud === "Alumni" && !isAlumni) return false;
    }
    return true;
  });

  // Show only one drive: the soonest one from today onwards
  const todayStart = parseEventDate(new Date());
  const nextDrive = activeOpportunities
    .map((opp) => ({ opp, when: parseEventDate(opp.date) }))
    .filter((item) => item.when && item.when >= todayStart)
    .sort((a, b) => a.when - b.when)[0];
  const upcomingOpportunities = nextDrive
    ? [nextDrive.opp]
    : activeOpportunities.filter((opp) => !parseEventDate(opp.date)).slice(0, 1);

  const recommendedOpportunities = activeOpportunities.slice(2, 4);

  const userPoints = Number(user?.points) || 0;

  const verifiedHours = Number(user?.totalHours) || 0;

  // Count completed events from applications state (always accurate, even after real-time update)
  const completedAppsCount = (applications || []).filter(
    (a) => a?.status === "Completed"
  ).length;
  const eventsCount =
    completedAppsCount ||
    Number(user?.completedEventsCount) ||
    Number(user?.eventsJoined) ||
    0;

  // Compute Current Tier & Next Tier
  let currentTier = TIERS_CONFIG[0];
  let nextTier = TIERS_CONFIG[1];

  for (let i = 0; i < TIERS_CONFIG.length; i++) {
    if (userPoints >= TIERS_CONFIG[i].minPoints) {
      currentTier = TIERS_CONFIG[i];
      nextTier = TIERS_CONFIG[i + 1] || null;
    }
  }

  const targetPts = nextTier
    ? nextTier.minPoints
    : currentTier.targetPoints;

  const tierProgress = Math.min(100, Math.round((userPoints / targetPts) * 100));
  const pointsToGo = Math.max(0, targetPts - userPoints);

  // My leaderboard rank (used by the Leadership Rank stat card)
  const myRankIndex = peerLeaderboard.findIndex(
    (u) =>
      (u.applicationId && u.applicationId === user?.applicationId) ||
      (u.email && u.email === user?.email)
  );
  const myRank = myRankIndex !== -1 ? myRankIndex + 1 : "–";

  return (
    <div className="dashboard-container sd-theme" style={{ background: "#FFFFFF" }}>
      {/* One font (Inter) for the whole page */}
      <style>{`
        .dashboard-container,
        .dashboard-container * {
          font-family: "Inter", system-ui, -apple-system, "Segoe UI", sans-serif !important;
        }
        .dashboard-container .cert-display,
        .dashboard-container .cert-display * {
          font-family: "Cinzel", "Playfair Display", Georgia, serif !important;
        }
        .dashboard-container .cert-script,
        .dashboard-container .cert-script * {
          font-family: "Playfair Display", Georgia, "Times New Roman", serif !important;
          font-style: italic;
        }
        .dashboard-container .cert-body,
        .dashboard-container .cert-body * {
          font-family: "Playfair Display", Georgia, "Times New Roman", serif !important;
        }
      `}</style>

      {/* SECTION A: WELCOME BANNER */}

      <section className="sd-hero">
        <div className="sd-hero-main">
          <h1 className="sd-hero-title">
            Welcome Back,{" "}
            <span className="sd-hero-name">
              {user?.name || user?.fullName || "Student Volunteer"}
            </span>{" "}
            <span className="wave-hand">👋</span>
          </h1>

          <p className="sd-hero-sub">
            Every drive you join adds to your impact. Pick your next one.
          </p>

          <div className="sd-hero-actions">
            <Link to="/opportunities" className="sd-btn sd-btn-primary">
              <Compass size={15} /> Explore Drives
            </Link>
            <Link to="/leaderboard" className="sd-btn sd-btn-ghost">
              <Trophy size={15} /> Leaderboard
            </Link>
          </div>
        </div>

        {/* Level progress ring */}
        <div className="sd-tier-card">
          <div
            className="sd-ring"
            style={{ "--progress": `${tierProgress}%` }}
            role="progressbar"
            aria-label="Points towards next milestone"
            aria-valuemin={0}
            aria-valuemax={targetPts}
            aria-valuenow={Math.min(userPoints, targetPts)}
          >
            <div className="sd-ring-inner">
              <strong>{userPoints}</strong>
              <span>of {targetPts} pts</span>
            </div>
          </div>

          <div>
            <span className="sd-tier-icon">
              <Crown size={18} />
            </span>
            <div className="sd-tier-label">Current Level</div>
            <div className="sd-tier-name">{currentTier.name}</div>
            <div className="sd-tier-next">
              {pointsToGo > 0
                ? `${pointsToGo} pts to ${nextTier ? nextTier.tier : "goal"}`
                : "Goal reached 🎉"}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION B: FOUR STATS CARDS */}

      <div className="stats-grid">

        {/* Total Points */}

        <Link
          to="/contributions"
          className="stat-card"
          style={{
            textDecoration: "none",
            color: "inherit",
            borderLeft: "4px solid #FFD629",
          }}
        >
          <div className="sd-stat-icon sd-icon-gold">
            <Medal size={26} strokeWidth={2.2} />
          </div>

          <div className="stat-content">
            <span className="stat-label">
              Volunteering Points
            </span>

            <div className="stat-value-row">
              <span className="stat-value">
                {userPoints}
              </span>

              <span className="stat-subtext">pts</span>
            </div>

            <span
              className="stat-period-tag"
              style={{
                color: "#B45309",
                fontWeight: 700,
              }}
            >
              🏆 {currentTier.name}
            </span>
          </div>
        </Link>

        {/* Leadership Rank */}

        <Link
          to="/leaderboard"
          className="stat-card"
          style={{
            textDecoration: "none",
            color: "inherit",
            borderLeft: "4px solid #FFD629",
          }}
        >
          <div className="sd-stat-icon sd-icon-violet">
            <Trophy size={26} strokeWidth={2.2} />
          </div>

          <div className="stat-content">
            <span className="stat-label">
              Leadership Rank
            </span>

            <div className="stat-value-row">
              <span className="stat-value">
                {myRank === "–" ? "–" : `#${myRank}`}
              </span>

              <span className="stat-subtext">
                of {peerLeaderboard.length}
              </span>
            </div>

            <span
              className="stat-period-tag"
              style={{
                color: "#B45309",
                fontWeight: 700,
              }}
            >
              {currentTier.tier} Tier Active
            </span>
          </div>
        </Link>

        {/* Events Joined */}

        <Link
          to="/applications"
          className="stat-card"
          style={{
            textDecoration: "none",
            color: "inherit",
            borderLeft: "4px solid #FFD629",
          }}
        >
          <div className="sd-stat-icon sd-icon-green">
            <CalendarCheck size={26} strokeWidth={2.2} />
          </div>

          <div className="stat-content">
            <span className="stat-label">
              Events Completed
            </span>

            <div className="stat-value-row">
              <span className="stat-value">
                {eventsCount}
              </span>

              <span className="stat-subtext">
                drives
              </span>
            </div>

            <span className="stat-period-tag">
              {myRegisteredEvents.length} enrolled drives
            </span>
          </div>
        </Link>

        {/* Verified Hours */}

        <Link
          to="/contributions"
          className="stat-card"
          style={{
            textDecoration: "none",
            color: "inherit",
            borderLeft: "4px solid #FFD629",
          }}
        >
          <div className="sd-stat-icon sd-icon-blue">
            <Hourglass size={26} strokeWidth={2.2} />
          </div>

          <div className="stat-content">
            <span className="stat-label">
              Hours
            </span>

            <div className="stat-value-row">
              <span className="stat-value">
                {verifiedHours}
              </span>

              <span className="stat-subtext">
                hrs
              </span>
            </div>

            <span className="stat-period-tag">
              Verified volunteering hours
            </span>
          </div>
        </Link>
      </div>

      {/* ─── DYNAMIC SECTION TABS BAR ────────────────────────────────────── */}
      <div
        className="sd-tabs"
        style={{
          display: "flex",
          gap: 8,
          overflowX: "auto",
          padding: "6px 4px 16px",
          marginBottom: 16,
          borderBottom: "1px solid #FBEBB0",
        }}
      >
        {[
          { key: "overview", label: "Overview", icon: Compass },
          { key: "meetings", label: "Meetings & Availability", icon: Calendar, badge: 3 },
          { key: "certificates", label: "My Certificates", icon: Award, badge: allCertificates.length },
          { key: "linkedin", label: "My LinkedIn Content", icon: Share2 },
          { key: "points", label: "My Points", icon: Coins, badge: `${userPoints} pts` },
          { key: "history", label: "History", icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = dashboardSection === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setDashboardSection(tab.key)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 18px",
                borderRadius: 12,
                border: isActive ? "1px solid #EAB308" : "1px solid #FBEBB0",
                background: isActive ? "linear-gradient(135deg, #FFE566 0%, #FFC400 100%)" : "#FFFFFF",
                color: isActive ? "#0F172A" : "#334155",
                fontWeight: isActive ? 700 : 600,
                fontSize: 13.5,
                cursor: "pointer",
                whiteSpace: "nowrap",
                transition: "all 0.2s ease",
                boxShadow: isActive ? "0 4px 12px rgba(234, 179, 8, 0.3)" : "0 1px 3px rgba(0,0,0,0.04)",
              }}
            >
              <Icon size={16} color={isActive ? "#0F172A" : "#64748B"} />
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge !== null && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "2px 7px",
                    borderRadius: 20,
                    background: isActive ? "rgba(15, 23, 42, 0.12)" : "#F1F5F9",
                    color: isActive ? "#0F172A" : "#64748B",
                  }}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ═════════════════════════════════════════════════════════════════════
          TAB 1: OVERVIEW DASHBOARD
      ══════════════════════════════════════════════════════════════════════ */}
      {dashboardSection === "overview" && (
        <>
          {/* PHASE 4: HORIZONTAL UPCOMING EVENTS CAROUSEL (Left-to-Right Scrolling) */}
          <div style={{ marginTop: 20, marginBottom: 24 }}>
            <UpcomingEventsCarousel
              events={activeOpportunities}
              applications={applications}
              onRegister={quickRegister}
              onViewDetails={(event) => setPreviewEvent(event)}
              onMyApplication={() => navigate("/applications")}
              onCheckIn={(event) => openQRAttendance(event)}
            />
          </div>

          {/* ROW: OPEN DRIVES + MY UPCOMING EVENTS + CALENDAR (single row) */}

          <div className="dashboard-grid-layout">
            <div
              className="dash-col-main"
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(340px, 100%), 1fr))",
                gap: 24,
                alignItems: "stretch",
              }}
            >

              {/* OPEN VOLUNTEERING DRIVES */}

              <div className="dash-section-card" style={{ padding: "26px 24px", minWidth: 0, height: "100%", boxSizing: "border-box" }}>
                <div className="section-card-header" style={{ minHeight: 64, boxSizing: "border-box", flexWrap: "nowrap" }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 18, whiteSpace: "nowrap" }}>Open Volunteering Drives</h2>
                  </div>

                  <Link
                    to="/opportunities"
                    className="view-all-link"
                  >
                    All ({activeOpportunities.length}){" "}
                    <ArrowRight size={15} />
                  </Link>
                </div>

                <div className="opp-list">
                  {upcomingOpportunities.length === 0 ? (
                    <div
                      style={{
                        padding: "36px 20px",
                        textAlign: "center",
                        color: "#64748B",
                      }}
                    >
                      <Calendar
                        size={32}
                        color="#94A3B8"
                        style={{ marginBottom: 8 }}
                      />

                      <h4
                        style={{
                          margin: "0 0 4px",
                          color: "#334155",
                          fontSize: 15,
                          fontWeight: 700,
                        }}
                      >
                        No volunteering drives yet
                      </h4>

                      <p
                        style={{
                          margin: 0,
                          fontSize: 13,
                        }}
                      >
                        New opportunities created by
                        administrators will appear here.
                      </p>
                    </div>
                  ) : (
                    upcomingOpportunities.map((opp) => (
                      <EventCard
                        key={opp.id || opp._id}
                        ev={opp}
                        applications={applications}
                        width={null}
                        onRegister={quickRegister}
                        onViewDetails={(e) => setPreviewEvent(e)}
                        onMyApplication={() => navigate("/applications")}
                        onCheckIn={(e) => openQRAttendance(e)}
                      />
                    ))
                  )}
                </div>
              </div>
              {/* MY REGISTERED EVENTS */}

              <div className="dash-section-card" style={{ padding: "26px 24px", minWidth: 0, height: "100%", boxSizing: "border-box" }}>
                <div className="section-card-header" style={{ minHeight: 64, boxSizing: "border-box", flexWrap: "nowrap" }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 18, whiteSpace: "nowrap" }}>My Upcoming Events</h2>
                  </div>

                  <Link to="/applications" className="view-all-link">
                    All ({upcomingRegisteredEvents.length})
                  </Link>
                </div>

                <div className="my-events-list">
                  {upcomingRegisteredEvents.length === 0 ? (
                    <div className="empty-events-state">
                      <Calendar size={32} color="#94A3B8" style={{ marginBottom: 8 }} />

                      <h4>No registered events yet</h4>

                      <p>
                        Browse upcoming drives and submit your
                        application to get started.
                      </p>

                      <Link
                        to="/opportunities"
                        className="dash-btn dash-btn-primary"
                        style={{ display: "inline-flex", padding: "7px 14px", fontSize: "12px" }}
                      >
                        Browse Opportunities
                      </Link>
                    </div>
                  ) : (
                    upcomingRegisteredEvents.map((app) => (
                      <div key={app.id || app._id} className="my-event-card">
                        {/* Row 1: event name + status */}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 10,
                            width: "100%",
                          }}
                        >
                          <h4 className="my-event-title" style={{ margin: 0, minWidth: 0 }}>
                            {app.opportunityTitle}
                          </h4>

                          <div style={{ flexShrink: 0 }}>
                            {app.status === "Approved" ? (
                              <span className="status-pill approved">
                                <CheckCircle2 size={12} />
                                Approved
                              </span>
                            ) : (
                              <span className="status-pill pending">
                                <Clock size={14} />
                                Pending Review
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Row 2: date */}
                        <p className="my-event-meta" style={{ margin: 0 }}>
                          <span>
                            <Calendar size={13} /> {app.eventDate}
                          </span>
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* STUDENT INTERACTIVE EVENT CALENDAR */}
              <div className="dash-section-card" style={{ padding: "26px 24px", minWidth: 0, height: "100%", boxSizing: "border-box" }}>
                <div className="section-card-header" style={{ minHeight: 64, boxSizing: "border-box", flexWrap: "nowrap" }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 18, whiteSpace: "nowrap" }}>Event Calendar</h2>
                  </div>
                </div>

                <DashboardCalendar
                  events={opportunities}
                  applications={applications}
                  onSelectEvent={(ev) => ev.id && navigate(`/opportunities/${ev.id}`)}
                />
              </div>
            </div>
          </div>

        </>
      )}

      {/* ═════════════════════════════════════════════════════════════════════
          TAB: MEETINGS & AVAILABILITY
      ══════════════════════════════════════════════════════════════════════ */}
      {dashboardSection === "meetings" && (
        <div style={{ marginTop: 8 }}>
          <StudentMeetingsPage />
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════════
          TAB 3: MY CERTIFICATES (Gold Border Recognition & PDF Download)
      ══════════════════════════════════════════════════════════════════════ */}
      {dashboardSection === "certificates" && (
        <div style={{ marginTop: 8 }}>
          {/* Quick Stats Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, marginBottom: 24 }}>
            <div style={{ background: "#FFFFFF", borderRadius: 14, padding: "18px 20px", border: "1px solid #FBEBB0", display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: "#FEF3C7", color: "#D97706", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
                🏆
              </div>
              <div>
                <div style={{ fontSize: 22, fontWeight: 900, color: "#0F172A" }}>{allCertificates.length}</div>
                <div style={{ fontSize: 12, color: "#64748B", fontWeight: 600 }}>Certificates Earned</div>
              </div>
            </div>

            <div style={{ background: "#FFFFFF", borderRadius: 14, padding: "18px 20px", border: "1px solid #FBEBB0", display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: "#FEF9C3", color: "#A16207", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
                🤝
              </div>
              <div>
                <div style={{ fontSize: 22, fontWeight: 900, color: "#0F172A" }}>{eventsCount}</div>
                <div style={{ fontSize: 12, color: "#64748B", fontWeight: 600 }}>Completed Drives</div>
              </div>
            </div>

            <div style={{ background: "#FFFFFF", borderRadius: 14, padding: "18px 20px", border: "1px solid #FBEBB0", display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: "#FEF9C3", color: "#A16207", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
                ⌛
              </div>
              <div>
                <div style={{ fontSize: 22, fontWeight: 900, color: "#0F172A" }}>{verifiedHours} Hrs</div>
                <div style={{ fontSize: 12, color: "#64748B", fontWeight: 600 }}>Volunteering Hours</div>
              </div>
            </div>
          </div>

          {/* Certificates Grid */}
          {allCertificates.length === 0 ? (
            <div style={{ background: "#FFFFFF", borderRadius: 16, border: "1px solid #FBEBB0", padding: "50px 20px", textAlign: "center", color: "#64748B" }}>
              <Award size={48} color="#CBD5E1" style={{ marginBottom: 12 }} />
              <h3 style={{ margin: "0 0 6px", color: "#1E293B", fontSize: 18, fontWeight: 800 }}>No Certificates Yet</h3>
              <p style={{ margin: "0 0 18px", fontSize: 13.5, maxWidth: 440, marginLeft: "auto", marginRight: "auto" }}>
                Participate in verified volunteering drives. When the administrator completes the event, your official certificate will be generated and credited here!
              </p>
              <Link
                to="/opportunities"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  background: "#FFD629",
                  color: "#151515",
                  fontWeight: 800,
                  fontSize: 13,
                  padding: "10px 22px",
                  borderRadius: 10,
                  textDecoration: "none",
                }}
              >
                <Compass size={15} /> Find Volunteering Drives
              </Link>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 20 }}>
              {allCertificates.map((cert) => (
                <div
                  key={cert.certificateId || cert.id}
                  style={{
                    background: "#FFFFFF",
                    borderRadius: 22,
                    border: "1.5px solid #FDE9B0",
                    overflow: "hidden",
                    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.07)",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  {/* Real-time certificate preview (live data) */}
                  <div
                    onClick={() => ((!cert.unlocked && !cert.feedbackSubmitted) ? setSelectedFeedbackCert(cert) : openCertificate?.(cert))}
                    title={(!cert.unlocked && !cert.feedbackSubmitted) ? "Submit feedback to unlock" : "Click to view full certificate"}
                    style={{
                      position: "relative",
                      cursor: "pointer",
                      padding: "54px 14px 16px",
                      background: "linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)",
                      borderBottom: "1px solid #FDE9B0",
                    }}
                  >
                    <div
                      style={{
                        position: "relative",
                        aspectRatio: "1 / 1.02",
                        borderRadius: 6,
                        overflow: "hidden",
                        display: "flex",
                        flexDirection: "column",
                        boxShadow: "0 10px 26px rgba(15, 23, 42, 0.3)",
                        background: "#FFFFFF",
                      }}
                    >
                      {/* ── Navy certificate body ── */}
                      <div
                        style={{
                          flex: 1,
                          minHeight: 0,
                          position: "relative",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          textAlign: "center",
                          padding: "14px 18px 8px",
                          color: "#FFFFFF",
                          background:
                            "repeating-linear-gradient(90deg, rgba(96,165,250,0.07) 0 1px, transparent 1px 9px), radial-gradient(rgba(147,197,253,0.22) 1px, transparent 1.3px) 0 0 / 9px 14px, linear-gradient(180deg, #0B1B3F 0%, #081330 100%)",
                        }}
                      >
                        {/* Seal with ribbon */}
                        <div style={{ position: "relative", width: 88, height: 96, flexShrink: 0 }}>
                          <div style={{ position: "absolute", top: 58, left: 12, width: 24, height: 38, background: "linear-gradient(180deg, #1E3A8A, #1E40AF)", transform: "rotate(12deg)", clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)" }} />
                          <div style={{ position: "absolute", top: 58, right: 12, width: 24, height: 38, background: "linear-gradient(180deg, #1E3A8A, #1E40AF)", transform: "rotate(-12deg)", clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)" }} />
                          <div
                            style={{
                              position: "absolute",
                              top: 0,
                              left: 0,
                              width: 88,
                              height: 88,
                              borderRadius: "50%",
                              background: "radial-gradient(circle at 35% 28%, #FDE68A 0%, #E8B923 60%, #C99A0B 100%)",
                              border: "3px solid #1E3A8A",
                              boxShadow: "0 0 0 2px #E8B923, 0 6px 14px rgba(0,0,0,0.45)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <div
                              style={{
                                width: 70,
                                height: 70,
                                borderRadius: "50%",
                                border: "1.5px solid rgba(30,58,138,0.55)",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                justifyContent: "center",
                                color: "#1E3A8A",
                                fontWeight: 800,
                                fontSize: 9.5,
                                lineHeight: 1.2,
                                letterSpacing: 0.3,
                              }}
                            >
                              <span>PARTICIPATION</span>
                              <span>CERTIFICATE</span>
                            </div>
                          </div>
                        </div>

                        <div style={{ marginTop: 14, fontSize: 13.5, fontWeight: 500 }}>This Certificate is awarded to</div>

                        <div
                          style={{
                            marginTop: 6,
                            width: "88%",
                            fontSize: 17,
                            fontWeight: 800,
                            color: "#F5C518",
                            paddingBottom: 3,
                            borderBottom: "1px solid rgba(147,197,253,0.65)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {cert.volunteerName || user?.fullName || "Student Volunteer"}
                        </div>

                        <div style={{ marginTop: 10, fontSize: 13, lineHeight: 1.45, padding: "0 6px" }}>
                          for <strong>Participating</strong> in {cert.eventTitle}, organized by Maatram Foundation.
                        </div>

                        <div style={{ marginTop: "auto", paddingTop: 4, fontSize: 9, color: "rgba(255,255,255,0.55)" }}>
                          {cert.verifiedHours ? `${cert.verifiedHours} hrs · ` : ""}{cert.eventDate || cert.issueDate} · {cert.certificateId}
                        </div>
                      </div>

                      {/* ── Footer: Maatram logo + signature + Sujith Kumar (image) ── */}
                      <img
                        src="/certificate-footer.png"
                        alt="Maatram Foundation — Sujith Kumar, Founder"
                        style={{ display: "block", width: "100%", height: "auto", flexShrink: 0 }}
                      />
                    </div>

                    {/* Feedback Lock Overlay — shown when event completed but feedback not yet given */}
                    {(!cert.unlocked && !cert.feedbackSubmitted) && (
                      <div
                        style={{
                          position: "absolute",
                          inset: 0,
                          background: "rgba(15, 23, 42, 0.52)",
                          backdropFilter: "blur(3px)",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "16px",
                          zIndex: 5,
                          borderRadius: 0,
                        }}
                      >
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setSelectedFeedbackCert(cert); }}
                          style={{
                            background: "#FACC15",
                            color: "#000000",
                            border: "none",
                            borderRadius: 10,
                            padding: "10px 18px",
                            fontSize: 13.5,
                            fontWeight: 900,
                            boxShadow: "0 4px 14px rgba(0,0,0,0.35)",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <Star size={15} fill="#000" color="#000" /> Submit Feedback to Unlock
                        </button>
                        <span style={{ color: "#FEF08A", fontSize: 11, fontWeight: 700, marginTop: 6 }}>
                          🔒 Event Completed · Rate & Unlock
                        </span>
                      </div>
                    )}

                    {/* Category chip */}
                    <span
                      style={{
                        position: "absolute",
                        top: 12,
                        left: 14,
                        fontSize: 12.5,
                        fontWeight: 800,
                        color: "#B45309",
                        background: "#FFFFFF",
                        border: "1.5px solid #FDE68A",
                        padding: "5px 12px",
                        borderRadius: 999,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {cert.eventCategory || "Volunteering"}
                    </span>

                    {/* Verified badge */}
                    <span
                      style={{
                        position: "absolute",
                        top: 12,
                        right: 14,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        fontSize: 12.5,
                        fontWeight: 800,
                        color: "#166534",
                        background: "#DCFCE7",
                        border: "1.5px solid #86EFAC",
                        padding: "5px 12px",
                        borderRadius: 999,
                      }}
                    >
                      <CheckCircle2 size={14} /> Verified
                    </span>
                  </div>

                  {/* Body */}
                  <div style={{ padding: "20px 22px 22px", display: "flex", flexDirection: "column", flex: 1 }}>
                    <h4 style={{ margin: "0 0 6px", fontSize: 20, fontWeight: 900, color: "#0F172A", lineHeight: 1.3 }}>
                      {cert.eventTitle}
                    </h4>
                    <p style={{ margin: "0 0 16px", fontSize: 14, color: "#64748B" }}>
                      Awarded to <strong style={{ color: "#0F172A" }}>{cert.volunteerName || user?.fullName}</strong>
                    </p>

                    <div style={{ display: "flex", gap: 6, flexWrap: "nowrap", marginBottom: 14 }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#F8FAFC", border: "1px solid #FBEBB0", borderRadius: 10, padding: "6px 9px", fontSize: 12, whiteSpace: "nowrap", flexShrink: 0, fontWeight: 700, color: "#334155" }}>
                        <Calendar size={14} color="#D97706" /> {cert.eventDate || cert.issueDate}
                      </span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#F8FAFC", border: "1px solid #FBEBB0", borderRadius: 10, padding: "6px 9px", fontSize: 12, whiteSpace: "nowrap", flexShrink: 0, fontWeight: 700, color: "#334155" }}>
                        <Clock size={14} color="#F59E0B" /> {cert.verifiedHours} Hours
                      </span>
                      {cert.pointsAwarded ? (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#FFFBEB", border: "1px solid #FDE68A", borderRadius: 10, padding: "6px 9px", fontSize: 12, whiteSpace: "nowrap", flexShrink: 0, fontWeight: 800, color: "#B45309" }}>
                          <Star size={14} color="#F59E0B" fill="#F59E0B" /> +{cert.pointsAwarded} pts
                        </span>
                      ) : null}
                    </div>

                    <div
                      style={{
                        fontSize: 12,
                        fontFamily: "monospace",
                        color: "#64748B",
                        background: "#F8FAFC",
                        border: "1.5px dashed #CBD5E1",
                        borderRadius: 10,
                        padding: "8px 12px",
                        marginBottom: 18,
                        wordBreak: "break-all",
                      }}
                    >
                      ID: {cert.certificateId}
                    </div>

                    {/* Actions */}
                    <div style={{ display: "flex", gap: 10, marginTop: "auto" }}>
                      {(!cert.unlocked && !cert.feedbackSubmitted) ? (
                        /* Locked: feedback required first */
                        <button
                          type="button"
                          onClick={() => setSelectedFeedbackCert(cert)}
                          style={{
                            flex: 1,
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 6,
                            padding: "12px",
                            borderRadius: 12,
                            border: "none",
                            background: "#FACC15",
                            color: "#000000",
                            fontSize: 13.5,
                            fontWeight: 900,
                            cursor: "pointer",
                            boxShadow: "0 4px 12px rgba(234,179,8,0.35)",
                          }}
                        >
                          <Star size={15} fill="#000" color="#000" /> Submit Feedback to Unlock
                        </button>
                      ) : (
                        /* Unlocked: show Preview + Download + LinkedIn */
                        <>
                          <button
                            type="button"
                            onClick={() => openCertificate?.(cert)}
                            style={{
                              flex: 1,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 6,
                              padding: "11px 12px",
                              borderRadius: 12,
                              border: "1.5px solid #CBD5E1",
                              background: "#FFFFFF",
                              color: "#0F172A",
                              fontSize: 13.5,
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            <Eye size={15} /> Preview
                          </button>

                          <button
                            type="button"
                            onClick={() => openCertificate?.(cert)}
                            style={{
                              flex: 1.4,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 6,
                              padding: "11px 12px",
                              borderRadius: 12,
                              border: "none",
                              background: "#FFD629",
                              color: "#0F172A",
                              fontSize: 13.5,
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            <Download size={15} /> Download PDF
                          </button>

                          <button
                            type="button"
                            onClick={() => openLinkedInShare?.({
                              volunteerName: cert.volunteerName || user?.fullName,
                              eventTitle: cert.eventTitle,
                              hours: cert.verifiedHours,
                              category: cert.eventCategory,
                              date: cert.eventDate || cert.issueDate,
                              certificateId: cert.certificateId,
                            })}
                            title="Share on LinkedIn"
                            style={{
                              width: 44,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              borderRadius: 12,
                              border: "none",
                              background: "#0A66C2",
                              color: "#FFFFFF",
                              cursor: "pointer",
                            }}
                          >
                            <Share2 size={16} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════════
          TAB 4: MY LINKEDIN CONTENT (Ready-to-Use Post Generator)
      ══════════════════════════════════════════════════════════════════════ */}
      {dashboardSection === "linkedin" && (
        <div style={{ marginTop: 8 }}>
          {/* Redesigned LinkedIn Content & Certificate Studio Banner */}
          <div
            style={{
              background: "linear-gradient(135deg, #0A192F 0%, #102A54 55%, #0A66C2 100%)",
              borderRadius: 22,
              padding: "24px 28px",
              marginBottom: 24,
              color: "#FFFFFF",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 18,
              boxShadow: "0 12px 30px rgba(10, 25, 47, 0.18)",
              position: "relative",
              overflow: "hidden",
            }}
          >
            <div style={{ maxWidth: 640 }}>
              <h2 style={{ fontSize: 26, fontWeight: 900, margin: "0 0 6px", color: "#FFFFFF", letterSpacing: "-0.02em" }}>
                Share Your Impact &amp; Official Certificates
              </h2>
              <p style={{ margin: 0, fontSize: 13.5, color: "#CBD5E1", lineHeight: 1.5 }}>
                Pick from 5 detailed AI-crafted post styles for every milestone or certificate, then share directly to LinkedIn with your Certificate PNG ready to paste (`Ctrl+V`) or attach.
              </p>
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <div style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 14, padding: "10px 16px", textAlign: "center", minWidth: 95 }}>
                <div style={{ fontSize: 20, fontWeight: 900, color: "#FDE047" }}>{allCertificates.length}</div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#E2E8F0", textTransform: "uppercase" }}>Certificates</div>
              </div>
              <div style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 14, padding: "10px 16px", textAlign: "center", minWidth: 95 }}>
                <div style={{ fontSize: 20, fontWeight: 900, color: "#FFFFFF" }}>{userPoints}</div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#E2E8F0", textTransform: "uppercase" }}>Points</div>
              </div>
            </div>
          </div>

          {(() => {
            const completedEvents = applications.filter((a) => a.status === "Completed");
            const certPosts = (allCertificates || []).map((c, idx) => ({
              id: `post_cert_${c.certificateId || idx}`,
              type: "certificate",
              tag: "Official Certificate",
              eventTitle: c.eventTitle,
              hours: c.verifiedHours || 4,
              points: c.pointsAwarded || 50,
              cert: c,
              headline: `Participation Certificate: ${c.eventTitle}`,
              content:
                c.linkedInPost ||
                `I am proud to share that I have completed the volunteering initiative for "${c.eventTitle}" with Maatram Foundation! Dedicated ${c.verifiedHours || 4} hours to empower deserving youth. Grateful to be part of this impactful journey. #MaatramFoundation #Volunteering #SocialImpact #StudentLeadership`,
            }));

            const eventPosts = completedEvents
              .filter((a) => !certificates.some((c) => c.eventTitle === (a.opportunityTitle || a.event?.title)))
              .map((a, idx) => ({
                id: `post_event_${idx}`,
                type: "event",
                tag: "Event Completion",
                eventTitle: a.opportunityTitle || a.event?.title || "Community Drive",
                hours: a.event?.durationHours || 4,
                points: a.event?.points || 50,
                cert: {
                  volunteerName: user?.fullName || user?.name || "Student Volunteer",
                  eventTitle: a.opportunityTitle || a.event?.title || "Community Drive",
                  verifiedHours: a.event?.durationHours || 4,
                  eventDate: a.eventDate || "2026",
                  certificateId: a.certificateId || a.referenceId || "MF-CERT-2026",
                },
                headline: `Completed Initiative: ${a.opportunityTitle || a.event?.title || "Community Drive"}`,
                content: `I am proud to share that I have successfully completed the volunteering initiative for "${a.opportunityTitle || a.event?.title || "Community Service"}" with Maatram Foundation!\n\nDedicated ${a.event?.durationHours || 4} hours to creating meaningful community impact. Grateful to be part of the change!\n\n"Thank you for being part of the Maatram community. Your contribution is helping us build a better tomorrow!"\n\n#MaatramFoundation #Volunteering #SocialImpact #StudentLeadership`,
              }));

            const postsToShare = [
              {
                id: "post_summary",
                type: "summary",
                tag: "Volunteering Journey Summary",
                eventTitle: "Maatram Volunteering Milestone",
                hours: verifiedHours,
                points: userPoints,
                cert: allCertificates?.[0] || null,
                headline: `Milestone Achieved: ${userPoints} Points & ${verifiedHours} Verified Community Service Hours`,
                content: `Proud to share my volunteering milestone with Maatram Foundation! 🌟\n\nOver the past months, I have dedicated ${verifiedHours} hours on-ground and earned ${userPoints} leadership points empowering deserving high school students and rural communities.\n\nVolunteering has helped me sharpen my communication, team coordination, and empathetic leadership skills.\n\nThank you to the mentors and coordinators at Maatram Foundation for building this platform! 🤝\n\n#MaatramFoundation #Volunteering #SocialImpact #StudentLeadership #CommunityFirst`,
              },
              ...certPosts,
              ...eventPosts,
            ];

            const authorName = user?.name || user?.fullName || "Student Volunteer";
            const authorAvatar = user?.avatar || user?.profilePhoto || "";
            const renderPost = (text) =>
              text.split(/(#[A-Za-z0-9_]+)/g).map((part, i) =>
                part.startsWith("#") ? (
                  <span key={i} style={{ color: "#0A66C2", fontWeight: 700 }}>{part}</span>
                ) : (
                  part
                )
              );

            return (
              <>
                <style>{`
                  .lk-grid-4 {
                    display: grid;
                    grid-template-columns: repeat(4, minmax(0, 1fr));
                    gap: 16px;
                    align-items: stretch;
                  }
                  @media (max-width: 1280px) {
                    .lk-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                  }
                  @media (max-width: 680px) {
                    .lk-grid-4 { grid-template-columns: minmax(0, 1fr); }
                  }
                  .lk-post-scroll {
                    height: 195px;
                    overflow-y: auto;
                    padding-right: 6px;
                    scrollbar-width: thin;
                    scrollbar-color: #CBD5E1 transparent;
                  }
                  .lk-post-scroll::-webkit-scrollbar {
                    width: 5px;
                  }
                  .lk-post-scroll::-webkit-scrollbar-thumb {
                    background: #CBD5E1;
                    border-radius: 99px;
                  }
                  .lk-post-scroll::-webkit-scrollbar-thumb:hover {
                    background: #94A3B8;
                  }
                `}</style>
                <div className="lk-grid-4">
                  {postsToShare.map((postItem, idx) => {
                    const aiData = aiSuggestionsMap[postItem.id];
                    const selectedAiIdx = aiSelectedIdxMap[postItem.id] ?? 0;
                    const activeSuggestion = aiData?.list?.[selectedAiIdx];
                    const displayHeadline = activeSuggestion?.headline || postItem.headline;
                    const displayContent = activeSuggestion?.content || postItem.content;
                    const isGenerating = aiLoadingId === postItem.id;
                    const isSharing = sharingPostId === postItem.id;

                    return (
                      <div
                        key={postItem.id}
                        style={{
                          background: "#FFFFFF",
                          borderRadius: 18,
                          border: "1.5px solid #E2E8F0",
                          boxShadow: "0 8px 22px rgba(15, 23, 42, 0.06)",
                          overflow: "hidden",
                          display: "flex",
                          flexDirection: "column",
                          height: "100%",
                          minWidth: 0,
                        }}
                      >
                        {/* Top Accent & Header */}
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 8,
                            padding: "11px 14px",
                            background: "linear-gradient(90deg, #FFFBEB 0%, #FFFFFF 100%)",
                            borderBottom: "1px solid #FDE68A",
                          }}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, fontWeight: 800, color: "#92400E", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            <span
                              style={{
                                width: 24,
                                height: 24,
                                borderRadius: 7,
                                background: "#FACC15",
                                color: "#111827",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                              }}
                            >
                              <Share2 size={12} />
                            </span>
                            <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{postItem.tag}</span>
                          </span>

                          <button
                            type="button"
                            disabled={isGenerating}
                            onClick={() => handleGenerateAISuggestions(postItem)}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              padding: "5px 10px",
                              borderRadius: 999,
                              border: "1px solid #C4B5FD",
                              background: isGenerating ? "#EDE9FE" : "linear-gradient(135deg, #F5F3FF 0%, #EDE9FE 100%)",
                              color: "#5B21B6",
                              fontSize: 11,
                              fontWeight: 800,
                              cursor: isGenerating ? "wait" : "pointer",
                              whiteSpace: "nowrap",
                              flexShrink: 0,
                            }}
                          >
                            <Sparkles size={11} />
                            {isGenerating ? "Loading..." : aiData ? "Top 5 AI" : "Suggest Top 5"}
                          </button>
                        </div>

                        <div style={{ padding: "14px 14px 16px", display: "flex", flexDirection: "column", flex: 1 }}>
                          <h3
                            style={{
                              margin: "0 0 10px",
                              fontSize: 14.5,
                              fontWeight: 900,
                              color: "#0F172A",
                              lineHeight: 1.35,
                              display: "-webkit-box",
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: "vertical",
                              overflow: "hidden",
                              minHeight: 39,
                            }}
                            title={displayHeadline}
                          >
                            {displayHeadline}
                          </h3>

                          {/* 5 AI Suggestion Tone Selector Tabs */}
                          {aiData?.list?.length > 0 && (
                            <div style={{ marginBottom: 10 }}>
                              <div style={{ fontSize: 10, fontWeight: 800, color: "#6D28D9", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 5 }}>
                                ✨ Top 5 Detailed Suggestions ({aiData.provider === "groq" ? "Groq" : aiData.provider === "openai" ? "OpenAI" : "AI"}):
                              </div>
                              <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                                {aiData.list.map((opt, oIdx) => {
                                  const active = selectedAiIdx === oIdx;
                                  return (
                                    <button
                                      key={oIdx}
                                      type="button"
                                      onClick={() => setAiSelectedIdxMap((prev) => ({ ...prev, [postItem.id]: oIdx }))}
                                      style={{
                                        padding: "4px 8px",
                                        borderRadius: 999,
                                        fontSize: 10.5,
                                        fontWeight: 700,
                                        cursor: "pointer",
                                        border: active ? "1.5px solid #0A66C2" : "1px solid #CBD5E1",
                                        background: active ? "#EFF6FF" : "#F8FAFC",
                                        color: active ? "#0A66C2" : "#475569",
                                      }}
                                    >
                                      {oIdx + 1}. {opt.tone}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Compact Equal-Height Sliding LinkedIn Post Preview */}
                          <div
                            style={{
                              background: "#F8FAFC",
                              border: "1px solid #E2E8F0",
                              borderRadius: 14,
                              padding: 12,
                              marginBottom: 12,
                              flex: 1,
                              display: "flex",
                              flexDirection: "column",
                              justifyContent: "space-between",
                              gap: 10,
                            }}
                          >
                            <div>
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                                  {authorAvatar ? (
                                    <img
                                      src={authorAvatar}
                                      alt={authorName}
                                      style={{ width: 34, height: 34, borderRadius: "50%", objectFit: "cover", border: "2px solid #FACC15", flexShrink: 0 }}
                                    />
                                  ) : (
                                    <div
                                      style={{
                                        width: 34,
                                        height: 34,
                                        borderRadius: "50%",
                                        background: "linear-gradient(135deg, #FFD629 0%, #F59E0B 100%)",
                                        color: "#0F172A",
                                        fontWeight: 900,
                                        fontSize: 14,
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        flexShrink: 0,
                                      }}
                                    >
                                      {authorName.charAt(0).toUpperCase()}
                                    </div>
                                  )}
                                  <div style={{ lineHeight: 1.2, minWidth: 0 }}>
                                    <strong style={{ display: "block", fontSize: 12.5, color: "#0F172A", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{authorName}</strong>
                                    <span style={{ fontSize: 10.5, color: "#64748B" }}>Maatram Volunteer</span>
                                  </div>
                                </div>
                                <span style={{ fontSize: 10, fontWeight: 700, color: "#64748B", background: "#E2E8F0", padding: "2px 7px", borderRadius: 999, whiteSpace: "nowrap" }}>
                                  Slide ↕
                                </span>
                              </div>

                              <div className="lk-post-scroll" style={{ fontSize: 12.5, color: "#1E293B", lineHeight: 1.55, whiteSpace: "pre-wrap" }}>
                                {renderPost(displayContent)}
                              </div>
                            </div>

                            {/* Compact Certificate Attachment Badge */}
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 8,
                                padding: "8px 10px",
                                borderRadius: 10,
                                background: "linear-gradient(135deg, #1D42A6 0%, #13296B 100%)",
                                border: "1px solid #F5C518",
                                color: "#FFFFFF",
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
                                <Award size={15} color="#F5C518" style={{ flexShrink: 0 }} />
                                <div style={{ fontSize: 11, fontWeight: 700, color: "#FFFFFF", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                  {postItem.cert?.eventTitle || postItem.eventTitle || "Certificate PNG"}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={async () => {
                                  const certObj = postItem.cert || {
                                    volunteerName: authorName,
                                    eventTitle: postItem.eventTitle || "Maatram Volunteering Milestone",
                                    verifiedHours: verifiedHours || 4,
                                    issueDate: new Date().toLocaleDateString(),
                                    certificateId: `MF-IMPACT-${userPoints}PTS`,
                                  };
                                  const { blob, filename } = await generateCertificatePng(certObj, authorName);
                                  if (blob) {
                                    const u = URL.createObjectURL(blob);
                                    const a = document.createElement("a");
                                    a.href = u;
                                    a.download = filename;
                                    document.body.appendChild(a);
                                    a.click();
                                    document.body.removeChild(a);
                                    setTimeout(() => URL.revokeObjectURL(u), 3000);
                                    showToast("Certificate PNG downloaded!");
                                  }
                                }}
                                style={{
                                  background: "rgba(255,255,255,0.16)",
                                  border: "1px solid rgba(255,255,255,0.3)",
                                  color: "#FFFFFF",
                                  borderRadius: 6,
                                  padding: "3px 8px",
                                  fontSize: 10.5,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 3,
                                  flexShrink: 0,
                                }}
                              >
                                <Download size={11} /> PNG
                              </button>
                            </div>
                          </div>

                          {/* Compact Action Buttons */}
                          <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(displayContent);
                                  setCopiedIndex(idx);
                                  showToast("Content copied to clipboard!");
                                  setTimeout(() => setCopiedIndex(null), 3000);
                                } catch (e) {
                                  showToast("Failed to copy automatically", "error");
                                }
                              }}
                              style={{
                                flex: 1,
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 5,
                                padding: "9px 10px",
                                borderRadius: 10,
                                border: copiedIndex === idx ? "1.5px solid #86EFAC" : "1.5px solid #CBD5E1",
                                background: copiedIndex === idx ? "#DCFCE7" : "#FFFFFF",
                                color: copiedIndex === idx ? "#15803D" : "#0F172A",
                                fontWeight: 800,
                                fontSize: 12,
                                cursor: "pointer",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {copiedIndex === idx ? <Check size={14} /> : <Copy size={14} />}
                              {copiedIndex === idx ? "Copied!" : "Copy"}
                            </button>

                            <button
                              type="button"
                              disabled={isSharing}
                              onClick={() => handleShareLinkedInWithCert(postItem, displayContent)}
                              style={{
                                flex: 1.5,
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 5,
                                padding: "9px 10px",
                                borderRadius: 10,
                                border: "none",
                                background: "linear-gradient(135deg, #0A66C2 0%, #004182 100%)",
                                color: "#FFFFFF",
                                fontWeight: 800,
                                fontSize: 12,
                                cursor: isSharing ? "wait" : "pointer",
                                boxShadow: "0 4px 12px rgba(10, 102, 194, 0.25)",
                                whiteSpace: "nowrap",
                              }}
                            >
                              <Share2 size={13} />
                              {isSharing ? "Sharing..." : "Share + Cert"}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════════
          TAB 5: MY POINTS (Volunteer Points Ledger & Tier Breakdown)
      ══════════════════════════════════════════════════════════════════════ */}
      {dashboardSection === "points" && (
        <div style={{ marginTop: 8 }}>
          {/* Header Card */}
          <div
            className="sd-points-head"
            style={{
              background: "linear-gradient(135deg, #FFFBEB 0%, #FEF08A 60%, #FDE047 100%)",
              border: "1px solid #FDE68A",
              borderRadius: 18,
              padding: "24px 28px",
              color: "#422006",
              marginBottom: 24,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 16,
            }}
          >
            <div>
              <span style={{ fontSize: 11, fontWeight: 800, color: "#A16207", letterSpacing: 1.5, textTransform: "uppercase" }}>
                RECOGNITION METRIC
              </span>
              <h2 style={{ fontSize: 28, fontWeight: 900, margin: "4px 0" }}>
                {userPoints} <span style={{ fontSize: 16, fontWeight: 600, color: "#854D0E" }}>Total Impact Points</span>
              </h2>
              <p style={{ margin: 0, fontSize: 13.5, color: "#713F12" }}>
                Current Recognition Level: <strong>{currentTier.name}</strong> • Next Milestone: <strong>{targetPts} pts</strong>
              </p>
            </div>

            <div style={{ background: "#FFFFFF", backdropFilter: "blur(8px)", padding: "14px 22px", borderRadius: 14, textAlign: "center", border: "1px solid #FDE68A" }}>
              <div style={{ fontSize: 11, color: "#A16207", fontWeight: 700, textTransform: "uppercase" }}>Verified Hours</div>
              <div style={{ fontSize: 24, fontWeight: 900, color: "#854D0E" }}>{verifiedHours} hrs</div>
            </div>
          </div>

          {/* Points Transactions Ledger */}
          <div style={{ background: "#FFFFFF", borderRadius: 16, border: "1px solid #FBEBB0", overflow: "hidden" }}>
            <div style={{ padding: "18px 24px", borderBottom: "1px solid #F1F5F9", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: "#0F172A" }}>
                Points Ledger &amp; Transaction History
              </h3>
              <span style={{ fontSize: 12.5, color: "#64748B" }}>{pointsHistory.length} Transactions</span>
            </div>

            {pointsHistory.length === 0 ? (
              <div style={{ padding: "48px 20px", textAlign: "center", color: "#64748B" }}>
                <Coins size={40} color="#CBD5E1" style={{ marginBottom: 12 }} />
                <h4 style={{ margin: "0 0 6px", color: "#1E293B", fontSize: 16, fontWeight: 800 }}>No Points Transactions Yet</h4>
                <p style={{ margin: 0, fontSize: 13.5 }}>
                  Participate in volunteer drives. When an event is marked as completed by administrators, points will be credited directly here.
                </p>
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: "#F8FAFC", borderBottom: "1px solid #FBEBB0", textAlign: "left" }}>
                      <th style={{ padding: "12px 18px", color: "#475569", fontWeight: 700, fontSize: 11, textTransform: "uppercase" }}>Date</th>
                      <th style={{ padding: "12px 18px", color: "#475569", fontWeight: 700, fontSize: 11, textTransform: "uppercase" }}>Type</th>
                      <th style={{ padding: "12px 18px", color: "#475569", fontWeight: 700, fontSize: 11, textTransform: "uppercase" }}>Points</th>
                      <th style={{ padding: "12px 18px", color: "#475569", fontWeight: 700, fontSize: 11, textTransform: "uppercase" }}>Reason &amp; Activity</th>
                      <th style={{ padding: "12px 18px", color: "#475569", fontWeight: 700, fontSize: 11, textTransform: "uppercase" }}>Audited By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pointsHistory.map((tx) => {
                      const isCredit = tx.type === "CREDIT";
                      return (
                        <tr key={tx._id || tx.id} style={{ borderBottom: "1px solid #F1F5F9" }}>
                          <td style={{ padding: "14px 18px", color: "#64748B" }}>
                            {tx.createdAt || tx.date ? new Date(tx.createdAt || tx.date).toLocaleDateString("en-IN") : "—"}
                          </td>
                          <td style={{ padding: "14px 18px" }}>
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 800,
                                padding: "3px 8px",
                                borderRadius: 6,
                                background: isCredit ? "#DCFCE7" : "#FEE2E2",
                                color: isCredit ? "#15803D" : "#B91C1C",
                              }}
                            >
                              {tx.type || "CREDIT"}
                            </span>
                          </td>
                          <td style={{ padding: "14px 18px", fontWeight: 800, color: isCredit ? "#15803D" : "#B91C1C" }}>
                            {isCredit ? `+${tx.points}` : `-${tx.points}`} pts
                          </td>
                          <td style={{ padding: "14px 18px", color: "#1E293B" }}>
                            <strong>{tx.reason}</strong>
                            {tx.adminRemarks && (
                              <div style={{ fontSize: 11.5, color: "#64748B", marginTop: 2 }}>
                                {tx.adminRemarks}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: "14px 18px", color: "#475569", fontSize: 12 }}>
                            {tx.adminName || "Admin Coordinator"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════════
          TAB 6: PARTICIPATION HISTORY (Full Searchable Activity Records)
      ══════════════════════════════════════════════════════════════════════ */}
      {dashboardSection === "history" && (
        <div style={{ marginTop: 8 }}>
          {/* Header */}
          <h2 style={{ fontSize: 26, fontWeight: 900, margin: "0 0 18px", color: "#0F172A" }}>
            My Complete Activity History <span style={{ color: "#F59E0B" }}>.</span>
          </h2>

          {/* Search & Status Filter Controls — single row */}
          <div
            style={{
              background: "#FFFFFF",
              borderRadius: 16,
              border: "1px solid #FBEBB0",
              padding: "14px 20px",
              marginBottom: 20,
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div style={{ position: "relative", flex: "1 1 260px", minWidth: 200 }}>
              <Search size={15} color="#94A3B8" style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }} />
              <input
                type="text"
                placeholder="Search history by title or location..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px 9px 34px",
                  borderRadius: 8,
                  border: "1px solid #CBD5E1",
                  fontSize: 13,
                  outline: "none",
                }}
              />
            </div>

            <div style={{ display: "flex", gap: 6, flexWrap: "nowrap", flexShrink: 0 }}>
              {["All", "Completed", "Approved", "Pending"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setHistoryStatus(st)}
                  style={{
                    padding: "7px 14px",
                    borderRadius: 999,
                    border: historyStatus === st ? "1.5px solid #EAB308" : "1px solid #CBD5E1",
                    background: historyStatus === st ? "#FFD629" : "#FFFFFF",
                    color: historyStatus === st ? "#0F172A" : "#475569",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* History Event Cards Grid — every registered / completed event is stored here */}
          {(() => {
            const items = (applications || []).map((a) => {
              const base = a.opportunity || a.event || {};
              const aid = String(a.opportunityId || a.eventId || base._id || base.id || "");
              const full =
                (opportunities || []).find((o) => {
                  const oid = String(o.id || o._id || "");
                  return (
                    (aid && oid === aid) ||
                    (a.opportunityTitle || "").toLowerCase() === (o.title || "").toLowerCase()
                  );
                }) || {};
              const ev = {
                ...base,
                ...full,
                id: full.id || full._id || base.id || base._id || aid,
                title: full.title || a.opportunityTitle || base.title || "Community Volunteering Drive",
                date:
                  full.date ||
                  base.date ||
                  a.eventDate ||
                  (a.createdAt ? new Date(a.createdAt).toLocaleDateString("en-IN") : ""),
                category: full.category || base.category || a.category || "Volunteering",
              };
              return {
                key: a._id || a.id || ev.id,
                app: a,
                ev,
                statusKey: isAppDone(a) ? "Completed" : a.status || "Pending",
              };
            });

            const filtered = items.filter((it) => {
              const q = historySearch.trim().toLowerCase();
              const matchSearch =
                !q ||
                (it.ev.title || "").toLowerCase().includes(q) ||
                (it.ev.category || "").toLowerCase().includes(q) ||
                (it.ev.location || "").toLowerCase().includes(q);
              const matchCat =
                historyCategory === "All" ||
                (it.ev.category || "").toLowerCase().includes(historyCategory.toLowerCase());
              const matchStatus = historyStatus === "All" || it.statusKey === historyStatus;
              return matchSearch && matchCat && matchStatus;
            });

            if (filtered.length === 0) {
              return (
                <div style={{ background: "#FFFFFF", borderRadius: 16, border: "1px solid #FBEBB0", padding: "48px 20px", textAlign: "center", color: "#64748B" }}>
                  <History size={40} color="#CBD5E1" style={{ marginBottom: 12 }} />
                  <h4 style={{ margin: "0 0 6px", color: "#1E293B", fontSize: 16, fontWeight: 800 }}>No Participation Records Found</h4>
                  <p style={{ margin: 0, fontSize: 13.5 }}>
                    Your event registrations and completed drives will be automatically archived here.
                  </p>
                </div>
              );
            }

            return (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 320px))", justifyContent: "start", gap: 20 }}>
                {filtered.map((it) => (
                  <EventCard
                    key={it.key}
                    ev={it.ev}
                    app={it.app}
                    applications={applications}
                    width={null}
                    compact
                    onRegister={quickRegister}
                    onViewDetails={(e) => setPreviewEvent(e)}
                    onMyApplication={() => navigate("/applications")}
                    onCheckIn={(e) => openQRAttendance(e)}
                  />
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* EVENT PREVIEW POPUP */}
      {previewEvent && (
        <EventPreviewModal
          event={previewEvent}
          applications={applications}
          onClose={() => setPreviewEvent(null)}
          onFullDetails={(ev) => {
            setPreviewEvent(null);
            navigate(`/opportunities/${ev.id || ev._id}`);
          }}
          onRegister={async (ev) => {
            setPreviewEvent(null);
            await quickRegister(ev);
          }}
          onMyApplication={() => {
            setPreviewEvent(null);
            navigate("/applications");
          }}
        />
      )}

      {/* FEEDBACK MODAL — submit feedback to unlock certificate */}
      <EventFeedbackModal
        isOpen={Boolean(selectedFeedbackCert)}
        certificate={selectedFeedbackCert}
        onClose={() => setSelectedFeedbackCert(null)}
        onFeedbackSuccess={(result) => {
          const unlockedCert = { ...(selectedFeedbackCert || {}), ...(result && typeof result === "object" ? result : {}) };
          setUnlockedCertificates((prev) => {
            const next = new Set(prev);
            if (unlockedCert.certificateId) next.add(unlockedCert.certificateId);
            if (unlockedCert.eventId) next.add(unlockedCert.eventId);
            if (unlockedCert.eventTitle) next.add(unlockedCert.eventTitle);
            return next;
          });
          showToast("🎉 Feedback submitted! Your certificate is now unlocked.");
          setSelectedFeedbackCert(null);
          setTimeout(() => openCertificate?.(unlockedCert), 400);
        }}
      />

    </div>
  );
}