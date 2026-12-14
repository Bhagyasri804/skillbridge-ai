import React, { useState, useEffect, useCallback } from 'react';
import { recruiterService } from '../../services/roleServices';
import { AVAILABLE_SKILLS } from '../../data/skillsData';
import { CAREER_ROLES } from '../../data/careersData';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import StatCard from '../../components/dashboard/StatCard';
import ProgressBar from '../../components/ProgressBar';
import { LoadingState, ErrorState, EmptyState } from '../../components/dashboard/StateViews';
import {
  Briefcase,
  Search,
  BookmarkCheck,
  Bookmark,
  ShieldCheck,
  Award,
  Sparkles,
  GraduationCap,
  X,
  RefreshCw,
  Trash2,
  UserCheck
} from 'lucide-react';

export default function RecruiterDashboardPage({ showToast }) {
  const [activeTab, setActiveTab] = useState('directory');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [candidates, setCandidates] = useState([]);
  const [shortlisted, setShortlisted] = useState([]);
  const [compareIds, setCompareIds] = useState([]);

  // Filters
  const [search, setSearch] = useState('');
  const [careerFilter, setCareerFilter] = useState('ALL');
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [minReadiness, setMinReadiness] = useState(0);

  // Detail modal
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [shortlistForm, setShortlistForm] = useState({
    status: 'SHORTLISTED',
    targetRole: '',
    notes: ''
  });

  const loadCandidates = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [dirRes, shortRes] = await Promise.all([
        recruiterService.listCandidates({
          search,
          career: careerFilter,
          skills: selectedSkills.join(','),
          minReadiness
        }),
        recruiterService.listShortlisted()
      ]);
      setCandidates(dirRes.candidates || []);
      setShortlisted(shortRes.candidates || []);
    } catch (err) {
      setError(err.message || 'Failed to load consented candidates.');
    } finally {
      setLoading(false);
    }
  }, [search, careerFilter, selectedSkills, minReadiness]);

  useEffect(() => {
    loadCandidates();
  }, [loadCandidates]);

  const toggleSkillFilter = (skillId) => {
    setSelectedSkills((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId]
    );
  };

  const openCandidateModal = async (studentId) => {
    try {
      setDetailLoading(true);
      const res = await recruiterService.getCandidateDetail(studentId);
      setSelectedCandidate(res.candidate);
      setShortlistForm({
        status: res.candidate.shortlistStatus || 'SHORTLISTED',
        targetRole: res.candidate.shortlistTargetRole || res.candidate.targetCareerTitle || '',
        notes: res.candidate.shortlistNotes || ''
      });
    } catch (err) {
      showToast(err.message || 'Unable to load candidate profile.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleQuickShortlist = async (candidate) => {
    try {
      if (candidate.isShortlisted) {
        await recruiterService.removeShortlist(candidate.id);
        showToast(`Removed ${candidate.name} from shortlist.`, 'info');
      } else {
        await recruiterService.upsertShortlist({
          studentId: candidate.id,
          status: 'SHORTLISTED',
          targetRole: candidate.targetCareerTitle
        });
        showToast(`Shortlisted ${candidate.name}!`, 'success');
      }
      await loadCandidates();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveShortlistDetails = async (e) => {
    e.preventDefault();
    if (!selectedCandidate) return;
    try {
      await recruiterService.upsertShortlist({
        studentId: selectedCandidate.id,
        ...shortlistForm
      });
      showToast(`Saved shortlist status for ${selectedCandidate.name}.`, 'success');
      await Promise.all([loadCandidates(), openCandidateModal(selectedCandidate.id)]);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRemoveFromShortlist = async (studentId, name) => {
    try {
      await recruiterService.removeShortlist(studentId);
      showToast(`Removed ${name} from shortlist.`, 'info');
      if (selectedCandidate?.id === studentId) {
        setSelectedCandidate(null);
      }
      await loadCandidates();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const avgMatch =
    candidates.length > 0
      ? Math.round(
          candidates.reduce((sum, c) => sum + (c.skillMatchPercentage || 0), 0) / candidates.length
        )
      : 0;

  const navItems = [
    { id: 'directory', label: 'Candidate Directory', icon: Search, badge: candidates.length },
    { id: 'shortlisted', label: 'Shortlisted Talent', icon: BookmarkCheck, badge: shortlisted.length }
  ];

  const displayedList = activeTab === 'shortlisted' ? shortlisted : candidates;
  const compareCandidates = [...candidates, ...shortlisted]
    .filter((candidate, index, all) =>
      compareIds.includes(candidate.id) &&
      all.findIndex((item) => item.id === candidate.id) === index
    );

  const toggleCompare = (candidate) => {
    setCompareIds((prev) =>
      prev.includes(candidate.id)
        ? prev.filter((id) => id !== candidate.id)
        : prev.length < 3
          ? [...prev, candidate.id]
          : (showToast('You can compare up to 3 candidates.', 'info'), prev)
    );
  };

  return (
    <DashboardLayout
      roleBadge={
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300">
          <Briefcase className="w-3.5 h-3.5" />
          <span>Recruiter Talent Hub</span>
        </span>
      }
      title="Candidate Discovery & Shortlisting"
      subtitle="Search consented student portfolios by technical stack, career affinity, and job readiness scores."
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      headerActions={
        <button
          onClick={loadCandidates}
          className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      }
      sidebarFooter={
        <div className="space-y-2 text-xs">
          <p className="font-semibold text-emerald-300 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            <span>Privacy Protected</span>
          </p>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Only students who explicitly opt in to recruiter profile sharing are visible here.
          </p>
        </div>
      }
    >
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Discoverable Candidates"
          subtitle="Consented student profiles"
          value={candidates.length}
          icon={UserCheck}
          color="cyan"
        />
        <StatCard
          title="Shortlisted Pipeline"
          subtitle="Saved for evaluation"
          value={shortlisted.length}
          icon={BookmarkCheck}
          color="purple"
        />
        <StatCard
          title="Avg Skill Match"
          subtitle="Across filtered talent"
          value={`${avgMatch}%`}
          icon={Award}
          color="emerald"
          progress={avgMatch}
        />
      </div>

      {/* Directory Search & Filters */}
      {activeTab === 'directory' && (
        <div className="p-5 rounded-3xl bg-slate-900/75 border border-slate-800 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search candidates by name, skill, or role..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
              />
            </div>

            <div className="md:col-span-4">
              <select
                value={careerFilter}
                onChange={(e) => setCareerFilter(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
              >
                <option value="ALL">All Career Interests</option>
                {CAREER_ROLES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                value={minReadiness}
                onChange={(e) => setMinReadiness(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
              >
                <option value={0}>Any Readiness Score</option>
                <option value={50}>Readiness â‰¥ 50%</option>
                <option value={70}>Readiness â‰¥ 70%</option>
                <option value={85}>Readiness â‰¥ 85%</option>
              </select>
            </div>
          </div>

          {/* Skill Multi-Filter Pills */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-semibold uppercase tracking-wider">Filter by Required Skills:</span>
              {(search || careerFilter !== 'ALL' || selectedSkills.length > 0 || minReadiness > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCareerFilter('ALL');
                    setSelectedSkills([]);
                    setMinReadiness(0);
                  }}
                  className="text-purple-400 hover:text-purple-300 font-semibold cursor-pointer"
                >
                  Clear All Filters
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {AVAILABLE_SKILLS.map((sk) => {
                const active = selectedSkills.includes(sk.id);
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => toggleSkillFilter(sk.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-purple-600/30 border-purple-500 text-purple-200'
                        : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sk.icon} {sk.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {compareCandidates.length > 0 && (
        <section className="p-5 rounded-3xl bg-slate-900/75 border border-cyan-500/30 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h3 className="text-sm font-bold text-white">Candidate Comparison</h3>
              <p className="text-xs text-slate-400 mt-1">
                Comparing {compareCandidates.length} of 3 candidates
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs text-red-300 hover:text-red-200"
            >
              Clear comparison
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {compareCandidates.map((candidate) => (
              <div key={candidate.id} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex justify-between gap-2">
                  <h4 className="text-sm font-bold text-white">{candidate.name}</h4>
                  <button
                    type="button"
                    onClick={() => toggleCompare(candidate)}
                    className="text-slate-400 hover:text-red-300"
                    aria-label="Remove from comparison"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-1">
                  <p className="text-[11px] text-slate-400">Job Readiness</p>
                  <p className="text-xl font-bold text-emerald-400">{candidate.readinessScore ?? 0}%</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[11px] text-slate-400">Skill Match</p>
                  <p className="text-xl font-bold text-purple-400">{candidate.skillMatchPercentage ?? 0}%</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Career Interest</p>
                  <p className="text-xs text-white">{candidate.targetCareerTitle || 'Not specified'}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Shortlist Status</p>
                  <p className="text-xs text-cyan-300">{candidate.shortlistStatus || (candidate.isShortlisted ? 'SHORTLISTED' : 'Not shortlisted')}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400 mb-1">Skills</p>
                  <div className="flex flex-wrap gap-1">
                    {(candidate.skills || []).map((skill) => (
                      <span key={skill.id} className="text-[10px] px-2 py-1 rounded-lg bg-slate-800 text-slate-300">
                        {skill.name}
                      </span>
                    ))}
                    {(!candidate.skills || candidate.skills.length === 0) && (
                      <span className="text-xs text-slate-500">No skills available</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <LoadingState message="Searching consented candidate portfolios..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadCandidates} />
      ) : displayedList.length === 0 ? (
        <EmptyState
          icon={activeTab === 'shortlisted' ? BookmarkCheck : ShieldCheck}
          title={
            activeTab === 'shortlisted'
              ? 'No candidates shortlisted yet'
              : 'No consented candidates match your criteria'
          }
          description={
            activeTab === 'shortlisted'
              ? 'Browse the Candidate Directory and shortlist profiles to manage your hiring pipeline.'
              : 'Candidates appear here only after students enable "Share profile with recruiters" in their Student Dashboard.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {displayedList.map((cand) => (
            <div
              key={cand.id}
              className="p-6 rounded-3xl bg-slate-900/75 border border-slate-800 hover:border-purple-500/40 transition-all flex flex-col justify-between space-y-5"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg font-bold text-white truncate">{cand.name}</h3>
                      {cand.isShortlisted && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-200">
                          {cand.shortlistStatus || 'SHORTLISTED'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <GraduationCap className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                      <span className="truncate">
                        {cand.institutionName} Â· Class of {cand.graduationYear}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleQuickShortlist(cand)}
                    className={`p-2 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                      cand.isShortlisted
                        ? 'bg-purple-600/20 border-purple-500/50 text-purple-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                    title={cand.isShortlisted ? 'Remove from shortlist' : 'Shortlist candidate'}
                  >
                    {cand.isShortlisted ? (
                      <BookmarkCheck className="w-4 h-4" />
                    ) : (
                      <Bookmark className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Readiness & Skill Match */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-1.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400">Job Readiness</span>
                      <span className="font-mono font-bold text-emerald-400">{cand.readinessScore}%</span>
                    </div>
                    <ProgressBar value={cand.readinessScore} size="sm" colorScheme="emerald" />
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-1.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400">Skill Match</span>
                      <span className="font-mono font-bold text-purple-400">
                        {cand.skillMatchPercentage}%
                      </span>
                    </div>
                    <ProgressBar value={cand.skillMatchPercentage} size="sm" colorScheme="purple" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-400">
                    Career Interest: <span className="text-purple-300">{cand.targetCareerTitle}</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {cand.skills.length === 0 ? (
                      <span className="text-xs text-slate-500">No skills assessed yet.</span>
                    ) : (
                      cand.skills.map((s) => (
                        <span
                          key={s.id}
                          className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
                        >
                          {s.name}{' '}
                          <span className="text-[10px] text-purple-400 uppercase font-mono">
                            ({s.level.slice(0, 3)})
                          </span>
                        </span>
                      ))
                    )}
                  </div>
                </div>

                {cand.shortlistNotes && (
                  <p className="text-xs text-slate-300 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                    <strong className="text-purple-300">Note:</strong> {cand.shortlistNotes}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => toggleCompare(cand)}
                disabled={!compareIds.includes(cand.id) && compareIds.length >= 3}
                className="w-full py-2 rounded-xl text-xs font-semibold border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/10 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {compareIds.includes(cand.id) ? 'Remove from comparison' : 'Compare candidate'}
              </button>              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => openCandidateModal(cand.id)}
                  className="flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white transition-colors cursor-pointer"
                >
                  View Full Portfolio
                </button>
                {activeTab === 'shortlisted' && (
                  <button
                    type="button"
                    onClick={() => handleRemoveFromShortlist(cand.id, cand.name)}
                    className="py-2.5 px-3 rounded-xl text-xs font-semibold bg-red-950/30 border border-red-500/30 text-red-300 hover:bg-red-950/60 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Candidate Profile Detail & Shortlist Modal */}
      {(selectedCandidate || detailLoading) && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 rounded-3xl bg-slate-900 border border-purple-500/40 shadow-2xl space-y-6">
            {detailLoading || !selectedCandidate ? (
              <LoadingState message="Loading consented candidate portfolio..." />
            ) : (
              <>
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
                      Verified Consented Portfolio
                    </span>
                    <h2 className="text-2xl font-bold text-white mt-0.5">{selectedCandidate.name}</h2>
                    <p className="text-xs text-slate-400 mt-1">
                      {selectedCandidate.degree} Â· {selectedCandidate.institutionName} Â· Class of{' '}
                      {selectedCandidate.graduationYear}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedCandidate(null)}
                    className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {selectedCandidate.bio && (
                  <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-4 rounded-2xl border border-slate-800">
                    {selectedCandidate.bio}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
                    <p className="text-xs text-slate-400">Overall Job Readiness</p>
                    <p className="text-2xl font-extrabold font-mono text-emerald-400 mt-1">
                      {selectedCandidate.readinessScore}%
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
                    <p className="text-xs text-slate-400">Roadmap Milestones Completed</p>
                    <p className="text-2xl font-extrabold font-mono text-purple-400 mt-1">
                      {selectedCandidate.roadmapCompletedCount}
                    </p>
                  </div>
                </div>

                {/* Skills Portfolio */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Verified Skill Portfolio ({selectedCandidate.skills.length})
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {selectedCandidate.skills.map((s) => (
                      <span
                        key={s.id}
                        className="text-xs px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-200"
                      >
                        {s.name}{' '}
                        <span className="text-[10px] text-purple-400 uppercase font-mono">
                          ({s.level})
                        </span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Role Match Breakdown */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Role Match Breakdown
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedCandidate.careerMatches.slice(0, 4).map((m) => (
                      <div
                        key={m.careerId}
                        className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5"
                      >
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-white">{m.title}</span>
                          <span className="font-mono text-purple-300 font-bold">
                            {m.matchPercentage}%
                          </span>
                        </div>
                        <ProgressBar value={m.matchPercentage} size="sm" colorScheme="purple" />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Shortlist Pipeline Form */}
                <form
                  onSubmit={handleSaveShortlistDetails}
                  className="p-5 rounded-2xl bg-purple-950/15 border border-purple-500/30 space-y-4"
                >
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-purple-400" />
                    <span>Manage Candidate Shortlist</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                        Pipeline Stage
                      </label>
                      <select
                        value={shortlistForm.status}
                        onChange={(e) => setShortlistForm({ ...shortlistForm, status: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                      >
                        <option value="SHORTLISTED">Shortlisted</option>
                        <option value="INTERVIEWING">Interviewing</option>
                        <option value="OFFERED">Offered</option>
                        <option value="ARCHIVED">Archived</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                        Target Requisition / Role
                      </label>
                      <input
                        type="text"
                        value={shortlistForm.targetRole}
                        onChange={(e) =>
                          setShortlistForm({ ...shortlistForm, targetRole: e.target.value })
                        }
                        placeholder="e.g. Junior Frontend Engineer"
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                      />
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={shortlistForm.notes}
                    onChange={(e) => setShortlistForm({ ...shortlistForm, notes: e.target.value })}
                    placeholder="Internal recruiter notes..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
                    >
                      {selectedCandidate.isShortlisted ? 'Update Shortlist' : 'Shortlist Candidate'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
