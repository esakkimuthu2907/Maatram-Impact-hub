// frontend/src/api/adminAPI.js
import { api } from "./index";

export const adminAPI = {
  getStats: () => api.get("/admin/stats"),
  getUsers: (params = {}) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v && v !== "All"))
    ).toString();
    return api.get(`/admin/users${qs ? "?" + qs : ""}`);
  },
  getUserById: (id) => api.get(`/admin/users/${id}`),
  updateUser: (id, data) => api.put(`/admin/users/${id}`, data),
  toggleUserStatus: (id, status) => api.put(`/admin/users/${id}/status`, { status }),
  approveUser: (id) => api.put(`/admin/users/${id}/approve`),
  deleteUser: (id) => api.delete(`/admin/users/${id}`),
  adjustPoints: (id, data) => api.post(`/admin/users/${id}/points/adjust`, data),
  deductPoints: (id, data) => api.post(`/admin/users/${id}/points/deduct`, data),
  updateStudentProfile: (id, data) => api.put(`/admin/users/${id}/profile`, data),
  issueCertificate: (id, data) => api.post(`/admin/users/${id}/certificates`, data),
  updateStudentRating: (id, rating) => api.patch(`/admin/users/${id}/rating`, { rating }),
  getGradingLevels: () => api.get("/admin/grading"),
  updateGradingLevels: (levels) => api.put("/admin/grading", { levels }),
  trackAttendance: (eventId, attendanceRecords) =>
    api.post(`/admin/events/${eventId}/attendance`, { attendanceRecords }),
  markVolunteerAttendance: (eventId, userId, applicationId, status) =>
    api.post(`/admin/events/${eventId}/attendance/mark`, { userId, applicationId, status }),
  verifyAllApprovedAttendance: (eventId) =>
    api.post(`/admin/events/${eventId}/attendance/verify-all`),
  awardEventPoints: (eventId, points, reason, extra = {}) =>
    api.post(`/admin/events/${eventId}/award-points`, { points, reason, autoVerifyApproved: true, ...extra }),
  assignWork: (id, data) => api.post(`/admin/users/${id}/assign-work`, data),
  broadcastNotification: (data) => api.post("/admin/notifications/broadcast", data),
  getReports: () => api.get("/admin/reports"),
  getEmailLogs: (limit = 100) => api.get(`/admin/emails?limit=${limit}`),
  sendTestEmail: (data) => api.post("/admin/emails/test", data),
  sendBulkEmails: (data) => api.post("/admin/emails/bulk", data),
  retryEmail: (id) => api.post(`/admin/emails/${id}/retry`),
  sendReminderBlast: (eventId, type = "instant") => api.post(`/admin/events/${eventId}/remind`, { type }),
  getAlumniAssignments: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return api.get(`/admin/alumni-assignments${qs ? "?" + qs : ""}`);
  },
  createAlumniAssignment: (data) => api.post("/admin/alumni-assignments", data),
  approveAlumniAssignment: (id) => api.put(`/admin/alumni-assignments/${id}/approve`),
  rejectAlumniAssignment: (id, reason) => api.put(`/admin/alumni-assignments/${id}/reject`, { reason }),

  // AI-Based Student Verification & Reference DB
  getReferenceStudents: () => api.get("/admin/verification/reference"),
  uploadReferenceFile: async (file, mode = "append") => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("mode", mode);
    const token = localStorage.getItem("maatram_token") || "";
    const user = JSON.parse(localStorage.getItem("maatram_user") || "null");
    const headers = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    if (user?.role) headers["x-user-role"] = user.role;
    if (user?.id || user?._id) headers["x-user-id"] = user.id || user._id;
    const bases = ["/api", "http://localhost:5001/api", "http://localhost:5002/api"];
    for (const base of bases) {
      try {
        const res = await fetch(`${base}/admin/verification/reference/upload`, {
          method: "POST",
          headers,
          body: formData,
        });
        if (res.ok || res.status < 500) return await res.json();
      } catch (_) {}
    }
    throw new Error("Failed to upload reference file.");
  },
  deleteReferenceStudent: (id) => api.delete(`/admin/verification/reference/${id}`),
  deleteReferenceSource: (sourceFile) => api.delete(`/admin/verification/reference/source/${encodeURIComponent(sourceFile)}`),
  clearReferenceStudents: () => api.delete("/admin/verification/reference"),
  reverifyAllStudents: () => api.post("/admin/verification/reverify-all", {}),
  reverifyStudent: (id) => api.post(`/admin/verification/students/${id}/reverify`, {}),
  approveVerifiedStudent: (id, data = {}) => api.put(`/admin/verification/students/${id}/approve`, data),
  rejectVerifiedStudent: (id, data = {}) => api.put(`/admin/verification/students/${id}/reject`, data),
  getVerificationHistory: () => api.get("/admin/verification/history"),
};
