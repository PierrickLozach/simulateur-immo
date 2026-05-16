const { getPrismaClient } = require('../../utils/db');
const { deleteCacheByPrefix, deleteCacheKey } = require('../../utils/cache');
const { requireAdmin } = require('../../middleware/auth');
const { success, badRequest, serverError } = require('../../utils/response');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { parseJsonBody } = require('../../utils/security');

const SENSITIVE_KEY_PATTERN = /(secret|token|password|private_key|api[_-]?key|client_secret|webhook)/i;
const CACHE_INVALIDATION_TIMEOUT_MS = Math.max(
  100,
  Number(process.env.CACHE_INVALIDATION_TIMEOUT_MS || 1200)
);

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isSensitiveKey(key) {
  return SENSITIVE_KEY_PATTERN.test(String(key || ''));
}

function redactConfigValue(key, value) {
  if (!isSensitiveKey(key)) return value;
  if (value === null || value === undefined || value === '') return '';
  return '[REDACTED]';
}

/**
 * Update system configuration (admin only).
 * PUT /api/v1/admin/config
 *
 * Body: { key, value, category }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const { value: body, error: bodyError } = parseJsonBody(event);
    if (bodyError) return badRequest(bodyError);
    const { key, value, category } = body;

    if (!key) return badRequest('Configuration key is required');
    if (value === undefined) return badRequest('Configuration value is required');

    const prisma = getPrismaClient();
    const existing = await prisma.systemConfig.findUnique({ where: { key } });

    let config;
    if (existing) {
      config = await prisma.systemConfig.update({
        where: { key },
        data: {
          value,
          category: category || existing.category,
          updatedBy: user.id,
        },
      });
    } else {
      config = await prisma.systemConfig.create({
        data: {
          key,
          value,
          category: category || 'general',
          updatedBy: user.id,
        },
      });
    }

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: existing ? 'UPDATE_CONFIG' : 'CREATE_CONFIG',
      entity: 'system_config',
      entityId: config.id,
      oldValues: existing ? { value: redactConfigValue(key, existing.value) } : null,
      newValues: { key, value: redactConfigValue(key, value) },
      ...clientInfo,
    });

    const categoryToStore = category || existing?.category || 'general';
    const configCacheKeys = new Set([
      'admin:config:v1:all',
      `admin:config:v1:${categoryToStore}`,
      'admin:dashboard:v1',
    ]);

    if (existing?.category) {
      configCacheKeys.add(`admin:config:v1:${existing.category}`);
    }

    await Promise.race([
      Promise.all([
        ...Array.from(configCacheKeys).map((cacheKey) => deleteCacheKey(cacheKey)),
        deleteCacheByPrefix('public:config:'),
      ]).catch((cacheError) => {
        // eslint-disable-next-line no-console
        console.error('Config cache invalidation failed:', cacheError?.message || cacheError);
      }),
      wait(CACHE_INVALIDATION_TIMEOUT_MS),
    ]);

    return success({
      id: config.id,
      key: config.key,
      value: redactConfigValue(config.key, config.value),
      hasValue: config.value !== null && config.value !== undefined && config.value !== '',
      sensitive: isSensitiveKey(config.key),
      category: config.category,
      updatedAt: config.updatedAt,
    });
  } catch (error) {
    console.error('Update config error:', error);
    return serverError('Failed to update configuration');
  }
};
