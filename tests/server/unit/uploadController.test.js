import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../server/services/adminLogService.js', () => ({
  createAuditLog: vi.fn(),
  createSystemLog: vi.fn(),
}));

import {
  getUploadMiddleware,
  handleDeleteUpload,
  handleSignedUploadUrl,
  handleUpload,
} from '../../../server/controllers/uploadController.js';

const ENV_KEYS = ['VERCEL', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_STORAGE_BUCKET'];
const originalEnv = {};

function setDurableEnv() {
  process.env.VERCEL = '1';
  process.env.SUPABASE_URL = 'https://project-ref.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';
  process.env.SUPABASE_STORAGE_BUCKET = 'property-documents';
}

describe('uploadController', () => {
  beforeEach(() => {
    for (const key of ENV_KEYS) originalEnv[key] = process.env[key];
    for (const key of ENV_KEYS) delete process.env[key];
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    for (const key of ENV_KEYS) {
      if (originalEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = originalEnv[key];
      }
    }
  });

  describe('getUploadMiddleware', () => {
    it('configures multer with expected limits and single file field', () => {
      const single = vi.fn().mockReturnValue('mw');
      const multer = vi.fn().mockReturnValue({ single });
      multer.diskStorage = vi.fn((cfg) => cfg);

      const out = getUploadMiddleware(multer);

      expect(out).toBe('mw');
      expect(multer.diskStorage).toHaveBeenCalledOnce();
      expect(multer).toHaveBeenCalledWith(
        expect.objectContaining({
          limits: { fileSize: 10 * 1024 * 1024 },
        })
      );
      expect(single).toHaveBeenCalledWith('file');
    });

    it('allows only pdf and image extensions in fileFilter', () => {
      const single = vi.fn().mockReturnValue('mw');
      const multer = vi.fn().mockReturnValue({ single });
      multer.diskStorage = vi.fn((cfg) => cfg);

      getUploadMiddleware(multer);
      const cfg = multer.mock.calls[0][0];
      const allowCb = vi.fn();
      const rejectCb = vi.fn();

      cfg.fileFilter({}, { originalname: 'test.PDF' }, allowCb);
      cfg.fileFilter({}, { originalname: 'photo.jpeg' }, allowCb);
      cfg.fileFilter({}, { originalname: 'script.exe' }, rejectCb);

      expect(allowCb).toHaveBeenCalledWith(null, true);
      expect(rejectCb).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('handleUpload', () => {
    it('returns 400 when file is missing', async () => {
      const req = {};
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await handleUpload(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'No file uploaded' });
    });

    it('returns image response payload for uploaded image', async () => {
      const req = {
        file: {
          filename: 'abc-123.png',
          originalname: 'my-picture.png',
          mimetype: 'image/png',
        },
      };
      const res = { json: vi.fn() };

      await handleUpload(req, res);
      const payload = res.json.mock.calls[0][0];

      expect(payload.id).toBe('abc-123.png');
      expect(payload.url).toBe('/uploads/abc-123.png');
      expect(payload.path).toBe('/uploads/abc-123.png');
      expect(payload.name).toBe('my-picture.png');
      expect(payload.type).toBe('image');
      expect(typeof payload.uploadedAt).toBe('string');
    });

    it('returns pdf type for non-image mimetype', async () => {
      const req = {
        file: {
          filename: '../unsafe.pdf',
          originalname: 'contract.pdf',
          mimetype: 'application/pdf',
        },
      };
      const res = { json: vi.fn() };

      await handleUpload(req, res);
      const payload = res.json.mock.calls[0][0];

      expect(payload.url).toBe('/uploads/unsafe.pdf');
      expect(payload.type).toBe('pdf');
    });

    it('stores durable uploads under the authenticated user prefix', async () => {
      setDurableEnv();
      const tempFile = path.join(os.tmpdir(), `contract-${Date.now()}.pdf`);
      await fs.writeFile(tempFile, '%PDF-1.4\n');
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce({ ok: true })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            signedURL: '/object/sign/property-documents/uploads/user-1/uploaded.pdf?token=abc',
          }),
        });
      vi.stubGlobal('fetch', fetchMock);
      const req = {
        userId: 'user-1',
        file: {
          path: tempFile,
          filename: '../uploaded.pdf',
          originalname: 'lease.pdf',
          mimetype: 'application/pdf',
        },
      };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await handleUpload(req, res);

      expect(res.status).not.toHaveBeenCalled();
      expect(fetchMock).toHaveBeenNthCalledWith(
        1,
        'https://project-ref.supabase.co/storage/v1/object/property-documents/uploads/user-1/uploaded.pdf',
        expect.objectContaining({ method: 'POST' })
      );
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        'https://project-ref.supabase.co/storage/v1/object/sign/property-documents/uploads/user-1/uploaded.pdf',
        expect.objectContaining({ method: 'POST' })
      );
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'uploaded.pdf',
          name: 'lease.pdf',
          path: 'uploads/user-1/uploaded.pdf',
          type: 'pdf',
        })
      );
    });

    it('rejects durable upload when authenticated user id is missing', async () => {
      setDurableEnv();
      const tempFile = path.join(os.tmpdir(), `contract-${Date.now()}.pdf`);
      await fs.writeFile(tempFile, '%PDF-1.4\n');
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);
      const req = {
        file: {
          path: tempFile,
          filename: 'contract.pdf',
          originalname: 'contract.pdf',
          mimetype: 'application/pdf',
        },
      };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await handleUpload(req, res);

      expect(fetchMock).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Authentication required' });
    });

    it('rejects uploads when content does not match the file extension', async () => {
      const tempFile = path.join(os.tmpdir(), `fake-${Date.now()}.pdf`);
      await fs.writeFile(tempFile, 'not a pdf');
      const req = {
        userId: 'user-1',
        file: {
          path: tempFile,
          filename: 'fake.pdf',
          originalname: 'fake.pdf',
          mimetype: 'application/pdf',
        },
      };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await handleUpload(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Uploaded file content does not match its extension',
      });
      await expect(fs.access(tempFile)).rejects.toThrow();
    });

    it('returns local signed URL for stored upload paths', async () => {
      const req = { query: { path: 'uploads/contract.pdf' } };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await handleSignedUploadUrl(req, res);

      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith({
        url: '/uploads/contract.pdf',
        expiresInSeconds: 3600,
      });
    });

    it('rejects missing signed URL paths', async () => {
      const req = { query: {} };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await handleSignedUploadUrl(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Invalid upload path' });
    });

    it('creates durable signed URLs only for documents owned by the current user', async () => {
      setDurableEnv();
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          signedURL: '/object/sign/property-documents/uploads/user-1/contract.pdf?token=abc',
        }),
      });
      vi.stubGlobal('fetch', fetchMock);
      const req = { userId: 'user-1', query: { path: 'uploads/user-1/contract.pdf' } };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await handleSignedUploadUrl(req, res);

      expect(res.status).not.toHaveBeenCalled();
      expect(fetchMock).toHaveBeenCalledWith(
        'https://project-ref.supabase.co/storage/v1/object/sign/property-documents/uploads/user-1/contract.pdf',
        expect.objectContaining({ method: 'POST' })
      );
      expect(res.json).toHaveBeenCalledWith({
        url: 'https://project-ref.supabase.co/storage/v1/object/sign/property-documents/uploads/user-1/contract.pdf?token=abc',
        expiresInSeconds: 3600,
      });
    });

    it('rejects durable signed URL requests for another user document', async () => {
      setDurableEnv();
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);
      const req = { userId: 'user-1', query: { path: 'uploads/user-2/contract.pdf' } };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await handleSignedUploadUrl(req, res);

      expect(fetchMock).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Invalid upload path' });
    });

    it('deletes a local upload path', async () => {
      const req = { query: { path: 'uploads/old.pdf' }, body: {} };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await handleDeleteUpload(req, res);

      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith({ ok: true });
    });

    it('deletes durable documents only for the current user', async () => {
      setDurableEnv();
      const fetchMock = vi.fn().mockResolvedValue({ ok: true });
      vi.stubGlobal('fetch', fetchMock);
      const req = { userId: 'user-1', query: { path: 'uploads/user-1/old.pdf' }, body: {} };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await handleDeleteUpload(req, res);

      expect(res.status).not.toHaveBeenCalled();
      expect(fetchMock).toHaveBeenCalledWith(
        'https://project-ref.supabase.co/storage/v1/object/property-documents',
        expect.objectContaining({
          method: 'DELETE',
          body: JSON.stringify({ prefixes: ['uploads/user-1/old.pdf'] }),
        })
      );
      expect(res.json).toHaveBeenCalledWith({ ok: true });
    });

    it('rejects durable deletes for another user document', async () => {
      setDurableEnv();
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);
      const req = { userId: 'user-1', query: { path: 'uploads/user-2/old.pdf' }, body: {} };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await handleDeleteUpload(req, res);

      expect(fetchMock).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Invalid upload path' });
    });
  });
});
