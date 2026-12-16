import express from 'express';
import { authThrottle } from '../middleware/authThrottle.js';
import AuthController from '../controllers/authController.js';
import { validateRegister, validateLogin } from '../middleware/validationMiddleware.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public routes
router.post('/register', authThrottle({ limit: 20, windowMs: 60_000 }), validateRegister, AuthController.register);
router.post('/login', authThrottle({ limit: 30, windowMs: 60_000 }), validateLogin, AuthController.login);
router.post('/logout', AuthController.logout);
router.get('/institutions', AuthController.listInstitutions);

// Protected routes
router.get('/me', requireAuth, AuthController.getCurrentUser);

export default router;
