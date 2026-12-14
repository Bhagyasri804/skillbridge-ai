import crypto from 'crypto';
import db from '../db/connection.js';
import { ROLES, VALID_ROLES } from '../utils/authConfig.js';

const USER_SELECT_SAFE = `
  u.id,
  u.name,
  u.email,
  u.role,
  u.is_active,
  u.institution_id,
  u.department_id,
  u.last_login_at,
  u.created_at,
  u.updated_at,
  i.name AS institution_name,
  d.name AS department_name
`;

function formatUserRow(row) {
  if (!row) return null;
  // Explicitly strip password_hash if somehow present and normalize booleans
  const { password_hash, ...safe } = row;
  return {
    ...safe,
    is_active: Boolean(row.is_active)
  };
}

export const UserModel = {
  /**
   * Create a new user.
   * Defaults to STUDENT role. Privileged roles can only be passed by internal admin/invite flows.
   */
  create({
    name,
    email,
    password_hash,
    role = ROLES.STUDENT,
    institution_id = null,
    department_id = null,
    is_active = 1
  }) {
    const id = crypto.randomUUID();
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();
    const safeRole = VALID_ROLES.includes(role) ? role : ROLES.STUDENT;

    const tx = db.transaction(() => {
      db.prepare(`
        INSERT INTO users (
          id, name, email, password_hash, role, is_active,
          institution_id, department_id, created_at, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `).run(
        id,
        trimmedName,
        normalizedEmail,
        password_hash,
        safeRole,
        is_active ? 1 : 0,
        institution_id || null,
        department_id || null
      );

      if (safeRole === ROLES.STUDENT) {
        db.prepare(`
          INSERT OR IGNORE INTO student_profiles (user_id, updated_at)
          VALUES (?, CURRENT_TIMESTAMP)
        `).run(id);
      }
    });

    tx();
    return this.findById(id);
  },

  /**
   * Find user by email (includes password_hash ONLY for authentication verification)
   */
  findByEmail(email) {
    if (!email) return null;
    const normalizedEmail = email.trim().toLowerCase();
    return (
      db.prepare(`
        SELECT
          u.id, u.name, u.email, u.password_hash, u.role, u.is_active,
          u.institution_id, u.department_id, u.last_login_at,
          u.created_at, u.updated_at,
          i.name AS institution_name,
          d.name AS department_name
        FROM users u
        LEFT JOIN institutions i ON i.id = u.institution_id
        LEFT JOIN departments d ON d.id = u.department_id
        WHERE u.email = ?
      `).get(normalizedEmail) || null
    );
  },

  /**
   * Find user by ID (strictly excludes password_hash)
   */
  findById(id) {
    if (!id) return null;
    const row = db.prepare(`
      SELECT ${USER_SELECT_SAFE}
      FROM users u
      LEFT JOIN institutions i ON i.id = u.institution_id
      LEFT JOIN departments d ON d.id = u.department_id
      WHERE u.id = ?
    `).get(id);
    return formatUserRow(row);
  },

  /**
   * Strip sensitive fields from a raw user record
   */
  sanitize(row) {
    return formatUserRow(row);
  },

  emailExists(email) {
    if (!email) return false;
    const normalizedEmail = email.trim().toLowerCase();
    const stmt = db.prepare('SELECT 1 FROM users WHERE email = ? LIMIT 1');
    return Boolean(stmt.get(normalizedEmail));
  },

  touchLastLogin(id) {
    db.prepare(`
      UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(id);
  },

  updateRole(id, { role, institution_id, department_id }) {
    if (!VALID_ROLES.includes(role)) {
      throw new Error(`Invalid role: ${role}`);
    }

    const tx = db.transaction(() => {
      const current = db.prepare('SELECT id, institution_id, department_id FROM users WHERE id = ?').get(id);
      if (!current) return null;

      const nextInstitutionId =
        institution_id !== undefined ? (institution_id || null) : current.institution_id;
      const nextDepartmentId =
        department_id !== undefined ? (department_id || null) : current.department_id;

      db.prepare(`
        UPDATE users
        SET role = ?, institution_id = ?, department_id = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(role, nextInstitutionId, nextDepartmentId, id);

      if (role === ROLES.STUDENT) {
        db.prepare(`
          INSERT OR IGNORE INTO student_profiles (user_id, updated_at)
          VALUES (?, CURRENT_TIMESTAMP)
        `).run(id);
      }
    });

    tx();
    return this.findById(id);
  },

  updateStatus(id, isActive) {
    db.prepare(`
      UPDATE users
      SET is_active = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(isActive ? 1 : 0, id);
    return this.findById(id);
  },

  countActiveAdmins() {
    const row = db.prepare(`
      SELECT COUNT(*) AS count FROM users WHERE role = 'ADMIN' AND is_active = 1
    `).get();
    return row ? row.count : 0;
  }
};

export default UserModel;
