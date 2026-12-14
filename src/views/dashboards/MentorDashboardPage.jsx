import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { mentorService } from '../../services/roleServices';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StatCard from '../../components/dashboard/StatCard';
import BarChartCard from '../../components/dashboard/BarChartCard';
import DataTable from '../../components/dashboard/DataTable';
import ProgressBar from '../../components/ProgressBar';
import { LoadingState, ErrorState, EmptyState } from '../../components/dashboard/StateViews';
import {
  Users,
  BookOpen,
  Clock,
  TrendingUp,
  MessageSquarePlus,
  MessageSquare,
  Target,
  CheckCircle2,
  AlertTriangle,
  Award,
  RefreshCw,
  X,
  Send,
  Star,
  Edit3,
  Flame,
  BarChart2,
  MapPin
} from 'lucide-react';

const PRIORITY_BADGES = {
  HIGH: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  MEDIUM: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  LOW: 'bg-blue-500/15 text-blue-300 border-blue-500/40',
  NONE: 'bg-slate-800 text-slate-400 border-slate-700'
};

const REVIEW_STATUS_BADGES = {
  PENDING: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  NEEDS_REVISION: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  REVIEWED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
};

export default function MentorDashboardPage({ showToast }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState(null);

  // Feedback history state
  const [feedbackList, setFeedbackList] = useState([]);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackStatusFilter, setFeedbackStatusFilter] = useState('ALL');

  // Assigned students filters
  const [learningStatusFilter, setLearningStatusFilter] = useState('ALL');
  const [readinessFilter, setReadinessFilter] = useState('ALL');
  const [careerFilter, setCareerFilter] = useState('ALL');

  // Student Detail Drawer / Modal
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [studentDetail, setStudentDetail] = useState(null);

  // New feedback form
  const [feedbackForm, setFeedbackForm] = useState({
    category: 'SKILL_GAP',
    rating: 4,
    reviewStatus: 'REVIEWED',
    feedbackText: ''
  });
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  // Edit existing feedback modal state
  const [editingFeedback, setEditingFeedback] = useState(null);
  const [editFeedbackForm, setEditFeedbackForm] = useState({
    category: 'GENERAL',
    rating: 4,
    reviewStatus: 'REVIEWED',
    feedbackText: ''
  });
  const [savingEditFeedback, setSavingEditFeedback] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const data = await mentorService.getOverview();
      setOverview(data);
    } catch (err) {
      setError(err.message || 'Failed to load mentor workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFeedbackHistory = useCallback(async () => {
    try {
      setFeedbackLoading(true);
      setFeedbackError('');
      const data = await mentorService.listFeedback({ reviewStatus: feedbackStatusFilter });
      setFeedbackList(data.feedbackHistory || []);
    } catch (err) {
      setFeedbackError(err.message || 'Failed to load mentor feedback history.');
    } finally {
      setFeedbackLoading(false);
    }
  }, [feedbackStatusFilter]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadFeedbackHistory();
  }, [loadFeedbackHistory]);

  const openStudentDetail = async (studentId) => {
    try {
      setSelectedStudentId(studentId);
      setDetailLoading(true);
      setDetailError('');
      const data = await mentorService.getStudentDetail(studentId);
      setStudentDetail(data);
    } catch (err) {
      setDetailError(err.message || 'Failed to load student details.');
      showToast(err.message || 'Failed to load student details.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    if (!selectedStudentId || !feedbackForm.feedbackText.trim()) return;
    try {
      setSubmittingFeedback(true);
      await mentorService.addFeedback(selectedStudentId, feedbackForm);
      showToast('Personalized mentor feedback submitted!', 'success');
      setFeedbackForm({
        category: 'SKILL_GAP',
        rating: 4,
        reviewStatus: 'REVIEWED',
        feedbackText: ''
      });
      await Promise.all([
        loadOverview(),
        loadFeedbackHistory(),
        openStudentDetail(selectedStudentId)
      ]);
    } catch (err) {
      showToast(err.message || 'Failed to save feedback.', 'error');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const openEditFeedbackModal = (fb) => {
    setEditingFeedback(fb);
    setEditFeedbackForm({
      category: fb.category || 'GENERAL',
      rating: fb.rating || 4,
      reviewStatus: fb.review_status || 'REVIEWED',
      feedbackText: fb.feedback_text || ''
    });
  };

  const handleSaveEditedFeedback = async (e) => {
    e.preventDefault();
    if (!editingFeedback || !editFeedbackForm.feedbackText.trim()) return;
    try {
      setSavingEditFeedback(true);
      await mentorService.updateFeedback(editingFeedback.id, editFeedbackForm);
      showToast('Feedback updated successfully!', 'success');
      setEditingFeedback(null);
      const refreshTasks = [loadOverview(), loadFeedbackHistory()];
      if (selectedStudentId) {
        refreshTasks.push(openStudentDetail(selectedStudentId));
      }
      await Promise.all(refreshTasks);
    } catch (err) {
      showToast(err.message || 'Failed to update feedback.', 'error');
    } finally {
      setSavingEditFeedback(false);
    }
  };

  const students = overview?.students || [];

  const prioritizedPendingStudents = useMemo(() => {
    return students
      .filter((s) => s.reviewStatus === 'PENDING' || s.reviewStatus === 'NEEDS_REVISION')
      .sort((a, b) => (b.reviewPriorityScore || 0) - (a.reviewPriorityScore || 0));
  }, [students]);

  const distinctCareers = useMemo(() => {
    const map = new Map();
    students.forEach((s) => {
      if (!map.has(s.targetCareerId)) {
        map.set(s.targetCareerId, s.targetCareerTitle);
      }
    });
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [students]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (learningStatusFilter === 'LEARNING' && !s.isCurrentlyLearning) return false;
      if (learningStatusFilter === 'NOT_STARTED' && s.isCurrentlyLearning) return false;
      if (learningStatusFilter === 'PENDING' && s.reviewStatus !== 'PENDING') return false;
      if (learningStatusFilter === 'NEEDS_REVISION' && s.reviewStatus !== 'NEEDS_REVISION') return false;
      if (learningStatusFilter === 'REVIEWED' && s.reviewStatus !== 'REVIEWED') return false;

      if (readinessFilter === 'HIGH' && s.readinessScore < 70) return false;
      if (readinessFilter === 'MEDIUM' && (s.readinessScore < 50 || s.readinessScore >= 70)) return false;
      if (readinessFilter === 'LOW' && s.readinessScore >= 50) return false;

      if (careerFilter !== 'ALL' && s.targetCareerId !== careerFilter) return false;

      return true;
    });
  }, [students, learningStatusFilter, readinessFilter, careerFilter]);

  const hasActiveStudentFilters =
    learningStatusFilter !== 'ALL' || readinessFilter !== 'ALL' || careerFilter !== 'ALL';

  const navItems = [
    { id: 'overview', label: 'Cohort Overview', icon: TrendingUp },
    { id: 'students', label: 'Assigned Students', icon: Users, badge: students.length },
    {
      id: 'pending',
      label: 'Pending Reviews',
      icon: Clock,
      badge: prioritizedPendingStudents.length
    },
    {
      id: 'feedback',
      label: 'Feedback History',
      icon: MessageSquare,
      badge: feedbackList.length
    },
    { id: 'gaps', label: 'Skill-Gap Analytics', icon: Target }
  ];

  const handleRefreshAll = () => {
    loadOverview();
    loadFeedbackHistory();
  };

  return (
    <DashboardLayout
      roleBadge={
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
          <Users className="w-3.5 h-3.5" />
          <span>Mentor Workspace</span>
        </span>
      }
      title="Mentor Coaching & Progress Hub"
      subtitle="Compare assigned student progress, prioritize pending reviews, analyze skill gaps, track cohort trends, and manage personalized feedback."
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      headerActions={
        <button
          onClick={handleRefreshAll}
          className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      }
      sidebarFooter={
        <div className="space-y-1.5 text-xs">
          <p className="font-semibold text-slate-300">Active Cohort Scope</p>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Access is strictly enforced for students actively assigned to your mentorship cohort.
          </p>
        </div>
      }
    >
      {loading ? (
        <LoadingState message="Loading assigned students and cohort analytics..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadOverview} />
      ) : students.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students actively assigned to you"
          description="Once an Administrator assigns students to your mentor profile, their skill portfolios, assessments, roadmaps, and progress trends will appear here."
        />
      ) : (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              title="Assigned Students"
              subtitle="Active mentorship cohort"
              value={overview.stats.totalAssignedStudents}
              icon={Users}
              color="purple"
              footerLeft="Avg Roadmap"
              footerRight={`${overview.stats.averageRoadmapCompletion ?? 0}%`}
            />
            <StatCard
              title="Currently Learning"
              subtitle="Active skills or roadmap"
              value={overview.stats.studentsCurrentlyLearning}
              icon={BookOpen}
              color="emerald"
              footerLeft="Not Started"
              footerRight={
                overview.stats.totalAssignedStudents - overview.stats.studentsCurrentlyLearning
              }
            />
            <StatCard
              title="Pending Reviews"
              subtitle="Prioritized queue"
              value={overview.stats.pendingReviewsCount}
              icon={Clock}
              color="amber"
              footerLeft="High Priority"
              footerRight={overview.stats.highPriorityReviewsCount ?? 0}
            />
            <StatCard
              title="Avg Job Readiness"
              subtitle="Across assigned cohort"
              value={`${overview.stats.averageReadinessScore}%`}
              icon={Award}
              color="indigo"
              progress={overview.stats.averageReadinessScore}
            />
          </div>

          {/* OVERVIEW TAB: Prioritized Reviews, Visual Student Comparison, & Cohort Trends */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Prioritized Pending Reviews Quick Queue */}
              {prioritizedPendingStudents.length > 0 && (
                <div className="p-6 rounded-3xl bg-gradient-to-r from-amber-950/20 via-slate-900/80 to-rose-950/20 border border-amber-500/30 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Flame className="w-4 h-4 text-amber-400" />
                      <h3 className="text-base font-bold text-white">
                        Prioritized Pending Reviews ({prioritizedPendingStudents.length})
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('pending')}
                      className="text-xs font-semibold text-purple-300 hover:text-purple-200 cursor-pointer self-start sm:self-auto"
                    >
                      Open Full Review Queue &rarr;
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {prioritizedPendingStudents.slice(0, 4).map((s) => (
                      <div
                        key={s.id}
                        className="p-4 rounded-2xl bg-slate-950/75 border border-slate-800 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-white truncate">{s.name}</span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                PRIORITY_BADGES[s.reviewPriority] || PRIORITY_BADGES.LOW
                              }`}
                            >
                              {s.reviewPriority} PRIORITY
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 truncate">
                            {s.pendingReason || 'Pending review'} · Readiness {s.readinessScore}%
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openStudentDetail(s.id)}
                          className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                        >
                          Review
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Student Progress Comparison Visual Analytics */}
              <div className="p-6 rounded-3xl bg-slate-900/75 border border-slate-800/80 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <BarChart2 className="w-4 h-4 text-purple-400" />
                      <span>Student Progress Comparison</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Side-by-side comparison of Job Readiness, Target Role Match, and Roadmap Completion vs. Cohort Avg ({overview.stats.averageReadinessScore}% readiness)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-purple-500" /> Readiness
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" /> Role Match
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Roadmap
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[...students]
                    .sort((a, b) => b.readinessScore - a.readinessScore)
                    .map((s) => {
                      const deltaVsCohort = s.readinessScore - overview.stats.averageReadinessScore;
                      return (
                        <div
                          key={s.id}
                          onClick={() => openStudentDetail(s.id)}
                          className="p-4 rounded-2xl bg-slate-950/65 border border-slate-800 hover:border-purple-500/40 transition-all space-y-3 cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">{s.name}</p>
                              <p className="text-[11px] text-slate-400 truncate">
                                {s.targetCareerTitle} · {s.skillsCount} skills
                              </p>
                            </div>
                            <span
                              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                                deltaVsCohort >= 0
                                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                                  : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                              }`}
                            >
                              {deltaVsCohort >= 0 ? `+${deltaVsCohort}%` : `${deltaVsCohort}%`} vs avg
                            </span>
                          </div>

                          <div className="space-y-2">
                            <ProgressBar
                              value={s.readinessScore}
                              size="sm"
                              colorScheme="purple"
                              showLabel
                              label="Job Readiness"
                            />
                            <ProgressBar
                              value={s.matchPercentage}
                              size="sm"
                              colorScheme="cyan"
                              showLabel
                              label="Role Match"
                            />
                            <ProgressBar
                              value={s.roadmapCompletionPct}
                              size="sm"
                              colorScheme="emerald"
                              showLabel
                              label={`Roadmap (${s.roadmapCompletedCount}/${s.roadmapTotalCount})`}
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Cohort Performance Trends & Skill Gap Hotspots */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <BarChartCard
                  title="Cohort Performance Trends"
                  subtitle="Daily average readiness score from student assessments"
                  valueSuffix="%"
                  items={(overview.cohortTrends || []).map((t) => ({
                    label: t.date,
                    value: t.avgReadiness,
                    hint: `${t.assessmentsCount} assessment(s) · ${t.avgMatch}% avg match`
                  }))}
                  emptyTitle="No assessment trend data yet"
                  emptyDescription="Cohort readiness trends appear once assigned students save skill assessments."
                />
                <BarChartCard
                  title="Cohort Roadmap Velocity"
                  subtitle="Milestones completed across your cohort by date"
                  items={(overview.roadmapTrends || []).map((t) => ({
                    label: t.date,
                    value: t.checkpointsCompleted,
                    hint: 'checkpoints'
                  }))}
                  emptyTitle="No roadmap activity recorded yet"
                  emptyDescription="Velocity trends appear as assigned students complete learning roadmap milestones."
                />
              </div>

              <BarChartCard
                title="Cohort Skill-Gap Hotspots"
                subtitle="Most frequent missing core skills among your assigned students"
                items={(overview.skillGapSummary || []).map((g) => ({
                  label: g.name,
                  value: g.studentsMissingCount,
                  hint: 'students missing'
                }))}
                emptyTitle="No missing core skills!"
                emptyDescription="Your assigned students cover the core competencies for their target careers."
              />
            </div>
          )}

          {/* ASSIGNED STUDENTS & PENDING REVIEWS TABLE */}
          {(activeTab === 'students' || activeTab === 'pending' || activeTab === 'overview') && (
            <DataTable
              data={activeTab === 'pending' ? prioritizedPendingStudents : filteredStudents}
              searchPlaceholder="Search assigned students by name, email, department, or target career..."
              searchKeys={['name', 'email', 'targetCareerTitle', 'departmentName']}
              emptyTitle={
                activeTab === 'pending'
                  ? 'All student progress is reviewed!'
                  : 'No assigned students match these filters'
              }
              emptyDescription={
                activeTab === 'pending'
                  ? 'New assessments or skill updates from your students will appear here sorted by priority.'
                  : 'Try adjusting your learning status, readiness score, or career filters.'
              }
              filters={
                activeTab !== 'pending' && (
                  <>
                    <select
                      aria-label="Filter by learning status"
                      value={learningStatusFilter}
                      onChange={(e) => setLearningStatusFilter(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
                    >
                      <option value="ALL">All Statuses ({students.length})</option>
                      <option value="LEARNING">Currently Learning</option>
                      <option value="NOT_STARTED">Not Started Yet</option>
                      <option value="PENDING">Pending Review</option>
                      <option value="NEEDS_REVISION">Needs Revision</option>
                      <option value="REVIEWED">Reviewed</option>
                    </select>

                    <select
                      aria-label="Filter by readiness score"
                      value={readinessFilter}
                      onChange={(e) => setReadinessFilter(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
                    >
                      <option value="ALL">All Readiness Scores</option>
                      <option value="HIGH">Job Ready (≥ 70%)</option>
                      <option value="MEDIUM">Developing (50% – 69%)</option>
                      <option value="LOW">Needs Support (&lt; 50%)</option>
                    </select>

                    {distinctCareers.length > 1 && (
                      <select
                        aria-label="Filter by target career"
                        value={careerFilter}
                        onChange={(e) => setCareerFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
                      >
                        <option value="ALL">All Careers</option>
                        {distinctCareers.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                    )}

                    {hasActiveStudentFilters && (
                      <button
                        type="button"
                        onClick={() => {
                          setLearningStatusFilter('ALL');
                          setReadinessFilter('ALL');
                          setCareerFilter('ALL');
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-purple-300 cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    )}
                  </>
                )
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
                        {s.institutionName} · {s.departmentName}
                      </p>
                    </div>
                  )
                },
                {
                  key: 'targetCareerTitle',
                  label: 'Target Career',
                  sortable: true,
                  render: (s) => (
                    <div>
                      <p className="font-semibold text-purple-200">{s.targetCareerTitle}</p>
                      <p className="text-[11px] text-slate-400">{s.matchPercentage}% role match</p>
                    </div>
                  )
                },
                {
                  key: 'readinessScore',
                  label: 'Readiness',
                  sortable: true,
                  render: (s) => (
                    <div className="w-28 space-y-1">
                      <div className="flex justify-between text-[11px] font-mono">
                        <span className="text-slate-400">
                          {s.readinessDelta !== 0 ? (s.readinessDelta > 0 ? `+${s.readinessDelta}` : s.readinessDelta) : 'Score'}
                        </span>
                        <span className="text-purple-300 font-bold">{s.readinessScore}%</span>
                      </div>
                      <ProgressBar
                        value={s.readinessScore}
                        size="sm"
                        colorScheme={s.readinessScore >= 70 ? 'emerald' : s.readinessScore >= 50 ? 'purple' : 'amber'}
                      />
                    </div>
                  )
                },
                {
                  key: 'roadmapCompletionPct',
                  label: 'Roadmap',
                  sortable: true,
                  render: (s) => (
                    <div className="text-[11px]">
                      <span className="font-mono font-bold text-emerald-300">
                        {s.roadmapCompletionPct}%
                      </span>
                      <span className="text-slate-500 ml-1">
                        ({s.roadmapCompletedCount}/{s.roadmapTotalCount})
                      </span>
                    </div>
                  )
                },
                {
                  key: 'reviewPriorityScore',
                  label: activeTab === 'pending' ? 'Priority & Reason' : 'Review Status',
                  sortable: true,
                  render: (s) => (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                            REVIEW_STATUS_BADGES[s.reviewStatus] || REVIEW_STATUS_BADGES.REVIEWED
                          }`}
                        >
                          {s.reviewStatus}
                        </span>
                        {s.reviewPriority !== 'NONE' && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              PRIORITY_BADGES[s.reviewPriority] || PRIORITY_BADGES.LOW
                            }`}
                          >
                            {s.reviewPriority}
                          </span>
                        )}
                      </div>
                      {s.pendingReason && (
                        <p className="text-[10px] text-slate-400">{s.pendingReason}</p>
                      )}
                    </div>
                  )
                },
                {
                  key: 'actions',
                  label: 'Inspect & Feedback',
                  align: 'right',
                  render: (s) => (
                    <button
                      type="button"
                      onClick={() => openStudentDetail(s.id)}
                      className="px-3 py-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/40 border border-purple-500/40 text-purple-200 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5" />
                      <span>Review</span>
                    </button>
                  )
                }
              ]}
            />
          )}

          {/* FEEDBACK HISTORY TAB WITH EDIT & REVIEW STATUS */}
          {activeTab === 'feedback' && (
            <div className="space-y-4">
              {feedbackLoading ? (
                <LoadingState message="Loading mentor feedback history..." />
              ) : feedbackError ? (
                <ErrorState message={feedbackError} onRetry={loadFeedbackHistory} />
              ) : (
                <DataTable
                  data={feedbackList}
                  searchPlaceholder="Search feedback by student name, category, or message..."
                  searchKeys={['student_name', 'student_email', 'category', 'feedback_text']}
                  emptyTitle="No feedback recorded yet"
                  emptyDescription="Select any assigned student to publish coaching feedback. You can edit feedback and update review statuses anytime."
                  filters={
                    <select
                      aria-label="Filter feedback by review status"
                      value={feedbackStatusFilter}
                      onChange={(e) => setFeedbackStatusFilter(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
                    >
                      <option value="ALL">All Review Statuses</option>
                      <option value="PENDING">Pending</option>
                      <option value="REVIEWED">Reviewed</option>
                      <option value="NEEDS_REVISION">Needs Revision</option>
                    </select>
                  }
                  columns={[
                    {
                      key: 'student_name',
                      label: 'Student',
                      sortable: true,
                      render: (f) => (
                        <div>
                          <button
                            type="button"
                            onClick={() => openStudentDetail(f.student_id)}
                            className="font-bold text-white hover:text-purple-300 text-left cursor-pointer"
                          >
                            {f.student_name}
                          </button>
                          <p className="text-[11px] text-slate-400">{f.targetCareerTitle}</p>
                        </div>
                      )
                    },
                    {
                      key: 'category',
                      label: 'Category & Rating',
                      sortable: true,
                      render: (f) => (
                        <div className="space-y-1">
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/20">
                            {f.category}
                          </span>
                          {f.rating && (
                            <div className="inline-flex items-center gap-0.5 text-amber-300 text-[11px] ml-2">
                              <Star className="w-3 h-3 fill-amber-300" /> {f.rating}/5
                            </div>
                          )}
                        </div>
                      )
                    },
                    {
                      key: 'feedback_text',
                      label: 'Feedback',
                      render: (f) => (
                        <p className="text-slate-200 max-w-md line-clamp-2 leading-relaxed">
                          {f.feedback_text}
                        </p>
                      )
                    },
                    {
                      key: 'review_status',
                      label: 'Review Status',
                      sortable: true,
                      render: (f) => (
                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                            REVIEW_STATUS_BADGES[f.review_status] || REVIEW_STATUS_BADGES.REVIEWED
                          }`}
                        >
                          {f.review_status}
                        </span>
                      )
                    },
                    {
                      key: 'updated_at',
                      label: 'Last Updated',
                      sortable: true,
                      render: (f) => (
                        <span className="text-[11px] text-slate-400 font-mono">
                          {new Date(f.updated_at || f.created_at).toLocaleDateString()}
                        </span>
                      )
                    },
                    {
                      key: 'actions',
                      label: 'Edit',
                      align: 'right',
                      render: (f) => (
                        <button
                          type="button"
                          onClick={() => openEditFeedbackModal(f)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-purple-600/30 border border-slate-700 hover:border-purple-500/40 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      )
                    }
                  ]}
                />
              )}
            </div>
          )}

          {/* SKILL-GAP ANALYTICS TAB */}
          {activeTab === 'gaps' && (
            <div className="space-y-6">
              <BarChartCard
                title="Missing Core Skills Across Your Cohort"
                subtitle="Number of assigned students needing each core competency"
                items={(overview.skillGapSummary || []).map((g) => ({
                  label: g.name,
                  value: g.studentsMissingCount,
                  hint: 'students'
                }))}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {students.map((s) => (
                  <div
                    key={s.id}
                    className="p-5 rounded-3xl bg-slate-900/75 border border-slate-800 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-white">{s.name}</h4>
                        <p className="text-[11px] text-slate-400">
                          Target: {s.targetCareerTitle} ({s.matchPercentage}% match · {s.readinessScore}% ready)
                        </p>
                      </div>
                      <button
                        onClick={() => openStudentDetail(s.id)}
                        className="text-xs text-purple-400 hover:text-purple-300 font-semibold cursor-pointer"
                      >
                        Details &rarr;
                      </button>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-amber-300 mb-1.5">
                        Missing Core Skills ({s.missingRequiredSkills.length}):
                      </p>
                      {s.missingRequiredSkills.length === 0 ? (
                        <span className="text-xs text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> All core skills covered!
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {s.missingRequiredSkills.map((skillName) => (
                            <span
                              key={skillName}
                              className="text-[11px] px-2 py-0.5 rounded bg-amber-950/30 border border-amber-500/30 text-amber-200"
                            >
                              {skillName}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Detailed Student Progress & Feedback Modal */}
      {selectedStudentId && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 rounded-3xl bg-slate-900 border border-purple-500/40 shadow-2xl space-y-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  Assigned Student Deep-Dive
                </span>
                <h2 className="text-2xl font-bold text-white mt-0.5">
                  {studentDetail?.student?.name || 'Student Evaluation'}
                </h2>
                {studentDetail?.student && (
                  <p className="text-xs text-slate-400 mt-1">
                    {studentDetail.student.email} · {studentDetail.student.institutionName} ·{' '}
                    {studentDetail.student.departmentName}
                  </p>
                )}
              </div>
              <button
                onClick={() => {
                  setSelectedStudentId(null);
                  setStudentDetail(null);
                  setDetailError('');
                }}
                className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailLoading ? (
              <LoadingState message="Fetching student portfolio, roadmap & assessment history..." />
            ) : detailError ? (
              <ErrorState message={detailError} onRetry={() => openStudentDetail(selectedStudentId)} />
            ) : !studentDetail ? null : (
              <div className="space-y-6">
                {/* Summary KPIs */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
                    <p className="text-[11px] text-slate-400 uppercase font-semibold">Job Readiness</p>
                    <p className="text-2xl font-extrabold font-mono text-purple-400">
                      {studentDetail.student.readinessScore}%
                    </p>
                    <ProgressBar value={studentDetail.student.readinessScore} size="sm" colorScheme="purple" />
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
                    <p className="text-[11px] text-slate-400 uppercase font-semibold">Target Role Match</p>
                    <p className="text-2xl font-extrabold font-mono text-emerald-400">
                      {studentDetail.skillGap.matchPercentage}%
                    </p>
                    <p className="text-[11px] text-slate-400">{studentDetail.skillGap.career.title}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
                    <p className="text-[11px] text-slate-400 uppercase font-semibold">Roadmap Completion</p>
                    <p className="text-2xl font-extrabold font-mono text-indigo-400">
                      {studentDetail.roadmapSummary?.completionPct ?? 0}%
                    </p>
                    <ProgressBar
                      value={studentDetail.roadmapSummary?.completionPct ?? 0}
                      size="sm"
                      colorScheme="cyan"
                    />
                    <p className="text-[11px] text-slate-400">
                      {studentDetail.roadmapSummary?.completedCount ?? studentDetail.roadmapProgress.length} of{' '}
                      {studentDetail.roadmapSummary?.totalCount ?? 6} checkpoints
                    </p>
                  </div>
                </div>

                {/* Skill Gap Analysis */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-emerald-950/15 border border-emerald-500/30 space-y-2.5">
                    <p className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Skills Acquired ({studentDetail.skillGap.skillsYouHave.length})</span>
                    </p>
                    {studentDetail.skillGap.skillsYouHave.length === 0 ? (
                      <p className="text-xs text-slate-500">No matching skills assessed yet.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {studentDetail.skillGap.skillsYouHave.map((s) => (
                          <span
                            key={s.id}
                            className="text-xs px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-200"
                          >
                            {s.name} ({s.level})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-4 rounded-2xl bg-amber-950/15 border border-amber-500/30 space-y-2.5">
                    <p className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Skill Gaps ({studentDetail.skillGap.skillsToLearn.length})</span>
                    </p>
                    {studentDetail.skillGap.skillsToLearn.length === 0 ? (
                      <p className="text-xs text-emerald-400">No missing skills for target career!</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {studentDetail.skillGap.skillsToLearn.map((s) => (
                          <span
                            key={s.id}
                            className="text-xs px-2.5 py-1 rounded-lg bg-slate-950 border border-amber-500/30 text-amber-200"
                          >
                            {s.name} {s.isRequired ? '★ Core' : ''}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Completed Roadmap Milestones */}
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Completed Roadmap Milestones ({studentDetail.roadmapProgress.length})</span>
                    </h4>
                    <span className="text-[11px] font-mono text-indigo-300">
                      {studentDetail.roadmapSummary?.completionPct ?? 0}% complete
                    </span>
                  </div>
                  {studentDetail.roadmapProgress.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No learning roadmap milestones checked off yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {studentDetail.roadmapProgress.map((rm) => (
                        <span
                          key={rm.item_id}
                          className="text-[11px] px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-200 font-mono"
                        >
                          ✓ {rm.item_id}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Assessment Performance History & Progression */}
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Assessment Performance History ({studentDetail.assessments.length})
                  </h4>
                  {studentDetail.assessments.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      This student has not saved an assessment snapshot yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {studentDetail.assessmentTrend && studentDetail.assessmentTrend.length > 1 && (
                        <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                          <p className="text-[11px] text-slate-400 font-semibold">
                            Readiness Progression Across Assessments
                          </p>
                          <div className="space-y-1.5">
                            {studentDetail.assessmentTrend.map((pt) => (
                              <div key={pt.index} className="flex items-center gap-3 text-[11px]">
                                <span className="font-mono text-slate-400 w-16 shrink-0">
                                  Run #{pt.index}
                                </span>
                                <div className="flex-1">
                                  <ProgressBar value={pt.readinessScore} size="sm" colorScheme="emerald" />
                                </div>
                                <span className="font-mono font-bold text-emerald-300 w-10 text-right">
                                  {pt.readinessScore}%
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {studentDetail.assessments.slice(0, 6).map((a) => (
                          <div
                            key={a.id}
                            className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs"
                          >
                            <div>
                              <p className="font-semibold text-white">
                                Readiness {a.readiness_score}% · {a.skills_count} skills
                              </p>
                              <p className="text-[11px] text-slate-400">
                                Top Match: {a.top_career_id} ({a.top_match_percentage}%)
                              </p>
                            </div>
                            <span className="text-[10px] font-mono text-slate-500">
                              {new Date(a.created_at).toLocaleDateString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Add Personalized Feedback Form */}
                <form
                  onSubmit={handleSubmitFeedback}
                  className="p-5 rounded-2xl bg-purple-950/15 border border-purple-500/30 space-y-4"
                >
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <MessageSquarePlus className="w-4 h-4 text-purple-400" />
                    <span>Add Personalized Mentor Feedback</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                        Category
                      </label>
                      <select
                        value={feedbackForm.category}
                        onChange={(e) => setFeedbackForm({ ...feedbackForm, category: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                      >
                        <option value="SKILL_GAP">Skill Gap Guidance</option>
                        <option value="ROADMAP">Learning Roadmap</option>
                        <option value="ASSESSMENT">Assessment Review</option>
                        <option value="GENERAL">General Mentoring</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                        Review Status
                      </label>
                      <select
                        value={feedbackForm.reviewStatus}
                        onChange={(e) =>
                          setFeedbackForm({ ...feedbackForm, reviewStatus: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                      >
                        <option value="REVIEWED">Reviewed (Approved)</option>
                        <option value="NEEDS_REVISION">Needs Revision</option>
                        <option value="PENDING">Keep Pending</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                        Progress Rating (1-5)
                      </label>
                      <select
                        value={feedbackForm.rating}
                        onChange={(e) =>
                          setFeedbackForm({ ...feedbackForm, rating: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                      >
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>
                            {n} / 5
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={feedbackForm.feedbackText}
                    onChange={(e) =>
                      setFeedbackForm({ ...feedbackForm, feedbackText: e.target.value })
                    }
                    placeholder="Write specific, actionable guidance on the student's skills, projects, or roadmap milestones..."
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                  />
                  <button
                    type="submit"
                    disabled={submittingFeedback}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{submittingFeedback ? 'Saving...' : 'Publish Feedback'}</span>
                  </button>
                </form>

                {/* Student Feedback History with Edit Button */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Feedback History ({studentDetail.feedbackHistory.length})
                  </h4>
                  {studentDetail.feedbackHistory.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No feedback given to this student yet.
                    </p>
                  ) : (
                    studentDetail.feedbackHistory.map((f) => (
                      <div
                        key={f.id}
                        className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-purple-500/15 text-purple-300">
                              {f.category}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                REVIEW_STATUS_BADGES[f.review_status] || REVIEW_STATUS_BADGES.REVIEWED
                              }`}
                            >
                              {f.review_status}
                            </span>
                            {f.rating && (
                              <span className="inline-flex items-center gap-0.5 text-amber-300 text-[10px]">
                                <Star className="w-3 h-3 fill-amber-300" /> {f.rating}/5
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-slate-500 font-mono">
                              {new Date(f.updated_at || f.created_at).toLocaleString()}
                            </span>
                            <button
                              type="button"
                              onClick={() => openEditFeedbackModal(f)}
                              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-purple-600/30 text-slate-300 hover:text-white text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                          </div>
                        </div>
                        <p className="text-slate-200 leading-relaxed">{f.feedback_text}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Existing Feedback Modal */}
      {editingFeedback && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg p-6 rounded-3xl bg-slate-900 border border-purple-500/40 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">Edit Mentor Feedback</h3>
                {editingFeedback.student_name && (
                  <p className="text-xs text-slate-400">Student: {editingFeedback.student_name}</p>
                )}
              </div>
              <button
                onClick={() => setEditingFeedback(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedFeedback} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                    Category
                  </label>
                  <select
                    value={editFeedbackForm.category}
                    onChange={(e) =>
                      setEditFeedbackForm({ ...editFeedbackForm, category: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                  >
                    <option value="SKILL_GAP">Skill Gap</option>
                    <option value="ROADMAP">Roadmap</option>
                    <option value="ASSESSMENT">Assessment</option>
                    <option value="GENERAL">General</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                    Review Status
                  </label>
                  <select
                    value={editFeedbackForm.reviewStatus}
                    onChange={(e) =>
                      setEditFeedbackForm({ ...editFeedbackForm, reviewStatus: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                  >
                    <option value="REVIEWED">Reviewed</option>
                    <option value="NEEDS_REVISION">Needs Revision</option>
                    <option value="PENDING">Pending</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                    Rating
                  </label>
                  <select
                    value={editFeedbackForm.rating}
                    onChange={(e) =>
                      setEditFeedbackForm({ ...editFeedbackForm, rating: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <textarea
                rows={4}
                value={editFeedbackForm.feedbackText}
                onChange={(e) =>
                  setEditFeedbackForm({ ...editFeedbackForm, feedbackText: e.target.value })
                }
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingFeedback(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEditFeedback}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white cursor-pointer disabled:opacity-60"
                >
                  {savingEditFeedback ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
