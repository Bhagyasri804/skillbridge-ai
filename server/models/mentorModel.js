import crypto from 'crypto';
import db from '../db/connection.js';
import {
  analyzeSkillGap,
  calculateRecommendations,
  CAREER_MAP,
  SKILL_MAP
} from '../utils/careerEngine.js';

export const MentorModel = {
  isStudentAssigned(mentorId, studentId) {
    const row = db.prepare(`
      SELECT id FROM mentor_student_assignments
      WHERE mentor_id = ? AND student_id = ? AND status = 'ACTIVE'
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
      WHERE msa.mentor_id = ? AND msa.status = 'ACTIVE' AND u.role = 'STUDENT'
      ORDER BY u.name ASC
    `).all(mentorId);

    if (assignedRows.length === 0) {
      return {
        stats: {
          totalAssignedStudents: 0,
          studentsCurrentlyLearning: 0,
          pendingReviewsCount: 0,
          averageReadinessScore: 0
        },
        skillGapSummary: [],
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
      ORDER BY created_at DESC
    `).all(...studentIds);

    const allFeedback = db.prepare(`
      SELECT student_id, review_status, created_at
      FROM mentor_feedback
      WHERE mentor_id = ? AND student_id IN (${placeholders})
      ORDER BY created_at DESC
    `).all(mentorId, ...studentIds);

    const missingSkillCounter = new Map();
    let learningCount = 0;
    let pendingCount = 0;
    let readinessSum = 0;

    const students = assignedRows.map((student) => {
      const skills = allSkills.filter((s) => s.user_id === student.id);
      const roadmapItems = allRoadmap.filter((r) => r.user_id === student.id);
      const assessments = allAssessments.filter((a) => a.user_id === student.id);
      const feedbacks = allFeedback.filter((f) => f.student_id === student.id);

      const targetCareerId = student.target_career_id || 'frontend-developer';
      const careerMeta = CAREER_MAP.get(targetCareerId);
      const gap = analyzeSkillGap(targetCareerId, skills);

      // Aggregate missing required skills for mentor cohort insight
      gap.skillsToLearn
        .filter((s) => s.isRequired)
        .forEach((s) => {
          missingSkillCounter.set(s.id, (missingSkillCounter.get(s.id) || 0) + 1);
        });

      const isCurrentlyLearning = skills.length > 0 || roadmapItems.length > 0;
      if (isCurrentlyLearning) learningCount++;

      const latestAssessment = assessments[0] || null;
      const latestFeedback = feedbacks[0] || null;

      // Pending review if student has assessments/skills and either has never been reviewed,
      // has a PENDING feedback status, or submitted an assessment after the last mentor review.
      const hasNewerWork =
        latestAssessment &&
        (!latestFeedback || new Date(latestAssessment.created_at) > new Date(latestFeedback.created_at));
      const isPendingReview =
        (isCurrentlyLearning && !latestFeedback) ||
        latestFeedback?.review_status === 'PENDING' ||
        Boolean(hasNewerWork);

      if (isPendingReview) pendingCount++;

      const readinessScore = student.readiness_score ?? 10;
      readinessSum += readinessScore;

      const totalCareerCheckpoints = careerMeta?.roadmapItemCount || 6;
      const roadmapCompletionPct = Math.min(
        100,
        Math.round((roadmapItems.length / totalCareerCheckpoints) * 100)
      );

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
        skillsCount: skills.length,
        skills: skills.map((s) => ({
          id: s.id,
          name: SKILL_MAP.get(s.id)?.name || s.id,
          level: s.level
        })),
        missingRequiredSkills: gap.skillsToLearn
          .filter((s) => s.isRequired)
          .map((s) => s.name),
        roadmapCompletedCount: roadmapItems.length,
        roadmapCompletionPct,
        assessmentsCount: assessments.length,
        latestAssessmentAt: latestAssessment?.created_at || null,
        latestReviewAt: latestFeedback?.created_at || null,
        reviewStatus: isPendingReview ? 'PENDING' : latestFeedback?.review_status || 'REVIEWED',
        isCurrentlyLearning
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
        averageReadinessScore: Math.round(readinessSum / students.length)
      },
      skillGapSummary,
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
      WHERE u.id = ? AND u.role = 'STUDENT'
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
      ORDER BY completed_at DESC
    `).all(studentId);

    const assessments = db.prepare(`
      SELECT id, skills_count, readiness_score, top_career_id, top_match_percentage, created_at
      FROM student_assessments
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT 15
    `).all(studentId);

    const feedbackHistory = db.prepare(`
      SELECT
        f.id, f.category, f.rating, f.feedback_text, f.review_status, f.created_at,
        m.name AS mentor_name
      FROM mentor_feedback f
      JOIN users m ON m.id = f.mentor_id
      WHERE f.student_id = ? AND f.mentor_id = ?
      ORDER BY f.created_at DESC
    `).all(studentId, mentorId);

    const targetCareerId = student.target_career_id || 'frontend-developer';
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
      assessments,
      feedbackHistory
    };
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
  }
};

export default MentorModel;
