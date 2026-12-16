
import { organizationError } from '../utils/organizationValidation.js';
import { assignmentError } from '../utils/assignmentValidation.js';
import { boundedText } from '../utils/workflowValidation.js';
import { adminQueryError } from '../utils/adminQuery.js';
import bcrypt from 'bcryptjs';
import AdminModel from '../models/adminModel.js';
import UserModel from '../models/userModel.js';
import ActivityModel from '../models/activityModel.js';
import { ROLES } from '../utils/authConfig.js';
import { validateEmailFormat, validateRoleValue } from '../middleware/validationMiddleware.js';

export const AdminController = {
  getOverview(req, res) {
    try {
      const overview = AdminModel.getOverview();
      return res.status(200).json({ success: true, ...overview });
    } catch (error) {
      console.error('Admin overview error:', error);
      return res.status(500).json({ success: false, message: 'Failed to load admin analytics.' });
    }
  },

  listUsers(req, res) {
    try {
      const error = adminQueryError(req.query);
      if (error) return res.status(400).json({ success: false, message: error });
      const { search, role, status, sortBy, sortOrder } = req.query;
      const users = AdminModel.listUsers({ search, role, status, sortBy, sortOrder });
      return res.status(200).json({ success: true, users });
    } catch (error) {
      console.error('Admin listUsers error:', error);
      return res.status(500).json({ success: false, message: 'Failed to retrieve users.' });
    }
  },

  // GET /api/admin/users/paginated
  listUsersPaginated(req, res) {
    try {
      const error = adminQueryError(req.query);
      if (error) return res.status(400).json({ success: false, message: error });
      const {
        search,
        role,
        status,
        sortBy,
        sortOrder,
        page,
        pageSize
      } = req.query;

      const result = AdminModel.listUsersPaginated({
        search,
        role,
        status,
        sortBy,
        sortOrder,
        page,
        pageSize
      });

      return res.status(200).json({
        success: true,
        ...result
      });
    } catch (error) {
      console.error('Admin paginated listUsers error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to retrieve paginated users.'
      });
    }
  },

  async createUser(req, res) {
    try {
      const { name, email, password, role, institutionId, departmentId } = req.body;

      if (!boundedText(name, 2, 120)) {
        return res.status(400).json({ success: false, message: 'Name must contain 2 to 120 characters.' });
      }
      if (!validateEmailFormat(email)) {
        return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
      }
      if (!password || typeof password !== 'string' || password.length < 6 || Buffer.byteLength(password, 'utf8') > 72) {
        return res.status(400).json({ success: false, message: 'Password must contain at least 6 characters and at most 72 UTF-8 bytes.' });
      }
      const targetRole = role || ROLES.STUDENT;
      if (!validateRoleValue(targetRole)) {
        return res.status(400).json({ success: false, message: 'Invalid role specified.' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      if (UserModel.emailExists(normalizedEmail)) {
        return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
      }

      const salt = await bcrypt.genSalt(10);
      const password_hash = await bcrypt.hash(password, salt);

      const user = UserModel.create({
        name,
        email: normalizedEmail,
        password_hash,
        role: targetRole,
        institution_id: institutionId || null,
        department_id: departmentId || null
      });

      ActivityModel.log({
        actorId: req.user.id,
        actorRole: req.user.role,
        action: 'USER_CREATED_BY_ADMIN',
        entityType: 'user',
        entityId: user.id,
        details: { email: user.email, role: user.role }
      });

      return res.status(201).json({
        success: true,
        message: `User created with role ${user.role}.`,
        user: UserModel.sanitize(user)
      });
    } catch (error) {
      console.error('Admin createUser error:', error);
      return res.status(500).json({ success: false, message: 'Failed to create user.' });
    }
  },

  updateUserRole(req, res) {
    try {
      const { id } = req.params;
      const { role, institutionId, departmentId } = req.body;

      if (!validateRoleValue(role)) {
        return res.status(400).json({ success: false, message: 'Invalid role value.' });
      }

      const targetUser = UserModel.findById(id);
      if (!targetUser) {
        return res.status(404).json({ success: false, message: 'User not found.' });
      }

      // Guard against demoting the last active ADMIN
      if (targetUser.role === ROLES.ADMIN && role !== ROLES.ADMIN) {
        if (targetUser.id === req.user.id) {
          return res.status(400).json({
            success: false,
            message: 'You cannot demote your own active administrator account.'
          });
        }
        if (UserModel.countActiveAdmins() <= 1) {
          return res.status(400).json({
            success: false,
            message: 'Cannot remove the last active administrator.'
          });
        }
      }

      const updated = UserModel.updateRole(id, {
        role,
        institution_id: institutionId,
        department_id: departmentId
      });

      ActivityModel.log({
        actorId: req.user.id,
        actorRole: req.user.role,
        action: 'ROLE_UPDATED',
        entityType: 'user',
        entityId: id,
        details: { previousRole: targetUser.role, newRole: role, targetEmail: targetUser.email }
      });

      return res.status(200).json({
        success: true,
        message: `Role updated to ${updated.role}.`,
        user: UserModel.sanitize(updated)
      });
    } catch (error) {
      console.error('Admin updateUserRole error:', error);
      return res.status(500).json({ success: false, message: 'Failed to update user role.' });
    }
  },

  updateUserStatus(req, res) {
    try {
      const { id } = req.params;
      const { isActive } = req.body;

      if (typeof isActive !== 'boolean') {
        return res.status(400).json({ success: false, message: 'isActive boolean field is required.' });
      }

      const targetUser = UserModel.findById(id);
      if (!targetUser) {
        return res.status(404).json({ success: false, message: 'User not found.' });
      }

      if (targetUser.id === req.user.id && !isActive) {
        return res.status(400).json({
          success: false,
          message: 'You cannot deactivate your own administrator account.'
        });
      }

      if (targetUser.role === ROLES.ADMIN && !isActive && UserModel.countActiveAdmins() <= 1) {
        return res.status(400).json({
          success: false,
          message: 'Cannot deactivate the last active administrator.'
        });
      }

      const updated = UserModel.updateStatus(id, isActive);

      ActivityModel.log({
        actorId: req.user.id,
        actorRole: req.user.role,
        action: 'ACCOUNT_STATUS_CHANGED',
        entityType: 'user',
        entityId: id,
        details: { targetEmail: targetUser.email, isActive }
      });

      return res.status(200).json({
        success: true,
        message: `Account ${isActive ? 'activated' : 'deactivated'} successfully.`,
        user: UserModel.sanitize(updated)
      });
    } catch (error) {
      console.error('Admin updateUserStatus error:', error);
      return res.status(500).json({ success: false, message: 'Failed to update account status.' });
    }
  },

  listAssignments(req, res) {
    try {
      const assignments = AdminModel.listAssignments();
      return res.status(200).json({ success: true, assignments });
    } catch (error) {
      console.error('Admin listAssignments error:', error);
      return res.status(500).json({ success: false, message: 'Failed to retrieve mentor assignments.' });
    }
  },

  createAssignment(req, res) {
    try {
      const { mentorId, studentId, notes } = req.body;
      const error = assignmentError({ mentorId, studentId, notes });
      if (error) return res.status(400).json({ success: false, message: error });

      const assignment = AdminModel.assignMentor({
        mentorId,
        studentId,
        assignedBy: req.user.id,
        notes: notes || ''
      });

      ActivityModel.log({
        actorId: req.user.id,
        actorRole: req.user.role,
        action: 'MENTOR_ASSIGNED',
        entityType: 'mentor_student_assignment',
        entityId: assignment.id,
        details: { mentorId, studentId }
      });

      return res.status(201).json({
        success: true,
        message: 'Student assigned to mentor successfully.',
        assignment
      });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message || 'Failed to assign mentor.' });
    }
  },

  removeAssignment(req, res) {
    try {
      const removed = AdminModel.removeAssignment(req.params.id);
      if (!removed) {
        return res.status(404).json({ success: false, message: 'Assignment not found.' });
      }
      return res.status(200).json({ success: true, message: 'Assignment deactivated.' });
    } catch (error) {
      console.error('Admin removeAssignment error:', error);
      return res.status(500).json({ success: false, message: 'Failed to remove assignment.' });
    }
  },

  listInstitutions(req, res) {
    try {
      const institutions = AdminModel.listInstitutions();
      return res.status(200).json({ success: true, institutions });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Failed to fetch institutions.' });
    }
  },

  createInstitution(req, res) {
    try {
      const { name, code, location } = req.body;
      const error = organizationError({ name, code, location });
      if (error) return res.status(400).json({ success: false, message: error });
      const institution = AdminModel.createInstitution({ name, code, location });
      return res.status(201).json({ success: true, institution });
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) {
        return res.status(409).json({ success: false, message: 'Institution name or code already exists.' });
      }
      return res.status(500).json({ success: false, message: 'Failed to create institution.' });
    }
  },

  createDepartment(req, res) {
    try {
      const { id } = req.params;
      const { name, code } = req.body;
      if (!boundedText(name, 2, 120)) {
        return res.status(400).json({ success: false, message: 'Department name is required.' });
      }
      const department = AdminModel.createDepartment({ institutionId: id, name, code });
      return res.status(201).json({ success: true, department });
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) {
        return res.status(409).json({ success: false, message: 'Department already exists in this institution.' });
      }
      return res.status(400).json({ success: false, message: error.message || 'Failed to create department.' });
    }
  },

  listInvitations(req, res) {
    try {
      const invitations = AdminModel.listInvitations();
      return res.status(200).json({ success: true, invitations });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Failed to load invitations.' });
    }
  },

  createInvitation(req, res) {
    try {
      const { email, role, institutionId, departmentId } = req.body;
      if (!validateEmailFormat(email)) {
        return res.status(400).json({ success: false, message: 'Valid invitee email is required.' });
      }
      if (!validateRoleValue(role) || role === ROLES.STUDENT) {
        return res.status(400).json({
          success: false,
          message: 'Select a valid privileged role (MENTOR, RECRUITER, PLACEMENT_OFFICER, ADMIN).'
        });
      }

      const result = AdminModel.createInvitation({
        email,
        role,
        institutionId,
        departmentId,
        invitedBy: req.user.id
      });

      ActivityModel.log({
        actorId: req.user.id,
        actorRole: req.user.role,
        action: 'INVITATION_CREATED',
        entityType: 'role_invitation',
        entityId: result.invitation.id,
        details: { email: result.invitation.email, role: result.invitation.role }
      });

      return res.status(201).json({
        success: true,
        message: 'Role invitation token generated.',
        ...result
      });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message || 'Failed to create invitation.' });
    }
  }
};

export default AdminController;
