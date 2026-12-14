import crypto from 'crypto';
import db from '../db/connection.js';
import {
  calculateRecommendations,
  calculateSkillFilterMatch,
  CAREER_MAP,
  SKILL_MAP
} from '../utils/careerEngine.js';

export const RecruiterModel = {
  /**
   * List candidates ONLY if share_with_recruiters = 1 AND account is active.
   */
  listConsentedCandidates(recruiterId, { search = '', skills = [], career = 'ALL', minReadiness = 0, shortlistedOnly = false } = {}) {
    const rows = db.prepare(`
      SELECT
        u.id, u.name, u.created_at,
        i.name AS institution_name,
        d.name AS department_name,
        sp.target_career_id, sp.graduation_year, sp.degree, sp.college_name,
        sp.bio, sp.readiness_score, sp.consent_updated_at
      FROM users u
      JOIN student_profiles sp ON sp.user_id = u.id
      LEFT JOIN institutions i ON i.id = u.institution_id
      LEFT JOIN departments d ON d.id = u.department_id
      WHERE u.role = 'STUDENT'
        AND u.is_active = 1
        AND sp.share_with_recruiters = 1
      ORDER BY sp.readiness_score DESC, u.name ASC
    `).all();

    if (rows.length === 0) {
      return [];
    }

    const ids = rows.map((r) => r.id);
    const placeholders = ids.map(() => '?').join(',');

    const allSkills = db.prepare(`
      SELECT user_id, skill_id AS id, level
      FROM student_skills
      WHERE user_id IN (${placeholders})
    `).all(...ids);

    const allRoadmapCounts = db.prepare(`
      SELECT user_id, COUNT(*) AS completed_count
      FROM student_roadmap_progress
      WHERE user_id IN (${placeholders})
      GROUP BY user_id
    `).all(...ids);

    const shortlists = db.prepare(`
      SELECT student_id, status, target_role, notes, updated_at
      FROM recruiter_shortlists
      WHERE recruiter_id = ?
    `).all(recruiterId);

    const shortlistMap = new Map(shortlists.map((s) => [s.student_id, s]));
    const roadmapMap = new Map(allRoadmapCounts.map((r) => [r.user_id, r.completed_count]));

    const searchLower = search.trim().toLowerCase();
    const minScore = Number(minReadiness) || 0;

    return rows
      .map((row) => {
        const studentSkills = allSkills.filter((s) => s.user_id === row.id);
        const enrichedSkills = studentSkills.map((s) => ({
          id: s.id,
          name: SKILL_MAP.get(s.id)?.name || s.id,
          level: s.level
        }));

        const targetCareerId = row.target_career_id || 'frontend-developer';
        const recommendations = calculateRecommendations(studentSkills);
        const evalCareerId = career && career !== 'ALL' ? career : targetCareerId;
        const matchedCareer = recommendations.find((r) => r.id === evalCareerId) || recommendations[0];

        const filterSkillMatch = calculateSkillFilterMatch(studentSkills, skills);
        const skillMatchPercentage =
          filterSkillMatch !== null ? filterSkillMatch : matchedCareer ? matchedCareer.matchPercentage : 0;

        const shortlistEntry = shortlistMap.get(row.id) || null;

        return {
          id: row.id,
          name: row.name,
          institutionName: row.institution_name || row.college_name || 'Independent Learner',
          departmentName: row.department_name || 'General',
          degree: row.degree || 'B.Tech',
          graduationYear: row.graduation_year || '2026',
          bio: row.bio || '',
          targetCareerId,
          targetCareerTitle: CAREER_MAP.get(targetCareerId)?.title || targetCareerId,
          readinessScore: row.readiness_score ?? 10,
          skillMatchPercentage,
          roadmapCompletedCount: roadmapMap.get(row.id) || 0,
          skills: enrichedSkills,
          isShortlisted: Boolean(shortlistEntry),
          shortlistStatus: shortlistEntry?.status || null,
          shortlistTargetRole: shortlistEntry?.target_role || null,
          shortlistNotes: shortlistEntry?.notes || '',
          shortlistedAt: shortlistEntry?.updated_at || null
        };
      })
      .filter((candidate) => {
        if (shortlistedOnly && !candidate.isShortlisted) return false;
        if (candidate.readinessScore < minScore) return false;
        if (career && career !== 'ALL' && candidate.targetCareerId !== career) return false;

        if (skills && skills.length > 0) {
          const candSkillIds = new Set(candidate.skills.map((s) => s.id));
          const hasAllSelected = skills.every((req) => candSkillIds.has(req));
          if (!hasAllSelected) return false;
        }

        if (searchLower) {
          const matchesName = candidate.name.toLowerCase().includes(searchLower);
          const matchesSkill = candidate.skills.some((s) =>
            s.name.toLowerCase().includes(searchLower) || s.id.toLowerCase().includes(searchLower)
          );
          const matchesCareer = candidate.targetCareerTitle.toLowerCase().includes(searchLower);
          if (!matchesName && !matchesSkill && !matchesCareer) return false;
        }

        return true;
      });
  },

  /**
   * Fetch single candidate details ONLY if consented (share_with_recruiters = 1).
   * Returns { denied: true } if student exists without consent so controller can return 403.
   */
  getCandidateDetail(recruiterId, studentId) {
    const row = db.prepare(`
      SELECT
        u.id, u.name, u.is_active,
        i.name AS institution_name,
        d.name AS department_name,
        sp.target_career_id, sp.graduation_year, sp.degree, sp.college_name,
        sp.bio, sp.readiness_score, sp.share_with_recruiters, sp.consent_updated_at
      FROM users u
      LEFT JOIN student_profiles sp ON sp.user_id = u.id
      LEFT JOIN institutions i ON i.id = u.institution_id
      LEFT JOIN departments d ON d.id = u.department_id
      WHERE u.id = ? AND u.role = 'STUDENT'
    `).get(studentId);

    if (!row) return { notFound: true };
    if (!row.is_active || !row.share_with_recruiters) {
      return { denied: true };
    }

    const skills = db.prepare(`
      SELECT skill_id AS id, level, updated_at
      FROM student_skills
      WHERE user_id = ?
    `).all(studentId);

    const roadmapCountRow = db.prepare(`
      SELECT COUNT(*) AS cnt FROM student_roadmap_progress WHERE user_id = ?
    `).get(studentId);

    const shortlist = db.prepare(`
      SELECT status, target_role, notes, updated_at
      FROM recruiter_shortlists
      WHERE recruiter_id = ? AND student_id = ?
    `).get(recruiterId, studentId);

    const recommendations = calculateRecommendations(skills);

    return {
      candidate: {
        id: row.id,
        name: row.name,
        institutionName: row.institution_name || row.college_name || 'Independent Learner',
        departmentName: row.department_name || 'General',
        degree: row.degree || 'B.Tech',
        graduationYear: row.graduation_year || '2026',
        bio: row.bio || '',
        targetCareerId: row.target_career_id || 'frontend-developer',
        targetCareerTitle: CAREER_MAP.get(row.target_career_id)?.title || row.target_career_id,
        readinessScore: row.readiness_score ?? 10,
        consentUpdatedAt: row.consent_updated_at,
        roadmapCompletedCount: roadmapCountRow ? roadmapCountRow.cnt : 0,
        skills: skills.map((s) => ({
          id: s.id,
          name: SKILL_MAP.get(s.id)?.name || s.id,
          category: SKILL_MAP.get(s.id)?.category || '',
          level: s.level
        })),
        careerMatches: recommendations.map((r) => ({
          careerId: r.id,
          title: r.title,
          matchPercentage: r.matchPercentage,
          matchedRequiredCount: r.matchedRequiredCount,
          totalRequiredCount: r.totalRequiredCount
        })),
        isShortlisted: Boolean(shortlist),
        shortlistStatus: shortlist?.status || null,
        shortlistTargetRole: shortlist?.target_role || null,
        shortlistNotes: shortlist?.notes || ''
      }
    };
  },

  upsertShortlist({ recruiterId, studentId, status = 'SHORTLISTED', targetRole = null, notes = '' }) {
    // Strictly enforce consent before shortlisting
    const candidate = db.prepare(`
      SELECT u.id
      FROM users u
      JOIN student_profiles sp ON sp.user_id = u.id
      WHERE u.id = ? AND u.role = 'STUDENT' AND u.is_active = 1 AND sp.share_with_recruiters = 1
    `).get(studentId);

    if (!candidate) {
      return { denied: true };
    }

    const existing = db.prepare(`
      SELECT id FROM recruiter_shortlists WHERE recruiter_id = ? AND student_id = ?
    `).get(recruiterId, studentId);

    if (existing) {
      db.prepare(`
        UPDATE recruiter_shortlists
        SET status = ?, target_role = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(status, targetRole, notes, existing.id);
      return { shortlist: db.prepare('SELECT * FROM recruiter_shortlists WHERE id = ?').get(existing.id) };
    }

    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO recruiter_shortlists (id, recruiter_id, student_id, status, target_role, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(id, recruiterId, studentId, status, targetRole, notes);

    return { shortlist: db.prepare('SELECT * FROM recruiter_shortlists WHERE id = ?').get(id) };
  },

  removeShortlist(recruiterId, studentId) {
    const res = db.prepare(`
      DELETE FROM recruiter_shortlists WHERE recruiter_id = ? AND student_id = ?
    `).run(recruiterId, studentId);
    return res.changes > 0;
  }
};

export default RecruiterModel;
