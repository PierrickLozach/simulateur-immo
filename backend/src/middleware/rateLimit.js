/**
 * Rate limiting middleware using Redis when available.
 * Falls back to in-memory counters if Redis is unavailable.
 */
const { getRedisClient } = require('../utils/cache');
const { buildDefaultSecurityHeaders } = require('../utils/response');
const { logSecurityEvent } = require('../utils/securityLogger');

const rateLimitStore = {};

const WINDOW_MS = parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 900000; // 15 minutes
const MAX_REQUESTS = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) || 100;
const RATE_LIMIT_PREFIX = process.env.RATE_LIMIT_PREFIX || 'rate_limit';

function buildRateLimitResponse(maxRequests, resetAt, now) {
  // Expose standard headers so frontend/clients can show retry timing.
  const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
  const headers = buildDefaultSecurityHeaders({}, {
    'Content-Type': 'application/json',
    'Retry-After': retryAfterSeconds,
    'X-RateLimit-Limit': maxRequests,
    'X-RateLimit-Remaining': 0,
    'X-RateLimit-Reset': Math.ceil(resetAt / 1000),
  });

  return {
    statusCode: 429,
    headers,
    body: JSON.stringify({
      success: false,
      error: { message: 'Too many requests. Please try again later.' },
    }),
  };
}

function checkRateLimitLocal(identifier, windowMs, maxRequests, now) {
  // Bucket by fixed time windows for predictable limits and cheap storage.
  const windowKey = `${identifier}_${Math.floor(now / windowMs)}`;

  if (!rateLimitStore[windowKey]) {
    rateLimitStore[windowKey] = { count: 0, resetAt: now + windowMs };
  }

  rateLimitStore[windowKey].count += 1;

  // Cleanup old entries periodically
  if (Math.random() < 0.01) {
    const keys = Object.keys(rateLimitStore);
    for (const key of keys) {
      if (rateLimitStore[key].resetAt < now) {
        delete rateLimitStore[key];
      }
    }
  }

  if (rateLimitStore[windowKey].count > maxRequests) {
    logSecurityEvent('RATE_LIMIT_EXCEEDED', {
      identifier,
      windowMs,
      maxRequests,
      count: rateLimitStore[windowKey].count,
    });
    return buildRateLimitResponse(maxRequests, rateLimitStore[windowKey].resetAt, now);
  }

  return null;
}

/**
 * Redis-backed rate limiter with in-memory fallback.
 * Returns null if within limits, or an error response object if rate limited.
 */
async function checkRateLimit(identifier, windowMs = WINDOW_MS, maxRequests = MAX_REQUESTS) {
  const now = Date.now();

  try {
    const redisClient = await getRedisClient();
    if (redisClient) {
      // Redis key schema: namespace + identifier + window bucket.
      const windowBucket = Math.floor(now / windowMs);
      const redisKey = `${RATE_LIMIT_PREFIX}:${identifier}:${windowBucket}`;

      const count = await redisClient.incr(redisKey);

      if (count === 1) {
        await redisClient.pExpire(redisKey, windowMs);
      }

      let ttlMs = await redisClient.pTTL(redisKey);
      if (!Number.isFinite(ttlMs) || ttlMs < 0) {
        await redisClient.pExpire(redisKey, windowMs);
        ttlMs = windowMs;
      }

      const resetAt = now + ttlMs;
      if (count > maxRequests) {
        logSecurityEvent('RATE_LIMIT_EXCEEDED', {
          identifier,
          windowMs,
          maxRequests,
          count,
          source: 'redis',
        });
        return buildRateLimitResponse(maxRequests, resetAt, now);
      }

      return null;
    }
  } catch (error) {
    // Fail open to local memory instead of failing requests when Redis is down.
    // eslint-disable-next-line no-console
    console.error('Redis rate limit check failed, using local fallback:', error.message);
  }

  return checkRateLimitLocal(identifier, windowMs, maxRequests, now);
}

/**
 * Gets the IP address from the event for rate limiting.
 */
function getClientIp(event) {
  return (
    event.requestContext?.http?.sourceIp ||
    event.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
    'unknown'
  );
}

module.exports = { checkRateLimit, getClientIp };
