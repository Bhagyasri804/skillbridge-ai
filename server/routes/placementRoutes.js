import express from 'express';
import PlacementController from '../controllers/placementController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { ROLES } from '../utils/authConfig.js';

const router = express.Router();

router.use(requireAuth, requireRole(ROLES.PLACEMENT_OFFICER));

router.get('/overview', PlacementController.getOverview);
router.get('/export', PlacementController.exportReport);
router.get('/students/:studentId', PlacementController.getStudentDetail);
router.patch('/students/:studentId', PlacementController.updateStudentPlacement);

export default router;
