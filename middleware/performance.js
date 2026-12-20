import zlib from 'zlib';
import { TokenBucketLimiter } from '../utils/dsaCache.js';

const readLimiter = new TokenBucketLimiter({
  maxTokens: 250,
  refillPerSec: 80,
  maxClients: 25_000,
});

const writeLimiter = new TokenBucketLimiter({
  maxTokens: 60,
  refillPerSec: 15,
  maxClients: 25_000,
});

const getClientIp = (req) => {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
};

/**
 * O(1) Token-Bucket Rate Limiter middleware.
 */
export const rateLimitMiddleware = (req, res, next) => {
  if (req.path === '/api/events') return next();
  const ip = getClientIp(req);
  const isRead = req.method === 'GET' || req.method === 'HEAD';
  const limiter = isRead ? readLimiter : writeLimiter;

  if (!limiter.allow(ip)) {
    return res.status(429).json({
      success: false,
      message: 'Too many requests. Please try again in a moment.',
    });
  }
  next();
};

// Fast FNV-1a 32-bit hash for lightweight ETag generation
const fnv1aHash = (str) => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
};

/**
 * Zero-dependency Gzip compression + ETag 304 support for JSON APIs.
 */
export const compressJsonMiddleware = (req, res, next) => {
  if (req.path === '/api/events') return next();
  const origJson = res.json.bind(res);

  res.json = (body) => {
    try {
      const payload = JSON.stringify(body);
      if (req.method === 'GET' && payload.length > 512) {
        const etag = `W/"${payload.length}-${fnv1aHash(payload)}"`;
        res.setHeader('ETag', etag);
        if (req.headers['if-none-match'] === etag) {
          return res.status(304).end();
        }
      }

      const acceptEncoding = String(req.headers['accept-encoding'] || '');
      if (payload.length > 1024 && acceptEncoding.includes('gzip')) {
        const compressed = zlib.gzipSync(payload, { level: zlib.constants.Z_BEST_SPEED });
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Vary', 'Accept-Encoding');
        return res.send(compressed);
      }
    } catch {
      // Fall back to default JSON response on compression failure
    }
    return origJson(body);
  };

  next();
};
