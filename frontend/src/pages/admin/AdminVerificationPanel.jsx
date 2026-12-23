// frontend/src/pages/admin/AdminVerificationPanel.jsx
import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  ShieldCheck,
  AlertTriangle,
  Upload,
  Trash2,
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  Database,
  History,
  Eye,
  FileSpreadsheet,
  Sparkles,
} from "lucide-react";
import { adminAPI } from "../../api/adminAPI";

function approvalLabel(status) {
  if (status === "active") return "Approved";
  if (status === "inactive") return "Rejected";
  return "Pending";
}

export default function AdminVerificationPanel({ students = [], onRefreshStudents, showToast }) {
  const [subTab, setSubTab] = useState("students"); // students | reference | history
  const [refRecords, setRefRecords] = useState([]);
  const [refSources, setRefSources] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Upload state
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadMode, setUploadMode] = useState("append");
  const fileInputRef = useRef(null);

  // Filters
  const [search, setSearch] = useState("");
  const [verFilter, setVerFilter] = useState("All");
  const [appFilter, setAppFilter] = useState("All");
  const [zoneFilter, setZoneFilter] = useState("All");
  const [deptFilter, setDeptFilter] = useState("All");

  // 7-field inspection modal
  const [inspectStudent, setInspectStudent] = useState(null);
  const [manualNotes, setManualNotes] = useState("");

  const loadVerificationData = async () => {
    try {
      setLoading(true);
      const [refRes, histRes] = await Promise.all([
        adminAPI.getReferenceStudents().catch(() => null),
        adminAPI.getVerificationHistory().catch(() => null),
      ]);
      if (refRes?.success) {
        setRefRecords(refRes.data || []);
        setRefSources(refRes.stats?.sources || []);
      }
      if (histRes?.success) {
        setHistory(histRes.data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVerificationData();
  }, []);

  const stats = useMemo(() => {
    const verified = students.filter((s) => s.verificationStatus === "VERIFIED").length;
    const manual = students.filter((s) => s.verificationStatus === "MANUAL REVIEW" || !s.verificationStatus || s.verificationStatus === "UNVERIFIED").length;
    const pendingApp = students.filter((s) => s.status === "pending_approval").length;
    const approvedApp = students.filter((s) => s.status === "active").length;
    return {
      refTotal: refRecords.length,
      verified,
      manual,
      pendingApp,
      approvedApp,
    };
  }, [students, refRecords]);

  const zones = useMemo(() => ["All", ...new Set(students.map((s) => s.zone).filter(Boolean))], [students]);
  const depts = useMemo(() => ["All", ...new Set(students.map((s) => s.department).filter(Boolean))], [students]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const vStatus = s.verificationStatus || "UNVERIFIED";
      const aLabel = approvalLabel(s.status);
      if (verFilter !== "All" && vStatus !== verFilter) return false;
      if (appFilter !== "All" && aLabel !== appFilter) return false;
      if (zoneFilter !== "All" && (s.zone || "") !== zoneFilter) return false;
      if (deptFilter !== "All" && (s.department || "") !== deptFilter) return false;
      if (!q) return true;
      return `${s.fullName} ${s.email} ${s.phone} ${s.college} ${s.department} ${s.zone}`.toLowerCase().includes(q);
    });
  }, [students, search, verFilter, appFilter, zoneFilter, deptFilter]);

  const filteredRefs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return refRecords;
    return refRecords.filter((r) =>
      `${r.name} ${r.email} ${r.phone} ${r.college} ${r.department} ${r.zone} ${r.passedOutYear}`.toLowerCase().includes(q)
    );
  }, [refRecords, search]);

  const handleUpload = async () => {
    if (!selectedFile) return showToast("Please select a PDF, Excel, or CSV file first.", "error");
    try {
      setBusy(true);
      const res = await adminAPI.uploadReferenceFile(selectedFile, uploadMode);
      if (res?.success) {
        showToast(res.message || "Reference database updated!");
        setSelectedFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
        await loadVerificationData();
      } else {
        showToast(res?.message || "Upload failed.", "error");
      }
    } catch (err) {
      showToast(err.message || "Upload failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleReverifyAll = async () => {
    try {
      setBusy(true);
      const res = await adminAPI.reverifyAllStudents();
      if (res?.success) {
        showToast(res.message);
        await Promise.all([loadVerificationData(), onRefreshStudents?.()]);
      }
    } catch (err) {
      showToast(err.message || "Re-verification failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDirectApprove = async (st, manualConfirm = false) => {
    try {
      setBusy(true);
      const res = await adminAPI.approveVerifiedStudent(st._id || st.id, {
        manualConfirm,
        notes: manualNotes,
      });
      if (res?.success) {
        showToast(res.message || "Student approved!");
        setInspectStudent(null);
        setManualNotes("");
        await Promise.all([loadVerificationData(), onRefreshStudents?.()]);
      } else {
        showToast(res?.message || "Approval failed.", "error");
      }
    } catch (err) {
      showToast(err.message || "Approval failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (st) => {
    try {
      setBusy(true);
      const res = await adminAPI.rejectVerifiedStudent(st._id || st.id, { notes: manualNotes });
      if (res?.success) {
        showToast(res.message || "Student rejected.");
        setInspectStudent(null);
        setManualNotes("");
        await Promise.all([loadVerificationData(), onRefreshStudents?.()]);
      }
    } catch (err) {
      showToast(err.message || "Rejection failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Verification Statistics */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
        {[
          { label: "Reference DB Records", value: stats.refTotal, bg: "#EFF6FF", fg: "#1D4ED8", border: "#BFDBFE" },
          { label: "Auto-Verified (7/7)", value: stats.verified, bg: "#ECFDF5", fg: "#047857", border: "#A7F3D0" },
          { label: "Manual Review Needed", value: stats.manual, bg: "#FFFBEB", fg: "#B45309", border: "#FDE68A" },
          { label: "Pending Approval", value: stats.pendingApp, bg: "#FEF2F2", fg: "#B91C1C", border: "#FECACA" },
          { label: "Approved Students", value: stats.approvedApp, bg: "#F5F3FF", fg: "#6D28D9", border: "#DDD6FE" },
        ].map((k) => (
          <div key={k.label} style={{ background: k.bg, border: `1px solid ${k.border}`, borderRadius: 12, padding: "14px 16px" }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: k.fg }}>{k.label}</div>
            <div style={{ fontSize: 26, fontWeight: 900, color: "#0F172A", marginTop: 4 }}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* Reference DB Upload & Controls */}
      <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 14, padding: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
              <Database size={18} /> Student Reference Database (PDF / Excel / CSV)
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#6B7280" }}>
              Upload student reference files to MongoDB. Duplicates are automatically prevented by Email ID.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.xlsx,.xls,.csv"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              style={{ fontSize: 12.5 }}
            />
            <select
              value={uploadMode}
              onChange={(e) => setUploadMode(e.target.value)}
              style={{ padding: "7px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 12.5 }}
            >
              <option value="append">Append (Skip Duplicates)</option>
              <option value="replace">Replace Entire DB</option>
            </select>
            <button
              type="button"
              disabled={busy || !selectedFile}
              onClick={handleUpload}
              style={{ background: "#FACC15", color: "#111827", border: "none", borderRadius: 8, padding: "8px 14px", fontWeight: 800, fontSize: 12.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <Upload size={14} /> {busy ? "Processing..." : "Upload to MongoDB"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleReverifyAll}
              style={{ background: "#111827", color: "#FFFFFF", border: "none", borderRadius: 8, padding: "8px 14px", fontWeight: 700, fontSize: 12.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <RefreshCw size={14} /> Re-Verify All
            </button>
            {refRecords.length > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (!window.confirm("Delete ALL reference student records from MongoDB?")) return;
                  setBusy(true);
                  const res = await adminAPI.clearReferenceStudents();
                  if (res?.success) showToast(res.message);
                  await loadVerificationData();
                  setBusy(false);
                }}
                style={{ background: "#FEE2E2", color: "#B91C1C", border: "1px solid #FECACA", borderRadius: 8, padding: "8px 12px", fontWeight: 700, fontSize: 12.5, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <Trash2 size={14} /> Clear DB
              </button>
            )}
          </div>
        </div>
        {refSources.length > 0 && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
            {refSources.map((src) => (
              <span key={src.sourceFile} style={{ fontSize: 11.5, background: "#F3F4F6", padding: "4px 10px", borderRadius: 999, color: "#374151", fontWeight: 600 }}>
                <FileSpreadsheet size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />
                {src.sourceFile} ({src.count} records)
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Sub-navigation + Search/Filters */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div style={{ display: "flex", gap: 8 }}>
          {[
            { key: "students", label: `Registered Students (${filteredStudents.length})`, icon: ShieldCheck },
            { key: "reference", label: `Reference DB (${filteredRefs.length})`, icon: Database },
            { key: "history", label: `Verification History (${history.length})`, icon: History },
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setSubTab(t.key)}
                style={{
                  padding: "8px 14px",
                  borderRadius: 10,
                  border: active ? "1.5px solid #111827" : "1px solid #D1D5DB",
                  background: active ? "#111827" : "#FFFFFF",
                  color: active ? "#FACC15" : "#374151",
                  fontWeight: 700,
                  fontSize: 12.5,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ position: "relative" }}>
            <Search size={14} style={{ position: "absolute", left: 10, top: 10, color: "#9CA3AF" }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone..."
              style={{ padding: "7px 10px 7px 30px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 12.5, width: 210 }}
            />
          </div>
          {subTab === "students" && (
            <>
              <select value={verFilter} onChange={(e) => setVerFilter(e.target.value)} style={{ padding: "7px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 12.5 }}>
                <option value="All">All Verification</option>
                <option value="VERIFIED">VERIFIED</option>
                <option value="MANUAL REVIEW">MANUAL REVIEW</option>
                <option value="UNVERIFIED">UNVERIFIED</option>
              </select>
              <select value={appFilter} onChange={(e) => setAppFilter(e.target.value)} style={{ padding: "7px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 12.5 }}>
                <option value="All">All Approvals</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </select>
              <select value={zoneFilter} onChange={(e) => setZoneFilter(e.target.value)} style={{ padding: "7px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 12.5 }}>
                {zones.map((z) => <option key={z} value={z}>{z === "All" ? "All Zones" : z}</option>)}
              </select>
              <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} style={{ padding: "7px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 12.5 }}>
                {depts.map((d) => <option key={d} value={d}>{d === "All" ? "All Departments" : d}</option>)}
              </select>
            </>
          )}
        </div>
      </div>

      {/* TAB 1: REGISTERED STUDENTS VERIFICATION TABLE */}
      {subTab === "students" && (
        <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 14, overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ background: "#F9FAFB", borderBottom: "1px solid #E5E7EB", textAlign: "left" }}>
                <th style={{ padding: "11px 14px" }}>Student</th>
                <th style={{ padding: "11px 14px" }}>College &amp; Dept</th>
                <th style={{ padding: "11px 14px" }}>Zone &amp; Year</th>
                <th style={{ padding: "11px 14px" }}>Verification Status</th>
                <th style={{ padding: "11px 14px" }}>Approval Status</th>
                <th style={{ padding: "11px 14px" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.map((st) => {
                const vStatus = st.verificationStatus || "UNVERIFIED";
                const isVerified = vStatus === "VERIFIED";
                const appStatus = approvalLabel(st.status);
                return (
                  <tr key={st._id || st.id} style={{ borderBottom: "1px solid #F3F4F6" }}>
                    <td style={{ padding: "10px 14px" }}>
                      <b>{st.fullName}</b>
                      <div style={{ fontSize: 11.5, color: "#6B7280" }}>{st.email} · {st.phone || "—"}</div>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <div>{st.college || "—"}</div>
                      <div style={{ fontSize: 11.5, color: "#6B7280" }}>{st.department || "—"}</div>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <div>{st.zone || "—"}</div>
                      <div style={{ fontSize: 11.5, color: "#6B7280" }}>{st.graduationYear || st.batch || "—"}</div>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "4px 10px",
                          borderRadius: 999,
                          fontSize: 11.5,
                          fontWeight: 800,
                          background: isVerified ? "#DCFCE7" : "#FEF3C7",
                          color: isVerified ? "#166534" : "#92400E",
                        }}
                      >
                        {isVerified ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                        {vStatus}
                      </span>
                      {st.verificationDetails?.aiAdvisory && (
                        <div style={{ fontSize: 11, color: "#6D28D9", marginTop: 3 }}>
                          <Sparkles size={11} style={{ verticalAlign: "middle" }} /> AI Name Note
                        </div>
                      )}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <span
                        style={{
                          padding: "4px 10px",
                          borderRadius: 999,
                          fontSize: 11.5,
                          fontWeight: 700,
                          background: appStatus === "Approved" ? "#DBEAFE" : appStatus === "Rejected" ? "#FEE2E2" : "#F3F4F6",
                          color: appStatus === "Approved" ? "#1E40AF" : appStatus === "Rejected" ? "#991B1B" : "#374151",
                        }}
                      >
                        {appStatus}
                      </span>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          onClick={() => { setInspectStudent(st); setManualNotes(""); }}
                          style={{ padding: "5px 10px", borderRadius: 7, border: "1px solid #D1D5DB", background: "#FFFFFF", fontSize: 11.5, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}
                        >
                          <Eye size={12} /> 7-Field Check
                        </button>
                        {isVerified && appStatus !== "Approved" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDirectApprove(st, false)}
                            style={{ padding: "5px 10px", borderRadius: 7, border: "none", background: "#16A34A", color: "#FFFFFF", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
                          >
                            Direct Approve
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredStudents.length === 0 && (
                <tr><td colSpan={6} style={{ padding: 24, textAlign: "center", color: "#6B7280" }}>No matching students found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: REFERENCE DATABASE TABLE */}
      {subTab === "reference" && (
        <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 14, overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
            <thead>
              <tr style={{ background: "#F9FAFB", borderBottom: "1px solid #E5E7EB", textAlign: "left" }}>
                <th style={{ padding: "10px 12px" }}>S.No</th>
                <th style={{ padding: "10px 12px" }}>Name</th>
                <th style={{ padding: "10px 12px" }}>Email ID</th>
                <th style={{ padding: "10px 12px" }}>Phone</th>
                <th style={{ padding: "10px 12px" }}>College</th>
                <th style={{ padding: "10px 12px" }}>Zone</th>
                <th style={{ padding: "10px 12px" }}>Dept</th>
                <th style={{ padding: "10px 12px" }}>Year</th>
                <th style={{ padding: "10px 12px" }}>Source</th>
                <th style={{ padding: "10px 12px" }}>Delete</th>
              </tr>
            </thead>
            <tbody>
              {filteredRefs.map((r, idx) => (
                <tr key={r._id} style={{ borderBottom: "1px solid #F3F4F6" }}>
                  <td style={{ padding: "8px 12px" }}>{r.sNo || idx + 1}</td>
                  <td style={{ padding: "8px 12px", fontWeight: 700 }}>{r.name}</td>
                  <td style={{ padding: "8px 12px" }}>{r.email}</td>
                  <td style={{ padding: "8px 12px" }}>{r.phone}</td>
                  <td style={{ padding: "8px 12px" }}>{r.college}</td>
                  <td style={{ padding: "8px 12px" }}>{r.zone}</td>
                  <td style={{ padding: "8px 12px" }}>{r.department}</td>
                  <td style={{ padding: "8px 12px" }}>{r.passedOutYear}</td>
                  <td style={{ padding: "8px 12px", fontSize: 11, color: "#6B7280" }}>{r.sourceFile}</td>
                  <td style={{ padding: "8px 12px" }}>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminAPI.deleteReferenceStudent(r._id);
                        showToast("Reference record deleted.");
                        loadVerificationData();
                      }}
                      style={{ border: "none", background: "#FEE2E2", color: "#DC2626", borderRadius: 6, padding: "4px 8px", cursor: "pointer" }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredRefs.length === 0 && (
                <tr><td colSpan={10} style={{ padding: 24, textAlign: "center", color: "#6B7280" }}>{loading ? "Loading..." : "No reference records uploaded yet."}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: VERIFICATION HISTORY */}
      {subTab === "history" && (
        <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: 14, overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
            <thead>
              <tr style={{ background: "#F9FAFB", borderBottom: "1px solid #E5E7EB", textAlign: "left" }}>
                <th style={{ padding: "10px 12px" }}>Time</th>
                <th style={{ padding: "10px 12px" }}>Action</th>
                <th style={{ padding: "10px 12px" }}>Student</th>
                <th style={{ padding: "10px 12px" }}>Verification</th>
                <th style={{ padding: "10px 12px" }}>Approval</th>
                <th style={{ padding: "10px 12px" }}>Performed By</th>
                <th style={{ padding: "10px 12px" }}>Notes</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h._id} style={{ borderBottom: "1px solid #F3F4F6" }}>
                  <td style={{ padding: "8px 12px", fontSize: 11.5, color: "#6B7280" }}>{new Date(h.createdAt).toLocaleString()}</td>
                  <td style={{ padding: "8px 12px", fontWeight: 700 }}>{h.action}</td>
                  <td style={{ padding: "8px 12px" }}>{h.studentName ? `${h.studentName} (${h.studentEmail})` : "—"}</td>
                  <td style={{ padding: "8px 12px" }}>{h.verificationStatus}</td>
                  <td style={{ padding: "8px 12px" }}>{h.approvalStatus}</td>
                  <td style={{ padding: "8px 12px" }}>{h.performedBy}</td>
                  <td style={{ padding: "8px 12px", fontSize: 11.5 }}>{h.notes || (h.mismatchReasons || []).join("; ") || "—"}</td>
                </tr>
              ))}
              {history.length === 0 && (
                <tr><td colSpan={7} style={{ padding: 24, textAlign: "center", color: "#6B7280" }}>No verification history yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 7-FIELD INSPECTION & MANUAL APPROVAL MODAL */}
      {inspectStudent && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ background: "#FFFFFF", borderRadius: 16, maxWidth: 720, width: "100%", maxHeight: "90vh", overflowY: "auto", padding: 22 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>7-Field Verification Report: {inspectStudent.fullName}</h3>
              <button type="button" onClick={() => setInspectStudent(null)} style={{ border: "none", background: "#F3F4F6", borderRadius: 8, padding: "4px 10px", cursor: "pointer", fontWeight: 700 }}>✕</button>
            </div>

            {inspectStudent.verificationDetails?.aiAdvisory && (
              <div style={{ background: "#F5F3FF", border: "1px solid #DDD6FE", color: "#5B21B6", padding: "10px 14px", borderRadius: 10, fontSize: 12.5, marginBottom: 12 }}>
                <Sparkles size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
                {inspectStudent.verificationDetails.aiAdvisory}
              </div>
            )}

            <div style={{ border: "1.5px solid #E2E8F0", borderRadius: 12, overflowX: "auto", marginBottom: 14 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                <thead>
                  <tr style={{ background: "#0B0F19", borderBottom: "3px solid #FACC15", textAlign: "left" }}>
                    <th style={{ padding: "11px 12px", color: "#FFFFFF", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em" }}>Field</th>
                    <th style={{ padding: "11px 12px", color: "#FFFFFF", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em" }}>Submitted Value</th>
                    <th style={{ padding: "11px 12px", color: "#FFFFFF", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em" }}>Reference DB Value</th>
                    <th style={{ padding: "11px 12px", color: "#FFFFFF", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", textAlign: "center" }}>Score</th>
                    <th style={{ padding: "11px 12px", color: "#FFFFFF", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em" }}>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {(inspectStudent.verificationDetails?.fieldResults || []).map((f) => {
                    const sim = typeof f.similarity === "number" ? f.similarity : f.matched ? 100 : 0;
                    const bg = f.matched ? "#DCFCE7" : f.needsReview ? "#FEF3C7" : "#FEE2E2";
                    const fg = f.matched ? "#166534" : f.needsReview ? "#92400E" : "#991B1B";
                    const bd = f.matched ? "#86EFAC" : f.needsReview ? "#FDE68A" : "#FCA5A5";
                    return (
                      <tr key={f.field} style={{ background: "#FFFFFF", borderBottom: "1px solid #F1F5F9" }}>
                        <td style={{ padding: "10px 12px", fontWeight: 700, color: "#0F172A" }}>{f.label}</td>
                        <td style={{ padding: "10px 12px", color: "#334155" }}>{f.submitted || "—"}</td>
                        <td style={{ padding: "10px 12px", color: "#334155" }}>{f.expected || "—"}</td>
                        <td style={{ padding: "10px 12px", textAlign: "center" }}>
                          <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: 999, background: bg, color: fg, border: `1px solid ${bd}`, fontSize: 11.5, fontWeight: 800 }}>{sim}%</span>
                        </td>
                        <td style={{ padding: "10px 12px" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 9px", borderRadius: 999, background: bg, color: fg, border: `1px solid ${bd}`, fontSize: 11.5, fontWeight: 700 }}>
                            {f.matched ? <CheckCircle2 size={13} /> : <XCircle size={13} />} {f.statusLabel || (f.matched ? "Match" : f.reason)}
                          </span>
                          {!f.matched && <div style={{ fontSize: 11, color: "#64748B", marginTop: 3 }}>{f.reason}</div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Admin Review Notes (for Manual Review / Audit)</label>
              <input
                value={manualNotes}
                onChange={(e) => setManualNotes(e.target.value)}
                placeholder="Optional note for verification audit log..."
                style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", fontSize: 13 }}
              />
            </div>

            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const res = await adminAPI.reverifyStudent(inspectStudent._id || inspectStudent.id);
                  if (res?.success) {
                    setInspectStudent(res.data);
                    onRefreshStudents?.();
                    loadVerificationData();
                    showToast("Re-verified against latest reference DB.");
                  }
                }}
                style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #D1D5DB", background: "#FFFFFF", fontWeight: 700, cursor: "pointer" }}
              >
                Re-Verify Now
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleReject(inspectStudent)}
                style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: "#DC2626", color: "#FFFFFF", fontWeight: 700, cursor: "pointer" }}
              >
                Reject
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDirectApprove(inspectStudent, true)}
                style={{ padding: "8px 16px", borderRadius: 8, border: "none", background: "#16A34A", color: "#FFFFFF", fontWeight: 800, cursor: "pointer" }}
              >
                {inspectStudent.verificationStatus === "VERIFIED" ? "Direct Approve" : "Manual Verify & Approve"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
