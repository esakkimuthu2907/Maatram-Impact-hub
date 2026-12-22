// frontend/src/pages/hackathon/HackathonPortalShell.jsx
import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users, Compass, FileText, Calendar, Award, LogOut, Menu, X,
  LayoutDashboard, ShieldCheck, Bell, ArrowLeft,
  ChevronDown, Upload, Lock, ListChecks,
} from "lucide-react";
import MaatramLogo from "../../components/common/MaatramLogo";
import { hackathonAPI } from "../../api/hackathonAPI";
import { useApp } from "../../context/AppContext";
import HackathonStudentPortal, { TeamDetail } from "./HackathonStudentPortal";
import HackathonAdminPortal from "./HackathonAdminPortal";
import { HackathonMentorPortal, HackathonEvaluatorPortal } from "./HackathonMentorEvaluator";
import "./Hackathon.css";

const STUDENT_CATS = [
  { key: "problems", label: "Problem Statements", icon: Compass },
  { key: "team", label: "Team & Mentor", icon: Users },
  { key: "submission", label: "Idea Submission", icon: FileText },
  { key: "schedules", label: "Schedules & Slots", icon: Calendar },
  { key: "results", label: "Results", icon: Award },
];

const ADMIN_CATS = [
  { key: "overview", label: "Overview & Reports", icon: LayoutDashboard },
  { key: "teams", label: "Teams & Users", icon: Users },
  { key: "problems", label: "Problems & Settings", icon: Compass },
  { key: "submissions", label: "Submissions & Reviews", icon: FileText },
  { key: "schedules", label: "Schedules & Results", icon: ShieldCheck },
];

// Sidebar extras: nested links under "Idea Submission"
const MOBILE_BP = 900; // px: below this the sidebar is a slide-in drawer

