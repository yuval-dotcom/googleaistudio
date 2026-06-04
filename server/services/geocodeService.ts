type GeocodePoint = {
  lat: number;
  lon: number;
};

type GeocodeCacheEntry =
  | ({ kind: 'positive' } & GeocodePoint & { expiresAt: number })
  | { kind: 'negative'; expiresAt: number };

type CachedResult = {
  hit: boolean;
  value: GeocodePoint | null;
};

type NominatimResult = {
  lat?: unknown;
  lon?: unknown;
};

export class GeocodeTimeoutError extends Error {
  code = 'GEOCODE_TIMEOUT';

  constructor() {
    super('Geocode request timed out');
  }
}

const geocodeCache = new Map<string, GeocodeCacheEntry>();
const inflight = new Map<string, Promise<GeocodePoint | null>>();
const MAX_CACHE_SIZE = 500;
const GEOCODE_TIMEOUT_MS = 5000;
const POSITIVE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const NEGATIVE_CACHE_TTL_MS = 5 * 60 * 1000;

function normalizeQuery(raw: unknown) {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function cacheSet(key: string, value: GeocodeCacheEntry) {
  if (geocodeCache.has(key)) {
    geocodeCache.delete(key);
  }
  if (geocodeCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = geocodeCache.keys().next().value;
    if (oldestKey) {
      geocodeCache.delete(oldestKey);
    }
  }
  geocodeCache.set(key, value);
}

function cacheSetPositive(key: string, lat: number, lon: number) {
  cacheSet(key, {
    kind: 'positive',
    lat,
    lon,
    expiresAt: Date.now() + POSITIVE_CACHE_TTL_MS,
  });
}

function cacheSetNegative(key: string) {
  cacheSet(key, {
    kind: 'negative',
    expiresAt: Date.now() + NEGATIVE_CACHE_TTL_MS,
  });
}

function getCachedResult(key: string): CachedResult {
  const entry = geocodeCache.get(key);
  if (!entry) {
    return { hit: false, value: null };
  }

  if (entry.expiresAt <= Date.now()) {
    geocodeCache.delete(key);
    return { hit: false, value: null };
  }

  geocodeCache.delete(key);
  geocodeCache.set(key, entry);

  if (entry.kind === 'negative') {
    return { hit: true, value: null };
  }

  return { hit: true, value: { lat: entry.lat, lon: entry.lon } };
}

export async function geocodeQuery(rawQuery: unknown): Promise<GeocodePoint | null> {
  const query = normalizeQuery(rawQuery);
  if (!query) {
    return null;
  }

  const cached = getCachedResult(query);
  if (cached.hit) {
    return cached.value;
  }

  const existing = inflight.get(query);
  if (existing) {
    return existing;
  }

  const request = (async () => {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GEOCODE_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'RE-Investor-Pro/1.0',
        },
        signal: controller.signal,
      });
    } catch (error) {
      if ((error instanceof Error && error.name === 'AbortError') || controller.signal.aborted) {
        throw new GeocodeTimeoutError();
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      cacheSetNegative(query);
      return null;
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      cacheSetNegative(query);
      return null;
    }

    if (!Array.isArray(data) || data.length === 0) {
      cacheSetNegative(query);
      return null;
    }

    const first = data[0] as NominatimResult;
    const lat = Number(first.lat);
    const lon = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      cacheSetNegative(query);
      return null;
    }

    const hit = { lat, lon };
    cacheSetPositive(query, lat, lon);
    return hit;
  })()
    .catch((error) => {
      if (error instanceof GeocodeTimeoutError) {
        throw error;
      }
      console.error('Geocode request encountered unexpected error', {
        query,
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      cacheSetNegative(query);
      return null;
    })
    .finally(() => {
      inflight.delete(query);
    });

  inflight.set(query, request);
  return request;
}
