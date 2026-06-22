import { Router } from 'express';
import * as assetController from '../controllers/assetController.js';
import { requireMutationRateLimit } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.get('/', assetController.list);
router.get('/:id/projection', assetController.projection);
router.get('/:id/ownership-income', assetController.ownershipIncome);
router.get('/:id', assetController.getOne);
router.post('/', requireMutationRateLimit, assetController.create);
router.put('/:id', requireMutationRateLimit, assetController.update);
router.delete('/:id', requireMutationRateLimit, assetController.remove);

export default router;
