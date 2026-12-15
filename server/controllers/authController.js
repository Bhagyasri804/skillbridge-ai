import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../db/connection.js';
import UserModel from '../models/userModel.js';
import AdminModel from '../models/adminModel.js';
import ActivityModel from '../models/activityModel.js';
import { getCookieOptions, getJwtSecret, ROLES, VALID_ROLES } from '../utils/authConfig.js';

const ROLE_LABELS = {
  STUDENT: 'Student',
  MENTOR: 'Mentor',
  RECRUITER: 'Recruiter',
  ADMIN: 'Admin',
  PLACEMENT_OFFICER: 'Placement Officer'
};

const generateToken = (user) => {
  const secret = getJwtSecret();
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    secret,
    { expiresIn }
  );
};

export const AuthController = {
  /**
   * POST /api/auth/register
   * Public registrations always default to STUDENT.
   * Rejects attempts to self-assign privileged roles unless a valid admin-issued inviteToken is supplied.
   */
  async register(req, res) {
    try {
      const { name, email, password, role: requestedRole, inviteToken } = req.body;
      const normalizedEmail = email.trim().toLowerCase();

      // Reject unauthorized privileged role self-assignment attempts
      if (requestedRole !== undefined && requestedRole !== null && requestedRole !== '' && requestedRole !== ROLES.STUDENT) {
        return res.status(403).json({
          success: false,
          message: 'Privileged roles cannot be selected during public registration.'
        });
      }

      if (UserModel.emailExists(normalizedEmail)) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email address already exists. Please log in instead.'
        });
      }

      let assignedRole = ROLES.STUDENT;
      let institutionId = null;
      let departmentId = null;
      let validInviteId = null;

      // Optional secure invitation acceptance flow for privileged roles
      if (inviteToken && typeof inviteToken === 'string' && inviteToken.trim()) {
        const tokenHash = crypto.createHash('sha256').update(inviteToken.trim()).digest('hex');
        const invite = db.prepare(`
          SELECT id, email, role, institution_id, department_id, expires_at, accepted_at
          FROM role_invitations
          WHERE token_hash = ?
        `).get(tokenHash);

        if (!invite || invite.accepted_at || new Date(invite.expires_at) <= new Date()) {
          return res.status(400).json({
            success: false,
            message: 'Invitation token is invalid or has expired.'
          });
        }

        if (invite.email.toLowerCase() !== normalizedEmail) {
          return res.status(403).json({
            success: false,
            message: 'Invitation email does not match the registration email address.'
          });
        }

        assignedRole = invite.role;
        institutionId = invite.institution_id;
        departmentId = invite.department_id;
        validInviteId = invite.id;
      }

      const salt = await bcrypt.genSalt(10);
      const password_hash = await bcrypt.hash(password, salt);

      const newUser = UserModel.create({
        name,
        email: normalizedEmail,
        password_hash,
        role: assignedRole,
        institution_id: institutionId,
        department_id: departmentId
      });

      if (validInviteId) {
        db.prepare(`
          UPDATE role_invitations SET accepted_at = CURRENT_TIMESTAMP WHERE id = ?
        `).run(validInviteId);
      }

      ActivityModel.log({
        actorId: newUser.id,
        actorRole: newUser.role,
        action: validInviteId ? 'INVITED_USER_REGISTERED' : 'USER_REGISTERED',
        entityType: 'user',
        entityId: newUser.id,
        details: { email: newUser.email, role: newUser.role }
      });

      const token = generateToken(newUser);
      res.cookie('token', token, getCookieOptions());

      return res.status(201).json({
        success: true,
        message: 'Registration successful! Welcome to SkillBridge AI.',
        user: UserModel.sanitize(newUser)
      });
    } catch (error) {
      console.error('Registration error:', error.name, error.code || 'UNEXPECTED_ERROR');
      return res.status(500).json({
        success: false,
        message: 'A database or server error occurred during registration. Please try again.'
      });
    }
  },

  /**
   * POST /api/auth/login
   */
  async login(req, res) {
    try {
      const { email, password, role: requestedRole } = req.body;
      const normalizedEmail = email.trim().toLowerCase();

      if (requestedRole !== undefined && requestedRole !== null && requestedRole !== '') {
        if (!VALID_ROLES.includes(requestedRole)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid role selected.'
          });
        }
      }

      const user = UserModel.findByEmail(normalizedEmail);
      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password. Please verify your credentials.'
        });
      }

      const isPasswordValid = await bcrypt.compare(password, user.password_hash);
      if (!isPasswordValid) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password. Please verify your credentials.'
        });
      }

      if (!user.is_active) {
        return res.status(403).json({
          success: false,
          message: 'Your account has been deactivated. Please contact an administrator.'
        });
      }

      if (requestedRole && user.role !== requestedRole) {
        const selectedLabel = ROLE_LABELS[requestedRole] || requestedRole;
        const actualLabel = ROLE_LABELS[user.role] || user.role;
        return res.status(403).json({
          success: false,
          message: `Cannot sign in as ${selectedLabel}. This account is registered as ${actualLabel}. Please select ${actualLabel} to sign in.`
        });
      }

      UserModel.touchLastLogin(user.id);
      const safeUser = UserModel.findById(user.id);

      ActivityModel.log({
        actorId: safeUser.id,
        actorRole: safeUser.role,
        action: 'USER_LOGIN',
        entityType: 'user',
        entityId: safeUser.id,
        details: { email: safeUser.email }
      });

      const token = generateToken(safeUser);
      res.cookie('token', token, getCookieOptions());

      return res.status(200).json({
        success: true,
        message: 'Login successful! Welcome back.',
        user: safeUser
      });
    } catch (error) {
      console.error('Login error:', error);
      return res.status(500).json({
        success: false,
        message: 'A database or server error occurred during login. Please try again.'
      });
    }
  },

  /**
   * POST /api/auth/logout
   */
  async logout(req, res) {
    try {
      res.clearCookie('token', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/'
      });

      return res.status(200).json({
        success: true,
        message: 'Successfully logged out.'
      });
    } catch (error) {
      console.error('Logout error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to complete logout.'
      });
    }
  },

  /**
   * GET /api/auth/me
   */
  async getCurrentUser(req, res) {
    try {
      return res.status(200).json({
        success: true,
        user: UserModel.sanitize(req.user)
      });
    } catch (error) {
      console.error('Get current user error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve user profile.'
      });
    }
  },

  /**
   * GET /api/auth/institutions
   * Returns institutions & departments for profile selection.
   */
  async listInstitutions(req, res) {
    try {
      const institutions = AdminModel.listInstitutions();
      return res.status(200).json({
        success: true,
        institutions
      });
    } catch (error) {
      console.error('List institutions error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to load institutions.'
      });
    }
  }
};

export default AuthController;
