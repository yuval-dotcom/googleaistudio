import { Router } from 'express';
import * as transactionController from '../controllers/transactionController.js';
import { requireMutationRateLimit } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.get('/', transactionController.list);
router.get('/:id', transactionController.getOne);
router.post('/', requireMutationRateLimit, transactionController.create);
router.put('/:id', requireMutationRateLimit, transactionController.update);
router.delete('/:id', requireMutationRateLimit, transactionController.remove);

export default router;
