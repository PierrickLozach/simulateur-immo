const { getPrismaClient } = require('../../utils/db');
const { getJsonCache, setJsonCache } = require('../../utils/cache');
const { requireAdmin } = require('../../middleware/auth');
const { success, serverError } = require('../../utils/response');
const { isProductionLike } = require('../../utils/security');

const SENSITIVE_KEY_PATTERN = /(secret|token|password|private_key|api[_-]?key|client_secret|webhook)/i;

function isSensitiveKey(key) {
  return SENSITIVE_KEY_PATTERN.test(String(key || ''));
}

function redactConfigValue(key, value) {
  if (!isSensitiveKey(key)) return value;

  if (value === null || value === undefined || value === '') return '';
  return '[REDACTED]';
}

/**
 * Get system configuration (admin only).
 * GET /api/v1/admin/config
 *
 * Query: { category }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;

    const params = event.queryStringParameters || {};
    const category = params.category || 'all';
    const cacheKey = `admin:config:v1:${category}`;
    const useCache = isProductionLike();
    if (useCache) {
      const cachedConfig = await getJsonCache(cacheKey);
      if (cachedConfig) {
        return success(cachedConfig);
      }
    }

    const prisma = getPrismaClient();

    const where = {};
    if (params.category) where.category = params.category;

    const configs = await prisma.systemConfig.findMany({
      where,
      orderBy: [{ category: 'asc' }, { key: 'asc' }],
    });

    const responseData = configs.map((c) => ({
      id: c.id,
      key: c.key,
      value: redactConfigValue(c.key, c.value),
      hasValue: c.value !== null && c.value !== undefined && c.value !== '',
      sensitive: isSensitiveKey(c.key),
      category: c.category,
      updatedAt: c.updatedAt,
    }));

    if (useCache) {
      await setJsonCache(cacheKey, responseData, 60);
    }
    return success(responseData);
  } catch (error) {
    console.error('Get config error:', error);
    return serverError('Failed to fetch configuration');
  }
};
