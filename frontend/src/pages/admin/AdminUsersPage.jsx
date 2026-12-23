// frontend/src/pages/admin/AdminUsersPage.jsx
// Complete Redesign following media_733ff2e2.png and media_71dea7d8.jpg

import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Users,
  UserCheck,
  UserX,
  Clock,
  Trophy,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Eye,
  Plus,
  ArrowRight,
  Settings,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  AlertCircle,
  Trash2,
  Sliders,
  Pause,
  Play,
  Upload,
} from "lucide-react";

import { useApp } from "../../context/AppContext";
import { adminAPI } from "../../api/adminAPI";
import "./AdminUsersPage.css";
import "./AdminEventsPage.css";

export default function AdminUsersPage() {
  const { user, showToast } = useApp();
  const navigate = useNavigate();

  const [usersList, setUsersList] = useState([]);
  const [pendingUsers, setPendingUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refSources, setRefSources] = useState([]);
  const [docBusy, setDocBusy] = useState(false);
  const [inspectStudent, setInspectStudent] = useState(null);
  const [activeStatusFilter, setActiveStatusFilter] = useState("all"); // "all" | "active" | "inactive" | "pending"
  const [searchQuery, setSearchQuery] = useState("");
  const [deptFilter, setDeptFilter] = useState("All");
  const [sortOrder, setSortOrder] = useState("newest"); // newest | name | points | hours
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Modals state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [modalBusy, setModalBusy] = useState(false);
  const [statusConfirmModal, setStatusConfirmModal] = useState(null); // { user, nextStatus }
  const [showAddVolunteerModal, setShowAddVolunteerModal] = useState(false);
  const [addForm, setAddForm] = useState({
    fullName: "",
    email: "",
    college: "Maatram Institute of Technology",
    zone: "Zone 1",
    batch: "2022-2026",
    department: "Computer Science & Engineering",
    phone: "",
    regNumber: "",
  });

  // Points Modal State
  const [pointsModalUser, setPointsModalUser] = useState(null);
  const [pointsForm, setPointsForm] = useState({
    type: "CREDIT",
    points: 25,
    reason: "",
    adminRemarks: "",
  });

  // Grading System Modal State
  const [showGradingModal, setShowGradingModal] = useState(false);
  const [gradingLevels, setGradingLevels] = useState([]);

  // Fetch users from backend API
  const loadUsers = async () => {
    try {
      setLoading(true);
      const res = await adminAPI.getUsers();
      const raw = Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.users)
          ? res.users
          : Array.isArray(res)
            ? res
            : [];

      // Filter student/volunteer users and deduplicate by _id
      const unique = [...new Map(raw.map((u) => [u._id || u.id || u.email, u])).values()];
      const students = unique
        .filter((u) => u && (u.role === "student" || u.role === "volunteer" || !u.role))
        .map((u) => ({
          ...u,
          zone: u.zone || "Zone 1",
          batch: u.batch || "2022-2026",
          department: u.department || "CSE",
          college: u.college || "Maatram Institute of Technology",
          rollNumber: u.regNumber || u.rollNumber || u.applicationId || "MA2022001",
          rating: u.rating !== undefined ? u.rating : 0,
          points: Number(u.points) || 0,
          totalHours: Number(u.totalHours) || 0,
          eventsJoined: Number(u.eventsJoined) || Number(u.completedEventsCount) || 0,
        }));

      setUsersList(students);
      setPendingUsers(students.filter((u) => u.status === "pending_approval"));
    } catch (err) {
      console.warn("Could not load users:", err.message);
      setUsersList([]);
    } finally {
      setLoading(false);
    }
  };

  const loadRefSources = async () => {
    try {
      const res = await adminAPI.getReferenceStudents();
      if (res?.success) setRefSources(res.stats?.sources || []);
    } catch (_) {}
  };

  useEffect(() => {
    loadUsers();
    loadRefSources();
  }, []);

  const handleUploadRefDoc = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setDocBusy(true);
      const res = await adminAPI.uploadReferenceFile(file, "append");
      if (res?.success) {
        showToast(res.message || "Reference document uploaded!");
        await adminAPI.reverifyAllStudents();
        await Promise.all([loadUsers(), loadRefSources()]);
      } else {
        showToast(res?.message || "Upload failed.", "error");
      }
    } catch (err) {
      showToast(err.message || "Upload failed.", "error");
    } finally {
      setDocBusy(false);
    }
  };

  const handleDeleteRefDoc = async (sourceFile) => {
    if (!window.confirm(`Delete reference document "${sourceFile}"?`)) return;
    try {
      setDocBusy(true);
      const res = await adminAPI.deleteReferenceSource(sourceFile);
      if (res?.success) {
        showToast(res.message || "Document deleted.");
        await adminAPI.reverifyAllStudents();
        await Promise.all([loadUsers(), loadRefSources()]);
      }
    } catch (err) {
      showToast(err.message || "Delete failed.", "error");
    } finally {
      setDocBusy(false);
    }
  };

  // Compute 5 Summary Metrics from real data
  const summaryMetrics = useMemo(() => {
    const totalStudents = usersList.length;
    const activeVolunteers = usersList.filter((u) => u.status === "active").length;
    const inactiveVolunteers = usersList.filter(
      (u) => u.status === "inactive" || u.status === "pending_approval"
    ).length;
    const totalHours = usersList.reduce((acc, u) => acc + (Number(u.totalHours) || 0), 0);
    const totalPoints = usersList.reduce((acc, u) => acc + (Number(u.points) || 0), 0);

    return {
      totalStudents,
      activeVolunteers,
      inactiveVolunteers,
      totalHours,
      totalPoints,
    };
  }, [usersList]);

  // Compute activity label helper
  const getActivityLabel = (userObj) => {
    if (userObj.activityText) return userObj.activityText;
    const lastTime = userObj.lastActiveAt || userObj.updatedAt || userObj.createdAt;
    if (!lastTime) return "Active today";
    const d = new Date(lastTime);
    const now = new Date();
    const diffHours = Math.floor((now - d) / (1000 * 60 * 60));
    if (diffHours < 24) return "Active today";
    if (diffHours < 48) return "Active yesterday";
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays <= 7) return `Active ${diffDays} days ago`;
    return "Active recently";
  };

  // Filtered & Searched student list
  const filteredStudents = useMemo(() => {
    let result = [...usersList];

    // Status filter pill
    if (activeStatusFilter === "active") {
      result = result.filter((u) => u.status === "active");
    } else if (activeStatusFilter === "inactive") {
      result = result.filter((u) => u.status === "inactive" || u.status === "pending_approval");
    } else if (activeStatusFilter === "pending") {
      result = result.filter((u) => u.status === "pending_approval");
    }

    // Search query: name, roll no, college, department
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (u) =>
          (u.fullName || "").toLowerCase().includes(q) ||
          (u.rollNumber || "").toLowerCase().includes(q) ||
          (u.applicationId || "").toLowerCase().includes(q) ||
          (u.college || "").toLowerCase().includes(q) ||
          (u.department || "").toLowerCase().includes(q) ||
          (u.zone || "").toLowerCase().includes(q) ||
          (u.batch || "").toLowerCase().includes(q)
      );
    }

    if (deptFilter !== "All") {
      result = result.filter((u) => u.department === deptFilter);
    }

    result.sort((a, b) => {
      if (sortOrder === "name") return (a.fullName || "").localeCompare(b.fullName || "");
      if (sortOrder === "points") return (b.points || 0) - (a.points || 0);
      if (sortOrder === "hours") return (b.totalHours || 0) - (a.totalHours || 0);
      return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    });

    return result;
  }, [usersList, activeStatusFilter, searchQuery, deptFilter, sortOrder]);

  const departmentOptions = useMemo(
    () => ["All", ...Array.from(new Set(usersList.map((u) => u.department).filter(Boolean)))],
    [usersList]
  );

  // Paginated list
  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
  const paginatedStudents = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredStudents.slice(start, start + pageSize);
  }, [filteredStudents, currentPage, pageSize]);

  // Handle status toggle (Activate / Deactivate)
  const confirmToggleStatus = async () => {
    if (!statusConfirmModal) return;
    const { user: targetUser, nextStatus } = statusConfirmModal;
    try {
      const res = await adminAPI.toggleUserStatus(targetUser._id || targetUser.id, nextStatus);
      showToast(res.message || `Account marked as ${nextStatus}!`);
      loadUsers();
      setStatusConfirmModal(null);
    } catch (err) {
      showToast(err.message || "Failed to update account status", "error");
    }
  };

  const deleteCode = deleteTarget
    ? String(deleteTarget.applicationId || deleteTarget.rollNumber || deleteTarget.regNumber || "MAA001").trim()
    : "";

  const openProfile = (std) => navigate(`/admin/users/${std._id || std.id}`);

  // Handle permanent delete (requires typing the roll number)
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setModalBusy(true);
      const targetId = deleteTarget._id || deleteTarget.id;
      const res = await adminAPI.deleteUser(targetId);
      showToast(res?.message || `${deleteTarget.fullName}'s account has been deleted. Historical records safely archived.`);
      setUsersList((prev) => prev.filter((u) => (u._id || u.id) !== targetId));
      setDeleteTarget(null);
      setDeleteConfirmText("");
    } catch (err) {
      showToast(err.message || "Failed to delete account", "error");
    } finally {
      setModalBusy(false);
    }
  };

  // Handle Approve Pending User
  const handleApprove = async (pu) => {
    try {
      const res = await adminAPI.approveUser(pu._id || pu.id);
      showToast(res.message || `${pu.fullName}'s account approved!`);
      loadUsers();
    } catch (err) {
      showToast(err.message || "Failed to approve user", "error");
    }
  };

  return (
    <div className="admin-users-page-container">
      {/* ───────────────────────────────────────────────────────────── */}
      {/* A. 5 SUMMARY CARDS (Exact match to media_733ff2e2.png)        */}
      {/* ───────────────────────────────────────────────────────────── */}
      <div className="usr-summary-cards-row">
        {/* Card 1: Total Students */}
        <div
          className="usr-summary-card theme-total"
          onClick={() => {
            setActiveStatusFilter("all");
            setCurrentPage(1);
          }}
        >
          <div className="usr-card-left">
            <div className="usr-card-icon-wrap">
              <Users size={24} />
            </div>
            <div className="usr-card-content">
              <span className="usr-card-title">Total Students</span>
              <span className="usr-card-number">{summaryMetrics.totalStudents}</span>
            </div>
          </div>
          <ArrowRight size={18} className="usr-card-arrow" />
        </div>

        {/* Card 2: Active Volunteers */}
        <div
          className="usr-summary-card theme-active"
          onClick={() => {
            setActiveStatusFilter("active");
            setCurrentPage(1);
          }}
        >
          <div className="usr-card-left">
            <div className="usr-card-icon-wrap">
              <UserCheck size={24} />
            </div>
            <div className="usr-card-content">
              <span className="usr-card-title">Active Volunteers</span>
              <span className="usr-card-number">{summaryMetrics.activeVolunteers}</span>
            </div>
          </div>
          <ArrowRight size={18} className="usr-card-arrow" />
        </div>

        {/* Card 3: Inactive Volunteers */}
        <div
          className="usr-summary-card theme-inactive"
          onClick={() => {
            setActiveStatusFilter("inactive");
            setCurrentPage(1);
          }}
        >
          <div className="usr-card-left">
            <div className="usr-card-icon-wrap">
              <UserX size={24} />
            </div>
            <div className="usr-card-content">
              <span className="usr-card-title">Inactive Volunteers</span>
              <span className="usr-card-number">{summaryMetrics.inactiveVolunteers}</span>
            </div>
          </div>
          <ArrowRight size={18} className="usr-card-arrow" />
        </div>

        {/* Card 4: Total Hours */}
        <div className="usr-summary-card theme-hours">
          <div className="usr-card-left">
            <div className="usr-card-icon-wrap">
              <Clock size={24} />
            </div>
            <div className="usr-card-content">
              <span className="usr-card-title">Total Hours</span>
              <span className="usr-card-number">{summaryMetrics.totalHours}h</span>
            </div>
          </div>
          <ArrowRight size={18} className="usr-card-arrow" />
        </div>

        {/* Card 5: Community Points */}
        <div className="usr-summary-card theme-points">
          <div className="usr-card-left">
            <div className="usr-card-icon-wrap">
              <Trophy size={24} />
            </div>
            <div className="usr-card-content">
              <span className="usr-card-title">Community Points</span>
              <span className="usr-card-number">{summaryMetrics.totalPoints.toLocaleString()}</span>
            </div>
          </div>
          <ArrowRight size={18} className="usr-card-arrow" />
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* C. STUDENT TABLE (Exact match to media_71dea7d8.jpg)          */}
      {/* ───────────────────────────────────────────────────────────── */}
      <div className="usr-table-card">
        {/* Directory header */}
        <div className="usr-dir-head">
          <h2>Student Directory</h2>
          <div className="usr-dir-badges">
            <button
              type="button"
              className={`usr-dir-badge green ${activeStatusFilter === "active" ? "selected" : ""}`}
              aria-pressed={activeStatusFilter === "active"}
              title="Show active students"
              onClick={() => { setActiveStatusFilter(activeStatusFilter === "active" ? "all" : "active"); setCurrentPage(1); }}
            >
              Active {summaryMetrics.activeVolunteers}
            </button>
            <button
              type="button"
              className={`usr-dir-badge red ${activeStatusFilter === "inactive" ? "selected" : ""}`}
              aria-pressed={activeStatusFilter === "inactive"}
              title="Show inactive students"
              onClick={() => { setActiveStatusFilter(activeStatusFilter === "inactive" ? "all" : "inactive"); setCurrentPage(1); }}
            >
              Inactive {summaryMetrics.inactiveVolunteers}
            </button>
            <button type="button" className="usr-btn-action" onClick={loadUsers} title="Refresh student list">
              <RefreshCw size={14} className={loading ? "spin" : ""} /> <span className="usr-btn-label">Refresh</span>
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="usr-filter-bar">
          <label className="usr-field">
            <span>Status</span>
            <select
              value={activeStatusFilter}
              onChange={(e) => { setActiveStatusFilter(e.target.value); setCurrentPage(1); }}
            >
              <option value="all">All Students</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="pending">Pending Approval</option>
            </select>
          </label>
          <label className="usr-field">
            <span>Department</span>
            <select
              value={deptFilter}
              onChange={(e) => { setDeptFilter(e.target.value); setCurrentPage(1); }}
            >
              {departmentOptions.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </label>
          <label className="usr-field">
            <span>Sort</span>
            <select value={sortOrder} onChange={(e) => { setSortOrder(e.target.value); setCurrentPage(1); }}>
              <option value="newest">Newest First</option>
              <option value="name">Name A–Z</option>
              <option value="points">Most Points</option>
              <option value="hours">Most Hours</option>
            </select>
          </label>
          <label className="usr-field usr-field-search">
            <span>Search</span>
            <input
              type="text"
              placeholder="Name, roll no, college, department..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            />
          </label>
        </div>

        {/* Simple Reference Document Upload / Delete Bar */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, padding: "10px 16px", background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 12, marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12.5, fontWeight: 800, color: "#0F172A", display: "inline-flex", alignItems: "center", gap: 6 }}>
              <ShieldCheck size={15} color="#16A34A" /> Reference Documents:
            </span>
            {refSources.length === 0 ? (
              <span style={{ fontSize: 12, color: "#64748B" }}>No reference PDF / Excel / CSV uploaded</span>
            ) : (
              refSources.map((src) => (
                <span key={src.sourceFile} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#FFFFFF", border: "1px solid #CBD5E1", borderRadius: 999, padding: "3px 10px", fontSize: 12, fontWeight: 600, color: "#1E293B" }}>
                  {src.sourceFile} ({src.count})
                  <button
                    type="button"
                    disabled={docBusy}
                    onClick={() => handleDeleteRefDoc(src.sourceFile)}
                    title={`Delete ${src.sourceFile}`}
                    style={{ border: "none", background: "transparent", color: "#DC2626", cursor: "pointer", padding: 0, display: "inline-flex", alignItems: "center" }}
                  >
                    <Trash2 size={12} />
                  </button>
                </span>
              ))
            )}
          </div>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#FACC15", color: "#111827", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 800, cursor: docBusy ? "wait" : "pointer" }}>
            <Upload size={13} /> {docBusy ? "Processing..." : "Upload Document (PDF / Excel / CSV)"}
            <input type="file" accept=".pdf,.xlsx,.xls,.csv" onChange={handleUploadRefDoc} disabled={docBusy} style={{ display: "none" }} />
          </label>
        </div>

        <div className="usr-table-scroll">
          <table className="usr-data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Roll No</th>
                <th>College</th>
                <th>Zone</th>
                <th>Department</th>
                <th>Status</th>
                <th>Events</th>
                <th>Hours</th>
                <th>Points</th>
                <th>Activity</th>
                <th>Verification</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={12} style={{ textAlign: "center", padding: "40px 20px", color: "#64748B" }}>
                    Loading student records...
                  </td>
                </tr>
              ) : paginatedStudents.length === 0 ? (
                <tr>
                  <td colSpan={12} style={{ textAlign: "center", padding: "40px 20px", color: "#64748B" }}>
                    No students match the selected filter.
                  </td>
                </tr>
              ) : (
                paginatedStudents.map((std) => {
                  const initials = (std.fullName || "Student")
                    .split(" ")
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join("")
                    .toUpperCase();

                  const isActive = std.status === "active";
                  const activityText = getActivityLabel(std);

                  return (
                    <tr
                      key={std._id || std.id || std.applicationId}
                      onClick={() => openProfile(std)}
                    >
                      {/* 1. Student (initials avatar + name + batch) */}
                      <td>
                        <div className="usr-student-col">
                          <div className="usr-avatar-badge">{initials}</div>
                          <div className="usr-name-batch">
                            <span className="usr-student-name">{std.fullName}</span>
                            <span className="usr-student-batch">{std.batch || "2022-2026"}</span>
                          </div>
                        </div>
                      </td>

                      {/* 2. Roll No */}
                      <td>
                        <span className="usr-roll-no">{std.rollNumber}</span>
                      </td>

                      {/* 3. College */}
                      <td>
                        <span className="usr-college-name" title={std.college}>
                          {std.college}
                        </span>
                      </td>

                      {/* 4. Zone */}
                      <td>
                        <span className="usr-zone-pill">{std.zone || "Zone 1"}</span>
                      </td>

                      {/* 5. Department */}
                      <td>
                        <span className="usr-dept-text">{std.department || "CSE"}</span>
                      </td>

                      {/* 6. Status */}
                      <td>
                        <span className={`usr-status-cell ${isActive ? "active" : "inactive"}`}>
                          <span className="usr-status-dot" />
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      </td>

                      {/* 7. Events */}
                      <td>
                        <strong>{std.eventsJoined}</strong>
                      </td>

                      {/* 8. Hours */}
                      <td>
                        <span>{std.totalHours}h</span>
                      </td>

                      {/* 9. Points */}
                      <td>
                        <span className="usr-points-val">
                          <Trophy size={13} color="#EAB308" /> {std.points.toLocaleString()}
                        </span>
                      </td>

                      {/* 10. Activity */}
                      <td>
                        <span className="usr-activity-pill">{activityText}</span>
                      </td>

                      {/* 11. Verification */}
                      <td onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setInspectStudent(std)}
                          title="Click to inspect 7-field verification"
                          style={{
                            border: "none",
                            borderRadius: 999,
                            padding: "4px 10px",
                            fontSize: 11.5,
                            fontWeight: 800,
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            background: std.verificationStatus === "VERIFIED" ? "#DCFCE7" : "#FEF3C7",
                            color: std.verificationStatus === "VERIFIED" ? "#166534" : "#92400E",
                          }}
                        >
                          {std.verificationStatus === "VERIFIED" ? (
                            <><CheckCircle2 size={12} /> Verified</>
                          ) : (
                            <><AlertCircle size={12} /> Manual Verification</>
                          )}
                        </button>
                      </td>

                      {/* 12. Actions */}
                      <td style={{ textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                        <div className="usr-row-actions">
                          <button
                            type="button"
                            className="usr-btn-action"
                            title="Open full student profile"
                            onClick={() => openProfile(std)}
                          >
                            <Eye size={13} /> <span className="usr-btn-label">View</span>
                          </button>

                          {std.status === "pending_approval" ? (
                            <button
                              type="button"
                              className="usr-btn-action toggle-inactive"
                              title="Approve registration"
                              onClick={() => handleApprove(std)}
                            >
                              <CheckCircle2 size={13} /> <span className="usr-btn-label">Approve</span>
                            </button>
                          ) : isActive ? (
                            <button
                              type="button"
                              className="usr-btn-action toggle-active"
                              title="Deactivate student account"
                              onClick={() =>
                                setStatusConfirmModal({
                                  user: std,
                                  nextStatus: "inactive",
                                })
                              }
                            >
                              <UserX size={13} /> <span className="usr-btn-label">Deactivate</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="usr-btn-action toggle-inactive"
                              title="Activate student account"
                              onClick={() =>
                                setStatusConfirmModal({
                                  user: std,
                                  nextStatus: "active",
                                })
                              }
                            >
                              <UserCheck size={13} /> <span className="usr-btn-label">Activate</span>
                            </button>
                          )}

                          <button
                            type="button"
                            className="usr-btn-action delete"
                            title="Delete student account"
                            onClick={() => {
                              setDeleteConfirmText("");
                              setDeleteTarget(std);
                            }}
                          >
                            <Trash2 size={13} /> <span className="usr-btn-label">Delete</span>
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

        {/* Pagination Controls (< 1 2 >) matching media_71dea7d8.jpg */}
        <div className="usr-pagination-row">
          <button
            type="button"
            className="usr-page-nav-btn"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
          >
            <ChevronLeft size={16} />
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
            <button
              key={num}
              type="button"
              className={`usr-page-num-btn ${currentPage === num ? "active" : ""}`}
              onClick={() => setCurrentPage(num)}
            >
              {num}
            </button>
          ))}

          <button
            type="button"
            className="usr-page-nav-btn"
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            aria-label="Next page"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Status toggle confirmation */}
      {statusConfirmModal && (
        <div className="usr-overlay" onClick={() => setStatusConfirmModal(null)}>
          <div className="usr-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <span className={`usr-modal-ico ${statusConfirmModal.nextStatus === "active" ? "green" : "amber"}`}>
              {statusConfirmModal.nextStatus === "active" ? <Play size={16} /> : <Pause size={16} />}
            </span>
            <h3>
              {statusConfirmModal.nextStatus === "active"
                ? "Activate Account?"
                : "Deactivate Account?"}
            </h3>
            <p>
              {statusConfirmModal.nextStatus === "active"
                ? `Are you sure you want to activate ${statusConfirmModal.user.fullName}'s account? They will be able to log in and apply for drives.`
                : `Are you sure you want to deactivate ${statusConfirmModal.user.fullName}'s account? Their existing records will remain preserved, but login will be blocked.`}
            </p>
            <div className="usr-modal-actions">
              <button type="button" className="usr-mbtn soft" onClick={() => setStatusConfirmModal(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={`usr-mbtn ${statusConfirmModal.nextStatus === "active" ? "green" : "red"}`}
                onClick={confirmToggleStatus}
              >
                Confirm {statusConfirmModal.nextStatus === "active" ? "Activation" : "Deactivation"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent delete confirmation */}
      {deleteTarget && (
        <div className="usr-overlay" onClick={() => !modalBusy && setDeleteTarget(null)}>
          <div className="usr-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <span className="usr-modal-ico red"><Trash2 size={16} /></span>
            <h3>Delete Account Permanently?</h3>
            <p>
              You are about to delete <strong>{deleteTarget.fullName} ({deleteCode})</strong>. This cannot be undone and will remove:
            </p>
            <ul className="usr-modal-list">
              <li>Profile and login access</li>
              <li>{deleteTarget.eventsJoined} events and {deleteTarget.totalHours} verified hours</li>
              <li>{deleteTarget.points.toLocaleString()} community points and ledger</li>
              <li>All issued certificates</li>
            </ul>
            <label className="usr-modal-label" htmlFor="usr-delete-confirm">
              Type <strong>{deleteCode}</strong> to confirm
            </label>
            <input
              id="usr-delete-confirm"
              className={`usr-modal-input ${deleteConfirmText.trim().toLowerCase() === String(deleteCode).toLowerCase() ? "match" : ""}`}
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              autoComplete="off"
              autoFocus
            />
            <div className="usr-modal-actions">
              <button type="button" className="usr-mbtn soft" disabled={modalBusy} onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="usr-mbtn red"
                disabled={modalBusy || deleteConfirmText.trim().toLowerCase() !== String(deleteCode).toLowerCase()}
                onClick={confirmDelete}
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7-Field Verification Inspection Modal */}
      {inspectStudent && (() => {
        const results = inspectStudent.verificationDetails?.fieldResults || [];
        const matchedCount = results.filter((f) => f.matched).length;
        const reviewCount = results.filter((f) => !f.matched && f.needsReview).length;
        const mismatchCount = results.filter((f) => !f.matched && !f.needsReview).length;
        const avgScore = inspectStudent.verificationDetails?.overallScore ?? (
          results.length ? Math.round(results.reduce((s, f) => s + (typeof f.similarity === "number" ? f.similarity : f.matched ? 100 : 0), 0) / results.length) : 0
        );
        return (
          <div className="usr-modal-overlay" onClick={() => setInspectStudent(null)}>
            <div
              className="usr-modal-box"
              style={{ maxWidth: 820, width: "95%", padding: 0, overflow: "hidden", borderRadius: 20, border: "1px solid #E2E8F0", boxShadow: "0 24px 64px rgba(15,23,42,0.22)" }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div style={{ background: "linear-gradient(135deg, #0B0F19 0%, #1E293B 100%)", padding: "18px 24px", borderBottom: "3px solid #FACC15", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "#FACC15", letterSpacing: "0.08em", textTransform: "uppercase" }}>AI-Assisted Reference DB Audit</div>
                  <h3 style={{ margin: "2px 0 0", color: "#FFFFFF", fontSize: 19, fontWeight: 800 }}>7-Field Verification: {inspectStudent.fullName}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectStudent(null)}
                  style={{ border: "1px solid rgba(255,255,255,0.2)", background: "rgba(255,255,255,0.1)", color: "#FFFFFF", borderRadius: 10, width: 34, height: 34, cursor: "pointer", fontWeight: 800, fontSize: 15 }}
                >
                  ✕
                </button>
              </div>

              <div style={{ padding: "20px 24px", maxHeight: "76vh", overflowY: "auto", background: "#FFFFFF" }}>
                {/* Summary KPI Strip */}
                {results.length > 0 && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10, marginBottom: 16 }}>
                    <div style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 12, padding: "10px 14px", textAlign: "center" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#64748B", textTransform: "uppercase" }}>Overall Score</div>
                      <div style={{ fontSize: 20, fontWeight: 900, color: avgScore >= 90 ? "#15803D" : avgScore >= 80 ? "#B45309" : "#DC2626" }}>{avgScore}%</div>
                    </div>
                    <div style={{ background: "#DCFCE7", border: "1px solid #86EFAC", borderRadius: 12, padding: "10px 14px", textAlign: "center" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#166534", textTransform: "uppercase" }}>Matched</div>
                      <div style={{ fontSize: 20, fontWeight: 900, color: "#15803D" }}>{matchedCount} / 7</div>
                    </div>
                    <div style={{ background: "#FEF3C7", border: "1px solid #FDE68A", borderRadius: 12, padding: "10px 14px", textAlign: "center" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#92400E", textTransform: "uppercase" }}>Review</div>
                      <div style={{ fontSize: 20, fontWeight: 900, color: "#B45309" }}>{reviewCount}</div>
                    </div>
                    <div style={{ background: "#FEE2E2", border: "1px solid #FCA5A5", borderRadius: 12, padding: "10px 14px", textAlign: "center" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#991B1B", textTransform: "uppercase" }}>Mismatch</div>
                      <div style={{ fontSize: 20, fontWeight: 900, color: "#DC2626" }}>{mismatchCount}</div>
                    </div>
                  </div>
                )}

                {inspectStudent.verificationDetails?.aiAdvisory && (
                  <div style={{ background: "#F5F3FF", border: "1px solid #DDD6FE", color: "#5B21B6", padding: "10px 14px", borderRadius: 12, fontSize: 12.5, fontWeight: 600, marginBottom: 16 }}>
                    ✨ {inspectStudent.verificationDetails.aiAdvisory}
                  </div>
                )}

                <div style={{ border: "1.5px solid #E2E8F0", borderRadius: 14, overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                    <thead>
                      <tr style={{ background: "#0B0F19", borderBottom: "3px solid #FACC15", textAlign: "left" }}>
                        <th style={{ padding: "12px 14px", color: "#FFFFFF", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em" }}>Field</th>
                        <th style={{ padding: "12px 14px", color: "#FFFFFF", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em" }}>Submitted</th>
                        <th style={{ padding: "12px 14px", color: "#FFFFFF", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em" }}>Reference DB</th>
                        <th style={{ padding: "12px 14px", color: "#FFFFFF", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", textAlign: "center" }}>Score</th>
                        <th style={{ padding: "12px 14px", color: "#FFFFFF", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em" }}>Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.length === 0 ? (
                        <tr><td colSpan={5} style={{ padding: 20, textAlign: "center", color: "#64748B" }}>Not yet checked against reference DB. Click Re-Verify below.</td></tr>
                      ) : (
                        results.map((f) => {
                          const sim = typeof f.similarity === "number" ? f.similarity : f.matched ? 100 : 0;
                          const badgeBg = f.matched ? "#DCFCE7" : f.needsReview ? "#FEF3C7" : "#FEE2E2";
                          const badgeColor = f.matched ? "#166534" : f.needsReview ? "#92400E" : "#991B1B";
                          const badgeBorder = f.matched ? "#86EFAC" : f.needsReview ? "#FDE68A" : "#FCA5A5";
                          return (
                            <tr key={f.field} style={{ background: "#FFFFFF", borderBottom: "1px solid #F1F5F9" }}>
                              <td style={{ padding: "12px 14px", fontWeight: 700, color: "#0F172A", whiteSpace: "nowrap" }}>{f.label}</td>
                              <td style={{ padding: "12px 14px", color: "#334155" }}>{f.submitted || "—"}</td>
                              <td style={{ padding: "12px 14px", color: "#334155" }}>{f.expected || "—"}</td>
                              <td style={{ padding: "12px 14px", textAlign: "center" }}>
                                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: 999, background: badgeBg, color: badgeColor, border: `1px solid ${badgeBorder}`, fontSize: 11.5, fontWeight: 800 }}>
                                  {sim}%
                                </span>
                              </td>
                              <td style={{ padding: "12px 14px" }}>
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 999, background: badgeBg, color: badgeColor, border: `1px solid ${badgeBorder}`, fontSize: 12, fontWeight: 700 }}>
                                  {f.matched ? "✓ " : f.needsReview ? "⚠ " : "✕ "}
                                  {f.statusLabel || (f.matched ? "Match" : f.reason)}
                                </span>
                                {!f.matched && (
                                  <div style={{ fontSize: 11, color: "#64748B", marginTop: 4 }}>{f.reason}</div>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="usr-modal-actions" style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid #F1F5F9", display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button
                    type="button"
                    className="usr-mbtn soft"
                    style={{ background: "#E0F2FE", color: "#0369A1", border: "1px solid #7DD3FC", borderRadius: 10, padding: "9px 18px", fontWeight: 800 }}
                    onClick={async () => {
                      const res = await adminAPI.reverifyStudent(inspectStudent._id || inspectStudent.id);
                      if (res?.success) {
                        setInspectStudent(res.data);
                        loadUsers();
                        showToast("Re-verified against reference DB.");
                      }
                    }}
                  >
                    Re-Verify
                  </button>
                  {inspectStudent.status !== "active" && (
                    <button
                      type="button"
                      className="usr-mbtn"
                      style={{ background: "#16A34A", color: "#FFF", borderRadius: 10, padding: "9px 18px", fontWeight: 800 }}
                      onClick={async () => {
                        const res = await adminAPI.approveVerifiedStudent(inspectStudent._id || inspectStudent.id, { manualConfirm: true });
                        if (res?.success) {
                          showToast(res.message || "Approved!");
                          setInspectStudent(null);
                          loadUsers();
                        }
                      }}
                    >
                      {inspectStudent.verificationStatus === "VERIFIED" ? "Direct Approve" : "Manual Verify & Approve"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}