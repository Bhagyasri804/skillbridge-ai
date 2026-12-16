import crypto from 'crypto';
import { roadmapMetrics } from '../../src/services/roadmapMetrics.js';
import db from '../db/connection.js';
import {
  analyzeSkillGap,
  calculateRecommendations,
  CAREER_MAP,
  SKILL_MAP
} from '../utils/careerEngine.js';

function computeReviewPriority({
  isCurrentlyLearning,
  isPendingReview,
  latestFeedback,
  hasNewerWork,
  readinessScore,
  latestAssessmentAt,
  assignedAt
}) {
  const needsRevision = latestFeedback?.review_status === 'NEEDS_REVISION' && !hasNewerWork;
  if (!isPendingReview && !needsRevision) {
    return {
      reviewPriority: 'NONE',
      reviewPriorityScore: 0,
      pendingDays: 0,
      pendingReason: null
    };
  }

  let score = 10;
  const reasons = [];

  if (isCurrentlyLearning && !latestFeedback) {
    score += 40;
    reasons.push('Never reviewed');
  }
  if (needsRevision) {
    score += 30;
    reasons.push('Needs revision');
  }
  if (hasNewerWork) {
    score += 25;
    reasons.push('New assessment submitted');
  }
  if (latestFeedback?.review_status === 'PENDING') {
    score += 20;
    reasons.push('Marked pending');
  }

  if (readinessScore < 50) {
    score += 20;
    reasons.push('Low readiness (<50%)');
  } else if (readinessScore < 70) {
    score += 10;
  }

  const refDateStr = latestAssessmentAt || assignedAt;
  let pendingDays = 0;
  if (refDateStr) {
    const diffMs = Date.now() - new Date(refDateStr).getTime();
    pendingDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    score += Math.min(25, pendingDays);
  }

  const reviewPriority = score >= 60 ? 'HIGH' : score >= 30 ? 'MEDIUM' : 'LOW';
  const pendingReason = reasons.length > 0 ? reasons.join(' · ') : 'Awaiting mentor review';

  return {
    reviewPriority,
    reviewPriorityScore: score,
    pendingDays,
    pendingReason
  };
}

