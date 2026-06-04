import fs from 'fs/promises';

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const MAX_RETRIES = 3;
const BASE_DELAY_MS = 200;
const REQUEST_TIMEOUT_MS = Number(process.env.DURABLE_UPLOAD_TIMEOUT_MS || 30000);

interface SupabaseStorageConfig {
  url?: string;
  serviceRoleKey?: string;
  bucket?: string;
}

export interface UploadToDurableStorageInput {
  localFilePath: string;
  objectPath: string;
  mimeType?: string | null;
}

export interface DurableUploadResult {
  path: string;
}

export interface DurableObjectPathInput {
  objectPath: string;
}

export interface CreateSignedDurableUrlInput extends DurableObjectPathInput {
  expiresInSeconds?: number;
}

type SupabaseSignedUrlResponse = {
  signedURL?: string;
  signedUrl?: string;
  url?: string;
};

class DurableUploadError extends Error {
  nonRetryable?: boolean;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getSupabaseConfig(): SupabaseStorageConfig {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET;
  return { url, serviceRoleKey, bucket };
}

function getNormalizedBaseUrl(url: string | undefined) {
  return String(url || '').replace(/\/+$/, '');
}

function encodeObjectPath(objectPath: string) {
  return String(objectPath || '')
    .replace(/^\/+/, '')
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/');
}

function getStorageHeaders(serviceRoleKey: string, extraHeaders: Record<string, string> = {}) {
  return {
    Authorization: `Bearer ${serviceRoleKey}`,
    apikey: serviceRoleKey,
    ...extraHeaders,
  };
}

function toAbsoluteStorageUrl(normalizedBase: string, signedUrl: string) {
  if (/^https?:\/\//i.test(signedUrl)) {
    return signedUrl;
  }
  if (signedUrl.startsWith('/storage/v1/')) {
    return `${normalizedBase}${signedUrl}`;
  }
  if (signedUrl.startsWith('/object/')) {
    return `${normalizedBase}/storage/v1${signedUrl}`;
  }
  return `${normalizedBase}/storage/v1/${signedUrl.replace(/^\/+/, '')}`;
}

async function fetchWithTimeout(url: string, init: RequestInit) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

export function isDurableUploadConfigured() {
  const { url, serviceRoleKey, bucket } = getSupabaseConfig();
  return Boolean(url && serviceRoleKey && bucket);
}

export async function uploadToDurableStorage({
  localFilePath,
  objectPath,
  mimeType,
}: UploadToDurableStorageInput): Promise<DurableUploadResult> {
  const { url, serviceRoleKey, bucket } = getSupabaseConfig();
  if (!url || !serviceRoleKey || !bucket) {
    throw new Error('Durable upload is not configured');
  }

  const fileBuffer = await fs.readFile(localFilePath);
  const normalizedBase = getNormalizedBaseUrl(url);
  const uploadUrl = `${normalizedBase}/storage/v1/object/${bucket}/${encodeObjectPath(objectPath)}`;

  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      let response: Response;
      try {
        response = await fetch(uploadUrl, {
          method: 'POST',
          headers: getStorageHeaders(serviceRoleKey, {
            'Content-Type': mimeType || 'application/octet-stream',
            'x-upsert': 'true',
          }),
          body: fileBuffer,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      if (response.ok) {
        return { path: objectPath };
      }

      const bodyText = await response.text();
      const err = new DurableUploadError(`Durable upload failed (${response.status}): ${bodyText}`);
      if (!RETRYABLE_STATUS.has(response.status)) {
        err.nonRetryable = true;
        throw err;
      }
      lastError = err;
    } catch (error) {
      if (error instanceof DurableUploadError && error.nonRetryable) {
        throw error;
      }
      lastError = error instanceof Error ? error : new Error('Unknown durable upload error');
    }

    if (attempt < MAX_RETRIES) {
      await sleep(BASE_DELAY_MS * 2 ** (attempt - 1));
    }
  }

  throw lastError || new Error('Durable upload failed after retries');
}

export async function createSignedDurableUrl({
  objectPath,
  expiresInSeconds = 3600,
}: CreateSignedDurableUrlInput) {
  const { url, serviceRoleKey, bucket } = getSupabaseConfig();
  if (!url || !serviceRoleKey || !bucket) {
    throw new Error('Durable upload is not configured');
  }

  const normalizedBase = getNormalizedBaseUrl(url);
  const signUrl = `${normalizedBase}/storage/v1/object/sign/${bucket}/${encodeObjectPath(objectPath)}`;

  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const response = await fetchWithTimeout(signUrl, {
        method: 'POST',
        headers: getStorageHeaders(serviceRoleKey, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ expiresIn: expiresInSeconds }),
      });

      const body = (await response.json().catch(() => ({}))) as SupabaseSignedUrlResponse;
      if (response.ok) {
        const signedUrl = body.signedURL || body.signedUrl || body.url;
        if (!signedUrl) {
          throw new Error('Supabase did not return a signed URL');
        }
        return toAbsoluteStorageUrl(normalizedBase, signedUrl);
      }

      const err = new DurableUploadError(`Failed to sign durable upload (${response.status}): ${JSON.stringify(body)}`);
      if (!RETRYABLE_STATUS.has(response.status)) {
        err.nonRetryable = true;
        throw err;
      }
      lastError = err;
    } catch (error) {
      if (error instanceof DurableUploadError && error.nonRetryable) {
        throw error;
      }
      lastError = error instanceof Error ? error : new Error('Unknown durable sign error');
    }

    if (attempt < MAX_RETRIES) {
      await sleep(BASE_DELAY_MS * 2 ** (attempt - 1));
    }
  }

  throw lastError || new Error('Failed to sign durable upload after retries');
}

export async function deleteFromDurableStorage({ objectPath }: DurableObjectPathInput) {
  const { url, serviceRoleKey, bucket } = getSupabaseConfig();
  if (!url || !serviceRoleKey || !bucket) {
    throw new Error('Durable upload is not configured');
  }

  const normalizedBase = getNormalizedBaseUrl(url);
  const deleteUrl = `${normalizedBase}/storage/v1/object/${bucket}`;
  const body = JSON.stringify({ prefixes: [String(objectPath || '').replace(/^\/+/, '')] });

  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const response = await fetchWithTimeout(deleteUrl, {
        method: 'DELETE',
        headers: getStorageHeaders(serviceRoleKey, { 'Content-Type': 'application/json' }),
        body,
      });

      if (response.ok || response.status === 404) {
        return;
      }

      const bodyText = await response.text().catch(() => '');
      const err = new DurableUploadError(`Failed to delete durable upload (${response.status}): ${bodyText}`);
      if (!RETRYABLE_STATUS.has(response.status)) {
        err.nonRetryable = true;
        throw err;
      }
      lastError = err;
    } catch (error) {
      if (error instanceof DurableUploadError && error.nonRetryable) {
        throw error;
      }
      lastError = error instanceof Error ? error : new Error('Unknown durable delete error');
    }

    if (attempt < MAX_RETRIES) {
      await sleep(BASE_DELAY_MS * 2 ** (attempt - 1));
    }
  }

  throw lastError || new Error('Failed to delete durable upload after retries');
}
