// frontend/src/pages/AdminDashboard.jsx
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  Calendar,
  Clock,
  Award,
  CheckCircle2,
  Clock3,
  FileCheck,
  PlusCircle,
  GraduationCap,
  MapPin,
  Edit3,
  Trash2,
  Eye,
  Star,
  FileText,
} from "lucide-react";

import { useApp } from "../../context/AppContext";
import { adminAPI } from "../../api/adminAPI";
import { eventsAPI } from "../../api/eventsAPI";
import "../student/StudentDashboard.css";
import "./AdminEventsPage.css";

const adminTheme = `
/* Navy and white theme for the admin summary row */
.adm-summary-cards-row .adm-summary-card {
  background: #ffffff !important;
  border: 1px solid #eeeeee !important;
  border-radius: 12px !important;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06) !important;
}

.adm-summary-cards-row .adm-summary-circle-icon {
  background: #1A305D !important;
  color: #ffffff !important;
  box-shadow: none !important;
}

.adm-summary-cards-row .adm-summary-value,
.adm-summary-cards-row .adm-summary-label {
  color: #111111 !important;
}

.adm-post-event-btn {
  background: #1A305D !important;
  color: #ffffff !important;
  border: none !important;
  border-radius: 12px !important;
  box-shadow: none !important;
}

.adm-post-event-btn:hover {
  background: #12213F !important;
}

.adm-post-event-btn:focus-visible {
  outline: 3px solid #1A305D;
  outline-offset: 2px;
}
`;