const NAV_STYLES = `
.mhx-toggle { display:grid; place-items:center; width:38px; height:38px; border:1px solid #E5E7EB; border-radius:10px; background:#fff; color:#17130a; cursor:pointer; flex:none; }
.mhx-toggle:hover { background:#F9FAFB; }
.mhx-toggle:focus-visible { outline:2px solid #17130a; outline-offset:2px; }
@media (min-width:901px) {
  .mh-shell:not(.mhx-collapsed) .mhx-topbar-toggle { display:none; }
  .mhx-collapsed.mh-shell { grid-template-columns:minmax(0,1fr) !important; }
  .mhx-collapsed .mh-sidebar { display:none !important; }
  .mhx-collapsed .mh-main { margin-left:0 !important; width:100% !important; max-width:none !important; }
}
.mh-sidebar-brand { padding-bottom:8px !important; margin-bottom:0 !important; }
.mh-sidebar-nav { padding-top:6px !important; margin-top:0 !important; }
.mh-sidebar-brand-title { font-size:19px !important; }
.mh-sidebar-brand-sub { font-size:14px !important; }
.mhx-chev { margin-left:auto; transition:transform .2s ease; opacity:.7; }
.mhx-chev.open { transform:rotate(180deg); }
.mhx-sub { display:block; }
.mhx-sub-inner { display:block; }
.mhx-rail { position:relative; margin:6px 0 8px 24px; padding-left:14px; display:flex; flex-direction:column; gap:3px; border-left:2px solid #FBE38A; }
.mhx-link { position:relative; display:flex; align-items:center; gap:10px; width:100%; text-align:left; background:transparent; padding:9px 10px; border:1px solid transparent; border-radius:10px; font:600 14px inherit; font-family:inherit; color:#4B5563; cursor:pointer; transition:background .15s, color .15s, box-shadow .15s, border-color .15s; }
.mhx-link::before { content:""; position:absolute; left:-19px; top:50%; width:8px; height:8px; margin-top:-4px; border-radius:50%; background:#fff; border:2px solid #FBE38A; transition:background .15s, border-color .15s, transform .15s; }
.mhx-link:hover { background:#F9FAFB; color:#17130a; }
.mhx-link:focus { outline:none; }
.mhx-link:focus-visible { outline:2px solid #17130a; outline-offset:1px; }
.mhx-link.active { background:#fff; border-color:#E5E7EB; box-shadow:0 1px 3px rgba(0,0,0,.08); color:#17130a; font-weight:800; }
.mhx-link.active::before { background:#F5C518; border-color:#F5C518; transform:scale(1.25); }
.mhx-ico { display:grid; place-items:center; flex:none; width:26px; height:26px; border-radius:8px; background:#fff; border:1px solid #E5E7EB; color:#6B7280; transition:background .15s, color .15s; }
.mhx-link.active .mhx-ico { background:#fff; border-color:#F5C518; color:#17130a; }
.mhx-label { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mhx-pill { flex:none; min-width:20px; padding:1px 7px; border-radius:999px; background:#17130a; color:#fff; font-size:11px; font-weight:800; text-align:center; }
.mhx-link.locked { color:#9CA3AF; }
@media (prefers-reduced-motion: reduce) { .mhx-sub, .mhx-chev { transition:none; } }

/* Shorter top bar */
.mh-topbar { min-height:0 !important; height:48px !important; padding-top:0 !important; padding-bottom:0 !important; }
.mh-topbar .mhx-toggle { width:32px; height:32px; }
.mh-topbar .mh-btn { padding:4px 10px !important; min-height:0 !important; }
.mh-topbar .mh-select { padding-top:4px !important; padding-bottom:4px !important; height:32px; }

/* User menu in the top bar */
.mhx-user { position:relative; }
.mhx-user-btn { display:flex; align-items:center; gap:8px; padding:3px 10px 3px 4px; border:1px solid #E5E7EB; border-radius:999px; background:#fff; font:700 13px inherit; font-family:inherit; color:#17130a; cursor:pointer; transition:border-color .15s, background .15s, box-shadow .15s; }
.mhx-user-btn:hover, .mhx-user-btn[aria-expanded="true"] { border-color:#F5C518; background:#FFFBEB; box-shadow:0 0 0 3px rgba(245,197,24,.2); }
.mhx-avatar { display:grid; place-items:center; flex:none; width:28px; height:28px; border-radius:50%; background:linear-gradient(135deg,#F5C518,#FF9F1C); color:#17130a; font-size:13px; font-weight:800; }
.mhx-user-name { max-width:140px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mhx-user-btn svg { color:#6B7280; transition:transform .2s ease; }
.mhx-user-btn[aria-expanded="true"] svg { transform:rotate(180deg); }
.mhx-bell { position:relative; display:grid; place-items:center; flex:none; width:36px; height:36px; border:1px solid #E5E7EB; border-radius:50%; background:#fff; color:#17130a; cursor:pointer; transition:border-color .15s, background .15s, box-shadow .15s; }
.mhx-bell:hover { border-color:#F5C518; background:#FFFBEB; box-shadow:0 0 0 3px rgba(245,197,24,.2); }
.mhx-bell:focus-visible { outline:2px solid #17130a; outline-offset:2px; }
.mhx-bell-count { position:absolute; top:-5px; right:-5px; min-width:18px; height:18px; padding:0 5px; border-radius:999px; background:#DC2626; color:#fff; font-size:10.5px; font-weight:800; line-height:18px; text-align:center; box-shadow:0 0 0 2px #fff; }
.mhx-notif-wrap { position:relative; }
.mhx-bell[aria-expanded="true"] { border-color:#F5C518; background:#FFFBEB; box-shadow:0 0 0 3px rgba(245,197,24,.2); }
.mhx-notif { position:absolute; top:calc(100% + 10px); right:0; width:340px; max-width:calc(100vw - 24px); background:#fff; border:1px solid #E5E7EB; border-radius:16px; box-shadow:0 16px 40px -12px rgba(23,19,10,.25); z-index:60; overflow:hidden; }
.mhx-notif-head { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:14px 16px 12px; border-bottom:1px solid #EEF0F3; }
.mhx-notif-head b { font-size:15px; color:#111827; }
.mhx-notif-link { border:0; background:transparent; padding:0; font:700 12.5px inherit; font-family:inherit; color:#1E3A8A; cursor:pointer; }
.mhx-notif-link:hover { text-decoration:underline; }
.mhx-notif-list { list-style:none; margin:0; padding:6px; max-height:380px; overflow-y:auto; }
.mhx-notif-item { display:flex; gap:10px; padding:10px; border-radius:10px; }
.mhx-notif-item:hover { background:#F9FAFB; }
.mhx-notif-item.unread { background:#FFFBEB; }
.mhx-notif-dot { flex:none; width:8px; height:8px; margin-top:6px; border-radius:50%; background:transparent; }
.mhx-notif-item.unread .mhx-notif-dot { background:#F5C518; box-shadow:0 0 0 3px rgba(245,197,24,.25); }
.mhx-notif-body { min-width:0; flex:1; }
.mhx-notif-body b { display:block; font-size:13.5px; color:#111827; }
.mhx-notif-body p { margin:2px 0 4px; font-size:13px; line-height:1.4; color:#4B5563; overflow-wrap:anywhere; }
.mhx-notif-body small { font-size:11.5px; color:#9CA3AF; }
.mhx-notif-empty { padding:30px 16px; text-align:center; font-size:13.5px; color:#6B7280; }
@media (prefers-reduced-motion: reduce) { .mhx-user-btn svg { transition:none; } }
.mhx-user-btn:focus-visible { outline:2px solid #17130a; outline-offset:2px; }
.mhx-menu { position:absolute; top:calc(100% + 8px); right:0; width:250px; padding:8px; background:#fff; border:1px solid #E5E7EB; border-radius:14px; box-shadow:0 16px 40px -12px rgba(23,19,10,.25); z-index:60; }
.mhx-menu-head { padding:10px 12px 12px; margin-bottom:6px; border-bottom:1px solid #EEF0F3; }
.mhx-menu-head b { display:block; font-size:15px; color:#111827; }
.mhx-menu-head small { display:block; margin-top:2px; font-size:12.5px; color:#94A3B8; overflow-wrap:anywhere; }
.mhx-menu-item { display:flex; align-items:center; gap:12px; width:100%; padding:10px 12px; border:0; border-radius:10px; background:transparent; font:600 14px inherit; font-family:inherit; color:#1F2937; text-align:left; cursor:pointer; }
.mhx-menu-item:hover { background:#F9FAFB; }
.mhx-menu-item.danger { color:#DC2626; }
.mhx-menu-item.danger:hover { background:#FEF2F2; }
.mhx-menu-sep { height:1px; margin:6px 0; background:#EEF0F3; }
`;