export const MentorModel = {
  isStudentAssigned(mentorId, studentId) {
    const row = db.prepare(`
      SELECT msa.id
      FROM mentor_student_assignments msa
      JOIN users u ON u.id = msa.student_id
      WHERE msa.mentor_id = ? AND msa.student_id = ? AND msa.status = 'ACTIVE' AND u.role = 'STUDENT' AND u.is_active = 1
      LIMIT 1
    `).get(mentorId, studentId);
    return Boolean(row);
  },

  getOverview(mentorId) {
    const assignedRows = db.prepare(`
      SELECT
        u.id, u.name, u.email, u.is_active, u.created_at,
        i.name AS institution_name,
        d.name AS department_name,
        sp.target_career_id, sp.graduation_year, sp.degree, sp.college_name,
        sp.readiness_score, sp.updated_at AS profile_updated_at,
        msa.created_at AS assigned_at, msa.notes AS assignment_notes
      FROM mentor_student_assignments msa
      JOIN users u ON u.id = msa.student_id
      LEFT JOIN institutions i ON i.id = u.institution_id
      LEFT JOIN departments d ON d.id = u.department_id
      LEFT JOIN student_profiles sp ON sp.user_id = u.id
      WHERE msa.mentor_id = ? AND msa.status = 'ACTIVE' AND u.role = 'STUDENT' AND u.is_active = 1
      ORDER BY u.name ASC
    `).all(mentorId);

    if (assignedRows.length === 0) {
      return {
        stats: {
          totalAssignedStudents: 0,
          studentsCurrentlyLearning: 0,
          pendingReviewsCount: 0,
          highPriorityReviewsCount: 0,
          averageReadinessScore: 0,
          averageRoadmapCompletion: 0
        },
        skillGapSummary: [],
        cohortTrends: [],
        roadmapTrends: [],
        students: []
      };
    }

    const studentIds = assignedRows.map((s) => s.id);
    const placeholders = studentIds.map(() => '?').join(',');

    const allSkills = db.prepare(`
      SELECT user_id, skill_id AS id, level, updated_at
      FROM student_skills
      WHERE user_id IN (${placeholders})
    `).all(...studentIds);

    const allRoadmap = db.prepare(`
      SELECT user_id, item_id, completed_at
      FROM student_roadmap_progress
      WHERE user_id IN (${placeholders})
    `).all(...studentIds);

    const allAssessments = db.prepare(`
      SELECT user_id, skills_count, readiness_score, top_career_id, top_match_percentage, created_at
      FROM student_assessments
      WHERE user_id IN (${placeholders})
      ORDER BY created_at DESC, rowid DESC
    `).all(...studentIds);

    const allFeedback = db.prepare(`
      SELECT student_id, review_status, created_at, updated_at
      FROM mentor_feedback
      WHERE mentor_id = ? AND student_id IN (${placeholders})
      ORDER BY created_at DESC, rowid DESC
    `).all(mentorId, ...studentIds);

    // Real cohort performance trends from assessments & roadmap progress
    const cohortTrends = db.prepare(`
      SELECT
        DATE(created_at) AS date,
        CAST(ROUND(AVG(readiness_score)) AS INTEGER) AS avgReadiness,
        CAST(ROUND(AVG(top_match_percentage)) AS INTEGER) AS avgMatch,
        COUNT(*) AS assessmentsCount
      FROM student_assessments
      WHERE user_id IN (${placeholders})
      GROUP BY DATE(created_at)
      ORDER BY DATE(created_at) ASC
      LIMIT 30
    `).all(...studentIds);

    const roadmapTrends = db.prepare(`
      SELECT
        DATE(completed_at) AS date,
        COUNT(*) AS checkpointsCompleted
      FROM student_roadmap_progress
      WHERE user_id IN (${placeholders})
      GROUP BY DATE(completed_at)
      ORDER BY DATE(completed_at) ASC
      LIMIT 30
    `).all(...studentIds);

    const missingSkillCounter = new Map();
    let learningCount = 0;
    let pendingCount = 0;
    let highPriorityCount = 0;
    let readinessSum = 0;
    let roadmapPctSum = 0;

    const students = assignedRows.map((student) => {
      const skills = allSkills.filter((s) => s.user_id === student.id);
      const roadmapItems = allRoadmap.filter((r) => r.user_id === student.id);
      const assessments = allAssessments.filter((a) => a.user_id === student.id);
      const feedbacks = allFeedback.filter((f) => f.student_id === student.id);

      const targetCareerId = student.target_career_id || 'frontend-developer';
      const careerMeta = CAREER_MAP.get(targetCareerId);
      const gap = analyzeSkillGap(targetCareerId, skills);

      gap.skillsToLearn
        .filter((s) => s.isRequired)
        .forEach((s) => {
          missingSkillCounter.set(s.id, (missingSkillCounter.get(s.id) || 0) + 1);
        });

      const isCurrentlyLearning = skills.length > 0 || roadmapItems.length > 0;
      if (isCurrentlyLearning) learningCount++;

      const latestAssessment = assessments[0] || null;
      const latestFeedback = feedbacks[0] || null;

      const hasNewerWork =
        latestAssessment &&
        (!latestFeedback || new Date(latestAssessment.created_at) > new Date(latestFeedback.created_at));
      const isPendingReview =
        (isCurrentlyLearning && !latestFeedback) ||
        latestFeedback?.review_status === 'PENDING' ||
        Boolean(hasNewerWork);

      const readinessScore = student.readiness_score ?? 10;
      readinessSum += readinessScore;

      const priorityMeta = computeReviewPriority({
        isCurrentlyLearning,
        isPendingReview,
        latestFeedback,
        hasNewerWork,
        readinessScore,
        latestAssessmentAt: latestAssessment?.created_at || null,
        assignedAt: student.assigned_at
      });

      const effectiveReviewStatus = isPendingReview
        ? 'PENDING'
        : latestFeedback?.review_status || 'REVIEWED';

      if (effectiveReviewStatus === 'PENDING' || effectiveReviewStatus === 'NEEDS_REVISION') {
        pendingCount++;
      }
      if (priorityMeta.reviewPriority === 'HIGH') {
        highPriorityCount++;
      }

      const metrics = roadmapMetrics(targetCareerId, roadmapItems);
      const totalCareerCheckpoints = metrics.totalCount;
      const roadmapCompletionPct = metrics.completionPct;
      roadmapPctSum += roadmapCompletionPct;

      const previousAssessment = assessments[1] || null;
      const readinessDelta =
        latestAssessment && previousAssessment
          ? latestAssessment.readiness_score - previousAssessment.readiness_score
          : 0;

      return {
        id: student.id,
        name: student.name,
        email: student.email,
        isActive: Boolean(student.is_active),
        institutionName: student.institution_name || student.college_name || 'Unassigned',
        departmentName: student.department_name || 'General',
        degree: student.degree || 'B.Tech',
        graduationYear: student.graduation_year || '2026',
        targetCareerId,
        targetCareerTitle: careerMeta?.title || targetCareerId,
        matchPercentage: gap.matchPercentage,
        readinessScore,
        readinessDelta,
        skillsCount: skills.length,
        skills: skills.map((s) => ({
          id: s.id,
          name: SKILL_MAP.get(s.id)?.name || s.id,
          level: s.level
        })),
        missingRequiredSkills: gap.skillsToLearn
          .filter((s) => s.isRequired)
          .map((s) => s.name),
        roadmapCompletedCount: metrics.completedCount,
        roadmapTotalCount: totalCareerCheckpoints,
        roadmapCompletionPct,
        assessmentsCount: assessments.length,
        feedbackCount: feedbacks.length,
        latestAssessmentAt: latestAssessment?.created_at || null,
        latestReviewAt: latestFeedback?.created_at || null,
        reviewStatus: effectiveReviewStatus,
        learningStatus: isCurrentlyLearning ? 'LEARNING' : 'NOT_STARTED',
        isCurrentlyLearning,
        ...priorityMeta
      };
    });

    const skillGapSummary = Array.from(missingSkillCounter.entries())
      .map(([skillId, count]) => ({
        skillId,
        name: SKILL_MAP.get(skillId)?.name || skillId,
        studentsMissingCount: count
      }))
      .sort((a, b) => b.studentsMissingCount - a.studentsMissingCount);

    return {
      stats: {
        totalAssignedStudents: students.length,
        studentsCurrentlyLearning: learningCount,
        pendingReviewsCount: pendingCount,
        highPriorityReviewsCount: highPriorityCount,
        averageReadinessScore: Math.round(readinessSum / students.length),
        averageRoadmapCompletion: Math.round(roadmapPctSum / students.length)
      },
      skillGapSummary,
      cohortTrends,
      roadmapTrends,
      students
    };
  },

  getStudentDetail(mentorId, studentId) {
    if (!this.isStudentAssigned(mentorId, studentId)) {
      return null;
    }

    const student = db.prepare(`
      SELECT
        u.id, u.name, u.email, u.is_active, u.created_at,
        i.name AS institution_name,
        d.name AS department_name,
        sp.target_career_id, sp.graduation_year, sp.degree, sp.college_name,
        sp.bio, sp.readiness_score, sp.placement_status
      FROM users u
      LEFT JOIN institutions i ON i.id = u.institution_id
      LEFT JOIN departments d ON d.id = u.department_id
      LEFT JOIN student_profiles sp ON sp.user_id = u.id
      WHERE u.id = ? AND u.role = 'STUDENT' AND u.is_active = 1
    `).get(studentId);

    if (!student) return null;

    const skills = db.prepare(`
      SELECT skill_id AS id, level, updated_at
      FROM student_skills
      WHERE user_id = ?
    `).all(studentId);

    const roadmapProgress = db.prepare(`
      SELECT item_id, career_id, completed_at
      FROM student_roadmap_progress
      WHERE user_id = ?
      ORDER BY completed_at DESC, id DESC
    `).all(studentId);

    const assessments = db.prepare(`
      SELECT id, skills_count, readiness_score, top_career_id, top_match_percentage, created_at
      FROM student_assessments
      WHERE user_id = ?
      ORDER BY created_at DESC, rowid DESC
      LIMIT 15
    `).all(studentId);

    const feedbackHistory = db.prepare(`
      SELECT
        f.id, f.category, f.rating, f.feedback_text, f.review_status, f.created_at, f.updated_at,
        m.name AS mentor_name
      FROM mentor_feedback f
      JOIN users m ON m.id = f.mentor_id
      WHERE f.student_id = ? AND f.mentor_id = ?
      ORDER BY f.created_at DESC, f.rowid DESC
    `).all(studentId, mentorId);

    const targetCareerId = student.target_career_id || 'frontend-developer';
    const careerMeta = CAREER_MAP.get(targetCareerId);
    const { totalCount, completedCount, completionPct } = roadmapMetrics(targetCareerId, roadmapProgress);

    const recommendations = calculateRecommendations(skills);
    const skillGap = analyzeSkillGap(targetCareerId, skills);

    return {
      student: {
        id: student.id,
        name: student.name,
        email: student.email,
        institutionName: student.institution_name || student.college_name || 'Unassigned',
        departmentName: student.department_name || 'General',
        degree: student.degree || 'B.Tech',
        graduationYear: student.graduation_year || '2026',
        bio: student.bio || '',
        readinessScore: student.readiness_score ?? 10,
        targetCareerId,
        targetCareerTitle: careerMeta?.title || targetCareerId,
        placementStatus: student.placement_status || 'NOT_STARTED'
      },
      skills: skills.map((s) => ({
        id: s.id,
        name: SKILL_MAP.get(s.id)?.name || s.id,
        category: SKILL_MAP.get(s.id)?.category || '',
        level: s.level,
        updatedAt: s.updated_at
      })),
      skillGap,
      recommendations,
      roadmapProgress,
      roadmapSummary: {
        completedCount,
        totalCount,
        completionPct
      },
      assessments,
      assessmentTrend: [...assessments].reverse().map((a, idx) => ({
        index: idx + 1,
        readinessScore: a.readiness_score,
        topMatchPercentage: a.top_match_percentage,
        skillsCount: a.skills_count,
        date: a.created_at
      })),
      feedbackHistory
    };
  },

  listFeedbackHistory(mentorId, { studentId = 'ALL', reviewStatus = 'ALL' } = {}) {
    const conditions = ['f.mentor_id = ?', "msa.status = 'ACTIVE'", "s.role = 'STUDENT'", "s.is_active = 1"];
    const params = [mentorId];

    if (studentId && studentId !== 'ALL') {
      conditions.push('f.student_id = ?');
      params.push(studentId);
    }

    if (reviewStatus && reviewStatus !== 'ALL') {
      conditions.push('f.review_status = ?');
      params.push(reviewStatus);
    }

    return db.prepare(`
      SELECT
        f.id, f.student_id, f.category, f.rating, f.feedback_text,
        f.review_status, f.created_at, f.updated_at,
        s.name AS student_name,
        s.email AS student_email,
        sp.target_career_id,
        sp.readiness_score
      FROM mentor_feedback f
      JOIN users s ON s.id = f.student_id
      JOIN mentor_student_assignments msa
        ON msa.mentor_id = f.mentor_id AND msa.student_id = f.student_id
      LEFT JOIN student_profiles sp ON sp.user_id = s.id
      WHERE ${conditions.join(' AND ')}
      ORDER BY f.updated_at DESC, f.created_at DESC, f.id ASC
    `).all(...params).map((row) => ({
      ...row,
      targetCareerTitle: CAREER_MAP.get(row.target_career_id)?.title || row.target_career_id || 'Frontend Developer'
    }));
  },

  addFeedback({ mentorId, studentId, category = 'GENERAL', rating = null, feedbackText, reviewStatus = 'REVIEWED' }) {
    if (!this.isStudentAssigned(mentorId, studentId)) {
      return null;
    }

    const id = crypto.randomUUID();
    const safeRating =
      rating !== null && rating !== undefined && !Number.isNaN(Number(rating))
        ? Math.min(5, Math.max(1, Number(rating)))
        : null;

    db.prepare(`
      INSERT INTO mentor_feedback (
        id, mentor_id, student_id, category, rating, feedback_text, review_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(id, mentorId, studentId, category, safeRating, feedbackText.trim(), reviewStatus);

    return db.prepare(`
      SELECT f.*, m.name AS mentor_name
      FROM mentor_feedback f
      JOIN users m ON m.id = f.mentor_id
      WHERE f.id = ?
    `).get(id);
  },

  updateFeedback({ mentorId, feedbackId, category, rating, feedbackText, reviewStatus }) {
    const existing = db.prepare(`
      SELECT id, mentor_id, student_id, category, rating, feedback_text, review_status
      FROM mentor_feedback
      WHERE id = ?
    `).get(feedbackId);

    if (!existing) {
      return { notFound: true };
    }

    if (existing.mentor_id !== mentorId || !this.isStudentAssigned(mentorId, existing.student_id)) {
      return { forbidden: true };
    }

    const nextCategory = category !== undefined ? category : existing.category;
    const nextReviewStatus = reviewStatus !== undefined ? reviewStatus : existing.review_status;
    const nextText = feedbackText !== undefined ? feedbackText.trim() : existing.feedback_text;
    const nextRating =
      rating !== undefined
        ? rating === null || rating === ''
          ? null
          : Math.min(5, Math.max(1, Number(rating)))
        : existing.rating;

    db.prepare(`
      UPDATE mentor_feedback
      SET category = ?, rating = ?, feedback_text = ?, review_status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(nextCategory, nextRating, nextText, nextReviewStatus, feedbackId);

    const updated = db.prepare(`
      SELECT
        f.*,
        m.name AS mentor_name,
        s.name AS student_name,
        s.email AS student_email
      FROM mentor_feedback f
      JOIN users m ON m.id = f.mentor_id
      JOIN users s ON s.id = f.student_id
      WHERE f.id = ?
    `).get(feedbackId);

    return { feedback: updated };
  }
};

export default MentorModel;
