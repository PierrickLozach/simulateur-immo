const { createClient } = require('redis');

let redisClient = null;
let redisConnectPromise = null;
let redisDisabledUntil = 0;
const localCache = new Map();
const REDIS_CONNECT_TIMEOUT_MS = Math.max(
  100,
  Number(process.env.REDIS_CONNECT_TIMEOUT_MS || 800)
);
const REDIS_DISABLE_COOLDOWN_MS = Math.max(
  1000,
  Number(process.env.REDIS_DISABLE_COOLDOWN_MS || 15000)
);

function isOfflineRuntime() {
  return String(process.env.IS_OFFLINE || '').toLowerCase() === 'true';
}

function getRedisUrl() {
  const allowRedisInOffline = String(process.env.REDIS_ENABLE_OFFLINE || '').toLowerCase() === 'true';
  if (isOfflineRuntime() && !allowRedisInOffline) {
    return '';
  }
  return String(process.env.REDIS_URL || '').trim();
}

function getLocalCache(key) {
  const entry = localCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    localCache.delete(key);
    return null;
  }
  return entry.value;
}

function setLocalCache(key, value, ttlSeconds) {
  const ttlMs = Math.max(1, Number(ttlSeconds || 0)) * 1000;
  localCache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

function deleteLocalByPrefix(prefix) {
  for (const key of localCache.keys()) {
    if (key.startsWith(prefix)) {
      localCache.delete(key);
    }
  }
}

async function getRedisClient() {
  const redisUrl = getRedisUrl();
  if (!redisUrl) return null;
  if (Date.now() < redisDisabledUntil) return null;

  if (!redisClient) {
    redisClient = createClient({
      url: redisUrl,
      socket: {
        connectTimeout: REDIS_CONNECT_TIMEOUT_MS,
        reconnectStrategy: (attempt) => Math.min(attempt * 100, 1000),
      },
    });

    redisClient.on('error', (error) => {
      // eslint-disable-next-line no-console
      console.error('Redis client error:', error.message);
    });
  }

  if (redisClient.isOpen) return redisClient;

  if (!redisConnectPromise) {
    const connectAttempt = redisClient.connect();
    const timeout = new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Redis connect timeout after ${REDIS_CONNECT_TIMEOUT_MS}ms`));
      }, REDIS_CONNECT_TIMEOUT_MS);
    });

    redisConnectPromise = Promise.race([connectAttempt, timeout])
      .catch((error) => {
        // eslint-disable-next-line no-console
        console.error('Redis connection failed:', error.message);
        redisDisabledUntil = Date.now() + REDIS_DISABLE_COOLDOWN_MS;
        try {
          redisClient.disconnect();
        } catch (_) {
          // ignore disconnect failures
        }
        return null;
      })
      .finally(() => {
        redisConnectPromise = null;
      });
  }

  await redisConnectPromise;
  return redisClient.isOpen ? redisClient : null;
}

async function getJsonCache(key) {
  try {
    const client = await getRedisClient();
    if (client) {
      const value = await client.get(key);
      return value ? JSON.parse(value) : null;
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(`Redis get failed for key "${key}":`, error.message);
  }

  return getLocalCache(key);
}

async function setJsonCache(key, value, ttlSeconds = 60) {
  setLocalCache(key, value, ttlSeconds);

  try {
    const client = await getRedisClient();
    if (!client) return;
    await client.set(key, JSON.stringify(value), { EX: Math.max(1, Number(ttlSeconds || 0)) });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(`Redis set failed for key "${key}":`, error.message);
  }
}

async function deleteCacheKey(key) {
  localCache.delete(key);

  try {
    const client = await getRedisClient();
    if (!client) return;
    await client.del(key);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(`Redis delete failed for key "${key}":`, error.message);
  }
}

async function deleteCacheByPrefix(prefix) {
  deleteLocalByPrefix(prefix);

  try {
    const client = await getRedisClient();
    if (!client) return;

    let cursor = '0';
    do {
      const result = await client.scan(cursor, {
        MATCH: `${prefix}*`,
        COUNT: 200,
      });
      cursor = result.cursor;

      if (result.keys.length > 0) {
        await client.del(result.keys);
      }
    } while (cursor !== '0');
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(`Redis prefix delete failed for "${prefix}":`, error.message);
  }
}

module.exports = {
  getRedisClient,
  getJsonCache,
  setJsonCache,
  deleteCacheKey,
  deleteCacheByPrefix,
};
