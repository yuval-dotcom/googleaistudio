import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createSignedDurableUrl,
  deleteFromDurableStorage,
  isDurableUploadConfigured,
} from '../../../server/services/durableUploadService.js';

const ENV_KEYS = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_STORAGE_BUCKET'];
const originalEnv = {};

describe('durableUploadService', () => {
  beforeEach(() => {
    for (const key of ENV_KEYS) originalEnv[key] = process.env[key];
    process.env.SUPABASE_URL = 'https://project-ref.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';
    process.env.SUPABASE_STORAGE_BUCKET = 'property-documents';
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

  it('detects configured Supabase storage', () => {
    expect(isDurableUploadConfigured()).toBe(true);
  });

  it('creates absolute signed URLs for private bucket objects', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        signedURL: '/object/sign/property-documents/uploads/contract.pdf?token=abc',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const url = await createSignedDurableUrl({ objectPath: 'uploads/contract.pdf' });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://project-ref.supabase.co/storage/v1/object/sign/property-documents/uploads/contract.pdf',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ expiresIn: 3600 }),
      })
    );
    expect(url).toBe(
      'https://project-ref.supabase.co/storage/v1/object/sign/property-documents/uploads/contract.pdf?token=abc'
    );
  });

  it('deletes private bucket objects by prefix', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    await deleteFromDurableStorage({ objectPath: 'uploads/contract.pdf' });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://project-ref.supabase.co/storage/v1/object/property-documents',
      expect.objectContaining({
        method: 'DELETE',
        body: JSON.stringify({ prefixes: ['uploads/contract.pdf'] }),
      })
    );
  });
});
