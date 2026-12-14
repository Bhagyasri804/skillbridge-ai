import React, { useState, useEffect, useCallback } from 'react';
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
  Target,
  CheckCircle2,
  AlertTriangle,
  Award,
  RefreshCw,
  X,
  Send,
  Star
} from 'lucide-react';

export default function MentorDashboardPage({ showToast }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState(null);

  // Filters
  const [reviewFilter, setReviewFilter] = useState('ALL');

  // Student Detail Drawer / Modal
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [studentDetail, setStudentDetail] = useState(null);

  // Feedback form
  const [feedbackForm, setFeedbackForm] = useState({
    category: 'SKILL_GAP',
    rating: 4,
    reviewStatus: 'REVIEWED',
    feedbackText: ''
  });
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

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

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const openStudentDetail = async (studentId) => {
    try {
      setSelectedStudentId(studentId);
      setDetailLoading(true);
      const data = await mentorService.getStudentDetail(studentId);
      setStudentDetail(data);
    } catch (err) {
      showToast(err.message || 'Failed to load student details.', 'error');
      setSelectedStudentId(null);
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
      await Promise.all([loadOverview(), openStudentDetail(selectedStudentId)]);
    } catch (err) {
      showToast(err.message || 'Failed to save feedback.', 'error');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const students = overview?.students || [];
  const pendingStudents = students.filter((s) => s.reviewStatus === 'PENDING');
  const displayedStudents =
    reviewFilter === 'PENDING'
      ? pendingStudents
      : reviewFilter === 'LEARNING'
      ? students.filter((s) => s.isCurrentlyLearning)
      : students;

  const navItems = [
    { id: 'overview', label: 'Cohort Overview', icon: TrendingUp },
    { id: 'students', label: 'Assigned Students', icon: Users, badge: students.length },
    {
      id: 'pending',
      label: 'Pending Reviews',
      icon: Clock,
      badge: pendingStudents.length
    },
    { id: 'gaps', label: 'Skill-Gap Analytics', icon: Target }
  ];

  return (
    <DashboardLayout
      roleBadge={
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
          <Users className="w-3.5 h-3.5" />
          <span>Mentor Workspace</span>
        </span>
      }
      title="Mentor Coaching & Progress Hub"
      subtitle="Monitor assigned students' skill development, review pending assessments, analyze skill gaps, and provide personalized guidance."
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      headerActions={
        <button
          onClick={loadOverview}
          className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      }
      sidebarFooter={
        <div className="space-y-1.5 text-xs">
          <p className="font-semibold text-slate-300">Cohort Scope</p>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            You only have access to students explicitly assigned to your mentorship cohort.
          </p>
        </div>
      }
    >
      {loading ? (
        <LoadingState message="Loading assigned students and progress analytics..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadOverview} />
      ) : students.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students assigned to you yet"
          description="Once an Administrator assigns students to your mentor profile, their skill portfolios, assessments, roadmaps, and skill-gap reports will appear here."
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
            />
            <StatCard
              title="Currently Learning"
              subtitle="Active skills or roadmap"
              value={overview.stats.studentsCurrentlyLearning}
              icon={BookOpen}
              color="emerald"
            />
            <StatCard
              title="Pending Reviews"
              subtitle="Awaiting mentor feedback"
              value={overview.stats.pendingReviewsCount}
              icon={Clock}
              color="amber"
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

          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <BarChartCard
                title="Student Readiness Analytics"
                subtitle="Job readiness score per assigned student"
                valueSuffix="%"
                items={students.map((s) => ({
                  label: s.name,
                  value: s.readinessScore,
                  hint: s.targetCareerTitle
                }))}
              />
              <BarChartCard
                title="Cohort Skill-Gap Hotspots"
                subtitle="Most frequent missing core skills among your students"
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

          {(activeTab === 'students' || activeTab === 'pending' || activeTab === 'overview') && (
            <DataTable
              data={activeTab === 'pending' ? pendingStudents : displayedStudents}
              searchPlaceholder="Search assigned students by name, email, or target career..."
              searchKeys={['name', 'email', 'targetCareerTitle', 'departmentName']}
              emptyTitle={
                activeTab === 'pending'
                  ? 'All student progress is reviewed!'
                  : 'No assigned students match this filter'
              }
              emptyDescription={
                activeTab === 'pending'
                  ? 'New assessments or skill updates from your students will appear here for review.'
                  : 'Adjust your search or status filter.'
              }
              filters={
                activeTab !== 'pending' && (
                  <select
                    value={reviewFilter}
                    onChange={(e) => setReviewFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
                  >
                    <option value="ALL">All Assigned ({students.length})</option>
                    <option value="PENDING">Pending Review ({pendingStudents.length})</option>
                    <option value="LEARNING">Currently Learning</option>
                  </select>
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
                        <span className="text-slate-400">Score</span>
                        <span className="text-purple-300 font-bold">{s.readinessScore}%</span>
                      </div>
                      <ProgressBar
                        value={s.readinessScore}
                        size="sm"
                        colorScheme={s.readinessScore >= 70 ? 'emerald' : 'purple'}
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
                        ({s.roadmapCompletedCount} steps)
                      </span>
                    </div>
                  )
                },
                {
                  key: 'reviewStatus',
                  label: 'Review',
                  sortable: true,
                  render: (s) => (
                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                        s.reviewStatus === 'PENDING'
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          : s.reviewStatus === 'NEEDS_REVISION'
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      }`}
                    >
                      {s.reviewStatus}
                    </span>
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
                          Target: {s.targetCareerTitle} ({s.matchPercentage}% match)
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

      {/* Student Detail & Feedback Modal */}
      {selectedStudentId && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 rounded-3xl bg-slate-900 border border-purple-500/40 shadow-2xl space-y-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  Assigned Student Evaluation
                </span>
                <h2 className="text-2xl font-bold text-white mt-0.5">
                  {studentDetail?.student?.name || 'Loading student...'}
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
                }}
                className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailLoading || !studentDetail ? (
              <LoadingState message="Fetching student portfolio & assessment history..." />
            ) : (
              <div className="space-y-6">
                {/* Summary KPIs */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
                    <p className="text-[11px] text-slate-400 uppercase font-semibold">Job Readiness</p>
                    <p className="text-2xl font-extrabold font-mono text-purple-400 mt-1">
                      {studentDetail.student.readinessScore}%
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
                    <p className="text-[11px] text-slate-400 uppercase font-semibold">Target Role Match</p>
                    <p className="text-2xl font-extrabold font-mono text-emerald-400 mt-1">
                      {studentDetail.skillGap.matchPercentage}%
                    </p>
                    <p className="text-[11px] text-slate-400">{studentDetail.skillGap.career.title}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
                    <p className="text-[11px] text-slate-400 uppercase font-semibold">Roadmap Checkpoints</p>
                    <p className="text-2xl font-extrabold font-mono text-indigo-400 mt-1">
                      {studentDetail.roadmapProgress.length}
                    </p>
                    <p className="text-[11px] text-slate-400">completed milestones</p>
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

                {/* Assessment Performance History */}
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Assessment Performance History ({studentDetail.assessments.length})
                  </h4>
                  {studentDetail.assessments.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      This student has not saved an assessment snapshot yet.
                    </p>
                  ) : (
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

                {/* Previous Feedback */}
                {studentDetail.feedbackHistory.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Feedback History
                    </h4>
                    {studentDetail.feedbackHistory.map((f) => (
                      <div
                        key={f.id}
                        className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-purple-500/15 text-purple-300">
                              {f.category}
                            </span>
                            <span className="text-[10px] text-slate-400">{f.review_status}</span>
                            {f.rating && (
                              <span className="inline-flex items-center gap-0.5 text-amber-300 text-[10px]">
                                <Star className="w-3 h-3 fill-amber-300" /> {f.rating}/5
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono">
                            {new Date(f.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-slate-200 leading-relaxed">{f.feedback_text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
