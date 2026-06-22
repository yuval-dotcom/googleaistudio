import { Router } from 'express';
import * as authController from '../controllers/authController.js';
import { requireAdmin, requireAuth } from '../middleware/authMiddleware.js';
import { requireAdminRateLimit, requireRateLimit } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.post('/register', requireRateLimit, authController.register);
router.post('/login', requireRateLimit, authController.login);
router.post('/admin/reset-password', requireRateLimit, authController.adminResetPassword);
router.get('/me', requireAuth, authController.me);
router.get('/users', requireAuth, requireAdmin, authController.listUsers);
router.patch('/users/:id/password', requireAuth, requireAdmin, requireAdminRateLimit, authController.resetUserPassword);
router.patch('/users/:id/role', requireAuth, requireAdmin, requireAdminRateLimit, authController.updateUserRole);
router.patch('/users/:id/status', requireAuth, requireAdmin, requireAdminRateLimit, authController.updateUserStatus);
router.delete('/users/:id', requireAuth, requireAdmin, requireAdminRateLimit, authController.deleteUser);

export default router;
