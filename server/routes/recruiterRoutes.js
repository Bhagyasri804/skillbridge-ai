import express from 'express';
import RecruiterController from '../controllers/recruiterController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { ROLES } from '../utils/authConfig.js';

const router = express.Router();

router.use(requireAuth, requireRole(ROLES.RECRUITER));

router.get('/candidates', RecruiterController.listCandidates);
router.get('/candidates/:studentId', RecruiterController.getCandidateDetail);
router.get('/shortlist', RecruiterController.listShortlisted);
router.post('/shortlist', RecruiterController.upsertShortlist);
router.patch('/shortlist/:studentId', RecruiterController.upsertShortlist);
router.delete('/shortlist/:studentId', RecruiterController.removeShortlist);

export default router;
