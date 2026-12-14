import crypto from 'crypto';
import db from '../db/connection.js';
import {
  calculateJobReadinessScore,
  calculateRecommendations,
  SKILL_MAP
} from '../utils/careerEngine.js';

export const StudentModel = {
  ensureProfile(userId) {
    db.prepare(`
      INSERT OR IGNORE INTO student_profiles (user_id, updated_at)
      VALUES (?, CURRENT_TIMESTAMP)
    `).run(userId);
  },

  getDashboardData(userId) {
    this.ensureProfile(userId);

    const userRow = db.prepare(`
      SELECT u.id, u.name, u.email, u.institution_id, u.department_id,
             i.name AS institution_name, d.name AS department_name
      FROM users u
      LEFT JOIN institutions i ON i.id = u.institution_id
      LEFT JOIN departments d ON d.id = u.department_id
      WHERE u.id = ?
    `).get(userId);

    const profileRow = db.prepare(`
      SELECT user_id, target_career_id, graduation_year, degree, college_name,
             bio, readiness_score, share_with_recruiters, consent_updated_at,
             placement_status, training_required, updated_at
      FROM student_profiles
      WHERE user_id = ?
    `).get(userId);

    const skills = db.prepare(`
      SELECT skill_id AS id, level, updated_at
      FROM student_skills
      WHERE user_id = ?
      ORDER BY updated_at DESC
    `).all(userId);

    const roadmapRows = db.prepare(`
      SELECT item_id
      FROM student_roadmap_progress
      WHERE user_id = ?
    `).all(userId);

    const assessments = db.prepare(`
      SELECT id, skills_count, readiness_score, top_career_id, top_match_percentage, created_at
      FROM student_assessments
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT 10
    `).all(userId);

    const mentorFeedback = db.prepare(`
      SELECT
        f.id, f.category, f.rating, f.feedback_text, f.review_status, f.created_at,
        m.name AS mentor_name, m.email AS mentor_email
      FROM mentor_feedback f
      JOIN users m ON m.id = f.mentor_id
      WHERE f.student_id = ?
      ORDER BY f.created_at DESC
      LIMIT 20
    `).all(userId);

    return {
      profile: {
        name: userRow?.name || '',
        email: userRow?.email || '',
        college: profileRow?.college_name || userRow?.institution_name || 'National Institute of Technology',
        degree: profileRow?.degree || 'B.Tech Computer Science',
        graduationYear: profileRow?.graduation_year || '2026',
        bio: profileRow?.bio || '',
        targetCareerId: profileRow?.target_career_id || 'frontend-developer',
        institutionId: userRow?.institution_id || '',
        institutionName: userRow?.institution_name || '',
        departmentId: userRow?.department_id || '',
        departmentName: userRow?.department_name || '',
        shareWithRecruiters: Boolean(profileRow?.share_with_recruiters),
        consentUpdatedAt: profileRow?.consent_updated_at || null,
        readinessScore: profileRow?.readiness_score ?? 10,
        placementStatus: profileRow?.placement_status || 'NOT_STARTED'
      },
      skills: skills.map((s) => ({ id: s.id, level: s.level })),
      roadmapProgress: roadmapRows.map((r) => r.item_id),
      assessments,
      mentorFeedback
    };
  },

  updateProfile(userId, updates) {
    this.ensureProfile(userId);

    const currentProfile = db.prepare(`
      SELECT share_with_recruiters FROM student_profiles WHERE user_id = ?
    `).get(userId);

    const tx = db.transaction(() => {
      if (updates.name && updates.name.trim().length >= 2) {
        db.prepare(`
          UPDATE users SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
        `).run(updates.name.trim(), userId);
      }

      if (updates.institutionId !== undefined || updates.departmentId !== undefined) {
        const currentUser = db.prepare('SELECT institution_id, department_id FROM users WHERE id = ?').get(userId);
        const instId = updates.institutionId !== undefined ? (updates.institutionId || null) : currentUser.institution_id;
        const deptId = updates.departmentId !== undefined ? (updates.departmentId || null) : currentUser.department_id;

        db.prepare(`
          UPDATE users
          SET institution_id = ?, department_id = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(instId, deptId, userId);

        // Keep placement_records aligned if a placement record exists
        db.prepare(`
          UPDATE placement_records
          SET institution_id = ?, department_id = ?, updated_at = CURRENT_TIMESTAMP
          WHERE student_id = ?
        `).run(instId, deptId, userId);
      }

      const prevConsent = Boolean(currentProfile?.share_with_recruiters);
      const hasConsentChange =
        updates.shareWithRecruiters !== undefined &&
        Boolean(updates.shareWithRecruiters) !== prevConsent;

      const fields = [];
      const params = [];

      if (updates.college !== undefined) {
        fields.push('college_name = ?');
        params.push(String(updates.college).trim());
      }
      if (updates.graduationYear !== undefined) {
        fields.push('graduation_year = ?');
        params.push(String(updates.graduationYear).trim());
      }
      if (updates.degree !== undefined) {
        fields.push('degree = ?');
        params.push(String(updates.degree).trim());
      }
      if (updates.bio !== undefined) {
        fields.push('bio = ?');
        params.push(String(updates.bio).trim());
      }
      if (updates.targetCareerId !== undefined) {
        fields.push('target_career_id = ?');
        params.push(String(updates.targetCareerId).trim());
      }
      if (updates.shareWithRecruiters !== undefined) {
        fields.push('share_with_recruiters = ?');
        params.push(updates.shareWithRecruiters ? 1 : 0);
        if (hasConsentChange) {
          fields.push('consent_updated_at = CURRENT_TIMESTAMP');
        }
      }

      if (fields.length > 0) {
        fields.push('updated_at = CURRENT_TIMESTAMP');
        params.push(userId);
        db.prepare(`UPDATE student_profiles SET ${fields.join(', ')} WHERE user_id = ?`).run(...params);
      }
    });

    tx();
    return {
      data: this.getDashboardData(userId),
      consentChanged:
        updates.shareWithRecruiters !== undefined &&
        Boolean(updates.shareWithRecruiters) !== Boolean(currentProfile?.share_with_recruiters)
    };
  },

  saveSkills(userId, skills = []) {
    this.ensureProfile(userId);

    const validLevels = new Set(['beginner', 'intermediate', 'advanced']);
    const sanitizedSkills = [];
    const seen = new Set();

    for (const entry of skills) {
      if (!entry || !entry.id || !SKILL_MAP.has(entry.id) || seen.has(entry.id)) continue;
      seen.add(entry.id);
      sanitizedSkills.push({
        id: entry.id,
        level: validLevels.has(entry.level) ? entry.level : 'intermediate'
      });
    }

    const roadmapCountRow = db.prepare(`
      SELECT COUNT(*) AS cnt FROM student_roadmap_progress WHERE user_id = ?
    `).get(userId);
    const roadmapCount = roadmapCountRow ? roadmapCountRow.cnt : 0;

    const readinessScore = calculateJobReadinessScore(sanitizedSkills, roadmapCount);
    const recommendations = calculateRecommendations(sanitizedSkills);
    const topCareer = recommendations[0] || { id: 'frontend-developer', matchPercentage: 0 };

    const tx = db.transaction(() => {
      db.prepare('DELETE FROM student_skills WHERE user_id = ?').run(userId);

      const insertSkill = db.prepare(`
        INSERT INTO student_skills (user_id, skill_id, level, updated_at)
        VALUES (?, ?, ?, CURRENT_TIMESTAMP)
      `);

      for (const s of sanitizedSkills) {
        insertSkill.run(userId, s.id, s.level);
      }

      db.prepare(`
        UPDATE student_profiles
        SET readiness_score = ?, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ?
      `).run(readinessScore, userId);

      db.prepare(`
        INSERT INTO student_assessments (
          id, user_id, skills_count, readiness_score, top_career_id, top_match_percentage, skills_snapshot, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `).run(
        crypto.randomUUID(),
        userId,
        sanitizedSkills.length,
        readinessScore,
        topCareer.id,
        topCareer.matchPercentage,
        JSON.stringify(sanitizedSkills)
      );
    });

    tx();
    return this.getDashboardData(userId);
  },

  setTargetCareer(userId, careerId) {
    this.ensureProfile(userId);
    db.prepare(`
      UPDATE student_profiles
      SET target_career_id = ?, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ?
    `).run(careerId, userId);
    return this.getDashboardData(userId);
  },

  toggleRoadmapItem(userId, itemId, careerId = null) {
    this.ensureProfile(userId);

    const tx = db.transaction(() => {
      const existing = db.prepare(`
        SELECT id FROM student_roadmap_progress WHERE user_id = ? AND item_id = ?
      `).get(userId, itemId);

      if (existing) {
        db.prepare('DELETE FROM student_roadmap_progress WHERE id = ?').run(existing.id);
      } else {
        db.prepare(`
          INSERT INTO student_roadmap_progress (user_id, item_id, career_id, completed_at)
          VALUES (?, ?, ?, CURRENT_TIMESTAMP)
        `).run(userId, itemId, careerId);
      }

      const skills = db.prepare(`
        SELECT skill_id AS id, level FROM student_skills WHERE user_id = ?
      `).all(userId);
      const countRow = db.prepare(`
        SELECT COUNT(*) AS cnt FROM student_roadmap_progress WHERE user_id = ?
      `).get(userId);

      const readiness = calculateJobReadinessScore(skills, countRow ? countRow.cnt : 0);
      db.prepare(`
        UPDATE student_profiles SET readiness_score = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?
      `).run(readiness, userId);
    });

    tx();
    return this.getDashboardData(userId);
  },

  resetProgress(userId) {
    this.ensureProfile(userId);
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM student_skills WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM student_roadmap_progress WHERE user_id = ?').run(userId);
      db.prepare(`
        UPDATE student_profiles
        SET target_career_id = 'frontend-developer', readiness_score = 10, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ?
      `).run(userId);
    });
    tx();
    return this.getDashboardData(userId);
  }
};

export default StudentModel;
