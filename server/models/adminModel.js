import { optionalText } from '../utils/organizationValidation.js';
import { safeSortColumn, literalSearchPattern } from '../utils/adminQuery.js';

import crypto from 'crypto';
import db from '../db/connection.js';
import { ROLES, VALID_ROLES } from '../utils/authConfig.js';
import { CAREER_MAP, SKILL_MAP } from '../utils/careerEngine.js';
import ActivityModel from './activityModel.js';

export const AdminModel = {
  getOverview() {
    const roleCountsRaw = db.prepare(`
      SELECT role, COUNT(*) AS count
      FROM users
      GROUP BY role
    `).all();

    const byRole = {
      STUDENT: 0,
      ADMIN: 0,
      MENTOR: 0,
      RECRUITER: 0,
      PLACEMENT_OFFICER: 0
    };
    let totalUsers = 0;
    roleCountsRaw.forEach((r) => {
      if (byRole[r.role] !== undefined) {
        byRole[r.role] = r.count;
      }
      totalUsers += r.count;
    });

    const statusRow = db.prepare(`
      SELECT
        SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS activeUsers,
        SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) AS inactiveUsers
      FROM users
    `).get();

    const recentRegistrations = db.prepare(`
      SELECT
        u.id, u.name, u.email, u.role, u.is_active, u.created_at,
        i.name AS institution_name, d.name AS department_name
      FROM users u
      LEFT JOIN institutions i ON i.id = u.institution_id
      LEFT JOIN departments d ON d.id = u.department_id
      ORDER BY u.created_at DESC
      LIMIT 8
    `).all().map((u) => ({ ...u, is_active: Boolean(u.is_active) }));

    // Real career interest statistics from student_profiles
    const careerStatsRaw = db.prepare(`
      SELECT sp.target_career_id AS career_id, COUNT(*) AS count
      FROM student_profiles sp
      JOIN users u ON u.id = sp.user_id
      WHERE u.role = 'STUDENT'
      GROUP BY sp.target_career_id
      ORDER BY count DESC
    `).all();

    const careerInterestStats = careerStatsRaw.map((row) => {
      const career = CAREER_MAP.get(row.career_id);
      return {
        careerId: row.career_id,
        title: career ? career.title : row.career_id,
        count: row.count
      };
    });

    // Real popular skills from student_skills
    const popularSkillsRaw = db.prepare(`
      SELECT
        ss.skill_id,
        COUNT(*) AS count,
        SUM(CASE WHEN ss.level = 'advanced' THEN 1 ELSE 0 END) AS advanced_count,
        SUM(CASE WHEN ss.level = 'intermediate' THEN 1 ELSE 0 END) AS intermediate_count,
        SUM(CASE WHEN ss.level = 'beginner' THEN 1 ELSE 0 END) AS beginner_count
      FROM student_skills ss
      JOIN users u ON u.id = ss.user_id
      WHERE u.role = 'STUDENT'
      GROUP BY ss.skill_id
      ORDER BY count DESC
      LIMIT 10
    `).all();

    const popularSkills = popularSkillsRaw.map((row) => {
      const skill = SKILL_MAP.get(row.skill_id);
      return {
        skillId: row.skill_id,
        name: skill ? skill.name : row.skill_id,
        category: skill ? skill.category : 'Other',
        count: row.count,
        advancedCount: row.advanced_count,
        intermediateCount: row.intermediate_count,
        beginnerCount: row.beginner_count
      };
    });

    // Registration trends grouped by day (last 30 days)
    const registrationTrends = db.prepare(`
      SELECT DATE(created_at) AS date, COUNT(*) AS count
      FROM users
      WHERE created_at >= DATE('now', '-30 days')
      GROUP BY DATE(created_at)
      ORDER BY DATE(created_at) ASC
    `).all();

    // Platform usage analytics from real tables
    const usageRow = db.prepare(`
      SELECT
        (SELECT COUNT(*) FROM student_assessments) AS totalAssessments,
        (SELECT COUNT(*) FROM student_roadmap_progress) AS totalRoadmapCheckpoints,
        (SELECT COUNT(*) FROM mentor_student_assignments WHERE status = 'ACTIVE') AS activeMentorAssignments,
        (SELECT COUNT(*) FROM mentor_feedback) AS totalMentorFeedback,
        (SELECT COUNT(*) FROM recruiter_shortlists) AS totalShortlists,
        (SELECT COUNT(*) FROM student_profiles sp JOIN users u ON u.id = sp.user_id WHERE u.role = 'STUDENT' AND sp.share_with_recruiters = 1) AS consentedCandidates
    `).get();

    const recentActivities = ActivityModel.getRecent(20);

    return {
      stats: {
        totalUsers,
        activeUsers: statusRow?.activeUsers || 0,
        inactiveUsers: statusRow?.inactiveUsers || 0,
        byRole
      },
      usage: usageRow || {
        totalAssessments: 0,
        totalRoadmapCheckpoints: 0,
        activeMentorAssignments: 0,
        totalMentorFeedback: 0,
        totalShortlists: 0,
        consentedCandidates: 0
      },
      recentRegistrations,
      careerInterestStats,
      popularSkills,
      registrationTrends,
      recentActivities
    };
  },

  listUsers({ search = '', role = 'ALL', status = 'ALL', sortBy = 'created_at', sortOrder = 'DESC' } = {}) {
    const conditions = [];
    const params = [];

    if (search && search.trim()) {
      const like = literalSearchPattern(search);
      conditions.push("(LOWER(u.name) LIKE ? ESCAPE '!' OR LOWER(u.email) LIKE ? ESCAPE '!')");
      params.push(like, like);
    }

    if (role && role !== 'ALL' && VALID_ROLES.includes(role)) {
      conditions.push('u.role = ?');
      params.push(role);
    }

    if (status === 'ACTIVE') {
      conditions.push('u.is_active = 1');
    } else if (status === 'INACTIVE') {
      conditions.push('u.is_active = 0');
    }

    const allowedSortCols = {
      name: 'u.name',
      email: 'u.email',
      role: 'u.role',
      is_active: 'u.is_active',
      created_at: 'u.created_at',
      last_login_at: 'u.last_login_at'
    };
    const safeSortCol = safeSortColumn(allowedSortCols, sortBy, 'u.created_at');
    const safeOrder = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = db.prepare(`
      SELECT
        u.id, u.name, u.email, u.role, u.is_active,
        u.institution_id, u.department_id,
        u.last_login_at, u.created_at, u.updated_at,
        i.name AS institution_name,
        d.name AS department_name
      FROM users u
      LEFT JOIN institutions i ON i.id = u.institution_id
      LEFT JOIN departments d ON d.id = u.department_id
      ${whereClause}
      ORDER BY ${safeSortCol} ${safeOrder}, u.id ASC
    `).all(...params);

    return rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) }));
  },

  // Paginated user listing for the admin user-management table
  listUsersPaginated({
    search = '',
    role = 'ALL',
    status = 'ALL',
    sortBy = 'created_at',
    sortOrder = 'DESC',
    page = 1,
    pageSize = 10
  } = {}) {
    const conditions = [];
    const params = [];

    if (search && search.trim()) {
      const like = literalSearchPattern(search);
      conditions.push("(LOWER(u.name) LIKE ? ESCAPE '!' OR LOWER(u.email) LIKE ? ESCAPE '!')");
      params.push(like, like);
    }

    if (role && role !== 'ALL' && VALID_ROLES.includes(role)) {
      conditions.push('u.role = ?');
      params.push(role);
    }

    if (status === 'ACTIVE') {
      conditions.push('u.is_active = 1');
    } else if (status === 'INACTIVE') {
      conditions.push('u.is_active = 0');
    }

    const allowedSortCols = {
      name: 'u.name',
      email: 'u.email',
      role: 'u.role',
      is_active: 'u.is_active',
      created_at: 'u.created_at',
      last_login_at: 'u.last_login_at'
    };

    const safeSortCol = safeSortColumn(allowedSortCols, sortBy, 'u.created_at');
    const safeOrder = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const parsedPage = Number.parseInt(page, 10);
    const parsedPageSize = Number.parseInt(pageSize, 10);

    const safePage = Number.isFinite(parsedPage) && parsedPage > 0
      ? parsedPage
      : 1;

    const safePageSize = Number.isFinite(parsedPageSize)
      ? Math.min(50, Math.max(1, parsedPageSize))
      : 10;

    const whereClause = conditions.length > 0
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const totalRow = db.prepare(`
      SELECT COUNT(*) AS total
      FROM users u
      ${whereClause}
    `).get(...params);

    const total = totalRow.total;
    const totalPages = Math.ceil(total / safePageSize);
    const currentPage = totalPages > 0
      ? Math.min(safePage, totalPages)
      : 1;

    const offset = (currentPage - 1) * safePageSize;

    const rows = db.prepare(`
      SELECT
        u.id, u.name, u.email, u.role, u.is_active,
        u.institution_id, u.department_id,
        u.last_login_at, u.created_at, u.updated_at,
        i.name AS institution_name,
        d.name AS department_name
      FROM users u
      LEFT JOIN institutions i ON i.id = u.institution_id
      LEFT JOIN departments d ON d.id = u.department_id
      ${whereClause}
      ORDER BY ${safeSortCol} ${safeOrder}, u.id ASC
      LIMIT ? OFFSET ?
    `).all(...params, safePageSize, offset);

    return {
      users: rows.map((r) => ({
        ...r,
        is_active: Boolean(r.is_active)
      })),
      pagination: {
        page: currentPage,
        pageSize: safePageSize,
        total,
        totalPages
      }
    };
  },

  listAssignments() {
    return db.prepare(`
      SELECT
        a.id, a.mentor_id, a.student_id, a.status, a.notes, a.created_at,
        m.name AS mentor_name, m.email AS mentor_email,
        s.name AS student_name, s.email AS student_email,
        sp.target_career_id, sp.readiness_score
      FROM mentor_student_assignments a
      JOIN users m ON m.id = a.mentor_id
      JOIN users s ON s.id = a.student_id
      LEFT JOIN student_profiles sp ON sp.user_id = s.id
      ORDER BY a.created_at DESC
    `).all();
  },

  assignMentor({ mentorId, studentId, assignedBy, notes = '' }) {
    const mentor = db.prepare("SELECT id, role, is_active FROM users WHERE id = ? AND role = 'MENTOR' AND is_active = 1").get(mentorId);
    if (!mentor) {
      throw new Error('Selected mentor user not found or does not have MENTOR role.');
    }
    const student = db.prepare("SELECT id, role FROM users WHERE id = ? AND role = 'STUDENT' AND is_active = 1").get(studentId);
    if (!student) {
      throw new Error('Selected student user not found or does not have STUDENT role.');
    }

    const existing = db.prepare(`
      SELECT id FROM mentor_student_assignments WHERE mentor_id = ? AND student_id = ?
    `).get(mentorId, studentId);

    if (existing) {
      db.prepare(`
        UPDATE mentor_student_assignments
        SET status = 'ACTIVE', assigned_by = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(assignedBy, notes, existing.id);
      return db.prepare('SELECT * FROM mentor_student_assignments WHERE id = ?').get(existing.id);
    }

    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO mentor_student_assignments (id, mentor_id, student_id, status, assigned_by, notes, created_at, updated_at)
      VALUES (?, ?, ?, 'ACTIVE', ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(id, mentorId, studentId, assignedBy, notes);

    return db.prepare('SELECT * FROM mentor_student_assignments WHERE id = ?').get(id);
  },

  removeAssignment(assignmentId) {
    const existing = db.prepare('SELECT id FROM mentor_student_assignments WHERE id = ?').get(assignmentId);
    if (!existing) return false;
    db.prepare(`
      UPDATE mentor_student_assignments SET status = 'INACTIVE', updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(assignmentId);
    return true;
  },

  listInstitutions() {
    const institutions = db.prepare(`
      SELECT id, name, code, location, created_at FROM institutions ORDER BY name ASC
    `).all();
    const departments = db.prepare(`
      SELECT id, institution_id, name, code, created_at FROM departments ORDER BY name ASC
    `).all();

    return institutions.map((inst) => ({
      ...inst,
      departments: departments.filter((d) => d.institution_id === inst.id)
    }));
  },

  createInstitution({ name, code = null, location = null }) {
    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO institutions (id, name, code, location, created_at)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
    `).run(id, name.trim(), optionalText(code)?.toUpperCase() ?? null, optionalText(location));
    return db.prepare('SELECT * FROM institutions WHERE id = ?').get(id);
  },

  createDepartment({ institutionId, name, code = null }) {
    const inst = db.prepare('SELECT id FROM institutions WHERE id = ?').get(institutionId);
    if (!inst) {
      throw new Error('Institution not found.');
    }
    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO departments (id, institution_id, name, code, created_at)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
    `).run(id, institutionId, name.trim(), optionalText(code)?.toUpperCase() ?? null);
    return db.prepare('SELECT * FROM departments WHERE id = ?').get(id);
  },

  createInvitation({ email, role, institutionId = null, departmentId = null, invitedBy }) {
    if (!VALID_ROLES.includes(role) || role === ROLES.STUDENT) {
      throw new Error('Invitations are only for privileged roles (MENTOR, RECRUITER, PLACEMENT_OFFICER, ADMIN).');
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const id = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    db.prepare(`
      INSERT INTO role_invitations (
        id, email, role, institution_id, department_id, token_hash, invited_by, expires_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `).run(
      id,
      email.trim().toLowerCase(),
      role,
      institutionId || null,
      departmentId || null,
      tokenHash,
      invitedBy,
      expiresAt
    );

    const record = db.prepare(`
      SELECT id, email, role, institution_id, department_id, expires_at, accepted_at, created_at
      FROM role_invitations
      WHERE id = ?
    `).get(id);

    return { invitation: record, inviteToken: rawToken };
  },

  listInvitations() {
    return db.prepare(`
      SELECT
        ri.id, ri.email, ri.role, ri.institution_id, ri.department_id,
        ri.expires_at, ri.accepted_at, ri.created_at,
        i.name AS institution_name,
        d.name AS department_name,
        u.name AS invited_by_name
      FROM role_invitations ri
      LEFT JOIN institutions i ON i.id = ri.institution_id
      LEFT JOIN departments d ON d.id = ri.department_id
      LEFT JOIN users u ON u.id = ri.invited_by
      ORDER BY ri.created_at DESC
      LIMIT 50
    `).all();
  }
};

export default AdminModel;
