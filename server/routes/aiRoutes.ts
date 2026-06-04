import { Router } from 'express';
import { handleAiRequest } from '../controllers/aiController.js';

const router = Router();

router.post('/', handleAiRequest);

export default router;
