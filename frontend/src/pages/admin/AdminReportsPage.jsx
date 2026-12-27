import React, { useState } from "react";

// ---------- Sample data (replace with your API data) ----------
const SUMMARY = { students: 15, hours: 120, points: 2400, applications: 8 };

const EVENTS = [
  { id: 1, title: "Palm Tree Volunteering", category: "Environment", date: "2026-11-24", needed: 20, applications: 18, approved: 16 },
  { id: 2, title: "School Career Mentoring", category: "School Visits", date: "2026-11-22", needed: 10, applications: 12, approved: 10 },
  { id: 3, title: "Blood Donation Camp", category: "Health", date: "2026-10-10", needed: 15, applications: 11, approved: 9 },
  { id: 4, title: "Beach Cleanup Drive", category: "Environment", date: "2026-12-05", needed: 25, applications: 14, approved: 11 },
  { id: 5, title: "Digital Literacy Workshop", category: "Education", date: "Upcoming", needed: 8, applications: 8, approved: 8 },
];

// ---------- Icons ----------
const PATHS = {
  users: <><circle cx="9" cy="7" r="4" /><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 3.1a4 4 0 0 1 0 7.8M21 21v-2a4 4 0 0 0-3-3.9" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  award: <><circle cx="12" cy="8" r="6" /><path d="M15.5 12.9 17 22l-5-3-5 3 1.5-9.1" /></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" /></>,
  print: <><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 14h12v8H6z" /></>,
  download: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />,
  refresh: <path d="M3 12a9 9 0 0 1 15.7-6L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.7 6L3 16M3 21v-5h5" />,
  search: <><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
  layers: <path d="m12 2 10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5" />,
  pie: <><path d="M21.2 15.9A10 10 0 1 1 8 2.8" /><path d="M22 12A10 10 0 0 0 12 2v10z" /></>,
};

