import express from 'express';
import MentorController from '../controllers/mentorController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { ROLES } from '../utils/authConfig.js';

const router = express.Router();

router.use(requireAuth, requireRole(ROLES.MENTOR));

router.get('/overview', MentorController.getOverview);
router.get('/feedback', MentorController.listFeedback);
router.patch('/feedback/:feedbackId', MentorController.updateFeedback);
router.get('/students/:studentId', MentorController.getStudentDetail);
router.post('/students/:studentId/feedback', MentorController.addFeedback);

export default router;
