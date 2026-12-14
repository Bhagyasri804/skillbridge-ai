
import express from 'express';
import AdminController from '../controllers/adminController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { ROLES } from '../utils/authConfig.js';

const router = express.Router();

// Exclusive ADMIN access for all administrative operations
router.use(requireAuth, requireRole(ROLES.ADMIN));

router.get('/overview', AdminController.getOverview);

// User management
router.get('/users/paginated', AdminController.listUsersPaginated);
router.get('/users', AdminController.listUsers);
router.post('/users', AdminController.createUser);
router.patch('/users/:id/role', AdminController.updateUserRole);
router.patch('/users/:id/status', AdminController.updateUserStatus);

router.get('/assignments', AdminController.listAssignments);
router.post('/assignments', AdminController.createAssignment);
router.delete('/assignments/:id', AdminController.removeAssignment);

router.get('/institutions', AdminController.listInstitutions);
router.post('/institutions', AdminController.createInstitution);
router.post('/institutions/:id/departments', AdminController.createDepartment);

router.get('/invitations', AdminController.listInvitations);
router.post('/invitations', AdminController.createInvitation);

export default router;
