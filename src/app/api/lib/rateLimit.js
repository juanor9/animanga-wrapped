import crypto from 'crypto';
import RateLimit from '../models/RateLimit';

/**
 * Count one request against a fixed time window shared by every server instance.
 * Returns true once the key has gone over its limit. Needs an open database connection.
 */
export default async function isRateLimited(key, limit, windowMs) {
  const windowStart = Math.floor(Date.now() / windowMs) * windowMs;
  // Hashed so that addresses and IPs are not stored
  const hash = crypto.createHash('sha256').update(`${key}:${windowStart}`).digest('hex');

  const entry = await RateLimit.findOneAndUpdate(
    { key: hash },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(windowStart + windowMs) } },
    { upsert: true, returnDocument: 'after' }
  );

  return entry.count > limit;
}

/**
 * Client address as reported by the hosting proxy (Vercel sets this header itself)
 */
export function getClientIp(request) {
  return request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
}