// Full registration details of any team, for the admin "Teams & Users" tab
function AdminTeamDetails({ teams }) {
  const [selected, setSelected] = useState(0);
  if (!Array.isArray(teams) || teams.length === 0) {
    return <div className="mh-card" style={{ marginBottom: 16 }}>No registered teams received from the server yet.</div>;
  }
  const team = teams[selected] || teams[0];
  return (
    <div style={{ marginBottom: 20 }}>
      <select className="mh-select" style={{ maxWidth: 360, marginBottom: 14 }} value={selected} onChange={(e) => setSelected(Number(e.target.value))}>
        {teams.map((t, i) => <option key={t.teamId || i} value={i}>{t.teamName} ({t.teamId})</option>)}
      </select>
      <TeamDetail team={team} members={[]} />
    </div>
  );
}

export default function HackathonPortalShell() {
  const navigate = useNavigate();
  const { user, logout } = useApp();

  const userRole = String(user?.role || "student").toLowerCase();
  const isAdmin =
    userRole === "admin" ||
    userRole === "super_admin" ||
    userRole === "hackathon_admin" ||
    (user?.email || "").toLowerCase() === "admin@maatram.org";
  const defaultPortal = isAdmin
    ? "admin"
    : userRole === "evaluator"
      ? "evaluator"
      : userRole === "mentor"
        ? "mentor"
        : "student";

  const [portalMode, setPortalMode] = useState(defaultPortal);
  const [studentCat, setStudentCat] = useState("team");
  const [adminCat, setAdminCat] = useState("overview");
  const [ideaOpen, setIdeaOpen] = useState(true); // Phase 1 / Phase 2 links under Idea Submission
  const [subTab, setSubTab] = useState("phase1"); // Idea Submission page: phase1 | phase2
  const [teamSub, setTeamSub] = useState("details"); // Team & Mentor page: details | progress
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false); // sidebar starts open, on the left of the menu button

  // notifications panel (bell in the top bar)
  const [notifOpen, setNotifOpen] = useState(false);
  const [readIds, setReadIds] = useState([]); // marked as read on this screen
  const notifRef = useRef(null);
  useEffect(() => {
    if (!notifOpen) return;
    const onDown = (e) => { if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setNotifOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [notifOpen]);

  // user menu (name in the top bar)
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);
  useEffect(() => {
    if (!userMenuOpen) return;
    const onDown = (e) => { if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setUserMenuOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setUserMenuOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [userMenuOpen]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") setMobileOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // phones: slide the drawer in/out; desktop: hide/show the whole sidebar
  const toggleSidebar = () => {
    if (window.matchMedia(`(max-width: ${MOBILE_BP}px)`).matches) {
      setMobileOpen((o) => !o);
    } else {
      setCollapsed((c) => !c);
    }
  };

  const [meData, setMeData] = useState(null);
  const [problems, setProblems] = useState([]);
  const [adminOverview, setAdminOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [meRes, psRes] = await Promise.all([
        hackathonAPI.getMyHackathon().catch(() => null),
        hackathonAPI.getProblems().catch(() => null),
      ]);
      if (meRes?.data) setMeData(meRes.data);
      if (psRes?.data) setProblems(psRes.data);
      if (isAdmin) {
        const admRes = await hackathonAPI.getAdminOverview().catch(() => null);
        if (admRes?.data) setAdminOverview(admRes.data);
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // leaving Idea Submission resets its submenu to open for the next visit
  useEffect(() => {
    if (studentCat !== "submission") setIdeaOpen(true);
  }, [studentCat]);

  const navItems = portalMode === "admin" ? ADMIN_CATS : portalMode === "student" ? STUDENT_CATS : [];
  const activeKey = portalMode === "admin" ? adminCat : studentCat;
  const setActiveKey = (k) => {
    // clicking Idea Submission while already on it just opens/closes its Phase 1 / Phase 2 links
    if (portalMode === "student" && (k === "submission" || k === "team") && studentCat === k) {
      setIdeaOpen((o) => !o);
      return;
    }
    if (portalMode === "admin") setAdminCat(k);
    else setStudentCat(k);
    if (portalMode === "student" && k === "submission") {
      setIdeaOpen(true);
      setSubTab("phase1"); // opening Idea Submission lands on Phase 1
    }
    if (portalMode === "student" && k === "team") {
      setIdeaOpen(true);
      setTeamSub("details"); // opening Team & Mentor lands on Team Details
    }
    setMobileOpen(false);
  };

  // Nested links shown under "Idea Submission"
  const phase2Unlocked = Boolean(meData?.phase2Unlocked);
  const ideaSub = [
    { key: "phase1", label: "Phase 1", icon: FileText },
    { key: "phase2", label: "Phase 2", icon: phase2Unlocked ? Upload : Lock, locked: !phase2Unlocked },
  ];
  const teamSubLinks = [
    { key: "details", label: "Team Details", icon: Users },
    { key: "progress", label: "Progress Tracker", icon: ListChecks },
  ];
  const goSub = (cat, k) => {
    setIdeaOpen(true);
    setStudentCat(cat);
    if (cat === "team") setTeamSub(k);
    else setSubTab(k);
    setMobileOpen(false);
  };

  return (
    <div className={`mh-shell ${collapsed ? "mhx-collapsed" : ""}`}>
      <style>{NAV_STYLES}</style>

      {/* Clean White & Yellow Left Sidebar (5 categories) */}
      <aside className={`mh-sidebar ${mobileOpen ? "open" : ""}`}>
        <div
          className="mh-sidebar-brand"
          style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 8, position: "relative", background: "#fff" }}
        >
          <MaatramLogo size="sm" showTagline={false} />
          <div>
            <div className="mh-sidebar-brand-title">Maatram HackForge</div>
            <div className="mh-sidebar-brand-sub">{meData?.settings?.edition || "2026–27"}</div>
          </div>
          <button
            type="button"
            className="mhx-toggle"
            style={{ position: "absolute", top: 8, right: 8, width: 34, height: 34 }}
            title="Close sidebar"
            aria-label="Close sidebar"
            onClick={toggleSidebar}
          >
            <Menu size={18} />
          </button>
        </div>

        <nav className="mh-sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            const hasSub = portalMode === "student" && (item.key === "submission" || item.key === "team");
            const open = hasSub && activeKey === item.key && ideaOpen;
            const links = item.key === "team" ? teamSubLinks : ideaSub;
            const currentSub = item.key === "team" ? teamSub : subTab;
            return (
              <React.Fragment key={item.key}>
                <button
                  type="button"
                  className={`mh-nav-item ${activeKey === item.key ? "active" : ""}`}
                  onClick={() => setActiveKey(item.key)}
                  aria-expanded={hasSub ? open : undefined}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                  {hasSub && <ChevronDown size={15} className={`mhx-chev ${open ? "open" : ""}`} />}
                </button>

                {hasSub && open && (
                  <div className="mhx-sub">
                    <div className="mhx-sub-inner">
                      <div className="mhx-rail">
                        {links.map(({ key, label, icon: SubIcon, count, locked }) => (
                          <button
                            key={key}
                            type="button"
                            tabIndex={open ? 0 : -1}
                            title={label}
                            className={`mhx-link ${currentSub === key ? "active" : ""} ${locked ? "locked" : ""}`}
                            onClick={() => goSub(item.key, key)}
                          >
                            <span className="mhx-ico"><SubIcon size={14} /></span>
                            <span className="mhx-label">{label}</span>
                            {count > 0 && <span className="mhx-pill">{count}</span>}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
          {(portalMode === "mentor" || portalMode === "evaluator") && (
            <button type="button" className="mh-nav-item active">
              <LayoutDashboard size={17} />
              <span>{portalMode === "mentor" ? "Mentor Dashboard" : "Evaluator Dashboard"}</span>
            </button>
          )}
        </nav>

        <div style={{ padding: 12, borderTop: "1px solid #E5E7EB", display: "flex", flexDirection: "column", gap: 4 }}>
          <button className="mh-nav-item" onClick={() => navigate("/dashboard")}>
            <ArrowLeft size={15} /> Back to Impact Hub
          </button>
          <button className="mh-nav-item" onClick={() => { logout(); navigate("/login"); }}>
            <LogOut size={15} /> Logout
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="mh-main">
        <header className="mh-topbar" style={{ background: "#fff" }}>
          <div className="mh-topbar-left">
            <button type="button" className="mhx-toggle mhx-topbar-toggle" title={collapsed ? "Open sidebar" : "Close sidebar"} aria-label="Toggle sidebar" aria-expanded={!collapsed || mobileOpen} onClick={toggleSidebar}>
              <Menu size={18} />
            </button>
            {portalMode !== "student" && <span className="mh-role-chip">{portalMode}</span>}
          </div>

          <div className="mh-topbar-right">
            {isAdmin && (
              <select
                className="mh-select"
                style={{ width: 170 }}
                value={portalMode}
                onChange={(e) => setPortalMode(e.target.value)}
                title="Switch Portal View"
              >
                <option value="admin">Hackathon Admin</option>
                <option value="student">Student / Team View</option>
                <option value="mentor">Mentor Portal</option>
                <option value="evaluator">Evaluator Portal</option>
              </select>
            )}
            {(() => {
              const list = Array.isArray(meData?.notifications) ? meData.notifications : [];
              const idOf = (n, i) => String(n.id ?? n._id ?? i);
              const isUnread = (n, i) => !n.read && !readIds.includes(idOf(n, i));
              const unread = list.filter(isUnread).length;
              const when = (d) => (d ? new Date(d).toLocaleString() : "");
              return (
                <div className="mhx-notif-wrap" ref={notifRef}>
                  <button
                    type="button"
                    className="mhx-bell"
                    onClick={() => { setNotifOpen((o) => !o); setUserMenuOpen(false); }}
                    title="Notifications"
                    aria-label={`Notifications, ${unread} unread`}
                    aria-haspopup="dialog"
                    aria-expanded={notifOpen}
                  >
                    <Bell size={17} />
                    {unread > 0 && <span className="mhx-bell-count">{unread > 9 ? "9+" : unread}</span>}
                  </button>

                  {notifOpen && (
                    <div className="mhx-notif" role="dialog" aria-label="Notifications">
                      <div className="mhx-notif-head">
                        <b>Notifications</b>
                        {unread > 0 && (
                          <button type="button" className="mhx-notif-link" onClick={() => setReadIds(list.map(idOf))}>
                            Mark all as read
                          </button>
                        )}
                      </div>
                      {list.length === 0 ? (
                        <div className="mhx-notif-empty">You're all caught up. No notifications yet.</div>
                      ) : (
                        <ul className="mhx-notif-list">
                          {list.map((n, i) => (
                            <li key={idOf(n, i)} className={`mhx-notif-item ${isUnread(n, i) ? "unread" : ""}`}>
                              <span className="mhx-notif-dot" />
                              <div className="mhx-notif-body">
                                <b>{n.title || n.type || "Notification"}</b>
                                {(n.message || n.body || n.text) && <p>{n.message || n.body || n.text}</p>}
                                {when(n.createdAt || n.date) && <small>{when(n.createdAt || n.date)}</small>}
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
            <div className="mhx-user" ref={userMenuRef}>
              <button
                type="button"
                className="mhx-user-btn"
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                onClick={() => { setUserMenuOpen((o) => !o); setNotifOpen(false); }}
              >
                <span className="mhx-avatar" aria-hidden="true">
                  {(user?.fullName || user?.name || "U").trim().charAt(0).toUpperCase()}
                </span>
                <span className="mhx-user-name">{user?.fullName || user?.name || "User"}</span>
                <ChevronDown size={14} />
              </button>

              {userMenuOpen && (
                <div className="mhx-menu" role="menu">
                  <div className="mhx-menu-head">
                    <b>{user?.fullName || user?.name || "User"}</b>
                    {user?.email && <small>{user.email}</small>}
                  </div>
                  <button type="button" role="menuitem" className="mhx-menu-item" onClick={() => { setUserMenuOpen(false); navigate("/dashboard"); }}>
                    <ArrowLeft size={17} /> Back to Impact Hub
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mh-content">
          {loading && !meData && !adminOverview ? (
            <div className="mh-card">Loading Maatram HackForge Portal...</div>
          ) : portalMode === "admin" ? (
            <>
              {adminCat === "teams" && <AdminTeamDetails teams={adminOverview?.teams} />}
              <HackathonAdminPortal cat={adminCat} overview={adminOverview} refresh={loadAll} />
            </>
          ) : portalMode === "mentor" ? (
            <HackathonMentorPortal />
          ) : portalMode === "evaluator" ? (
            <HackathonEvaluatorPortal />
          ) : (
            <HackathonStudentPortal
              cat={studentCat}
              setCat={setStudentCat}
              subTab={subTab}
              setSubTab={setSubTab}
              teamSub={teamSub}
              setTeamSub={setTeamSub}
              onToggleSidebar={toggleSidebar}
              meData={meData}
              problems={problems}
              refresh={loadAll}
            />
          )}
        </main>
      </div>
    </div>
  );
}