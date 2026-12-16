
import { apiRequest } from './apiClient.js';
import { querySuffix } from './queryParams.js';

export const studentService = {
  getDashboardData: () => apiRequest('/api/student/dashboard-data', { timeoutMs: 20000 }),
  updateProfile: (payload) => apiRequest('/api/student/profile', { method: 'PUT', body: payload }),
  saveSkills: (skills) => apiRequest('/api/student/skills', { method: 'PUT', body: { skills } }),
  setTargetCareer: (careerId) => apiRequest('/api/student/target-career', { method: 'PUT', body: { careerId } }),
  toggleRoadmapItem: (itemId, careerId) =>
    apiRequest('/api/student/roadmap/toggle', { method: 'POST', body: { itemId, careerId } }),
  resetProgress: () => apiRequest('/api/student/reset', { method: 'POST' })
};

export const adminService = {
  getOverview: () => apiRequest('/api/admin/overview', { timeoutMs: 20000 }),

  listUsers: (params = {}) => {
    const suffix = querySuffix(params);
    return apiRequest(`/api/admin/users${suffix}`);
  },

  listUsersPage: (params = {}) => {
    const suffix = querySuffix(params);
    return apiRequest(`/api/admin/users/paginated${suffix}`);
  },

  createUser: (payload) => apiRequest('/api/admin/users', { method: 'POST', body: payload }),
  updateUserRole: (userId, payload) =>
    apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/role`, { method: 'PATCH', body: payload }),
  updateUserStatus: (userId, isActive) =>
    apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/status`, { method: 'PATCH', body: { isActive } }),
  listAssignments: () => apiRequest('/api/admin/assignments'),
  createAssignment: (payload) => apiRequest('/api/admin/assignments', { method: 'POST', body: payload }),
  removeAssignment: (id) => apiRequest(`/api/admin/assignments/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listInstitutions: () => apiRequest('/api/admin/institutions'),
  createInstitution: (payload) => apiRequest('/api/admin/institutions', { method: 'POST', body: payload }),
  createDepartment: (instId, payload) =>
    apiRequest(`/api/admin/institutions/${encodeURIComponent(instId)}/departments`, { method: 'POST', body: payload }),
  listInvitations: () => apiRequest('/api/admin/invitations'),
  createInvitation: (payload) => apiRequest('/api/admin/invitations', { method: 'POST', body: payload })
};

export const mentorService = {
  getOverview: () => apiRequest('/api/mentor/overview', { timeoutMs: 20000 }),
  getStudentDetail: (studentId) => apiRequest(`/api/mentor/students/${encodeURIComponent(studentId)}`),
  listFeedback: (params = {}) => {
    const suffix = querySuffix(params);
    return apiRequest(`/api/mentor/feedback${suffix}`);
  },
  addFeedback: (studentId, payload) =>
    apiRequest(`/api/mentor/students/${encodeURIComponent(studentId)}/feedback`, { method: 'POST', body: payload }),
  updateFeedback: (feedbackId, payload) =>
    apiRequest(`/api/mentor/feedback/${encodeURIComponent(feedbackId)}`, { method: 'PATCH', body: payload })
};

export const recruiterService = {
  listCandidates: (params = {}) => {
    const suffix = querySuffix(params);
    return apiRequest(`/api/recruiter/candidates${suffix}`);
  },
  getCandidateDetail: (studentId) => apiRequest(`/api/recruiter/candidates/${encodeURIComponent(studentId)}`),
  listShortlisted: () => apiRequest('/api/recruiter/shortlist'),
  upsertShortlist: (payload) => apiRequest('/api/recruiter/shortlist', { method: 'POST', body: payload }),
  removeShortlist: (studentId) => apiRequest(`/api/recruiter/shortlist/${encodeURIComponent(studentId)}`, { method: 'DELETE' })
};

export const placementService = {
  getOverview: (params = {}) => {
    const suffix = querySuffix(params);
    return apiRequest(`/api/placement/overview${suffix}`);
  },
  updateStudentPlacement: (studentId, payload) =>
    apiRequest(`/api/placement/students/${encodeURIComponent(studentId)}`, { method: 'PATCH', body: payload }),
  exportReportUrl: (params = {}) => {
    const suffix = querySuffix(params);
    return `/api/placement/export${suffix}`;
  }
};
