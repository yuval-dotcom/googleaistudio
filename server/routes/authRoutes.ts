import { Router } from 'express';
import * as authController from '../controllers/authController.js';
import { requireAdmin, requireAuth } from '../middleware/authMiddleware.js';
import { requireRateLimit } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.post('/register', requireRateLimit, authController.register);
router.post('/login', requireRateLimit, authController.login);
router.post('/admin/reset-password', requireRateLimit, authController.adminResetPassword);
router.get('/me', requireAuth, authController.me);
router.get('/users', requireAuth, requireAdmin, authController.listUsers);
router.patch('/users/:id/password', requireAuth, requireAdmin, authController.resetUserPassword);
router.patch('/users/:id/role', requireAuth, requireAdmin, authController.updateUserRole);
router.patch('/users/:id/status', requireAuth, requireAdmin, authController.updateUserStatus);
router.delete('/users/:id', requireAuth, requireAdmin, authController.deleteUser);

export default router;
