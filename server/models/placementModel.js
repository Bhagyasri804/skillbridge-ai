import crypto from 'crypto';
import db from '../db/connection.js';
import {
  analyzeSkillGap,
  CAREER_MAP,
  SKILL_MAP
} from '../utils/careerEngine.js';

export const PlacementModel = {
  getOverview(officerUser, { departmentId = 'ALL', status = 'ALL', search = '', readinessRange = 'ALL', trainingRequired = 'ALL' } = {}) {
    if (!officerUser.institution_id) {
      return {
        hasInstitution: false,
        institution: null,
        departments: [],
        stats: {
          totalStudents: 0,
          placementReadyCount: 0,
          inTrainingCount: 0,
          placedCount: 0,
          requiringTrainingCount: 0,
          avgReadinessScore: 0
        },
        departmentAnalytics: [],
        careerPreferences: [],
        skillDistribution: [],
        skillGapReports: [],
        students: []
      };
    }

    const institution = db.prepare(`
      SELECT id, name, code, location FROM institutions WHERE id = ?
    `).get(officerUser.institution_id);

    if (!institution) {
      return {
        hasInstitution: false,
        institution: null,
        departments: [],
        stats: {
          totalStudents: 0,
          placementReadyCount: 0,
          inTrainingCount: 0,
          placedCount: 0,
          requiringTrainingCount: 0,
          avgReadinessScore: 0
        },
        departmentAnalytics: [],
        careerPreferences: [],
        skillDistribution: [],
        skillGapReports: [],
        students: []
      };
    }

    const departments = db.prepare(`
      SELECT id, name, code FROM departments WHERE institution_id = ? ORDER BY name ASC
    `).all(institution.id);

    const studentRows = db.prepare(`
      SELECT
        u.id, u.name, u.email, u.is_active, u.department_id, u.created_at,
        d.name AS department_name,
        sp.target_career_id, sp.graduation_year, sp.degree, sp.readiness_score,
        sp.placement_status, sp.training_required,
        pr.preparation_status AS record_status,
        pr.training_required AS record_training_required,
        pr.aptitude_score,
        pr.mock_interview_score,
        pr.remarks,
        pr.updated_at AS placement_updated_at
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      LEFT JOIN student_profiles sp ON sp.user_id = u.id
      LEFT JOIN placement_records pr ON pr.student_id = u.id
      WHERE u.role = 'STUDENT' AND u.institution_id = ?
      ORDER BY u.name ASC
    `).all(institution.id);

    if (studentRows.length === 0) {
      return {
        hasInstitution: true,
        institution,
        departments,
        stats: {
          totalStudents: 0,
          placementReadyCount: 0,
          inTrainingCount: 0,
          placedCount: 0,
          requiringTrainingCount: 0,
          avgReadinessScore: 0
        },
        departmentAnalytics: departments.map((d) => ({
          departmentId: d.id,
          name: d.name,
          totalStudents: 0,
          avgReadinessScore: 0,
          placementReadyCount: 0,
          requiringTrainingCount: 0
        })),
        careerPreferences: [],
        skillDistribution: [],
        skillGapReports: [],
        students: []
      };
    }

    const studentIds = studentRows.map((s) => s.id);
    const placeholders = studentIds.map(() => '?').join(',');

    const allSkills = db.prepare(`
      SELECT user_id, skill_id AS id, level
      FROM student_skills
      WHERE user_id IN (${placeholders})
    `).all(...studentIds);

    const allRoadmapCounts = db.prepare(`
      SELECT user_id, COUNT(*) AS cnt
      FROM student_roadmap_progress
      WHERE user_id IN (${placeholders})
      GROUP BY user_id
    `).all(...studentIds);

    const roadmapMap = new Map(allRoadmapCounts.map((r) => [r.user_id, r.cnt]));

    const careerCounter = new Map();
    const skillCounter = new Map();
    const missingSkillCounter = new Map();
    const deptBucket = new Map();

    departments.forEach((d) => {
      deptBucket.set(d.id, {
        departmentId: d.id,
        name: d.name,
        totalStudents: 0,
        readinessSum: 0,
        placementReadyCount: 0,
        requiringTrainingCount: 0
      });
    });

    let readinessSum = 0;
    let placementReadyCount = 0;
    let inTrainingCount = 0;
    let placedCount = 0;
    let requiringTrainingCount = 0;

    const enrichedStudents = studentRows.map((s) => {
      const skills = allSkills.filter((sk) => sk.user_id === s.id);
      const targetCareerId = s.target_career_id || 'frontend-developer';
      const readinessScore = s.readiness_score ?? 10;
      const prepStatus = s.record_status || s.placement_status || 'NOT_STARTED';

      // Auto-flag training required if readiness < 55 OR explicitly flagged by officer
      const explicitTraining = s.record_training_required !== null ? Boolean(s.record_training_required) : Boolean(s.training_required);
      const needsTraining = explicitTraining || readinessScore < 55;

      const gap = analyzeSkillGap(targetCareerId, skills);

      readinessSum += readinessScore;
      if (prepStatus === 'PLACEMENT_READY' || prepStatus === 'INTERVIEW_READY' || readinessScore >= 75) {
        placementReadyCount++;
      }
      if (prepStatus === 'IN_TRAINING' || prepStatus === 'MOCK_INTERVIEWS') {
        inTrainingCount++;
      }
      if (prepStatus === 'PLACED') {
        placedCount++;
      }
      if (needsTraining) {
        requiringTrainingCount++;
      }

      careerCounter.set(targetCareerId, (careerCounter.get(targetCareerId) || 0) + 1);

      skills.forEach((sk) => {
        skillCounter.set(sk.id, (skillCounter.get(sk.id) || 0) + 1);
      });

      gap.skillsToLearn
        .filter((ms) => ms.isRequired)
        .forEach((ms) => {
          missingSkillCounter.set(ms.id, (missingSkillCounter.get(ms.id) || 0) + 1);
        });

      const deptKey = s.department_id || 'UNASSIGNED';
      if (!deptBucket.has(deptKey)) {
        deptBucket.set(deptKey, {
          departmentId: deptKey,
          name: s.department_name || 'Unassigned Department',
          totalStudents: 0,
          readinessSum: 0,
          placementReadyCount: 0,
          requiringTrainingCount: 0
        });
      }
      const bucket = deptBucket.get(deptKey);
      bucket.totalStudents++;
      bucket.readinessSum += readinessScore;
      if (prepStatus === 'PLACEMENT_READY' || readinessScore >= 75) bucket.placementReadyCount++;
      if (needsTraining) bucket.requiringTrainingCount++;

      return {
        id: s.id,
        name: s.name,
        email: s.email,
        isActive: Boolean(s.is_active),
        departmentId: s.department_id || 'UNASSIGNED',
        departmentName: s.department_name || 'Unassigned Department',
        degree: s.degree || 'B.Tech',
        graduationYear: s.graduation_year || '2026',
        targetCareerId,
        targetCareerTitle: CAREER_MAP.get(targetCareerId)?.title || targetCareerId,
        readinessScore,
        careerMatchPct: gap.matchPercentage,
        skillsCount: skills.length,
        skills: skills.map((sk) => ({
          id: sk.id,
          name: SKILL_MAP.get(sk.id)?.name || sk.id,
          level: sk.level
        })),
        missingCoreSkills: gap.skillsToLearn.filter((ms) => ms.isRequired).map((ms) => ms.name),
        roadmapCompletedCount: roadmapMap.get(s.id) || 0,
        preparationStatus: prepStatus,
        trainingRequired: needsTraining,
        aptitudeScore: s.aptitude_score,
        mockInterviewScore: s.mock_interview_score,
        remarks: s.remarks || '',
        placementUpdatedAt: s.placement_updated_at || null
      };
    });

    const departmentAnalytics = Array.from(deptBucket.values())
      .filter((d) => d.totalStudents > 0 || d.departmentId !== 'UNASSIGNED')
      .map((d) => ({
        departmentId: d.departmentId,
        name: d.name,
        totalStudents: d.totalStudents,
        avgReadinessScore: d.totalStudents > 0 ? Math.round(d.readinessSum / d.totalStudents) : 0,
        placementReadyCount: d.placementReadyCount,
        requiringTrainingCount: d.requiringTrainingCount
      }));

    const careerPreferences = Array.from(careerCounter.entries())
      .map(([careerId, count]) => ({
        careerId,
        title: CAREER_MAP.get(careerId)?.title || careerId,
        count
      }))
      .sort((a, b) => b.count - a.count);

    const skillDistribution = Array.from(skillCounter.entries())
      .map(([skillId, count]) => ({
        skillId,
        name: SKILL_MAP.get(skillId)?.name || skillId,
        count
      }))
      .sort((a, b) => b.count - a.count);

    const skillGapReports = Array.from(missingSkillCounter.entries())
      .map(([skillId, missingCount]) => ({
        skillId,
        name: SKILL_MAP.get(skillId)?.name || skillId,
        studentsMissingCount: missingCount
      }))
      .sort((a, b) => b.studentsMissingCount - a.studentsMissingCount);

    const searchLower = search.trim().toLowerCase();
    const filteredStudents = enrichedStudents.filter((st) => {
      if (departmentId && departmentId !== 'ALL' && st.departmentId !== departmentId) return false;
      if (status === 'TRAINING_REQUIRED' && !st.trainingRequired) return false;
      if (status !== 'ALL' && status !== 'TRAINING_REQUIRED' && st.preparationStatus !== status) return false;
      if (readinessRange === 'LOW' && st.readinessScore >= 55) return false;
      if (readinessRange === 'MEDIUM' && (st.readinessScore < 55 || st.readinessScore >= 75)) return false;
      if (readinessRange === 'HIGH' && st.readinessScore < 75) return false;
      if (trainingRequired === 'YES' && !st.trainingRequired) return false;
      if (trainingRequired === 'NO' && st.trainingRequired) return false;
      if (searchLower) {
        const hit =
          st.name.toLowerCase().includes(searchLower) ||
          st.email.toLowerCase().includes(searchLower) ||
          st.departmentName.toLowerCase().includes(searchLower) ||
          st.targetCareerTitle.toLowerCase().includes(searchLower);
        if (!hit) return false;
      }
      return true;
    });

    return {
      hasInstitution: true,
      institution,
      departments,
      stats: {
        totalStudents: enrichedStudents.length,
        placementReadyCount,
        inTrainingCount,
        placedCount,
        requiringTrainingCount,
        avgReadinessScore: enrichedStudents.length > 0 ? Math.round(readinessSum / enrichedStudents.length) : 0
      },
      departmentAnalytics,
      careerPreferences,
      skillDistribution,
      skillGapReports,
      students: filteredStudents
    };
  },

  verifyStudentInInstitution(officerInstitutionId, studentId) {
    if (!officerInstitutionId) return { allowed: false, reason: 'NO_INSTITUTION' };
    const student = db.prepare(`
      SELECT id, institution_id, department_id, role
      FROM users
      WHERE id = ? AND role = 'STUDENT'
    `).get(studentId);

    if (!student) return { allowed: false, reason: 'NOT_FOUND' };
    if (student.institution_id !== officerInstitutionId) {
      return { allowed: false, reason: 'FORBIDDEN_INSTITUTION' };
    }
    return { allowed: true, student };
  },

  updateStudentPlacement({
    officerUser,
    studentId,
    preparationStatus,
    trainingRequired,
    aptitudeScore = null,
    mockInterviewScore = null,
    remarks = ''
  }) {
    const check = this.verifyStudentInInstitution(officerUser.institution_id, studentId);
    if (!check.allowed) return check;

    const student = check.student;

    const tx = db.transaction(() => {
      const existing = db.prepare('SELECT id FROM placement_records WHERE student_id = ?').get(studentId);
      if (existing) {
        db.prepare(`
          UPDATE placement_records
          SET
            institution_id = ?,
            department_id = ?,
            preparation_status = ?,
            training_required = ?,
            aptitude_score = ?,
            mock_interview_score = ?,
            remarks = ?,
            updated_by = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE student_id = ?
        `).run(
          student.institution_id,
          student.department_id,
          preparationStatus,
          trainingRequired ? 1 : 0,
          aptitudeScore !== null && aptitudeScore !== '' ? Number(aptitudeScore) : null,
          mockInterviewScore !== null && mockInterviewScore !== '' ? Number(mockInterviewScore) : null,
          remarks,
          officerUser.id,
          studentId
        );
      } else {
        db.prepare(`
          INSERT INTO placement_records (
            id, student_id, institution_id, department_id, preparation_status,
            training_required, aptitude_score, mock_interview_score, remarks, updated_by, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `).run(
          crypto.randomUUID(),
          studentId,
          student.institution_id,
          student.department_id,
          preparationStatus,
          trainingRequired ? 1 : 0,
          aptitudeScore !== null && aptitudeScore !== '' ? Number(aptitudeScore) : null,
          mockInterviewScore !== null && mockInterviewScore !== '' ? Number(mockInterviewScore) : null,
          remarks,
          officerUser.id
        );
      }

      db.prepare(`
        INSERT OR IGNORE INTO student_profiles (user_id) VALUES (?)
      `).run(studentId);

      db.prepare(`
        UPDATE student_profiles
        SET placement_status = ?, training_required = ?, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ?
      `).run(preparationStatus, trainingRequired ? 1 : 0, studentId);
    });

    tx();
    return { allowed: true };
  }
};

export default PlacementModel;
