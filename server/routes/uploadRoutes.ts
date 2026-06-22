import { Router, type ErrorRequestHandler, type RequestHandler } from 'express';
import multer from 'multer';
import { requireUploadRateLimit } from '../middleware/rateLimitMiddleware.js';
import {
  getUploadMiddleware,
  handleDeleteUpload,
  handleSignedUploadUrl,
  handleUpload,
} from '../controllers/uploadController.js';

const router = Router();
const uploadMw = getUploadMiddleware(multer);

router.get('/sign', async (req, res, next) => {
  try {
    await handleSignedUploadUrl(req, res);
  } catch (error) {
    next(error);
  }
});

router.delete('/', async (req, res, next) => {
  try {
    await handleDeleteUpload(req, res);
  } catch (error) {
    next(error);
  }
});

const uploadHandler: RequestHandler = async (req, res, next) => {
  try {
    await handleUpload(req, res);
  } catch (error) {
    next(error);
  }
};

const uploadErrorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({ error: 'File too large (max 10MB)' });
    return;
  }
  res.status(400).json({ error: err?.message || 'Upload failed' });
};

router.post('/', requireUploadRateLimit, uploadMw, uploadHandler, uploadErrorHandler);

export default router;
