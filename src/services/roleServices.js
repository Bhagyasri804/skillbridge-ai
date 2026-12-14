
import { apiRequest } from './apiClient';

export const studentService = {
  getDashboardData: () => apiRequest('/api/student/dashboard-data'),
  updateProfile: (payload) => apiRequest('/api/student/profile', { method: 'PUT', body: payload }),
  saveSkills: (skills) => apiRequest('/api/student/skills', { method: 'PUT', body: { skills } }),
  setTargetCareer: (careerId) => apiRequest('/api/student/target-career', { method: 'PUT', body: { careerId } }),
  toggleRoadmapItem: (itemId, careerId) =>
    apiRequest('/api/student/roadmap/toggle', { method: 'POST', body: { itemId, careerId } }),
  resetProgress: () => apiRequest('/api/student/reset', { method: 'POST' })
};

export const adminService = {
  getOverview: () => apiRequest('/api/admin/overview'),

  listUsers: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    ).toString();
    return apiRequest(`/api/admin/users${qs ? `?${qs}` : ''}`);
  },

  listUsersPage: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    ).toString();
    return apiRequest(`/api/admin/users/paginated${qs ? `?${qs}` : ''}`);
  },

  createUser: (payload) => apiRequest('/api/admin/users', { method: 'POST', body: payload }),
  updateUserRole: (userId, payload) =>
    apiRequest(`/api/admin/users/${userId}/role`, { method: 'PATCH', body: payload }),
  updateUserStatus: (userId, isActive) =>
    apiRequest(`/api/admin/users/${userId}/status`, { method: 'PATCH', body: { isActive } }),
  listAssignments: () => apiRequest('/api/admin/assignments'),
  createAssignment: (payload) => apiRequest('/api/admin/assignments', { method: 'POST', body: payload }),
  removeAssignment: (id) => apiRequest(`/api/admin/assignments/${id}`, { method: 'DELETE' }),
  listInstitutions: () => apiRequest('/api/admin/institutions'),
  createInstitution: (payload) => apiRequest('/api/admin/institutions', { method: 'POST', body: payload }),
  createDepartment: (instId, payload) =>
    apiRequest(`/api/admin/institutions/${instId}/departments`, { method: 'POST', body: payload }),
  listInvitations: () => apiRequest('/api/admin/invitations'),
  createInvitation: (payload) => apiRequest('/api/admin/invitations', { method: 'POST', body: payload })
};

export const mentorService = {
  getOverview: () => apiRequest('/api/mentor/overview'),
  getStudentDetail: (studentId) => apiRequest(`/api/mentor/students/${studentId}`),
  listFeedback: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    ).toString();
    return apiRequest(`/api/mentor/feedback${qs ? `?${qs}` : ''}`);
  },
  addFeedback: (studentId, payload) =>
    apiRequest(`/api/mentor/students/${studentId}/feedback`, { method: 'POST', body: payload }),
  updateFeedback: (feedbackId, payload) =>
    apiRequest(`/api/mentor/feedback/${feedbackId}`, { method: 'PATCH', body: payload })
};

export const recruiterService = {
  listCandidates: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    ).toString();
    return apiRequest(`/api/recruiter/candidates${qs ? `?${qs}` : ''}`);
  },
  getCandidateDetail: (studentId) => apiRequest(`/api/recruiter/candidates/${studentId}`),
  listShortlisted: () => apiRequest('/api/recruiter/shortlist'),
  upsertShortlist: (payload) => apiRequest('/api/recruiter/shortlist', { method: 'POST', body: payload }),
  removeShortlist: (studentId) => apiRequest(`/api/recruiter/shortlist/${studentId}`, { method: 'DELETE' })
};

export const placementService = {
  getOverview: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    ).toString();
    return apiRequest(`/api/placement/overview${qs ? `?${qs}` : ''}`);
  },
  updateStudentPlacement: (studentId, payload) =>
    apiRequest(`/api/placement/students/${studentId}`, { method: 'PATCH', body: payload }),
  exportReportUrl: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    ).toString();
    return `/api/placement/export${qs ? `?${qs}` : ''}`;
  }
};
