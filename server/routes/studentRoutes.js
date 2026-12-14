import express from 'express';
import StudentController from '../controllers/studentController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { ROLES } from '../utils/authConfig.js';

const router = express.Router();

router.use(requireAuth, requireRole(ROLES.STUDENT));

router.get('/dashboard-data', StudentController.getDashboardData);
router.put('/profile', StudentController.updateProfile);
router.put('/skills', StudentController.saveSkills);
router.put('/target-career', StudentController.setTargetCareer);
router.post('/roadmap/toggle', StudentController.toggleRoadmapItem);
router.post('/reset', StudentController.resetProgress);

export default router;
