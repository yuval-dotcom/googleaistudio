import { Router } from 'express';
import * as adminController from '../controllers/adminController.js';

const router = Router();

router.get('/users/summary', adminController.listUserSummaries);
router.get('/logs', adminController.listLogs);

export default router;
