import path from 'path';
import fs from 'fs';
import fsPromises from 'fs/promises';
import { randomUUID } from 'crypto';
import type { Request, Response } from 'express';
import { getUploadsDir } from '../config/uploads.js';
import {
  createSignedDurableUrl,
  deleteFromDurableStorage,
  isDurableUploadConfigured,
  uploadToDurableStorage,
} from '../services/durableUploadService.js';
import { createAuditLog, createSystemLog } from '../services/adminLogService.js';

type MulterModule = typeof import('multer');

interface AuthRequest extends Request {
  userId?: string;
}

const UPLOAD_DIR = getUploadsDir();
const MAX_SIZE = 10 * 1024 * 1024;
const ALLOWED_EXT = ['.pdf', '.png', '.jpg', '.jpeg'];
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg']);
const SIGNATURE_BYTES = 12;

function ensureUploadsDir() {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

export function getUploadMiddleware(multer: MulterModule) {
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
      if (ALLOWED_EXT.includes(ext)) {
        cb(null, true);
        return;
      }
      cb(new Error('Only PDF and images allowed'));
    },
  }).single('file');
}

async function cleanupTempFile(filePath?: string | null) {
  if (!filePath) {
    return;
  }
  try {
    await fsPromises.unlink(filePath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT') {
      return;
    }
    console.warn('Failed to clean up temp upload file', { filePath, error });
  }
}

function normalizeUploadPath(uploadPath: string) {
  return `/${String(uploadPath || '').replace(/^\/+/, '')}`;
}

function normalizeLocalObjectPath(uploadPath: unknown) {
  const raw = String(uploadPath || '').replace(/^\/+/, '');
  if (!raw) {
    return null;
  }
  const filename = path.basename(raw);
  if (!filename || filename.startsWith('.') || filename.includes('..')) {
    return null;
  }
  return `uploads/${filename}`;
}

function getUserUploadPrefix(userId: unknown) {
  const cleanUserId = String(userId || '').trim();
  if (!cleanUserId || cleanUserId.includes('/') || cleanUserId.includes('..')) {
    return null;
  }
  return `uploads/${cleanUserId}/`;
}

function extractObjectPath(uploadPath: unknown) {
  const input = String(uploadPath || '').trim();
  if (!input) {
    return null;
  }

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

function normalizeDurableObjectPath(uploadPath: unknown, userId: unknown) {
  const prefix = getUserUploadPrefix(userId);
  if (!prefix) {
    return null;
  }

  const raw = extractObjectPath(uploadPath);
  if (!raw) {
    return null;
  }

  const normalized = path.posix.normalize(raw).replace(/^\/+/, '');
  if (normalized.startsWith('..') || !normalized.startsWith(prefix)) {
    return null;
  }

  const filename = path.posix.basename(normalized);
  if (!filename || filename.startsWith('.') || filename.includes('..')) {
    return null;
  }

  const expectedPath = `${prefix}${filename}`;
  return normalized === expectedPath ? expectedPath : null;
}

function normalizeObjectPathForRequest(uploadPath: unknown, userId: unknown) {
  return process.env.VERCEL
    ? normalizeDurableObjectPath(uploadPath, userId)
    : normalizeLocalObjectPath(uploadPath);
}

function getUploadType(fileName: string) {
  return IMAGE_EXT.has(path.extname(fileName).toLowerCase()) ? 'image' : 'pdf';
}

function hasAllowedSignature(ext: string, header: Buffer) {
  if (ext === '.pdf') {
    return header.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === '.png') {
    return header.length >= 8
      && header[0] === 0x89
      && header[1] === 0x50
      && header[2] === 0x4e
      && header[3] === 0x47
      && header[4] === 0x0d
      && header[5] === 0x0a
      && header[6] === 0x1a
      && header[7] === 0x0a;
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return header.length >= 3
      && header[0] === 0xff
      && header[1] === 0xd8
      && header[2] === 0xff;
  }
  return false;
}

async function isUploadContentAllowed(file: Express.Multer.File) {
  const ext = path.extname(file.originalname || file.filename).toLowerCase();
  if (!ALLOWED_EXT.includes(ext)) return false;
  if (!file.path) return true;

  try {
    const handle = await fsPromises.open(file.path, 'r');
    try {
      const header = Buffer.alloc(SIGNATURE_BYTES);
      const { bytesRead } = await handle.read(header, 0, SIGNATURE_BYTES, 0);
      return hasAllowedSignature(ext, header.subarray(0, bytesRead));
    } finally {
      await handle.close();
    }
  } catch (_error) {
    return false;
  }
}

function logUploadSystemError(userId: string | undefined, message: string, operation: string, statusCode: number) {
  void createSystemLog({
    userId,
    source: 'upload',
    statusCode,
    message,
    metadata: { operation },
  });
}

export async function handleUpload(req: AuthRequest, res: Response) {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }

  const type = getUploadType(req.file.originalname || req.file.filename);
  const contentAllowed = await isUploadContentAllowed(req.file);
  if (!contentAllowed) {
    await cleanupTempFile(req.file.path);
    logUploadSystemError(req.userId, 'Rejected upload with invalid file signature', 'validate', 400);
    res.status(400).json({ error: 'Uploaded file content does not match its extension' });
    return;
  }

  if (process.env.VERCEL) {
    if (!isDurableUploadConfigured()) {
      await cleanupTempFile(req.file.path);
      logUploadSystemError(req.userId, 'Upload storage is not configured', 'upload', 503);
      res.status(503).json({
        error: 'Upload storage not configured. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_STORAGE_BUCKET.',
      });
      return;
    }

    const prefix = getUserUploadPrefix(req.userId);
    if (!prefix) {
      await cleanupTempFile(req.file.path);
      res.status(401).json({ error: 'Authentication required' });
      return;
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
      void createAuditLog({
        actorUserId: req.userId,
        targetUserId: req.userId,
        action: 'upload_document',
        entityType: 'document',
        entityId: path.basename(req.file.filename),
        message: 'Document uploaded',
        metadata: { type, storage: 'durable' },
      });
      res.json({
        url: signedUrl,
        id: path.basename(req.file.filename),
        name: req.file.originalname,
        path: uploaded.path,
        type,
        uploadedAt: new Date().toISOString(),
      });
      return;
    } catch (error) {
      await cleanupTempFile(req.file.path);
      console.error('Durable upload failed', error);
      logUploadSystemError(req.userId, 'Durable upload failed', 'upload', 502);
      res.status(502).json({ error: 'Upload failed' });
      return;
    }
  }

  const url = `/uploads/${path.basename(req.file.filename)}`;
  void createAuditLog({
    actorUserId: req.userId,
    targetUserId: req.userId,
    action: 'upload_document',
    entityType: 'document',
    entityId: req.file.filename,
    message: 'Document uploaded',
    metadata: { type, storage: 'local' },
  });
  res.json({
    url,
    id: req.file.filename,
    name: req.file.originalname,
    path: normalizeUploadPath(url),
    type,
    uploadedAt: new Date().toISOString(),
  });
}

