import React, { useState, useEffect, useCallback } from 'react';
import { adminService } from '../../services/roleServices';
import { ROLES, ROLE_META } from '../../utils/roles';
import { useAuth } from '../../context/AuthContext';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StatCard from '../../components/dashboard/StatCard';
import BarChartCard from '../../components/dashboard/BarChartCard';
import DataTable from '../../components/dashboard/DataTable';
import { LoadingState, ErrorState, EmptyState } from '../../components/dashboard/StateViews';
import {
  ShieldCheck,
  Users,
  GraduationCap,
  Briefcase,
  UserCheck,
  Building2,
  Activity,
  BarChart3,
  UserPlus,
  KeyRound,
  Link2,
  Power,
  Edit3,
  Trash2,
  Plus,
  RefreshCw,
  Copy,
  Check
} from 'lucide-react';

export default function AdminDashboardPage({ showToast }) {
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [managementUsers, setManagementUsers] = useState([]);
  const [usersPage, setUsersPage] = useState(1);
  const [usersPagination, setUsersPagination] = useState({
    page: 1,
    pageSize: 10,
    total: 0,
    totalPages: 0
  });
  const [usersLoading, setUsersLoading] = useState(false);
  const [assignments, setAssignments] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [invitations, setInvitations] = useState([]);

  // User filters
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals
  const [roleModalUser, setRoleModalUser] = useState(null);
  const [roleInput, setRoleInput] = useState(ROLES.STUDENT);
  const [instInput, setInstInput] = useState('');
  const [deptInput, setDeptInput] = useState('');

  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: ROLES.MENTOR,
    institutionId: '',
    departmentId: ''
  });

  // Mentor Assignment Form
  const [assignForm, setAssignForm] = useState({ mentorId: '', studentId: '', notes: '' });

  // Institution / Department Forms
  const [instForm, setInstForm] = useState({ name: '', code: '', location: '' });
  const [deptForm, setDeptForm] = useState({ institutionId: '', name: '', code: '' });

  // Invitation Form
  const [inviteForm, setInviteForm] = useState({
    email: '',
    role: ROLES.MENTOR,
    institutionId: '',
    departmentId: ''
  });
  const [generatedToken, setGeneratedToken] = useState('');
  const [copiedToken, setCopiedToken] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [ov, usr, asg, inst, inv] = await Promise.all([
        adminService.getOverview(),
        adminService.listUsers(),
        adminService.listAssignments(),
        adminService.listInstitutions(),
        adminService.listInvitations()
      ]);
      setOverview(ov);
      setUsers(usr.users || []);
      setAssignments(asg.assignments || []);
      setInstitutions(inst.institutions || []);
      setInvitations(inv.invitations || []);
    } catch (err) {
      setError(err.message || 'Failed to load admin console data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);
  useEffect(() => {
    let cancelled = false;

    const fetchUsersPage = async () => {
      try {
        setUsersLoading(true);
        const result = await adminService.listUsersPage({
          search: userSearch,
          role: roleFilter === 'ALL' ? '' : roleFilter,
          status: statusFilter === 'ALL' ? '' : statusFilter,
          page: usersPage,
          pageSize: 10
        });

        if (!cancelled) {
          setManagementUsers(result.users || []);
          setUsersPagination(result.pagination || {
            page: usersPage,
            pageSize: 10,
            total: 0,
            totalPages: 0
          });
        }
      } catch (err) {
        if (!cancelled) showToast(err.message, 'error');
      } finally {
        if (!cancelled) setUsersLoading(false);
      }
    };

    fetchUsersPage();
    return () => { cancelled = true; };
  }, [userSearch, roleFilter, statusFilter, usersPage, showToast]);

  useEffect(() => {
    setUsersPage(1);
  }, [userSearch, roleFilter, statusFilter]);

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      !userSearch.trim() ||
      u.name.toLowerCase().includes(userSearch.trim().toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.trim().toLowerCase());
    const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' && u.is_active) ||
      (statusFilter === 'INACTIVE' && !u.is_active);
    return matchesSearch && matchesRole && matchesStatus;
  });

  const openRoleModal = (u) => {
    setRoleModalUser(u);
    setRoleInput(u.role);
    setInstInput(u.institution_id || '');
    setDeptInput(u.department_id || '');
  };

  const handleSaveRole = async (e) => {
    e.preventDefault();
    try {
      await adminService.updateUserRole(roleModalUser.id, {
        role: roleInput,
        institutionId: instInput || null,
        departmentId: deptInput || null
      });
      showToast(`Updated ${roleModalUser.name} to ${roleInput}`, 'success');
      setRoleModalUser(null);
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleUserStatus = async (targetUser) => {
    try {
      await adminService.updateUserStatus(targetUser.id, !targetUser.is_active);
      showToast(
        `${targetUser.name} ${!targetUser.is_active ? 'activated' : 'deactivated'}.`,
        'success'
      );
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await adminService.createUser({
        ...newUserForm,
        institutionId: newUserForm.institutionId || null,
        departmentId: newUserForm.departmentId || null
      });
      showToast('User account created successfully.', 'success');
      setCreateUserOpen(false);
      setNewUserForm({
        name: '',
        email: '',
        password: '',
        role: ROLES.MENTOR,
        institutionId: '',
        departmentId: ''
      });
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateAssignment = async (e) => {
    e.preventDefault();
    try {
      await adminService.createAssignment(assignForm);
      showToast('Mentor-student assignment saved.', 'success');
      setAssignForm({ mentorId: '', studentId: '', notes: '' });
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRemoveAssignment = async (id) => {
    try {
      await adminService.removeAssignment(id);
      showToast('Assignment deactivated.', 'info');
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateInstitution = async (e) => {
    e.preventDefault();
    try {
      await adminService.createInstitution(instForm);
      showToast('Institution added.', 'success');
      setInstForm({ name: '', code: '', location: '' });
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    try {
      if (!deptForm.institutionId) {
        showToast('Select an institution first.', 'error');
        return;
      }
      await adminService.createDepartment(deptForm.institutionId, {
        name: deptForm.name,
        code: deptForm.code
      });
      showToast('Department added.', 'success');
      setDeptForm({ institutionId: deptForm.institutionId, name: '', code: '' });
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateInvitation = async (e) => {
    e.preventDefault();
    try {
      const res = await adminService.createInvitation({
        ...inviteForm,
        institutionId: inviteForm.institutionId || null,
        departmentId: inviteForm.departmentId || null
      });
      setGeneratedToken(res.inviteToken);
      setCopiedToken(false);
      showToast('Secure role invitation generated!', 'success');
      setInviteForm({ email: '', role: ROLES.MENTOR, institutionId: '', departmentId: '' });
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const navItems = [
    { id: 'overview', label: 'Overview & Analytics', icon: BarChart3 },
    { id: 'users', label: 'User Management', icon: Users, badge: users.length },
    {
      id: 'assignments',
      label: 'Mentor Assignments',
      icon: Link2,
      badge: assignments.filter((a) => a.status === 'ACTIVE').length
    },
    { id: 'institutions', label: 'Institutions & Depts', icon: Building2, badge: institutions.length },
    { id: 'invitations', label: 'Role Invitations', icon: KeyRound },
    { id: 'activities', label: 'Activity Logs', icon: Activity }
  ];

  const mentorsList = users.filter((u) => u.role === ROLES.MENTOR && u.is_active);
  const studentsList = users.filter((u) => u.role === ROLES.STUDENT && u.is_active);

  const selectedInstForModal = institutions.find((i) => i.id === instInput);
  const selectedInstForNewUser = institutions.find((i) => i.id === newUserForm.institutionId);

  return (
    <DashboardLayout
      roleBadge={
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Platform Administration</span>
        </span>
      }
      title="Admin Control Center"
      subtitle="Manage user roles, account statuses, institutional structures, mentor cohorts, and live platform analytics."
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      headerActions={
        <>
          <button
            onClick={loadAll}
            className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => setCreateUserOpen(true)}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-lg shadow-purple-900/30 flex items-center gap-2 transition-all cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Provision User</span>
          </button>
        </>
      }
      sidebarFooter={
        overview && (
          <div className="space-y-2 text-xs">
            <p className="font-semibold text-slate-300">Security Posture</p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Public sign-ups strictly default to <strong className="text-purple-300">STUDENT</strong>.
              Privileged roles require Admin assignment or invite tokens.
            </p>
          </div>
        )
      }
    >
      {loading ? (
        <LoadingState message="Loading platform administration analytics..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAll} />
      ) : (
        <>
          {/* TAB 1: OVERVIEW & ANALYTICS */}
          {activeTab === 'overview' && overview && (
            <div className="space-y-6">
              {/* Role & Account KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                <StatCard
                  title="Total Registered Users"
                  subtitle={`${overview.stats.activeUsers} active Â· ${overview.stats.inactiveUsers} inactive`}
                  value={overview.stats.totalUsers}
                  icon={Users}
                  color="purple"
                  footerLeft="Active Account Rate"
                  footerRight={
                    overview.stats.totalUsers > 0
                      ? `${Math.round((overview.stats.activeUsers / overview.stats.totalUsers) * 100)}%`
                      : '0%'
                  }
                />
                <StatCard
                  title="Students"
                  subtitle="Registered learners"
                  value={overview.stats.byRole.STUDENT}
                  icon={GraduationCap}
                  color="indigo"
                  footerLeft="Consented to Recruiters"
                  footerRight={overview.usage.consentedCandidates}
                />
                <StatCard
                  title="Mentors & Officers"
                  subtitle={`${overview.stats.byRole.MENTOR} Mentors Â· ${overview.stats.byRole.PLACEMENT_OFFICER} Officers`}
                  value={overview.stats.byRole.MENTOR + overview.stats.byRole.PLACEMENT_OFFICER}
                  icon={UserCheck}
                  color="emerald"
                  footerLeft="Recruiters Â· Admins"
                  footerRight={`${overview.stats.byRole.RECRUITER} Â· ${overview.stats.byRole.ADMIN}`}
                />
              </div>

              {/* Platform Usage Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Assessments Saved', val: overview.usage.totalAssessments },
                  { label: 'Roadmap Steps', val: overview.usage.totalRoadmapCheckpoints },
                  { label: 'Mentor Pairings', val: overview.usage.activeMentorAssignments },
                  { label: 'Mentor Reviews', val: overview.usage.totalMentorFeedback },
                  { label: 'Recruiter Shortlists', val: overview.usage.totalShortlists },
                  { label: 'Inactive Accounts', val: overview.stats.inactiveUsers }
                ].map((m) => (
                  <div
                    key={m.label}
                    className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/80 text-center space-y-1"
                  >
                    <p className="text-xl font-extrabold font-mono text-purple-300">{m.val}</p>
                    <p className="text-[11px] text-slate-400">{m.label}</p>
                  </div>
                ))}
              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <BarChartCard
                  title="Career Interest Statistics"
                  subtitle="Target careers configured by registered students"
                  items={overview.careerInterestStats.map((c) => ({
                    label: c.title,
                    value: c.count,
                    hint: 'students'
                  }))}
                  emptyTitle="No student career preferences yet"
                  emptyDescription="Data appears once students register and select target career pathways."
                />
                <BarChartCard
                  title="Most Popular Technical Skills"
                  subtitle="Aggregated from student skill assessments"
                  items={overview.popularSkills.map((s) => ({
                    label: s.name,
                    value: s.count,
                    hint: `${s.advancedCount} adv Â· ${s.intermediateCount} int`
                  }))}
                  emptyTitle="No skill assessments recorded yet"
                  emptyDescription="Skills appear here when students save their technical skill assessments."
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <BarChartCard
                  title="Registration Trends (Last 30 Days)"
                  subtitle="Daily user sign-ups stored in SQLite"
                  items={overview.registrationTrends.map((t) => ({
                    label: t.date,
                    value: t.count,
                    hint: 'registrations'
                  }))}
                  emptyTitle="No recent registrations"
                  emptyDescription="Registration volume by date will appear as new users join."
                />

                {/* Recent Registrations */}
                <div className="p-6 rounded-3xl bg-slate-900/75 border border-slate-800/80 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-white">Recent Registrations</h3>
                    <button
                      onClick={() => setActiveTab('users')}
                      className="text-xs text-purple-400 hover:text-purple-300 font-semibold cursor-pointer"
                    >
                      Manage All &rarr;
                    </button>
                  </div>

                  {overview.recentRegistrations.length === 0 ? (
                    <EmptyState title="No users registered yet" />
                  ) : (
                    <div className="space-y-2.5">
                      {overview.recentRegistrations.map((u) => {
                        const meta = ROLE_META[u.role] || ROLE_META.STUDENT;
                        return (
                          <div
                            key={u.id}
                            className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">{u.name}</p>
                              <p className="text-[11px] text-slate-400 truncate">{u.email}</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.badgeClass}`}>
                                {meta.label}
                              </span>
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  u.is_active ? 'bg-emerald-400' : 'bg-red-400'
                                }`}
                                title={u.is_active ? 'Active' : 'Inactive'}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: USER MANAGEMENT */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              <DataTable
                data={managementUsers}
                searchPlaceholder="Search users by name or email..."
                externalSearch={{ value: userSearch, onChange: setUserSearch }}
                filters={
                  <>
                    <select
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
                    >
                      <option value="ALL">All Roles</option>
                      {Object.values(ROLES).map((r) => (
                        <option key={r} value={r}>
                          {ROLE_META[r].label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="ACTIVE">Active Only</option>
                      <option value="INACTIVE">Inactive Only</option>
                    </select>
                  </>
                }
                columns={[
                  {
                    key: 'name',
                    label: 'User',
                    sortable: true,
                    render: (u) => (
                      <div>
                        <p className="font-bold text-white">{u.name}</p>
                        <p className="text-[11px] text-slate-400">{u.email}</p>
                      </div>
                    )
                  },
                  {
                    key: 'role',
                    label: 'Role',
                    sortable: true,
                    render: (u) => {
                      const meta = ROLE_META[u.role] || ROLE_META.STUDENT;
                      return (
                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                      );
                    }
                  },
                  {
                    key: 'institution_name',
                    label: 'Institution / Dept',
                    sortable: true,
                    render: (u) => (
                      <div className="text-[11px]">
                        <p className="text-slate-200">{u.institution_name || 'â€”'}</p>
                        {u.department_name && <p className="text-slate-500">{u.department_name}</p>}
                      </div>
                    )
                  },
                  {
                    key: 'is_active',
                    label: 'Status',
                    sortable: true,
                    render: (u) => (
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                          u.is_active
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                            : 'bg-red-500/10 text-red-300 border-red-500/30'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${u.is_active ? 'bg-emerald-400' : 'bg-red-400'}`} />
                        {u.is_active ? 'Active' : 'Inactive'}
                      </span>
                    )
                  },
                  {
                    key: 'created_at',
                    label: 'Joined',
                    sortable: true,
                    render: (u) => (
                      <span className="text-[11px] text-slate-400 font-mono">
                        {u.created_at ? new Date(u.created_at).toLocaleDateString() : 'â€”'}
                      </span>
                    )
                  },
                  {
                    key: 'actions',
                    label: 'Actions',
                    align: 'right',
                    render: (u) => {
                      const isSelf = currentUser && u.id === currentUser.id;
                      return (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openRoleModal(u)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-purple-600/30 border border-slate-700 hover:border-purple-500/40 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Role</span>
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleToggleUserStatus(u)}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              u.is_active
                                ? 'bg-red-950/30 border-red-500/30 text-red-300 hover:bg-red-950/60'
                                : 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300 hover:bg-emerald-950/60'
                            }`}
                          >
                            <Power className="w-3 h-3" />
                            <span>{u.is_active ? 'Deactivate' : 'Activate'}</span>
                          </button>
                        </div>
                      );
                    }
                  }
                ]}
              />
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-2 py-3">
                <p className="text-xs text-slate-400">
                  {usersLoading
                    ? 'Loading users...'
                    : `Showing ${usersPagination.total === 0 ? 0 : (usersPagination.page - 1) * usersPagination.pageSize + 1}-${Math.min(usersPagination.page * usersPagination.pageSize, usersPagination.total)} of ${usersPagination.total} users`}
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={usersPage <= 1 || usersLoading}
                    onClick={() => setUsersPage((page) => Math.max(1, page - 1))}
                    className="px-3 py-2 rounded-lg border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <span className="text-xs text-slate-300">
                    Page {usersPagination.page} of {Math.max(1, usersPagination.totalPages)}
                  </span>
                  <button
                    type="button"
                    disabled={usersPage >= usersPagination.totalPages || usersLoading}
                    onClick={() => setUsersPage((page) => page + 1)}
                    className="px-3 py-2 rounded-lg border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MENTOR-STUDENT ASSIGNMENTS */}
          {activeTab === 'assignments' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateAssignment}
                className="p-6 rounded-3xl bg-slate-900/75 border border-purple-500/30 space-y-4"
              >
                <h3 className="text-base font-bold text-white">Assign Student to Mentor</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">Mentor</label>
                    <select
                      value={assignForm.mentorId}
                      onChange={(e) => setAssignForm({ ...assignForm, mentorId: e.target.value })}
                      required
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                    >
                      <option value="">Select Mentor...</option>
                      {mentorsList.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.email})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">Student</label>
                    <select
                      value={assignForm.studentId}
                      onChange={(e) => setAssignForm({ ...assignForm, studentId: e.target.value })}
                      required
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                    >
                      <option value="">Select Student...</option>
                      {studentsList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.email})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">Cohort Notes</label>
                    <input
                      type="text"
                      value={assignForm.notes}
                      onChange={(e) => setAssignForm({ ...assignForm, notes: e.target.value })}
                      placeholder="e.g. Spring 2026 Frontend Track"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Assignment</span>
                </button>
              </form>

              <DataTable
                data={assignments}
                searchPlaceholder="Search assignments by mentor or student..."
                searchKeys={['mentor_name', 'student_name', 'mentor_email', 'student_email']}
                columns={[
                  {
                    key: 'mentor_name',
                    label: 'Mentor',
                    sortable: true,
                    render: (a) => (
                      <div>
                        <p className="font-bold text-white">{a.mentor_name}</p>
                        <p className="text-[11px] text-slate-400">{a.mentor_email}</p>
                      </div>
                    )
                  },
                  {
                    key: 'student_name',
                    label: 'Assigned Student',
                    sortable: true,
                    render: (a) => (
                      <div>
                        <p className="font-bold text-purple-200">{a.student_name}</p>
                        <p className="text-[11px] text-slate-400">{a.student_email}</p>
                      </div>
                    )
                  },
                  {
                    key: 'status',
                    label: 'Status',
                    sortable: true,
                    render: (a) => (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          a.status === 'ACTIVE'
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                      >
                        {a.status}
                      </span>
                    )
                  },
                  {
                    key: 'notes',
                    label: 'Notes',
                    render: (a) => <span className="text-slate-400">{a.notes || 'â€”'}</span>
                  },
                  {
                    key: 'actions',
                    label: 'Action',
                    align: 'right',
                    render: (a) =>
                      a.status === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={() => handleRemoveAssignment(a.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-red-950/30 border border-red-500/30 text-red-300 hover:bg-red-950/60 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Deactivate</span>
                        </button>
                      )
                  }
                ]}
              />
            </div>
          )}

          {/* TAB 4: INSTITUTIONS & DEPARTMENTS */}
          {activeTab === 'institutions' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <form
                  onSubmit={handleCreateInstitution}
                  className="p-6 rounded-3xl bg-slate-900/75 border border-slate-800 space-y-4"
                >
                  <h3 className="text-base font-bold text-white">Add Institution</h3>
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={instForm.name}
                      onChange={(e) => setInstForm({ ...instForm, name: e.target.value })}
                      placeholder="Institution Name (e.g. National Institute of Technology)"
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={instForm.code}
                        onChange={(e) => setInstForm({ ...instForm, code: e.target.value })}
                        placeholder="Code (e.g. NIT)"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                      />
                      <input
                        type="text"
                        value={instForm.location}
                        onChange={(e) => setInstForm({ ...instForm, location: e.target.value })}
                        placeholder="City / Location"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
                  >
                    Create Institution
                  </button>
                </form>

                <form
                  onSubmit={handleCreateDepartment}
                  className="p-6 rounded-3xl bg-slate-900/75 border border-slate-800 space-y-4"
                >
                  <h3 className="text-base font-bold text-white">Add Department</h3>
                  <div className="space-y-3">
                    <select
                      value={deptForm.institutionId}
                      onChange={(e) => setDeptForm({ ...deptForm, institutionId: e.target.value })}
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                    >
                      <option value="">Select Institution...</option>
                      {institutions.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={deptForm.name}
                        onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                        placeholder="Department (e.g. Computer Science)"
                        required
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                      />
                      <input
                        type="text"
                        value={deptForm.code}
                        onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                        placeholder="Code (e.g. CSE)"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                  >
                    Add Department
                  </button>
                </form>
              </div>

              {institutions.length === 0 ? (
                <EmptyState
                  icon={Building2}
                  title="No institutions configured yet"
                  description="Add colleges or universities and their departments to enable institutional Placement Officer analytics."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {institutions.map((inst) => (
                    <div
                      key={inst.id}
                      className="p-5 rounded-3xl bg-slate-900/75 border border-slate-800 space-y-3"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="text-base font-bold text-white">{inst.name}</h4>
                          <p className="text-xs text-slate-400">
                            {inst.code ? `[${inst.code}] ` : ''}
                            {inst.location || 'Location not specified'}
                          </p>
                        </div>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30">
                          {inst.departments.length} Depts
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
                        {inst.departments.length === 0 ? (
                          <span className="text-xs text-slate-500">No departments added yet.</span>
                        ) : (
                          inst.departments.map((d) => (
                            <span
                              key={d.id}
                              className="text-xs px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-300"
                            >
                              {d.name} {d.code ? `(${d.code})` : ''}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: SECURE ROLE INVITATIONS */}
          {activeTab === 'invitations' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateInvitation}
                className="p-6 rounded-3xl bg-slate-900/75 border border-purple-500/30 space-y-4"
              >
                <div>
                  <h3 className="text-base font-bold text-white">Generate Privileged Role Invitation</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Create a single-use, email-locked invitation token for onboarding Mentors, Recruiters, or Placement Officers.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <input
                    type="email"
                    value={inviteForm.email}
                    onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                    placeholder="Invitee email address"
                    required
                    className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                  />
                  <select
                    value={inviteForm.role}
                    onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value={ROLES.MENTOR}>Mentor</option>
                    <option value={ROLES.RECRUITER}>Recruiter</option>
                    <option value={ROLES.PLACEMENT_OFFICER}>Placement Officer</option>
                    <option value={ROLES.ADMIN}>Admin</option>
                  </select>
                  <select
                    value={inviteForm.institutionId}
                    onChange={(e) => setInviteForm({ ...inviteForm, institutionId: e.target.value })}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="">Optional Institution...</option>
                    {institutions.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
                >
                  Generate Invitation Token
                </button>

                {generatedToken && (
                  <div className="p-4 rounded-2xl bg-emerald-950/30 border border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-bold text-emerald-300">One-Time Invitation Token (share securely):</p>
                      <code className="text-xs font-mono text-white break-all">{generatedToken}</code>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(generatedToken);
                        setCopiedToken(true);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {copiedToken ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedToken ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                )}
              </form>

              <DataTable
                data={invitations}
                searchPlaceholder="Search invitations by email..."
                searchKeys={['email', 'role']}
                columns={[
                  { key: 'email', label: 'Invitee Email', sortable: true },
                  {
                    key: 'role',
                    label: 'Role',
                    render: (inv) => (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${ROLE_META[inv.role]?.badgeClass || ''}`}>
                        {ROLE_META[inv.role]?.label || inv.role}
                      </span>
                    )
                  },
                  {
                    key: 'institution_name',
                    label: 'Institution',
                    render: (inv) => inv.institution_name || 'â€”'
                  },
                  {
                    key: 'accepted_at',
                    label: 'Status',
                    render: (inv) =>
                      inv.accepted_at ? (
                        <span className="text-emerald-400 font-semibold">Accepted</span>
                      ) : new Date(inv.expires_at) <= new Date() ? (
                        <span className="text-red-400">Expired</span>
                      ) : (
                        <span className="text-amber-300">Pending</span>
                      )
                  },
                  {
                    key: 'created_at',
                    label: 'Created',
                    render: (inv) => new Date(inv.created_at).toLocaleDateString()
                  }
                ]}
              />
            </div>
          )}

          {/* TAB 6: PLATFORM ACTIVITY LOGS */}
          {activeTab === 'activities' && overview && (
            <DataTable
              data={overview.recentActivities || []}
              searchPlaceholder="Search activity logs..."
              searchKeys={['action', 'actor_name', 'actor_email', 'details']}
              columns={[
                {
                  key: 'action',
                  label: 'Event',
                  sortable: true,
                  render: (a) => (
                    <span className="font-mono text-[11px] font-bold text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20">
                      {a.action}
                    </span>
                  )
                },
                {
                  key: 'actor_name',
                  label: 'Actor',
                  render: (a) => (
                    <div>
                      <p className="font-semibold text-white">{a.actor_name || 'System'}</p>
                      <p className="text-[11px] text-slate-400">{a.actor_role || 'â€”'}</p>
                    </div>
                  )
                },
                {
                  key: 'details',
                  label: 'Details',
                  render: (a) => (
                    <span className="text-[11px] text-slate-300 font-mono break-all">
                      {a.details || 'â€”'}
                    </span>
                  )
                },
                {
                  key: 'created_at',
                  label: 'Timestamp',
                  sortable: true,
                  render: (a) => (
                    <span className="text-[11px] text-slate-400 font-mono">
                      {new Date(a.created_at).toLocaleString()}
                    </span>
                  )
                }
              ]}
            />
          )}
        </>
      )}

      {/* Modal: Update User Role & Institution */}
      {roleModalUser && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-3xl bg-slate-900 border border-purple-500/40 shadow-2xl space-y-5">
            <div>
              <h3 className="text-lg font-bold text-white">Assign Role & Affiliation</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {roleModalUser.name} ({roleModalUser.email})
              </p>
            </div>
            <form onSubmit={handleSaveRole} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Role</label>
                <select
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                >
                  {Object.values(ROLES).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_META[r].label} ({r})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Institution</label>
                <select
                  value={instInput}
                  onChange={(e) => {
                    setInstInput(e.target.value);
                    setDeptInput('');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="">None</option>
                  {institutions.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </select>
              </div>
              {selectedInstForModal && selectedInstForModal.departments.length > 0 && (
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">Department</label>
                  <select
                    value={deptInput}
                    onChange={(e) => setDeptInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="">None</option>
                    {selectedInstForModal.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRoleModalUser(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
                >
                  Save Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Provision New User */}
      {createUserOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-3xl bg-slate-900 border border-purple-500/40 shadow-2xl space-y-5">
            <h3 className="text-lg font-bold text-white">Provision Privileged or Student User</h3>
            <form onSubmit={handleCreateUser} className="space-y-3.5">
              <input
                type="text"
                placeholder="Full Name"
                value={newUserForm.name}
                onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
              />
              <input
                type="email"
                placeholder="Email Address"
                value={newUserForm.email}
                onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
              />
              <input
                type="password"
                placeholder="Temporary Password (min 6 chars)"
                value={newUserForm.password}
                onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
              />
              <select
                value={newUserForm.role}
                onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
              >
                {Object.values(ROLES).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_META[r].label}
                  </option>
                ))}
              </select>
              <select
                value={newUserForm.institutionId}
                onChange={(e) =>
                  setNewUserForm({ ...newUserForm, institutionId: e.target.value, departmentId: '' })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
              >
                <option value="">Optional Institution...</option>
                {institutions.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
              {selectedInstForNewUser && selectedInstForNewUser.departments.length > 0 && (
                <select
                  value={newUserForm.departmentId}
                  onChange={(e) => setNewUserForm({ ...newUserForm, departmentId: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="">Optional Department...</option>
                  {selectedInstForNewUser.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateUserOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
