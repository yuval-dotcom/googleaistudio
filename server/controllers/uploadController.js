import path from 'path';
import fs from 'fs';
import fsPromises from 'fs/promises';
import { randomUUID } from 'crypto';
import { getUploadsDir } from '../config/uploads.js';
import {
  createSignedDurableUrl,
  deleteFromDurableStorage,
  isDurableUploadConfigured,
  uploadToDurableStorage,
} from '../services/durableUploadService.js';

const UPLOAD_DIR = getUploadsDir();
const MAX_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_EXT = ['.pdf', '.png', '.jpg', '.jpeg'];

function ensureUploadsDir() {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

export function getUploadMiddleware(multer) {
  ensureUploadsDir();
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname) || '.bin';
      cb(null, `${randomUUID()}${ext.toLowerCase()}`);
    },
  });
  return multer({
    storage,
    limits: { fileSize: MAX_SIZE },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (ALLOWED_EXT.includes(ext)) return cb(null, true);
      cb(new Error('Only PDF and images allowed'));
    },
  }).single('file');
}

async function cleanupTempFile(filePath) {
  if (!filePath) return;
  try {
    await fsPromises.unlink(filePath);
  } catch (error) {
    if (error?.code === 'ENOENT') return;
    console.warn('Failed to clean up temp upload file', { filePath, error });
  }
}

function normalizeUploadPath(uploadPath) {
  return `/${String(uploadPath || '').replace(/^\/+/, '')}`;
}

function normalizeLocalObjectPath(uploadPath) {
  const raw = String(uploadPath || '').replace(/^\/+/, '');
  if (!raw) return null;
  const filename = path.basename(raw);
  if (!filename || filename.startsWith('.') || filename.includes('..')) return null;
  return `uploads/${filename}`;
}

function getUserUploadPrefix(userId) {
  const cleanUserId = String(userId || '').trim();
  if (!cleanUserId || cleanUserId.includes('/') || cleanUserId.includes('..')) return null;
  return `uploads/${cleanUserId}/`;
}

function extractObjectPath(uploadPath) {
  const input = String(uploadPath || '').trim();
  if (!input) return null;

  let raw = input;
  if (/^https?:\/\//i.test(input)) {
    try {
      raw = new URL(input).pathname;
    } catch (_error) {
      return null;
    }
  }

  try {
    raw = decodeURIComponent(raw.split('?')[0]);
  } catch (_error) {
    return null;
  }

  raw = raw.replace(/^\/+/, '');
  return raw.replace(/^storage\/v1\/object\/(?:sign\/)?[^/]+\//, '');
}

function normalizeDurableObjectPath(uploadPath, userId) {
  const prefix = getUserUploadPrefix(userId);
  if (!prefix) return null;

  const raw = extractObjectPath(uploadPath);
  if (!raw) return null;

  const normalized = path.posix.normalize(raw).replace(/^\/+/, '');
  if (normalized.startsWith('..') || !normalized.startsWith(prefix)) return null;

  const filename = path.posix.basename(normalized);
  if (!filename || filename.startsWith('.') || filename.includes('..')) return null;

  const expectedPath = `${prefix}${filename}`;
  return normalized === expectedPath ? expectedPath : null;
}

function normalizeObjectPathForRequest(uploadPath, userId) {
  return process.env.VERCEL
    ? normalizeDurableObjectPath(uploadPath, userId)
    : normalizeLocalObjectPath(uploadPath);
}

export async function handleUpload(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const type = req.file.mimetype?.startsWith('image/') ? 'image' : 'pdf';

  if (process.env.VERCEL) {
    if (!isDurableUploadConfigured()) {
      await cleanupTempFile(req.file.path);
      return res.status(503).json({
        error: 'Upload storage not configured. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_STORAGE_BUCKET.',
      });
    }

    const prefix = getUserUploadPrefix(req.userId);
    if (!prefix) {
      await cleanupTempFile(req.file.path);
      return res.status(401).json({ error: 'Authentication required' });
    }

    const objectPath = `${prefix}${path.basename(req.file.filename)}`;
    try {
      const uploaded = await uploadToDurableStorage({
        localFilePath: req.file.path,
        objectPath,
        mimeType: req.file.mimetype,
      });
      await cleanupTempFile(req.file.path);
      const signedUrl = await createSignedDurableUrl({ objectPath: uploaded.path });
      return res.json({
        url: signedUrl,
        id: path.basename(req.file.filename),
        name: req.file.originalname,
        path: uploaded.path,
        type,
        uploadedAt: new Date().toISOString(),
      });
    } catch (error) {
      await cleanupTempFile(req.file.path);
      console.error('Durable upload failed', error);
      return res.status(502).json({ error: 'Upload failed' });
    }
  }

  const url = '/uploads/' + path.basename(req.file.filename);
  res.json({
    url,
    id: req.file.filename,
    name: req.file.originalname,
    path: normalizeUploadPath(url),
    type,
    uploadedAt: new Date().toISOString(),
  });
}

export async function handleSignedUploadUrl(req, res) {
  const objectPath = normalizeObjectPathForRequest(req.query.path, req.userId);
  if (!objectPath) {
    return res.status(400).json({ error: 'Invalid upload path' });
  }

  if (process.env.VERCEL) {
    if (!isDurableUploadConfigured()) {
      return res.status(503).json({
        error: 'Upload storage not configured. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_STORAGE_BUCKET.',
      });
    }

    try {
      const url = await createSignedDurableUrl({ objectPath });
      return res.json({ url, expiresInSeconds: 3600 });
    } catch (error) {
      console.error('Failed to sign durable upload URL', error);
      return res.status(502).json({ error: 'Failed to create document link' });
    }
  }

  return res.json({ url: `/uploads/${path.basename(objectPath)}`, expiresInSeconds: 3600 });
}

export async function handleDeleteUpload(req, res) {
  const objectPath = normalizeObjectPathForRequest(req.query.path || req.body?.path, req.userId);
  if (!objectPath) {
    return res.status(400).json({ error: 'Invalid upload path' });
  }

  if (process.env.VERCEL) {
    if (!isDurableUploadConfigured()) {
      return res.status(503).json({
        error: 'Upload storage not configured. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_STORAGE_BUCKET.',
      });
    }

    try {
      await deleteFromDurableStorage({ objectPath });
      return res.json({ ok: true });
    } catch (error) {
      console.error('Failed to delete durable upload', error);
      return res.status(502).json({ error: 'Failed to delete document' });
    }
  }

  await cleanupTempFile(path.join(UPLOAD_DIR, path.basename(objectPath)));
  return res.json({ ok: true });
}
