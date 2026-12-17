// frontend/src/pages/student/StudentMeetingsPage.jsx
// Volunteer Meetings, Scheduling & Availability Management

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../../context/AppContext";
import { meetingsAPI } from "../../api/meetingsAPI";
import "./StudentMeetingsPage.css";

/* ---------------- Sample data (used only if the server cannot be reached) ---------------- */

const SAMPLE_MEETINGS = [
  {
    id: 1, tag: "NSS", iso: "2026-11-24", time: "10:00 AM – 11:00 AM",
    title: "NSS Planning Discussion", status: "Confirmed",
    desc: "Planning the upcoming NSS activities, volunteer roles and the event schedule for December.",
    coord: "Karthik R", role: "NSS Programme Coordinator", phone: "+91 98765 43210", email: "karthik@maatram.org",
    people: "12 Volunteers", meetLink: "https://meet.google.com/nss-maatram-plan",
    agenda: ["Welcome and review of last month", "December NSS drives and schedule", "Volunteer role allocation", "Points and attendance rules", "Questions and next steps"],
    note: "Keep your college ID ready. Join 5 minutes early.",
  },
  {
    id: 2, tag: "Events", iso: "2026-12-02", time: "2:00 PM – 3:00 PM",
    title: "Event Coordination Meet", status: "Upcoming",
    desc: "Coordination of volunteers, venue and responsibilities for the year-end community event.",
    coord: "Priya S", role: "Events Coordinator", phone: "+91 98412 55671", email: "priya@maatram.org",
    people: "15 Volunteers", meetLink: "https://meet.google.com/evt-coord-meet",
    agenda: ["Event overview and goals", "Venue, logistics and timeline", "Team formation", "Budget and resources", "Open discussion"],
    note: "Come prepared with your preferred team.",
  },
  {
    id: 3, tag: "Outreach", iso: "2026-12-09", time: "4:00 PM – 5:00 PM",
    title: "Community Outreach Briefing", status: "Upcoming",
    desc: "Briefing volunteers on school outreach visits and community drives planned for the new year.",
    coord: "Arun M", role: "Outreach Lead", phone: "+91 99401 22873", email: "arun@maatram.org",
    people: "20 Volunteers", meetLink: "https://meet.google.com/outreach-brief-2026",
    agenda: ["Outreach plan", "School visit safety guidelines", "Reporting and documentation", "Volunteer sign-up"],
    note: "Please read the volunteer code of conduct first.",
  },
  {
    id: 4, past: true, tag: "Orientation", iso: "2026-11-10", time: "11:00 AM – 12:00 PM",
    title: "Volunteer Orientation", status: "Attended",
    desc: "Welcome session introducing Maatram, volunteer roles, points and certificates.",
    coord: "Meena K", role: "Volunteer Manager", phone: "+91 97890 11234", email: "meena@maatram.org",
    people: "30 Volunteers", agenda: ["About Maatram", "Volunteer roles", "Points and certificates", "Using the Impact Hub"],
    note: "Session completed.",
  },
  {
    id: 5, past: true, tag: "Kickoff", iso: "2026-10-28", time: "4:00 PM – 5:00 PM",
    title: "Team Kickoff", status: "Missed",
    desc: "Kick-off meeting to align teams, goals and responsibilities for the semester.",
    coord: "Karthik R", role: "NSS Programme Coordinator", phone: "+91 98765 43210", email: "karthik@maatram.org",
    people: "18 Volunteers", agenda: ["Semester goals", "Team structure", "Responsibilities and timelines"],
    note: "Contact the coordinator for the minutes.",
  },
];

