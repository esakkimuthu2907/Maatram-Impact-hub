// frontend/src/pages/hackathon/HackathonPortalShell.jsx
import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users, Compass, FileText, Calendar, Award, LogOut, Menu, X,
  LayoutDashboard, ShieldCheck, Bell, ArrowLeft,
} from "lucide-react";
import MaatramLogo from "../../components/common/MaatramLogo";
import { hackathonAPI } from "../../api/hackathonAPI";
import { useApp } from "../../context/AppContext";
import HackathonStudentPortal, { TeamDetail } from "./HackathonStudentPortal";
import HackathonAdminPortal from "./HackathonAdminPortal";
import { HackathonMentorPortal, HackathonEvaluatorPortal } from "./HackathonMentorEvaluator";
import "./Hackathon.css";

const STUDENT_CATS = [
  { key: "team", label: "Team & Mentor", icon: Users },
  { key: "problems", label: "Problem Statements", icon: Compass },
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
  const [mobileOpen, setMobileOpen] = useState(false);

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

  const navItems = portalMode === "admin" ? ADMIN_CATS : portalMode === "student" ? STUDENT_CATS : [];
  const activeKey = portalMode === "admin" ? adminCat : studentCat;
  const setActiveKey = (k) => {
    if (portalMode === "admin") setAdminCat(k);
    else setStudentCat(k);
    setMobileOpen(false);
  };

  return (
    <div className="mh-shell">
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
          <button className="mh-mobile-toggle mh-btn mh-btn-ghost" style={{ position: "absolute", top: 8, right: 8 }} onClick={() => setMobileOpen(false)}>
            <X size={16} />
          </button>
        </div>

        <nav className="mh-sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                className={`mh-nav-item ${activeKey === item.key ? "active" : ""}`}
                onClick={() => setActiveKey(item.key)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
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
            <button className="mh-mobile-toggle mh-btn mh-btn-ghost" onClick={() => setMobileOpen(true)}>
              <Menu size={18} />
            </button>
            <div className="mh-topbar-title">MAATRAM HACKFORGE 2026–27</div>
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
            <button className="mh-btn mh-btn-ghost" onClick={() => navigate("/hackathon")}>
              Public Site
            </button>
            <button
              className="mh-btn mh-btn-ghost"
              onClick={() => {
                if (portalMode === "student") setStudentCat("results");
              }}
              title="Notifications"
            >
              <Bell size={16} />
              <span>{meData?.notifications?.filter((n) => !n.read).length || 0}</span>
            </button>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#171717" }}>
              {user?.fullName || user?.name || "User"}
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