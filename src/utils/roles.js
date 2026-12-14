export const ROLES = Object.freeze({
  STUDENT: 'STUDENT',
  ADMIN: 'ADMIN',
  MENTOR: 'MENTOR',
  RECRUITER: 'RECRUITER',
  PLACEMENT_OFFICER: 'PLACEMENT_OFFICER'
});

export const ROLE_META = {
  STUDENT: {
    label: 'Student',
    dashboardPage: 'dashboard',
    dashboardLabel: 'Student Dashboard',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30'
  },
  ADMIN: {
    label: 'Admin',
    dashboardPage: 'admin-dashboard',
    dashboardLabel: 'Admin Console',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30'
  },
  MENTOR: {
    label: 'Mentor',
    dashboardPage: 'mentor-dashboard',
    dashboardLabel: 'Mentor Workspace',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
  },
  RECRUITER: {
    label: 'Recruiter',
    dashboardPage: 'recruiter-dashboard',
    dashboardLabel: 'Recruiter Hub',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
  },
  PLACEMENT_OFFICER: {
    label: 'Placement Officer',
    dashboardPage: 'placement-dashboard',
    dashboardLabel: 'Placement Portal',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30'
  }
};

export const PAGE_TO_PATH = {
  home: '/',
  login: '/login',
  register: '/register',
  dashboard: '/dashboard',
  assessment: '/assessment',
  careers: '/careers',
  roadmap: '/roadmap',
  'admin-dashboard': '/admin',
  'mentor-dashboard': '/mentor',
  'recruiter-dashboard': '/recruiter',
  'placement-dashboard': '/placement'
};

export const PATH_TO_PAGE = Object.entries(PAGE_TO_PATH).reduce((acc, [page, path]) => {
  acc[path] = page;
  return acc;
}, {});

export function getDashboardPageForRole(role) {
  return ROLE_META[role]?.dashboardPage || 'dashboard';
}

export function getRoleMeta(role) {
  return ROLE_META[role] || ROLE_META.STUDENT;
}

export const ROLE_PAGE_GUARDS = {
  dashboard: [ROLES.STUDENT],
  assessment: [ROLES.STUDENT],
  'admin-dashboard': [ROLES.ADMIN],
  'mentor-dashboard': [ROLES.MENTOR],
  'recruiter-dashboard': [ROLES.RECRUITER],
  'placement-dashboard': [ROLES.PLACEMENT_OFFICER]
};
