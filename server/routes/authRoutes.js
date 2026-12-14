import express from 'express';
import AuthController from '../controllers/authController.js';
import { validateRegister, validateLogin } from '../middleware/validationMiddleware.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public routes
router.post('/register', validateRegister, AuthController.register);
router.post('/login', validateLogin, AuthController.login);
router.post('/logout', AuthController.logout);
router.get('/institutions', AuthController.listInstitutions);

// Protected routes
router.get('/me', requireAuth, AuthController.getCurrentUser);

export default router;
