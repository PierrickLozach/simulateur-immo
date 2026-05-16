const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { getRedisClient } = require('./cache');

const REVOKED_REFRESH_PREFIX = 'auth:revoked-refresh:';
const FALLBACK_TTL_SECONDS = 60 * 60 * 24 * 30;
const localRevoked = new Map();

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

function getRevocationKey(token) {
  return `${REVOKED_REFRESH_PREFIX}${hashToken(token)}`;
}

function readJwtExp(token) {
  try {
    const decoded = jwt.decode(token);
    if (!decoded || typeof decoded !== 'object') return null;
    const exp = Number(decoded.exp);
    return Number.isFinite(exp) ? exp : null;
  } catch (_) {
    return null;
  }
}

function getTtlSeconds(token) {
  const exp = readJwtExp(token);
  if (!exp) return FALLBACK_TTL_SECONDS;
  const now = Math.floor(Date.now() / 1000);
  const ttl = exp - now;
  if (ttl <= 0) return 1;
  return Math.min(Math.max(ttl, 1), FALLBACK_TTL_SECONDS);
}

function getLocalRevocation(key) {
  const expiresAt = localRevoked.get(key);
  if (!expiresAt) return false;
  if (expiresAt <= Date.now()) {
    localRevoked.delete(key);
    return false;
  }
  return true;
}

function setLocalRevocation(key, ttlSeconds) {
  localRevoked.set(key, Date.now() + (Math.max(1, Number(ttlSeconds || 0)) * 1000));
}

async function revokeRefreshToken(token) {
  if (!token || typeof token !== 'string') return;
  const key = getRevocationKey(token);
  const ttlSeconds = getTtlSeconds(token);
  setLocalRevocation(key, ttlSeconds);

  try {
    const redisClient = await getRedisClient();
    if (!redisClient) return;
    await redisClient.set(key, '1', { EX: ttlSeconds });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Failed to persist refresh token revocation:', error.message);
  }
}

async function isRefreshTokenRevoked(token) {
  if (!token || typeof token !== 'string') return false;
  const key = getRevocationKey(token);
  if (getLocalRevocation(key)) return true;

  try {
    const redisClient = await getRedisClient();
    if (!redisClient) return false;
    const result = await redisClient.get(key);
    if (!result) return false;
    setLocalRevocation(key, 60);
    return true;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Failed to read refresh token revocation state:', error.message);
    return false;
  }
}

module.exports = {
  revokeRefreshToken,
  isRefreshTokenRevoked,
};
