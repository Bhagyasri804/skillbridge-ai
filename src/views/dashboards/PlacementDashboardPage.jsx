import React, { useState, useEffect, useCallback } from 'react';
import { placementService } from '../../services/roleServices';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StatCard from '../../components/dashboard/StatCard';
import BarChartCard from '../../components/dashboard/BarChartCard';
import DataTable from '../../components/dashboard/DataTable';
import ProgressBar from '../../components/ProgressBar';
import { LoadingState, ErrorState, EmptyState } from '../../components/dashboard/StateViews';
import {
  GraduationCap,
  Building2,
  Award,
  AlertTriangle,
  Download,
  BarChart3,
  Users,
  CheckCircle2,
  RefreshCw,
  Edit3,
  X
} from 'lucide-react';

const STATUS_BADGES = {
  NOT_STARTED: 'bg-slate-800 text-slate-300 border-slate-700',
  IN_TRAINING: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  MOCK_INTERVIEWS: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  PLACEMENT_READY: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  PLACED: 'bg-purple-500/20 text-purple-200 border-purple-500/40'
};

export default function PlacementDashboardPage({ showToast }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState(null);

  // Filters
  const [departmentId, setDepartmentId] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [readinessRange, setReadinessRange] = useState('ALL');
  const [trainingRequired, setTrainingRequired] = useState('ALL');

  // Edit Placement Modal
  const [editingStudent, setEditingStudent] = useState(null);
  const [prepForm, setPrepForm] = useState({
    preparationStatus: 'IN_TRAINING',
    trainingRequired: false,
    aptitudeScore: '',
    mockInterviewScore: '',
    remarks: ''
  });

  const loadOverview = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const data = await placementService.getOverview({
        departmentId,
        status: statusFilter,
        search,
        readinessRange,
        trainingRequired
      });
      setOverview(data);
    } catch (err) {
      setError(err.message || 'Failed to load institutional placement analytics.');
    } finally {
      setLoading(false);
    }
  }, [departmentId, statusFilter, search, readinessRange, trainingRequired]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const openEditModal = (student) => {
    setEditingStudent(student);
    setPrepForm({
      preparationStatus: student.preparationStatus || 'NOT_STARTED',
      trainingRequired: Boolean(student.trainingRequired),
      aptitudeScore: student.aptitudeScore ?? '',
      mockInterviewScore: student.mockInterviewScore ?? '',
      remarks: student.remarks || ''
    });
  };

  const handleSavePlacement = async (e) => {
    e.preventDefault();
    if (!editingStudent) return;
    try {
      await placementService.updateStudentPlacement(editingStudent.id, prepForm);
      showToast(`Updated placement status for ${editingStudent.name}.`, 'success');
      setEditingStudent(null);
      await loadOverview();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleExportCsv = () => {
    const url = placementService.exportReportUrl({
      departmentId,
      status: statusFilter,
      search,
      readinessRange,
      trainingRequired
    });
    window.open(url, '_blank', 'noopener,noreferrer');
    showToast('Downloading institutional placement CSV report...', 'info');
  };

  const navItems = [
    { id: 'overview', label: 'Placement Overview', icon: BarChart3 },
    {
      id: 'departments',
      label: 'Department Analytics',
      icon: Building2,
      badge: overview?.departments?.length || 0
    },
    { id: 'training', label: 'Skill Gaps & Training', icon: AlertTriangle },
    {
      id: 'students',
      label: 'Student Progress',
      icon: Users,
      badge: overview?.students?.length || 0
    }
  ];

  return (
    <DashboardLayout
      roleBadge={
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300">
          <GraduationCap className="w-3.5 h-3.5" />
          <span>Placement Officer Portal</span>
        </span>
      }
      title={
        overview?.institution
          ? `${overview.institution.name} — Placement Analytics`
          : 'College Placement Management'
      }
      subtitle="Track department-wise readiness, identify students requiring training, analyze skill distributions, and export placement reports."
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      headerActions={
        <>
          <button
            onClick={loadOverview}
            disabled={loading}
            className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
          {overview?.hasInstitution && (
            <button
              onClick={handleExportCsv}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-lg shadow-purple-900/30 flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV Report</span>
            </button>
          )}
        </>
      }
      sidebarFooter={
        <div className="space-y-1.5 text-xs">
          <p className="font-semibold text-slate-300">Institutional Isolation</p>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            {overview?.institution
              ? `Scoped strictly to ${overview.institution.name}. Students from other colleges are isolated.`
              : 'Your account must be linked to an institution by an Admin to view institutional data.'}
          </p>
        </div>
      }
    >
      {loading ? (
        <LoadingState message="Loading institutional placement metrics..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadOverview} />
      ) : !overview?.hasInstitution ? (
        <EmptyState
          icon={Building2}
          title="No Institution Assigned"
          description="Your Placement Officer account is not yet linked to a college or institution. Ask a Platform Admin to assign your institution_id in User Management."
        />
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              title="Registered Students"
              subtitle={overview.institution.name}
              value={overview.stats.totalStudents}
              icon={Users}
              color="purple"
            />
            <StatCard
              title="Placement Ready"
              subtitle="Ready / Placed cohorts"
              value={overview.stats.placementReadyCount}
              icon={CheckCircle2}
              color="emerald"
              footerLeft="Placed"
              footerRight={overview.stats.placedCount}
            />
            <StatCard
              title="Requiring Training"
              subtitle="Readiness < 55% or flagged"
              value={overview.stats.requiringTrainingCount}
              icon={AlertTriangle}
              color="amber"
            />
            <StatCard
              title="Avg Campus Readiness"
              subtitle="Across all departments"
              value={`${overview.stats.avgReadinessScore}%`}
              icon={Award}
              color="indigo"
              progress={overview.stats.avgReadinessScore}
            />
          </div>

          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <BarChartCard
                  title="Career Preference Analytics"
                  subtitle="Target career roles chosen by your students"
                  items={overview.careerPreferences.map((c) => ({
                    label: c.title,
                    value: c.count,
                    hint: 'students'
                  }))}
                />
                <BarChartCard
                  title="Skill Distribution Across Campus"
                  subtitle="Assessed technical competencies in your institution"
                  items={overview.skillDistribution.map((s) => ({
                    label: s.name,
                    value: s.count,
                    hint: 'students'
                  }))}
                />
              </div>

              <BarChartCard
                title="Department-Wise Average Readiness"
                subtitle="Average job readiness percentage per academic department"
                valueSuffix="%"
                items={overview.departmentAnalytics.map((d) => ({
                  label: d.name,
                  value: d.avgReadinessScore,
                  hint: `${d.totalStudents} students · ${d.requiringTrainingCount} need training`
                }))}
              />
              <BarChartCard
                title="Student Readiness Distribution"
                subtitle="Students grouped by their current job-readiness score"
                items={[
                  { label: 'Needs Attention (0?39%)', value: overview.students.filter((s) => s.readinessScore < 40).length, hint: 'students' },
                  { label: 'At Risk (40?54%)', value: overview.students.filter((s) => s.readinessScore >= 40 && s.readinessScore < 55).length, hint: 'students' },
                  { label: 'Developing (55?74%)', value: overview.students.filter((s) => s.readinessScore >= 55 && s.readinessScore < 75).length, hint: 'students' },
                  { label: 'Placement Ready (75?100%)', value: overview.students.filter((s) => s.readinessScore >= 75).length, hint: 'students' }
                ]}
              />
            </div>
          )}

          {activeTab === 'departments' && (
            <div className="space-y-6">
              <DataTable
                data={overview.departmentAnalytics}
                searchPlaceholder="Search departments..."
                searchKeys={['name']}
                columns={[
                  { key: 'name', label: 'Department', sortable: true },
                  { key: 'totalStudents', label: 'Total Students', sortable: true },
                  {
                    key: 'avgReadinessScore',
                    label: 'Avg Readiness',
                    sortable: true,
                    render: (d) => (
                      <div className="w-32 space-y-1">
                        <div className="flex justify-between text-[11px] font-mono">
                          <span>Avg</span>
                          <span className="text-purple-300 font-bold">{d.avgReadinessScore}%</span>
                        </div>
                        <ProgressBar value={d.avgReadinessScore} size="sm" colorScheme="purple" />
                      </div>
                    )
                  },
                  {
                    key: 'placementReadyCount',
                    label: 'Placement Ready',
                    sortable: true,
                    render: (d) => (
                      <span className="text-emerald-400 font-mono font-bold">
                        {d.placementReadyCount}
                      </span>
                    )
                  },
                  {
                    key: 'requiringTrainingCount',
                    label: 'Needs Training',
                    sortable: true,
                    render: (d) => (
                      <span className="text-amber-400 font-mono font-bold">
                        {d.requiringTrainingCount}
                      </span>
                    )
                  }
                ]}
              />
            </div>
          )}

          {activeTab === 'training' && (
            <div className="space-y-6">
              <BarChartCard
                title="Institutional Skill-Gap Report"
                subtitle="Core required skills most frequently missing across students"
                items={overview.skillGapReports.map((g) => ({
                  label: g.name,
                  value: g.studentsMissingCount,
                  hint: 'students missing'
                }))}
              />

              <div className="p-6 rounded-3xl bg-slate-900/75 border border-amber-500/30 space-y-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span>Students Requiring Additional Training</span>
                </h3>
                {overview.students.filter((s) => s.trainingRequired).length === 0 ? (
                  <EmptyState
                    icon={CheckCircle2}
                    title="No students currently flagged for training"
                    description="Students with readiness below 55% or manually flagged appear here."
                  />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {overview.students
                      .filter((s) => s.trainingRequired)
                      .map((s) => (
                        <div
                          key={s.id}
                          className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-start justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <p className="text-sm font-bold text-white">{s.name}</p>
                            <p className="text-[11px] text-slate-400">
                              {s.departmentName} · Readiness:{' '}
                              <span className="text-amber-300 font-mono">{s.readinessScore}%</span>
                            </p>
                            {s.missingCoreSkills.length > 0 && (
                              <p className="text-[11px] text-slate-400">
                                Gaps: <span className="text-amber-200">{s.missingCoreSkills.join(', ')}</span>
                              </p>
                            )}
                          </div>
                          <button
                            onClick={() => openEditModal(s)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-purple-600/30 text-xs text-slate-200 cursor-pointer shrink-0"
                          >
                            Update
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {(activeTab === 'students' || activeTab === 'overview') && (
            <>
            <div className="mb-3 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3">
              <span className="text-xs text-slate-400">Filtered student results</span>
              <span className="text-sm font-bold text-purple-300">
                {overview.students.length} students
              </span>
            </div>
            <DataTable
              data={overview.students}
              searchPlaceholder="Search institution students..."
              externalSearch={{ value: search, onChange: setSearch }}
              filters={
                <>
                  <select
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"
                  >
                    <option value="ALL">All Departments</option>
                    {overview.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={readinessRange}
                    onChange={(e) => setReadinessRange(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"
                  >
                    <option value="ALL">All Readiness Levels</option>
                    <option value="LOW">Needs Attention (Below 55%)</option>
                    <option value="MEDIUM">Developing (55?74%)</option>
                    <option value="HIGH">Placement Ready (75%+)</option>
                  </select>
                  <select
                    value={trainingRequired}
                    onChange={(e) => setTrainingRequired(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"
                  >
                    <option value="ALL">All Training States</option>
                    <option value="YES">Training Required</option>
                    <option value="NO">No Training Required</option>
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"
                  >
                    <option value="ALL">All Prep Statuses</option>
                    <option value="TRAINING_REQUIRED">Training Required</option>
                    <option value="NOT_STARTED">Not Started</option>
                    <option value="IN_TRAINING">In Training</option>
                    <option value="MOCK_INTERVIEWS">Mock Interviews</option>
                    <option value="PLACEMENT_READY">Placement Ready</option>
                    <option value="PLACED">Placed</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setDepartmentId('ALL');
                      setStatusFilter('ALL');
                      setSearch('');
                      setReadinessRange('ALL');
                      setTrainingRequired('ALL');
                    }}
                    className="px-3 py-2 rounded-xl border border-purple-500/30 bg-purple-500/10 text-xs font-semibold text-purple-200 hover:bg-purple-500/20 transition-colors"
                  >
                    Reset Filters
                  </button>
                  {[departmentId !== 'ALL', statusFilter !== 'ALL', search.trim() !== '', readinessRange !== 'ALL', trainingRequired !== 'ALL'].filter(Boolean).length > 0 && (
                    <span className="ml-2 rounded-full bg-purple-500/15 px-2.5 py-1 text-xs font-semibold text-purple-300">
                      {[departmentId !== 'ALL', statusFilter !== 'ALL', search.trim() !== '', readinessRange !== 'ALL', trainingRequired !== 'ALL'].filter(Boolean).length} active
                    </span>
                  )}
                </>
              }
              columns={[
                {
                  key: 'name',
                  label: 'Student',
                  sortable: true,
                  render: (s) => (
                    <div>
                      <p className="font-bold text-white">{s.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {s.departmentName} · Class {s.graduationYear}
                      </p>
                    </div>
                  )
                },
                {
                  key: 'targetCareerTitle',
                  label: 'Career Preference',
                  sortable: true,
                  render: (s) => <span className="text-purple-200 font-medium">{s.targetCareerTitle}</span>
                },
                {
                  key: 'readinessScore',
                  label: 'Readiness',
                  sortable: true,
                  render: (s) => (
                    <span className="font-mono font-bold text-purple-300">{s.readinessScore}%</span>
                  )
                },
                {
                  key: 'preparationStatus',
                  label: 'Prep Status',
                  sortable: true,
                  render: (s) => (
                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                        STATUS_BADGES[s.preparationStatus] || STATUS_BADGES.NOT_STARTED
                      }`}
                    >
                      {s.preparationStatus.replace(/_/g, ' ')}
                    </span>
                  )
                },
                {
                  key: 'trainingRequired',
                  label: 'Training Flag',
                  render: (s) =>
                    s.trainingRequired ? (
                      <span className="text-[11px] font-semibold text-amber-300">Required</span>
                    ) : (
                      <span className="text-[11px] text-emerald-400">On Track</span>
                    )
                },
                {
                  key: 'actions',
                  label: 'Track',
                  align: 'right',
                  render: (s) => (
                    <button
                      type="button"
                      onClick={() => openEditModal(s)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-purple-600/30 border border-slate-700 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Update</span>
                    </button>
                  )
                }
              ]}
            />
            </>
          )}
        </>
      )}

      {/* Modal: Update Placement Preparation Record */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-3xl bg-slate-900 border border-purple-500/40 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">Placement Preparation</h3>
                <p className="text-xs text-slate-400">
                  {editingStudent.name} · {editingStudent.departmentName}
                </p>
              </div>
              <button
                onClick={() => setEditingStudent(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePlacement} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Preparation Status
                </label>
                <select
                  value={prepForm.preparationStatus}
                  onChange={(e) =>
                    setPrepForm({ ...prepForm, preparationStatus: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="NOT_STARTED">Not Started</option>
                  <option value="IN_TRAINING">In Training</option>
                  <option value="MOCK_INTERVIEWS">Mock Interviews</option>
                  <option value="PLACEMENT_READY">Placement Ready</option>
                  <option value="PLACED">Placed</option>
                </select>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prepForm.trainingRequired}
                  onChange={(e) =>
                    setPrepForm({ ...prepForm, trainingRequired: e.target.checked })
                  }
                  className="rounded border-slate-700 bg-slate-950 text-purple-600"
                />
                <span>Flag student for additional placement training</span>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Aptitude Score (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={prepForm.aptitudeScore}
                    onChange={(e) =>
                      setPrepForm({ ...prepForm, aptitudeScore: e.target.value })
                    }
                    placeholder="0 - 100"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Mock Interview (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={prepForm.mockInterviewScore}
                    onChange={(e) =>
                      setPrepForm({ ...prepForm, mockInterviewScore: e.target.value })
                    }
                    placeholder="0 - 100"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Remarks</label>
                <textarea
                  rows={2}
                  value={prepForm.remarks}
                  onChange={(e) => setPrepForm({ ...prepForm, remarks: e.target.value })}
                  placeholder="Placement officer notes..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
                >
                  Save Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