export default function AdminDashboard() {
  const {
    user,
    events = [],
    opportunities = [],
    applications = [],
    deleteOpportunity,
    showToast,
  } = useApp();
  const [statsData, setStatsData] = useState(null);
  const [userList, setUserList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rejectionReminders, setRejectionReminders] = useState([]);
  const [approvingRejectionId, setApprovingRejectionId] = useState(null);

  // Fetch KPI & Analytics Data
  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [statsRes, usersRes, remRes] = await Promise.allSettled([
        adminAPI.getStats(),
        adminAPI.getUsers(),
        eventsAPI.getRejectionReminders(),
      ]);
      if (statsRes.status === "fulfilled" && statsRes.value?.data) {
        setStatsData(statsRes.value.data);
      }
      if (usersRes.status === "fulfilled" && usersRes.value?.data) {
        setUserList(usersRes.value.data);
      }
      if (remRes.status === "fulfilled" && Array.isArray(remRes.value?.data)) {
        setRejectionReminders(remRes.value.data);
      }
    } catch (err) {
      console.warn("Could not fetch admin KPIs:", err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
    const handleSync = () => {
      loadDashboardData();
    };
    window.addEventListener("storage", handleSync);
    window.addEventListener("maatram_event_completed", handleSync);
    return () => {
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("maatram_event_completed", handleSync);
    };
  }, []);

  const allOpps = opportunities.length > 0 ? opportunities : events;
  const displayEvents = allOpps.slice(0, 3);

  // Dynamic real-time metrics computed directly from database
  const studentUsers = userList.filter((u) => u.role === "student");
  const alumniUsers = userList.filter((u) => u.role === "alumni");
  const activeStudentUsers = studentUsers.filter((u) => u.status === "active");

  const totalRegisteredStudents = statsData?.kpis?.totalRegisteredStudents ?? studentUsers.length;
  const totalActiveVolunteers = statsData?.kpis?.totalActiveVolunteers ?? activeStudentUsers.length;
  const totalRegisteredAlumni = statsData?.kpis?.totalRegisteredAlumni ?? alumniUsers.length;
  const totalApplications =
    statsData?.kpis?.pendingApplications !== undefined
      ? (statsData.kpis.pendingApplications || 0) + (statsData.kpis.approvedVolunteers || 0)
      : applications.length;
  const openEventsCount = allOpps.filter(
    (e) => e.status !== "Completed" && e.eventStatus !== "Completed" && !e.pointsDistributed
  ).length;

  const kpis = {
    totalRegisteredStudents,
    totalActiveVolunteers,
    totalRegisteredAlumni,
    totalEvents: openEventsCount,
    totalInterests: totalApplications,
    pendingApplications:
      statsData?.kpis?.pendingApplications ?? applications.filter((a) => a.status === "Pending").length,
    approvedVolunteers:
      statsData?.kpis?.approvedVolunteers ?? applications.filter((a) => a.status === "Approved").length,
    completedEvents: allOpps.filter(
      (e) => e.status === "Completed" || e.eventStatus === "Completed" || Boolean(e.pointsDistributed)
    ).length,
    totalVolunteerContributions:
      statsData?.kpis?.totalVolunteerContributions ?? statsData?.kpis?.totalVerifiedHours ?? 0,
    totalPointsDistributed: statsData?.kpis?.totalPointsDistributed ?? 0,
  };

  const handleDeleteEvent = async (eventId, title) => {
    if (window.confirm(`Are you sure you want to delete "${title}"? This action cannot be undone.`)) {
      try {
        if (deleteOpportunity) {
          await deleteOpportunity(eventId);
        }
        showToast(`Event "${title}" deleted successfully!`);
      } catch (err) {
        showToast(err.message || "Failed to delete event", "error");
      }
    }
  };

  return (
    // White page background (was grey)
    <div className="dashboard-container" style={{ background: "#FFFFFF", minHeight: "100vh" }}>
      <style>{adminTheme}</style>

      {/* 0. MAATRAM FOUNDATION BANNER IMAGE */}
      <div className="adm-top-image-banner">
        <img
          src="/images/admin-hero-banner.jpg"
          alt="Maatram Foundation"
          className="adm-top-image-banner-img"
        />
      </div>

      {/* 1. TOP BANNER */}
      <div className="adm-banner-hero">
        <div className="adm-banner-left">
          <h1 className="adm-banner-title">
            Welcome, <span>{user?.fullName || "Admin"}</span>!
          </h1>
          <p className="adm-banner-sub">
            You have {openEventsCount} open events, {kpis.totalActiveVolunteers} active volunteers, and{" "}
            {kpis.totalRegisteredAlumni} registered alumni leads.
          </p>
        </div>

        <div className="adm-banner-stats-row">
          <div className="adm-banner-stat-item">
            <Calendar size={20} className="stat-icon" />
            <strong>{kpis.totalEvents}</strong>
            <span>Events</span>
          </div>
          <div className="adm-banner-stat-item">
            <Users size={20} className="stat-icon" />
            <strong>{kpis.totalInterests}</strong>
            <span>Interests</span>
          </div>
          <div className="adm-banner-stat-item">
            <Star size={20} className="stat-icon" />
            <strong>{kpis.totalActiveVolunteers}</strong>
            <span>Active</span>
          </div>
        </div>
      </div>

      {/* 2-DAY PRE-EVENT REJECTION REMINDERS */}
      {rejectionReminders.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 18 }}>
          {rejectionReminders.map((rem) => (
            <div key={rem.eventId} style={{ background: "#FEF2F2", border: "1.5px solid #FECACA", borderRadius: 14, padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              <div style={{ fontSize: 13.5, color: "#991B1B" }}>
                <strong>⏰ 2-Day Event Reminder:</strong> &ldquo;{rem.eventTitle}&rdquo; is in <b>{rem.daysUntilEvent} day(s)</b> ({rem.eventDate}).{" "}
                <b>{rem.unapprovedCount}</b> unapproved applicant(s) have not received a rejection email yet ({rem.approvedCount} approved).
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Link to={`/admin/events/${rem.eventId}/manage`} style={{ padding: "8px 12px", borderRadius: 8, background: "#FFFFFF", border: "1px solid #FCA5A5", color: "#991B1B", fontWeight: 700, fontSize: 12.5, textDecoration: "none" }}>
                  Review Event
                </Link>
                <button
                  type="button"
                  disabled={approvingRejectionId === rem.eventId}
                  onClick={async () => {
                    if (!window.confirm(`Approve and send Brevo rejection emails to ${rem.unapprovedCount} unapproved applicant(s) for "${rem.eventTitle}"?`)) return;
                    try {
                      setApprovingRejectionId(rem.eventId);
                      const res = await eventsAPI.approveAndSendRejections(rem.eventId);
                      showToast(res?.message || "Rejection emails sent via Brevo!");
                      loadDashboardData();
                    } catch (err) {
                      showToast(err.message || "Failed to send rejections", "error");
                    } finally {
                      setApprovingRejectionId(null);
                    }
                  }}
                  style={{ padding: "8px 14px", borderRadius: 8, background: "#DC2626", color: "#FFFFFF", border: "none", fontWeight: 800, fontSize: 12.5, cursor: "pointer" }}
                >
                  {approvingRejectionId === rem.eventId ? "Sending..." : "Approve & Send Brevo Rejections"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2. SUMMARY CARDS ROW */}
      <div className="adm-summary-cards-row">
        <div className="adm-summary-card">
          <div className="adm-summary-circle-icon">
            <GraduationCap size={24} />
          </div>
          <div>
            <div className="adm-summary-value">{kpis.totalRegisteredStudents}</div>
            <div className="adm-summary-label">Total students</div>
          </div>
        </div>

        <div className="adm-summary-card">
          <div className="adm-summary-circle-icon">
            <Users size={24} />
          </div>
          <div>
            <div className="adm-summary-value">{kpis.totalActiveVolunteers}</div>
            <div className="adm-summary-label">Active volunteers</div>
          </div>
        </div>

        <div className="adm-summary-card">
          <div className="adm-summary-circle-icon" style={{ background: "#F3E8FF", color: "#7E22CE" }}>
            <Award size={24} />
          </div>
          <div>
            <div className="adm-summary-value">{kpis.totalRegisteredAlumni}</div>
            <div className="adm-summary-label">Registered alumni</div>
          </div>
        </div>

        <div className="adm-summary-card">
          <div className="adm-summary-circle-icon">
            <FileText size={24} />
          </div>
          <div>
            <div className="adm-summary-value">{kpis.totalInterests}</div>
            <div className="adm-summary-label">Event interests</div>
          </div>
        </div>

        <Link to="/admin/events" className="adm-post-event-btn">
          <PlusCircle size={18} /> Post event
        </Link>
      </div>

      {/* 3. UPCOMING EVENTS */}
      <div className="adm-upcoming-box">
        <div className="adm-upcoming-header">
          <h2 className="adm-upcoming-title">
            <Calendar size={20} color="#CA8A04" /> Upcoming Events
          </h2>
          <Link to="/admin/events" className="adm-view-all-link">
            View All →
          </Link>
        </div>

        <div className="adm-events-cards-grid">
          {displayEvents.length === 0 ? (
            <div style={{ gridColumn: "1 / -1", padding: "40px 20px", textAlign: "center", color: "#64748B" }}>
              <Calendar size={36} color="#CA8A04" style={{ marginBottom: 10 }} />
              <h4 style={{ margin: "0 0 6px", color: "#1E293B", fontSize: 16, fontWeight: 700 }}>
                No upcoming events posted
              </h4>
              <p style={{ margin: "0 0 16px", fontSize: 13.5 }}>
                Click "+ Post Event" above to create an event drive for students.
              </p>
              <Link to="/admin/events" className="adm-post-event-btn" style={{ display: "inline-flex" }}>
                <PlusCircle size={16} /> Create First Event
              </Link>
            </div>
          ) : (
            displayEvents.map((opp, idx) => {
              const oppId = opp.id || opp._id || `opp_${idx}`;
              const isCompleted =
                opp.status === "Completed" || opp.eventStatus === "Completed" || Boolean(opp.pointsDistributed);
              const isShortlisted = opp.status === "Shortlisted";
              const statusClass = isCompleted ? "completed" : isShortlisted ? "shortlisted" : "open";
              const statusText = isCompleted ? "Completed" : isShortlisted ? "Shortlisted" : "Open";

              return (
                <div key={oppId} className="adm-event-card">
                  <div className="adm-event-card-media">
                    <img
                      src={
                        opp.image ||
                        "https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=400&q=80"
                      }
                      alt={opp.title}
                      className="adm-event-card-img"
                    />
                    <span className={`adm-event-status-badge ${statusClass}`}>{statusText}</span>
                  </div>

                  <div className="adm-event-card-body">
                    <h3 className="adm-event-title" title={opp.title}>
                      {opp.title}
                    </h3>
                    <p className="adm-event-desc">
                      {opp.description ||
                        "Join us to clean the Marina shoreline and coordinate on-ground volunteer impact drives."}
                    </p>

                    <div className="adm-event-meta-list">
                      <div className="adm-event-meta-item">
                        <Calendar size={13} />
                        <span>{opp.date || "15 Aug 2025"}</span>
                      </div>
                      <div className="adm-event-meta-item">
                        <Clock size={13} />
                        <span>{opp.time || "09:00 AM"}</span>
                      </div>
                      <div className="adm-event-meta-item">
                        <MapPin size={13} />
                        <span>{opp.location || "Marina Beach, Chennai"}</span>
                      </div>
                    </div>

                    <div className="adm-event-counts-row">
                      <span>
                        <Users size={13} color="#64748B" />
                        {opp.applicationsCount || 12 + idx * 4} Interested
                      </span>
                      <span>
                        <CheckCircle2 size={13} color="#16A34A" />
                        {opp.volunteersNeeded
                          ? `${Math.min(
                            opp.volunteersNeeded - (opp.slotsAvailable || 0),
                            opp.volunteersNeeded
                          )}/${opp.volunteersNeeded}`
                          : `${idx * 5}/30`}{" "}
                        Selected
                      </span>
                    </div>

                    <div className="adm-event-actions-row">
                      <Link to={`/admin/events/${oppId}/manage`} className="adm-card-btn-manage">
                        <Eye size={14} /> {isCompleted ? "View" : "Manage"}
                      </Link>
                      <Link to="/admin/events" className="adm-card-btn-edit" title="Edit Event">
                        <Edit3 size={14} /> Edit
                      </Link>
                      <button
                        type="button"
                        className="adm-card-btn-delete"
                        title="Delete Event"
                        onClick={() => handleDeleteEvent(oppId, opp.title)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 8 KPI METRIC CARDS */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div className="stat-card" style={{ borderLeft: "4px solid #0066CC" }}>
          <div className="stat-icon-wrap blue">
            <GraduationCap size={22} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Total Registered Students</span>
            <div className="stat-value-row">
              <span className="stat-value">{kpis.totalRegisteredStudents}</span>
              <span className="stat-subtext">students</span>
            </div>
            <Link to="/admin/users" style={{ fontSize: 12, color: "#0066CC", fontWeight: 600, textDecoration: "none" }}>
              View user directory →
            </Link>
          </div>
        </div>

        <div className="stat-card" style={{ borderLeft: "4px solid #10B981" }}>
          <div className="stat-icon-wrap green">
            <Users size={22} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Total Active Volunteers</span>
            <div className="stat-value-row">
              <span className="stat-value">{kpis.totalActiveVolunteers}</span>
              <span className="stat-subtext">field heroes</span>
            </div>
            <span className="stat-period-tag">Engaged in drives</span>
          </div>
        </div>

        <div className="stat-card" style={{ borderLeft: "4px solid #F59E0B" }}>
          <div className="stat-icon-wrap yellow">
            <Calendar size={22} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Total Volunteering Events</span>
            <div className="stat-value-row">
              <span className="stat-value">{kpis.totalEvents}</span>
              <span className="stat-subtext">initiatives</span>
            </div>
            <Link to="/admin/events" style={{ fontSize: 12, color: "#D97706", fontWeight: 600, textDecoration: "none" }}>
              Manage event drives →
            </Link>
          </div>
        </div>

        <div className="stat-card" style={{ borderLeft: "4px solid #F97316" }}>
          <div className="stat-icon-wrap" style={{ background: "#FFEDD5", color: "#EA580C" }}>
            <Clock3 size={22} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Pending Applications</span>
            <div className="stat-value-row">
              <span className="stat-value">{kpis.pendingApplications}</span>
              <span className="stat-subtext">awaiting review</span>
            </div>
            <Link
              to="/admin/events?tab=applications"
              style={{ fontSize: 12, color: "#EA580C", fontWeight: 600, textDecoration: "none" }}
            >
              Review applications →
            </Link>
          </div>
        </div>

        <div className="stat-card" style={{ borderLeft: "4px solid #059669" }}>
          <div className="stat-icon-wrap green">
            <CheckCircle2 size={22} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Approved Volunteers</span>
            <div className="stat-value-row">
              <span className="stat-value">{kpis.approvedVolunteers}</span>
              <span className="stat-subtext">slots confirmed</span>
            </div>
            <span className="stat-period-tag">Ready for duty</span>
          </div>
        </div>

        <div className="stat-card" style={{ borderLeft: "4px solid #8B5CF6" }}>
          <div className="stat-icon-wrap" style={{ background: "#EDE9FE", color: "#7C3AED" }}>
            <FileCheck size={22} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Completed Events</span>
            <div className="stat-value-row">
              <span className="stat-value">{kpis.completedEvents}</span>
              <span className="stat-subtext">executed</span>
            </div>
            <span className="stat-period-tag">Audited & Verified</span>
          </div>
        </div>

        <div className="stat-card" style={{ borderLeft: "4px solid #0284C7" }}>
          <div className="stat-icon-wrap blue">
            <Clock size={22} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Volunteer Contributions</span>
            <div className="stat-value-row">
              <span className="stat-value">{kpis.totalVolunteerContributions}</span>
              <span className="stat-subtext">hours</span>
            </div>
            <span className="stat-period-tag">Community Service</span>
          </div>
        </div>

        <div className="stat-card" style={{ borderLeft: "4px solid #EAB308" }}>
          <div className="stat-icon-wrap yellow">
            <Award size={22} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Total Points Distributed</span>
            <div className="stat-value-row">
              <span className="stat-value">{kpis.totalPointsDistributed}</span>
              <span className="stat-subtext">pts</span>
            </div>
            <Link to="/admin/users" style={{ fontSize: 12, color: "#854D0E", fontWeight: 600, textDecoration: "none" }}>
              Points management →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}