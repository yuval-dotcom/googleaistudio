import { Router } from 'express';
import { geocodeAddress } from '../controllers/geocodeController.js';

const router = Router();

router.post('/', geocodeAddress);

export default router;