const Icon = ({ name, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {PATHS[name]}
  </svg>
);

// ---------- Tabs ----------
const completion = (e) => (e.needed ? Math.round((e.approved / e.needed) * 100) : 0);

const TABS = [
  { key: "events", label: "Event Participation", icon: "calendar", heading: "Event-wise Participation" },
  { key: "students", label: "Student Contributions", icon: "users", heading: "Student Contributions" },
  { key: "departments", label: "Department Stats", icon: "layers", heading: "Department Stats" },
  { key: "points", label: "Points Distribution", icon: "award", heading: "Points Distribution" },
  { key: "applications", label: "Application Stats", icon: "pie", heading: "Application Stats" },
];

const EVENT_COLUMNS = [
  { header: "#", value: (e) => e.id, render: (e) => <span className="pill num">{e.id}</span> },
  { header: "Event Title", value: (e) => e.title, render: (e) => <strong>{e.title}</strong> },
  { header: "Category", value: (e) => e.category, render: (e) => <span className="pill outline">{e.category}</span> },
  { header: "Date", value: (e) => e.date, render: (e) => <span className="muted">{e.date}</span> },
  { header: "Volunteers Needed", center: true, value: (e) => e.needed },
  { header: "Applications", center: true, value: (e) => e.applications, render: (e) => <span className="pill blue">{e.applications}</span> },
  { header: "Approved", center: true, value: (e) => e.approved, render: (e) => <span className="pill green">{e.approved}</span> },
  {
    header: "Completion %", center: true, value: (e) => `${completion(e)}%`,
    render: (e) => <span className="pill amber">{completion(e)}%</span>,
  },
];

// Quote every cell, and neutralise values a spreadsheet would run as formulas
const csvCell = (v) => {
  let s = String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

export default function VolunteeringReports({ summary = SUMMARY, events = EVENTS, onRefresh }) {
  const [tab, setTab] = useState("events");
  const [query, setQuery] = useState("");

  const active = TABS.find((t) => t.key === tab);
  const hasTable = tab === "events";
  const q = query.trim().toLowerCase();
  const rows = events.filter((e) =>
    [e.title, e.category, e.date].some((v) => v.toLowerCase().includes(q))
  );

  const exportCSV = () => {
    const lines = [
      EVENT_COLUMNS.map((c) => csvCell(c.header)),
      ...rows.map((r) => EVENT_COLUMNS.map((c) => csvCell(c.value(r)))),
    ];
    const blob = new Blob([lines.map((l) => l.join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "event-participation.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const refresh = () => {
    setQuery("");
    onRefresh?.();
  };

  const stats = [
    { label: "Total Students", value: summary.students, icon: "users", bg: "#fef9c3", fg: "#854d0e" },
    { label: "Total Hours", value: summary.hours, unit: "hrs", icon: "clock", bg: "#e0f2fe", fg: "#0369a1" },
    { label: "Total Points", value: summary.points, unit: "pts", icon: "award", bg: "#fef3c7", fg: "#b45309" },
    { label: "Total Applications", value: summary.applications, icon: "file", bg: "#d1fae5", fg: "#059669" },
  ];

  return (
    <div className="vr">
      <style>{CSS}</style>

      <header className="hero">
        <div className="hero-top">
          <h1>Volunteering Impact Reports</h1>
          <div className="actions">
            <button type="button" className="btn light" onClick={() => window.print()}><Icon name="print" />Print</button>
            <button type="button" className="btn dark" onClick={exportCSV} disabled={!hasTable}><Icon name="download" />Export CSV</button>
            <button type="button" className="btn light" onClick={refresh}><Icon name="refresh" />Refresh</button>
          </div>
        </div>

        <div className="stats">
          {stats.map((s) => (
            <div className="stat" key={s.label}>
              <div className="stat-icon" style={{ background: s.bg, color: s.fg }}><Icon name={s.icon} size={22} /></div>
              <div>
                <div className="stat-label">{s.label}</div>
                <div className="stat-value">{s.value}{s.unit && <small> {s.unit}</small>}</div>
              </div>
            </div>
          ))}
        </div>
      </header>

      <label className="search">
        <Icon name="search" />
        <input value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Search in current tab..." aria-label="Search in current tab" />
      </label>

      <nav className="tabs">
        {TABS.map((t) => (
          <button type="button" key={t.key} className={`tab ${tab === t.key ? "active" : ""}`}
            aria-pressed={tab === t.key} onClick={() => { setTab(t.key); setQuery(""); }}>
            <Icon name={t.icon} />{t.label}
          </button>
        ))}
      </nav>

      <section className="card">
        <div className="card-head"><Icon name={active.icon} size={18} /><h2>{active.heading}</h2></div>
        <div className="table-wrap">
          {hasTable ? (
            <table>
              <thead>
                <tr>{EVENT_COLUMNS.map((c) => <th key={c.header} className={c.center ? "center" : ""}>{c.header}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    {EVENT_COLUMNS.map((c) => (
                      <td key={c.header} className={c.center ? "center" : ""}>{c.render ? c.render(r) : c.value(r)}</td>
                    ))}
                  </tr>
                ))}
                {!rows.length && <tr><td colSpan={EVENT_COLUMNS.length} className="center muted">No matching events</td></tr>}
              </tbody>
            </table>
          ) : (
            <p className="empty">No data connected for this tab yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}

const CSS = `
.vr { width: 100%; max-width: none; margin: 0; padding: 0; font-family: Inter, system-ui, sans-serif; color: #111827; }
.vr * { box-sizing: border-box; }
.vr button { font-family: inherit; cursor: pointer; }
.vr button:disabled { opacity: .5; cursor: not-allowed; }

.hero { position: relative; overflow: hidden; padding: 32px 36px; border-radius: 20px;
  background: linear-gradient(135deg, #fde047 0%, #facc15 50%, #eab308 100%); }
.hero::after { content: ""; position: absolute; top: -50px; right: -60px; width: 200px; height: 200px;
  border-radius: 50%; background: rgba(255,255,255,.1); pointer-events: none; }
.hero-top { position: relative; z-index: 1; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; align-items: center; }
.hero h1 { margin: 0; font-size: 26px; font-weight: 800; letter-spacing: -.02em; }
.actions { display: flex; flex-wrap: wrap; gap: 10px; }
.btn { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 18px; border: 0; border-radius: 9px;
  background: rgba(255,255,255,.65); color: #111827; font-size: 13px; font-weight: 600; }
.btn.dark { background: #111827; color: #facc15; }
.btn.light { background: #fff; border: 1px solid #d7d9de; color: #28344e; }
.btn.light svg { color: #ffc20e; }
.stats { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 30px; }
.stat { display: flex; align-items: center; gap: 12px; min-width: 168px; padding: 14px 20px; background: #fff; border-radius: 14px; }
.stat-icon { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 10px; }
.stat-label { font-size: 11px; font-weight: 500; color: #374151; }
.stat-value { font-size: 22px; font-weight: 800; }
.stat-value small { font-size: 13px; font-weight: 400; color: #374151; }

.search { display: flex; align-items: center; gap: 10px; margin-top: 28px; height: 38px; padding: 0 12px;
  border: 1px solid #e2e8f0; border-radius: 10px; background: #f8fafc; color: #94a3b8; }
.search:focus-within { border-color: #eab308; }
.search input { flex: 1; border: 0; outline: 0; background: transparent; font: inherit; font-size: 13px; color: #111827; }

.tabs { display: flex; flex-wrap: wrap; gap: 9px; margin: 20px 0 24px; }
.tab { display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 20px; border: 2px solid #e2e8f0;
  border-radius: 999px; background: #fff; color: #475569; font-size: 13px; font-weight: 600; }
.tab.active { background: #FBD42A; border-color: #FBD42A; color: #111827; box-shadow: 0 4px 14px rgba(251,212,42,.35); }

.card { border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,.04); }
.card-head { display: flex; align-items: center; gap: 10px; padding: 16px 24px; background: linear-gradient(90deg, #facc15, #fde047); }
.card-head h2 { margin: 0; font-size: 15px; font-weight: 700; }
.table-wrap { padding: 24px; overflow-x: auto; }
.vr table { width: 100%; border-collapse: collapse; font-size: 13px; }
.vr th { padding: 12px 14px; background: #000; color: #fff; text-align: left; font-size: 11px;
  text-transform: uppercase; letter-spacing: .04em; white-space: nowrap; }
.vr td { padding: 11px 14px; border-bottom: 1px solid #f1f5f9; white-space: nowrap; }
.vr .center { text-align: center; }
.muted { color: #64748b; }
.empty { margin: 0; text-align: center; color: #64748b; font-size: 13px; }
.pill { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; }
.pill.num { min-width: 28px; text-align: center; background: #16213d; color: #ffc20e; }
.pill.outline { background: #fff; border: 1px solid #e5e7eb; color: #111827; }
.pill.blue, .pill.green, .pill.amber { min-width: 30px; text-align: center; }
.pill.blue { background: linear-gradient(135deg, #7c3aed, #5b21b6); color: #fff; }
.pill.green { background: linear-gradient(135deg, #0f766e, #115e59); color: #fff; }
.pill.amber { background: linear-gradient(135deg, #db2777, #be185d); color: #fff; }

@media print {
  .actions, .search, .tabs { display: none !important; }
  .vr * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .table-wrap { padding: 8px 0; }
}
`;