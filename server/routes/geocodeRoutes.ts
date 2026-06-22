import { Router } from 'express';
import { geocodeAddress } from '../controllers/geocodeController.js';
import { requireMutationRateLimit } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.post('/', requireMutationRateLimit, geocodeAddress);

export default router;
