// frontend/src/api/hackathonAPI.js
import { api } from "./index";

export const hackathonAPI = {
  // Public & Auth
  getPublicData: () => api.get("/hackathon/public"),
  getProblems: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return api.get(`/hackathon/problems${qs ? `?${qs}` : ""}`);
  },
  registerStudent: (data) => api.post("/hackathon/register", data),
  enrollStudent: (data) => api.post("/hackathon/enroll", data),
  sendRegisterOtp: (data) => api.post("/hackathon/auth/send-register-otp", data),
  verifyRegisterOtp: (data) => api.post("/hackathon/auth/verify-register-otp", data),
  sendLoginOtp: (data) => api.post("/hackathon/auth/send-login-otp", data),
  verifyLoginOtp: (data) => api.post("/hackathon/auth/verify-login-otp", data),
  forgotPassword: (data) => api.post("/hackathon/auth/forgot-password", data),
  resetPassword: (data) => api.post("/hackathon/auth/reset-password", data),

  // Student / Team
  getMyHackathon: () => api.get("/hackathon/me"),
  createTeam: (data) => api.post("/hackathon/teams", data),
  updateTeam: (teamId, data) => api.put(`/hackathon/teams/${teamId}`, data),
  inviteMember: (teamId, data) => api.post(`/hackathon/teams/${teamId}/invite`, data),
  respondInvitation: (invId, decision) => api.post(`/hackathon/invitations/${invId}/respond`, { decision }),
  savePhase1: (data) => api.post("/hackathon/phase1", data),
  deletePhase1Draft: (id) => api.delete(`/hackathon/phase1/${id}`),
  bookAvailability: (data) => api.post("/hackathon/availability", data),
  requestAvailability: (data) => api.post("/hackathon/availability/request", data),
  savePhase2: (data) => api.post("/hackathon/phase2", data),

  // Mentor
  getMentorTeams: () => api.get("/hackathon/mentor/teams"),
  addMentorGuidance: (data) => api.post("/hackathon/mentor/guidance", data),

  // Evaluator
  getEvaluatorAssigned: () => api.get("/hackathon/evaluator/assigned"),
  submitEvaluation: (data) => api.post("/hackathon/evaluator/evaluate", data),

  // Admin CRUD
  getAdminOverview: () => api.get("/hackathon/admin/overview"),
  updateSettings: (data) => api.put("/hackathon/admin/settings", data),
  deleteTeam: (teamId) => api.delete(`/hackathon/admin/teams/${teamId}`),
  createProblem: (data) => api.post("/hackathon/admin/problems", data),
  updateProblem: (id, data) => api.put(`/hackathon/admin/problems/${id}`, data),
  deleteProblem: (id) => api.delete(`/hackathon/admin/problems/${id}`),
  reviewSubmission: (submissionId, data) => api.put(`/hackathon/admin/submissions/${submissionId}/review`, data),
  createSlot: (data) => api.post("/hackathon/admin/slots", data),
  updateSlot: (id, data) => api.put(`/hackathon/admin/slots/${id}`, data),
  deleteSlot: (id) => api.delete(`/hackathon/admin/slots/${id}`),
  assignSchedule: (data) => api.post("/hackathon/admin/schedules", data),
  deleteSchedule: (type, id) => api.delete(`/hackathon/admin/schedules/${type}/${id}`),
  publishPhase1Results: (data) => api.post("/hackathon/admin/results/phase1", data),
  publishFinalResults: (data) => api.post("/hackathon/admin/results/final", data),
  publishAnnouncement: (data) => api.post("/hackathon/admin/announcements", data),
  deleteAnnouncement: (id) => api.delete(`/hackathon/admin/announcements/${id}`),
  assignMentor: (data) => api.post("/hackathon/admin/mentor-assign", data),
  assignEvaluator: (data) => api.post("/hackathon/admin/evaluator-assign", data),
  exportAdminCsv: () => api.get("/hackathon/admin/export"),
  markNotificationsRead: () => api.post("/hackathon/notifications/read", {}),
};