export async function handleSignedUploadUrl(req: AuthRequest, res: Response) {
  const objectPath = normalizeObjectPathForRequest(req.query.path, req.userId);
  if (!objectPath) {
    res.status(400).json({ error: 'Invalid upload path' });
    return;
  }

  if (process.env.VERCEL) {
    if (!isDurableUploadConfigured()) {
      logUploadSystemError(req.userId, 'Upload storage is not configured', 'sign', 503);
      res.status(503).json({
        error: 'Upload storage not configured. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_STORAGE_BUCKET.',
      });
      return;
    }

    try {
      const url = await createSignedDurableUrl({ objectPath });
      res.json({ url, expiresInSeconds: 3600 });
      return;
    } catch (error) {
      console.error('Failed to sign durable upload URL', error);
      logUploadSystemError(req.userId, 'Failed to create signed document link', 'sign', 502);
      res.status(502).json({ error: 'Failed to create document link' });
      return;
    }
  }

  res.json({ url: `/uploads/${path.basename(objectPath)}`, expiresInSeconds: 3600 });
}

export async function handleDeleteUpload(req: AuthRequest, res: Response) {
  const objectPath = normalizeObjectPathForRequest(req.query.path || req.body?.path, req.userId);
  if (!objectPath) {
    res.status(400).json({ error: 'Invalid upload path' });
    return;
  }

  if (process.env.VERCEL) {
    if (!isDurableUploadConfigured()) {
      logUploadSystemError(req.userId, 'Upload storage is not configured', 'delete', 503);
      res.status(503).json({
        error: 'Upload storage not configured. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_STORAGE_BUCKET.',
      });
      return;
    }

    try {
      await deleteFromDurableStorage({ objectPath });
      void createAuditLog({
        actorUserId: req.userId,
        targetUserId: req.userId,
        action: 'delete_document',
        entityType: 'document',
        entityId: path.basename(objectPath),
        message: 'Document deleted',
        metadata: { storage: 'durable' },
      });
      res.json({ ok: true });
      return;
    } catch (error) {
      console.error('Failed to delete durable upload', error);
      logUploadSystemError(req.userId, 'Failed to delete durable upload', 'delete', 502);
      res.status(502).json({ error: 'Failed to delete document' });
      return;
    }
  }

  await cleanupTempFile(path.join(UPLOAD_DIR, path.basename(objectPath)));
  void createAuditLog({
    actorUserId: req.userId,
    targetUserId: req.userId,
    action: 'delete_document',
    entityType: 'document',
    entityId: path.basename(objectPath),
    message: 'Document deleted',
    metadata: { storage: 'local' },
  });
  res.json({ ok: true });
}
