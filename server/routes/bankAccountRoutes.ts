import { Router } from 'express';
import * as bankAccountController from '../controllers/bankAccountController.js';
import { requireMutationRateLimit } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.get('/', bankAccountController.list);
router.post('/', requireMutationRateLimit, bankAccountController.create);
router.delete('/:id', requireMutationRateLimit, bankAccountController.remove);

export default router;