const EXTRA_SLOTS = ["11:30 AM – 12:30 PM", "3:00 PM – 4:00 PM", "5:00 PM – 6:00 PM"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Each category keeps one colour theme everywhere (cards, forms, popup).
// Blue has been replaced by yellow.
const THEMES = {
  nss: ["yellow", "📋"], events: ["violet", "🎉"], outreach: ["green", "🌱"],
  orientation: ["teal", "🎓"], kickoff: ["coral", "🚀"],
};
const FALLBACK_THEMES = [["yellow", "📌"], ["violet", "✨"], ["green", "🤝"], ["teal", "💡"], ["coral", "📣"]];

function themeOf(tag) {
  const name = String(tag).toLowerCase();
  const sum = [...name].reduce((total, ch) => total + ch.charCodeAt(0), 0);
  const [color, icon] = THEMES[name] || FALLBACK_THEMES[sum % FALLBACK_THEMES.length];
  return { className: `t-${color}`, icon };
}

const statusClass = (status) =>
  ["Confirmed", "Attended"].includes(status) ? "good" : ["Missed", "Cancelled"].includes(status) ? "bad" : "warn";

/* ---------------- Helpers ---------------- */

const pad = (n) => String(n).padStart(2, "0");
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function parseDate(value) {
  if (!value) return null;
  // A plain YYYY-MM-DD must be read as a local date, not UTC
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const d = plain ? new Date(+plain[1], +plain[2] - 1, +plain[3]) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

const formatDate = (d, options = { day: "2-digit", month: "short", year: "numeric" }) =>
  d ? d.toLocaleDateString("en-GB", options) : "Date to be announced";

// "10:00 AM – 11:00 AM" -> [{h:10,m:0},{h:11,m:0}]
function parseTimeRange(text = "") {
  return [...text.matchAll(/(\d{1,2}):(\d{2})\s*([AP]M)?/gi)].map(([, h, m, ap]) => {
    let hour = Number(h);
    if (ap) hour = (hour % 12) + (ap.toUpperCase() === "PM" ? 12 : 0);
    return { h: hour, m: Number(m) };
  });
}

function getTimes(m) {
  if (!m.dateObj) return null;
  const [start, end] = parseTimeRange(m.time);
  if (!start) return null;
  const at = (t) => new Date(m.dateObj.getFullYear(), m.dateObj.getMonth(), m.dateObj.getDate(), t.h, t.m);
  const s = at(start);
  return { start: s, end: end ? at(end) : new Date(s.getTime() + 3600000) };
}

// Makes server records and sample records look the same to the UI
function normalize(raw, index) {
  const dateObj = parseDate(raw.iso || raw.date || raw.scheduledAt);
  const coord = typeof raw.coord === "object" && raw.coord ? raw.coord : {};
  const agenda = Array.isArray(raw.agenda)
    ? raw.agenda
    : typeof raw.agenda === "string"
      ? raw.agenda.split("\n").filter(Boolean)
      : [];
  return {
    ...raw,
    key: String(raw._id || raw.id || `meeting-${index}`),
    apiId: raw.id || raw._id,
    dateObj,
    dateKey: dateObj ? toKey(dateObj) : "",
    dateLabel: formatDate(dateObj),
    time: raw.time || [raw.startTime, raw.endTime].filter(Boolean).join(" – ") || "Time to be announced",
    title: raw.title || "Untitled meeting",
    tag: raw.tag || raw.category || "General",
    desc: raw.desc || raw.description || "",
    coord: coord.name || (typeof raw.coord === "string" ? raw.coord : ""),
    role: raw.role || coord.role || "",
    phone: raw.phone || coord.phone || "",
    email: raw.email || coord.email || "",
    location: raw.location || "",
    mode: raw.mode || "Google Meet",
    people: raw.people || "",
    link: /^https?:\/\//i.test(raw.meetLink || raw.link || "") ? raw.meetLink || raw.link : "",
    agenda,
  };
}

function isPast(m, now) {
  if (m.past) return true;
  if (!m.dateObj) return false;
  const times = getTimes(m);
  if (times) return times.end < now;
  return m.dateKey < toKey(now);
}

function statusOf(m, past) {
  if (past) return ["Attended", "Missed", "Cancelled"].includes(m.status) ? m.status : "Completed";
  return m.status || "Upcoming";
}

function relativeDay(m, now) {
  if (!m.dateObj) return "";
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((new Date(m.dateObj).setHours(0, 0, 0, 0) - today) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return days > 1 ? `In ${days} days` : "";
}

function downloadInvite(m) {
  const times = getTimes(m);
  if (!times) return;
  const stamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (s) => String(s).replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Maatram//Volunteer Meetings//EN", "BEGIN:VEVENT",
    `UID:${m.key}@maatram`, `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(times.start)}`, `DTEND:${stamp(times.end)}`,
    `SUMMARY:${esc(m.title)}`, `DESCRIPTION:${esc(`${m.desc}\n${m.link}`)}`,
    `LOCATION:${esc(m.location || m.mode)}`, "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${m.title.replace(/[^\p{L}\p{N}]+/gu, "-")}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const joinMeeting = (link) => window.open(link, "_blank", "noopener,noreferrer");

/* ---------------- Components ---------------- */

function MeetingCard({ m, past, now, response, onView, onRespond }) {
  const status = statusOf(m, past);
  const soon = !past && relativeDay(m, now);
  const theme = themeOf(m.tag);
  return (
    <article className={`mm-card ${theme.className} ${past ? "is-past" : ""}`}>
      <div className="mm-cover">
        <div className="mm-date">
          <b>{m.dateObj ? pad(m.dateObj.getDate()) : "--"}</b>
          <small>{m.dateObj ? formatDate(m.dateObj, { month: "short" }) : "TBA"}</small>
        </div>
        <span className="mm-tag">{m.tag}</span>
        <i aria-hidden="true">{theme.icon}</i>
      </div>
      <div className="mm-card-body">
        <div className="mm-badges">
          <span className={`mm-badge ${statusClass(status)}`}>{status}</span>
          {soon && <span className="mm-badge dark">{soon}</span>}
        </div>
        <h3>{m.title}</h3>
        <p className="mm-meta">
          <span>🕒 {m.time}</span>
          <span>📍 {m.location || m.mode}</span>
        </p>
        {m.desc && <p className="mm-desc">{m.desc}</p>}
        {!past && response && (
          <p className={`mm-reply ${response.response === "available" ? "good" : "bad"}`}>
            Your response: <b>{response.response === "available" ? "Available" : "Unavailable"}</b>
          </p>
        )}
        <div className="mm-actions">
          <button type="button" className="mm-btn" onClick={() => onView(m)}>View details</button>
          {!past && (
            <>
              <button type="button" className="mm-btn" onClick={() => onRespond(m)}>
                {response ? "Change response" : "Set availability"}
              </button>
              <button type="button" className="mm-btn accent" disabled={!m.link} onClick={() => joinMeeting(m.link)}>
                {m.link ? "Join meet →" : "Link not added"}
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

function AvailabilityForm({ m, saved, onSave }) {
  const slots = [...new Set([m.time, ...EXTRA_SLOTS])];
  const [response, setResponse] = useState(saved?.response || "available");
  const [selectedDate, setSelectedDate] = useState(saved?.selectedDate || m.dateKey);
  const [selectedSlot, setSelectedSlot] = useState(saved?.selectedSlot || m.time);
  const [reason, setReason] = useState(saved?.reason || "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const unavailable = response === "unavailable";

  const submit = async (e) => {
    e.preventDefault();
    if (!selectedDate) return setError("Please choose a date.");
    if (unavailable && !reason.trim()) return setError("Please tell us why you cannot attend.");
    setError("");
    setSubmitting(true);
    try {
      await onSave(m, { response, selectedDate, selectedSlot, reason: unavailable ? reason.trim() : "" });
    } catch (err) {
      setError(err?.response?.data?.message || "Could not submit. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className={`mm-form ${themeOf(m.tag).className}`} onSubmit={submit} noValidate>
      <div className="mm-form-head">
        <h3>{m.title}</h3>
        <p>{m.dateLabel} · {m.time}</p>
        {saved && <span className="mm-badge good">✓ Submitted</span>}
      </div>
      <div className="mm-choice" role="radiogroup" aria-label={`Availability for ${m.title}`}>
        {[["available", "Available", "I can attend"], ["unavailable", "Unavailable", "I cannot attend"]].map(
          ([value, label, hint]) => (
            <button
              type="button"
              role="radio"
              aria-checked={response === value}
              key={value}
              className={`${value} ${response === value ? "on" : ""}`}
              onClick={() => { setResponse(value); setError(""); }}
            >
              <b>{label}</b>
              <small>{hint}</small>
            </button>
          )
        )}
      </div>
      <div className="mm-fields">
        <label>
          Preferred date
          <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
        </label>
        <label>
          Time slot
          <select value={selectedSlot} onChange={(e) => setSelectedSlot(e.target.value)}>
            {slots.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
      </div>
      {unavailable && (
        <label>
          Reason
          <textarea
            value={reason}
            maxLength={300}
            placeholder="E.g. exam, family function, travel"
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
      )}
      {error && <p className="mm-error" role="alert">{error}</p>}
      <button type="submit" className="mm-btn primary" disabled={submitting}>
        {submitting ? "Submitting…" : saved ? "Update availability" : "Submit availability"}
      </button>
    </form>
  );
}

function DetailsModal({ m, past, onClose, notify }) {
  const closeRef = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [onClose]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(m.link);
      notify("Meeting link copied");
    } catch {
      notify("Could not copy. Select the link and copy it manually.");
    }
  };

  const facts = [
    ["Date", m.dateLabel],
    ["Time", m.time],
    ["Mode", m.mode],
    ["Status", statusOf(m, past)],
    ["Location", m.location],
    ["Participants", m.people],
  ].filter(([, v]) => v);

  return (
    <div className="mm-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`mm-modal ${themeOf(m.tag).className}`} role="dialog" aria-modal="true" aria-labelledby="mm-modal-title">
        <div className="mm-modal-head">
          <span className="mm-badge dark">{m.tag}</span>
          <h2 id="mm-modal-title">{m.title}</h2>
          <button ref={closeRef} type="button" className="mm-close" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="mm-modal-body">
          <dl className="mm-facts">
            {facts.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          {m.coord && (
            <section className="mm-coord">
              <div className="mm-avatar">{m.coord.charAt(0)}</div>
              <div>
                <b>{m.coord}</b>
                <small>{m.role || "Meeting coordinator"}</small>
                <p>
                  {m.phone && <a href={`tel:${m.phone.replace(/\s/g, "")}`}>{m.phone}</a>}
                  {m.email && <a href={`mailto:${m.email}`}>{m.email}</a>}
                </p>
              </div>
            </section>
          )}
          {m.desc && <section><h4>Description</h4><p>{m.desc}</p></section>}
          {m.agenda.length > 0 && (
            <section>
              <h4>Agenda</h4>
              <ol className="mm-agenda">{m.agenda.map((a, i) => <li key={i}>{a}</li>)}</ol>
            </section>
          )}
          {m.note && <section className="mm-note"><h4>Note for volunteers</h4><p>{m.note}</p></section>}
        </div>
        <div className="mm-modal-foot">
          {!past && (
            <>
              <button type="button" className="mm-btn" disabled={!getTimes(m)} onClick={() => downloadInvite(m)}>
                Add to calendar
              </button>
              <button type="button" className="mm-btn" disabled={!m.link} onClick={copyLink}>Copy link</button>
              <button type="button" className="mm-btn primary" disabled={!m.link} onClick={() => joinMeeting(m.link)}>
                Join meet
              </button>
            </>
          )}
          {past && <button type="button" className="mm-btn primary" onClick={onClose}>Close</button>}
        </div>
      </div>
    </div>
  );
}

function CalendarWidget({ meetings, responses, now, selected, onSelect }) {
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const year = month.getFullYear();
  const mon = month.getMonth();
  const blanks = month.getDay();
  const length = new Date(year, mon + 1, 0).getDate();
  const todayKey = toKey(now);

  const byDay = useMemo(() => {
    const map = {};
    meetings.forEach((m) => {
      if (m.dateKey) (map[m.dateKey] ||= []).push(m);
    });
    return map;
  }, [meetings]);

  const move = (step) => setMonth(new Date(year, mon + step, 1));

  return (
    <aside className="mm-panel mm-calendar">
      <div className="mm-cal-head">
        <h2>{formatDate(month, { month: "long", year: "numeric" })}</h2>
        <div>
          <button type="button" onClick={() => move(-1)} aria-label="Previous month">‹</button>
          <button type="button" onClick={() => setMonth(new Date(now.getFullYear(), now.getMonth(), 1))}>Today</button>
          <button type="button" onClick={() => move(1)} aria-label="Next month">›</button>
        </div>
      </div>
      <div className="mm-cal-grid">
        {WEEKDAYS.map((d) => <span key={d} className="mm-weekday">{d.slice(0, 2)}</span>)}
        {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length }, (_, i) => {
          const key = toKey(new Date(year, mon, i + 1));
          const items = byDay[key] || [];
          const open = items.filter((m) => !isPast(m, now));
          const done = items.length > 0 && open.length === 0;
          const replied = open.length > 0 && open.every((m) => responses[m.key]);
          const cls = [
            items.length && "has",
            replied && "replied",
            done && "done",
            key === todayKey && "today",
            key === selected && "selected",
          ].filter(Boolean).join(" ");
          return (
            <button
              type="button"
              key={key}
              className={cls}
              aria-pressed={key === selected}
              aria-label={`${formatDate(new Date(year, mon, i + 1))}${items.length ? `, ${items.length} meeting` : ""}`}
              onClick={() => onSelect(key === selected ? "" : key)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div className="mm-legend">
        <span><i className="done" />Past</span>
        <span><i className="replied" />Responded</span>
        <span><i className="has" />Awaiting response</span>
        <span><i className="today" />Today</span>
      </div>
    </aside>
  );
}

/* ---------------- Page ---------------- */

export default function StudentMeetingsPage() {
  const { user } = useApp();
  const storageKey = `maatram-availability-${user?._id || user?.id || "guest"}`;

  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [tab, setTab] = useState("upcoming");
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("All");
  const [day, setDay] = useState("");
  const [openKey, setOpenKey] = useState(null);
  const [responses, setResponses] = useState({});
  const [toast, setToast] = useState("");
  const [now, setNow] = useState(() => new Date());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await meetingsAPI.getAll();
      if (!res?.success || !Array.isArray(res.data)) throw new Error("Bad response");
      const userRole = String(user?.role || "student").toLowerCase();
      const userZone = String(user?.zone || "").toLowerCase();
      const filtered = res.data.filter((m) => {
        const aud = String(m.targetAudience || "Both").toLowerCase();
        if (aud === "students" && userRole === "alumni") return false;
        if (aud === "alumni" && userRole !== "alumni") return false;
        const z = String(m.zone || "All Zones").toLowerCase();
        if (z && z !== "all zones" && userZone && z !== userZone) return false;
        return true;
      });
      const normalized = filtered.map(normalize);
      setMeetings(normalized);
      // Hydrate student's own availability responses from backend database records
      const uid = String(user?._id || user?.id || "");
      const uEmail = String(user?.email || "").toLowerCase().trim();
      const serverResponses = {};
      normalized.forEach((m) => {
        const match = (m.availabilities || []).find(
          (a) => (uid && String(a.userId) === uid) || (uEmail && String(a.studentEmail || "").toLowerCase().trim() === uEmail)
        );
        if (match) {
          serverResponses[m.key] = {
            response: match.response,
            selectedDate: match.selectedDate,
            selectedSlot: match.selectedSlot,
            reason: match.reason || "",
          };
        }
      });
      setResponses((prev) => ({ ...prev, ...serverResponses }));
      setOffline(false);
    } catch {
      setMeetings(SAMPLE_MEETINGS.map(normalize));
      setOffline(true);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    try {
      setResponses(JSON.parse(localStorage.getItem(storageKey)) || {});
    } catch {
      setResponses({});
    }
  }, [storageKey]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const saveResponse = async (m, payload) => {
    if (!offline) {
      const res = await meetingsAPI.submitAvailability(m.apiId, payload);
      if (res?.success === false) {
        throw new Error(res.message || "Could not submit availability.");
      }
    }
    setResponses((prev) => {
      const next = { ...prev, [m.key]: payload };
      try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* storage blocked */ }
      return next;
    });
    setToast(offline ? "Saved on this device only (server not reachable)" : "Availability submitted to Admin. Thank you!");
  };

  const upcoming = meetings
    .filter((m) => !isPast(m, now))
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const history = meetings
    .filter((m) => isPast(m, now))
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  const pending = upcoming.filter((m) => !responses[m.key]);
  const attended = history.filter((m) => m.status === "Attended").length;
  const next = upcoming[0];

  const tabs = [
    { key: "upcoming", label: "Upcoming", items: upcoming },
    { key: "availability", label: "Availability", items: upcoming },
    { key: "history", label: "History", items: history },
  ];
  const tags = ["All", ...new Set(meetings.map((m) => m.tag))];
  const search = query.trim().toLowerCase();
  // A date picked on the calendar searches every meeting on that day
  const source = day ? (tab === "availability" ? upcoming : meetings) : tabs.find((t) => t.key === tab).items;
  const visible = source.filter(
    (m) =>
      (!day || m.dateKey === day) &&
      (tag === "All" || m.tag === tag) &&
      (!search || `${m.title} ${m.desc} ${m.coord} ${m.tag}`.toLowerCase().includes(search))
  );

  const openMeeting = meetings.find((m) => m.key === openKey);
  const closeModal = useCallback(() => setOpenKey(null), []);

  const pickTab = (key) => { setTab(key); setDay(""); };
  const respond = (m) => { pickTab("availability"); setQuery(m.title); setTag("All"); };
  const clearFilters = () => { setQuery(""); setTag("All"); setDay(""); };

  return (
    <div className="mm">
      <header className="mm-hero">
        <div>
          <p className="mm-today">{formatDate(now, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
          <h1>Welcome Back, {user?.fullName || "Volunteer"} 👋</h1>
          <p>
            {pending.length
              ? `You have ${pending.length} meeting${pending.length > 1 ? "s" : ""} waiting for your response.`
              : "You are all caught up."}
            {user?.city ? ` · ${user.city}` : ""}
          </p>
        </div>
        {next && (
          <div className="mm-next">
            <small>Next meeting {relativeDay(next, now) && `· ${relativeDay(next, now)}`}</small>
            <b>{next.title}</b>
            <span>{next.dateLabel} · {next.time}</span>
            <div className="mm-actions">
              <button type="button" className="mm-btn" onClick={() => setOpenKey(next.key)}>Details</button>
              <button type="button" className="mm-btn primary" disabled={!next.link} onClick={() => joinMeeting(next.link)}>
                Join meet
              </button>
            </div>
          </div>
        )}
      </header>

      <div className="mm-stats">
        {[
          ["Total meetings", meetings.length, "📅", "t-yellow"],
          ["Upcoming", upcoming.length, "⏰", "t-violet"],
          ["Attended", attended, "🏆", "t-green"],
          ["Awaiting response", pending.length, "✋", "t-coral"],
        ].map(([label, value, icon, theme]) => (
          <div key={label} className={`mm-stat ${theme}`}>
            <span aria-hidden="true">{icon}</span>
            <div>
              <b>{loading ? "–" : value}</b>
              <small>{label}</small>
            </div>
          </div>
        ))}
      </div>

      <div className="mm-layout">
        <main>
          <div className="mm-toolbar">
            <div className="mm-tabs" role="tablist">
              {tabs.map((t) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === t.key}
                  key={t.key}
                  className={tab === t.key ? "on" : ""}
                  onClick={() => { pickTab(t.key); setQuery(""); }}
                >
                  {t.label} <em>{t.items.length}</em>
                </button>
              ))}
            </div>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search meetings"
              aria-label="Search meetings"
            />
            <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Filter by category">
              {tags.map((t) => <option key={t} value={t}>{t === "All" ? "All categories" : t}</option>)}
            </select>
          </div>

          {day && (
            <button type="button" className="mm-filter" onClick={() => setDay("")}>
              {formatDate(parseDate(day))} ✕
            </button>
          )}

          <div className={tab === "availability" ? "mm-forms" : "mm-list"}>
            {loading ? (
              [1, 2, 3].map((i) => <div key={i} className="mm-skeleton" />)
            ) : visible.length === 0 ? (
              <div className="mm-panel mm-empty">
                <b>No meetings found</b>
                <p>Try another tab, date or search.</p>
                {(query || tag !== "All" || day) && (
                  <button type="button" className="mm-btn" onClick={clearFilters}>Clear filters</button>
                )}
              </div>
            ) : tab === "availability" ? (
              visible.map((m) => (
                <AvailabilityForm
                  key={`${m.key}-${responses[m.key] ? "saved" : "new"}`}
                  m={m}
                  saved={responses[m.key]}
                  onSave={saveResponse}
                />
              ))
            ) : (
              visible.map((m) => (
                <MeetingCard
                  key={m.key}
                  m={m}
                  now={now}
                  past={isPast(m, now)}
                  response={responses[m.key]}
                  onView={(x) => setOpenKey(x.key)}
                  onRespond={respond}
                />
              ))
            )}
          </div>
        </main>

        <CalendarWidget meetings={meetings} responses={responses} now={now} selected={day} onSelect={setDay} />
      </div>

      {openMeeting && (
        <DetailsModal m={openMeeting} past={isPast(openMeeting, now)} onClose={closeModal} notify={setToast} />
      )}
      <div className="mm-toast-area" aria-live="polite">
        {toast && <div className="mm-toast">{toast}</div>}
      </div>
    </div>
  );
}