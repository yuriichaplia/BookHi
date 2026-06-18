import axios from 'axios';

const coverClient = axios.create({
  baseURL: 'https://covers.openlibrary.org',
  timeout: 10_000,
  responseType: 'arraybuffer',
  validateStatus: (status) => status >= 200 && status < 500,
  headers: {
    'User-Agent': 'BookHi/2.1 (personal reading journal; cover display)',
    Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
  },
});

const allowedKeys = new Set(['id', 'isbn', 'olid']);
const allowedSizes = new Set(['S', 'M', 'L']);
const coverCache = new Map();
const successTtl = 24 * 60 * 60 * 1000;
const missingTtl = 10 * 60 * 1000;
const maxCacheEntries = 200;

function cacheKey({ key, value, size }) {
  return `${key}:${value}:${size}`;
}

function readCache(key) {
  const cached = coverCache.get(key);
  if (!cached) return undefined;
  if (cached.expiresAt < Date.now()) {
    coverCache.delete(key);
    return undefined;
  }
  coverCache.delete(key);
  coverCache.set(key, cached);
  return cached.value;
}

function writeCache(key, value, ttl) {
  if (coverCache.size >= maxCacheEntries) {
    coverCache.delete(coverCache.keys().next().value);
  }
  coverCache.set(key, { value, expiresAt: Date.now() + ttl });
}

export function normaliseCoverRequest(key, value, size = 'M') {
  const normalizedKey = String(key || '').toLowerCase();
  const normalizedValue = String(value || '').trim();
  const normalizedSize = String(size || 'M').toUpperCase();

  if (!allowedKeys.has(normalizedKey)) return null;
  if (!allowedSizes.has(normalizedSize)) return null;
  if (!/^[A-Za-z0-9._-]{1,80}$/.test(normalizedValue)) return null;

  return { key: normalizedKey, value: normalizedValue, size: normalizedSize };
}

export async function fetchOpenLibraryCover({ key, value, size }) {
  const keyForCache = cacheKey({ key, value, size });
  const cached = readCache(keyForCache);
  if (cached !== undefined) return cached;

  const response = await coverClient.get(`/b/${key}/${encodeURIComponent(value)}-${size}.jpg`, {
    params: { default: 'false' },
  });

  if (response.status !== 200) {
    writeCache(keyForCache, null, missingTtl);
    return null;
  }

  const contentType = String(response.headers['content-type'] || '');
  if (!contentType.startsWith('image/')) {
    writeCache(keyForCache, null, missingTtl);
    return null;
  }

  const image = {
    body: Buffer.from(response.data),
    contentType,
    etag: response.headers.etag,
    lastModified: response.headers['last-modified'],
  };
  writeCache(keyForCache, image, successTtl);
  return image;
}
