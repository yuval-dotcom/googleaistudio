import { Router } from 'express';
import * as dealController from '../controllers/dealController.js';
import { requireMutationRateLimit } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.get('/', dealController.list);
router.get('/:id', dealController.getOne);
router.post('/', requireMutationRateLimit, dealController.create);
router.post('/:id/report', requireMutationRateLimit, dealController.createReport);

export default router;
