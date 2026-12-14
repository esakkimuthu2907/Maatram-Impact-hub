// frontend/src/pages/student/NotificationsPage.jsx
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCircle2,
  Check,
  Inbox,
  Award,
  Users,
  XCircle,
  Radio,
} from "lucide-react";

import { useApp } from "../../context/AppContext";
import "./StudentDashboard.css";
import "./NotificationsPage.css";

/* Which tab / section a notification belongs to.
   1) an explicit type wins; 2) otherwise the title, message and link are checked,
   so an approval message always lands in Approvals, a connection message in Connect, etc. */
const groupOf = (n) => {
  const type = String(n?.type || "").toLowerCase();
  if (type === "approval" || type === "rejection") return "Approvals";
  if (type === "points") return "Points";
  if (type === "connect") return "Connect";

  const text = `${n?.title || ""} ${n?.message || ""} ${n?.link || ""}`.toLowerCase();
  if (/connect|connection|friend request|messag/.test(text)) return "Connect";
  if (/approv|reject|declin|application|applied|registration/.test(text)) return "Approvals";
  if (/\bpoints?\b|certificate|badge|leaderboard|hours credited/.test(text)) return "Points";
  return "Announcements";
};

const GROUPS = [
  { key: "Approvals", icon: CheckCircle2, color: "#16A34A" },
  { key: "Points", icon: Award, color: "#EAB308" },
  { key: "Connect", icon: Users, color: "#0066CC" },
  { key: "Announcements", icon: Radio, color: "#8B5CF6" },
];

const TABS = ["All", ...GROUPS.map((g) => g.key)];

export default function NotificationsPage() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useApp();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("All"); // All | Approvals | Points | Connect | Announcements

  const allNotifs = notifications || [];

  // Count per tab (shown on the pills)
  const countFor = (tab) =>
    tab === "All" ? allNotifs.length : allNotifs.filter((n) => groupOf(n) === tab).length;

  const filteredNotifs = allNotifs.filter((n) => activeTab === "All" || groupOf(n) === activeTab);

  const getIcon = (notif) => {
    if (String(notif.type).toLowerCase() === "rejection") return <XCircle size={19} color="#DC2626" />;
    switch (groupOf(notif)) {
      case "Approvals":
        return <CheckCircle2 size={19} color="#16A34A" />;
      case "Points":
        return <Award size={19} color="#EAB308" />;
      case "Connect":
        return <Users size={19} color="#0066CC" />;
      default:
        return <Radio size={19} color="#8B5CF6" />;
    }
  };

  const handleCardClick = (notif) => {
    markAsRead(notif._id || notif.id);
    if (notif.link) {
      navigate(notif.link);
    }
  };

  const renderCard = (notif) => (
    <div
      key={notif._id || notif.id}
      className={`notification-item-card ${!notif.isRead ? "unread" : ""}`}
      onClick={() => handleCardClick(notif)}
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 14,
        padding: "16px 20px",
        background: !notif.isRead ? "#F0F7FF" : "#FFFFFF",
        borderRadius: 14,
        border: !notif.isRead ? "1.5px solid #93C5FD" : "1px solid #E2E8F0",
        cursor: "pointer",
        transition: "all 0.15s ease",
      }}
    >
      <div
        style={{
          width: 38,
          height: 38,
          borderRadius: "50%",
          background: !notif.isRead ? "#DBEAFE" : "#F1F5F9",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {getIcon(notif)}
      </div>

      <div style={{ flex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong style={{ fontSize: 14.5, color: "#0F172A" }}>{notif.title}</strong>
          <span style={{ fontSize: 11.5, color: "#94A3B8" }}>
            {new Date(notif.createdAt).toLocaleDateString([], {
              month: "short",
              day: "numeric",
            })}
          </span>
        </div>
        <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "#475569", lineHeight: 1.5 }}>
          {notif.message}
        </p>
        <div className="notif-card-foot">
          {notif.link && <span className="notif-view-link">View details →</span>}
          {!notif.isRead ? (
            <button
              type="button"
              className="notif-read-btn"
              onClick={(e) => {
                e.stopPropagation();
                markAsRead(notif._id || notif.id);
              }}
            >
              <Check size={13} /> Mark as read
            </button>
          ) : (
            <span className="notif-read-done">
              <Check size={13} /> Read
            </span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="dashboard-container notif-page">
      {/* HEADER WITH ACTION */}
      <div className="section-header-row">
        <div>
          <h1 className="page-heading">Live Notifications & Activity Feed</h1>
        </div>

        {unreadCount > 0 && (
          <button className="dash-btn dash-btn-outline" onClick={markAllAsRead}>
            <Check size={16} /> Mark All as Read ({unreadCount})
          </button>
        )}
      </div>

      {/* FILTER TABS */}
      <div className="filter-search-toolbar">
        <div className="format-pills-row">
          {TABS.map((tab) => (
            <button
              key={tab}
              className={`format-pill-btn ${activeTab === tab ? "active" : ""}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
              <span className="notif-pill-count">{countFor(tab)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* NOTIFICATIONS LIST */}
      {filteredNotifs.length === 0 ? (
        <div className="opp-empty-state">
          <Inbox size={42} color="#717784" />
          <h3>No notifications in this category</h3>
          <p>You're all caught up with your updates and event reminders.</p>
        </div>
      ) : activeTab === "All" ? (
        /* ALL: separated into Approvals / Points / Connect / Announcements */
        <div className="notif-groups">
          {GROUPS.map(({ key, icon: Icon, color }) => {
            const items = filteredNotifs.filter((n) => groupOf(n) === key);
            if (items.length === 0) return null;
            return (
              <section key={key} className="notif-group">
                <div className="notif-group-head">
                  <span className="notif-group-ico" style={{ color }}>
                    <Icon size={16} />
                  </span>
                  <h3>{key}</h3>
                  <span className="notif-group-count">{items.length}</span>
                  <span className="notif-group-line" />
                </div>
                <div className="notif-list">{items.map(renderCard)}</div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="notif-list">{filteredNotifs.map(renderCard)}</div>
      )}
    </div>
  );
}