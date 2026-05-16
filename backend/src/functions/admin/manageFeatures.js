const { getPrismaClient } = require('../../utils/db');
const { requireAdmin } = require('../../middleware/auth');
const { success, created, badRequest, serverError } = require('../../utils/response');
const { validateRequired, sanitizeString } = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { deleteCacheByPrefix } = require('../../utils/cache');

/**
 * Create or update feature flags (admin only).
 * POST /api/v1/admin/features - Create
 * PUT /api/v1/admin/features/{id} - Update
 *
 * Body: { key, name, description, enabled, rolloutPercentage, trialDurationDays, requiredTier, metadata }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const method = event.requestContext?.http?.method || event.httpMethod;
    const prisma = getPrismaClient();

    if (method === 'GET') {
      const features = await prisma.feature.findMany({
        orderBy: { name: 'asc' },
      });

      return success(features);
    }

    const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body || {};

    if (method === 'POST') {
      // Create feature
      const errors = validateRequired(body, ['key', 'name']);
      if (errors.length > 0) return badRequest('Validation failed', errors);

      const {
        key, name, description, enabled = false,
        rolloutPercentage = 0, trialDurationDays = 14,
        requiredTier = 'FREE', metadata,
      } = body;

      const validTiers = ['FREE', 'PRO', 'ENTERPRISE'];
      if (!validTiers.includes(requiredTier)) return badRequest('Invalid tier');

      const feature = await prisma.feature.create({
        data: {
          key: sanitizeString(key).toLowerCase().replace(/\s+/g, '_'),
          name: sanitizeString(name),
          description: description ? sanitizeString(description) : null,
          enabled,
          rolloutPercentage: Math.min(100, Math.max(0, rolloutPercentage)),
          trialDurationDays: Math.max(0, trialDurationDays),
          requiredTier,
          metadata: metadata || null,
        },
      });

      const clientInfo = getClientInfo(event);
      await createAuditLog({
        userId: user.id,
        action: 'CREATE_FEATURE',
        entity: 'feature',
        entityId: feature.id,
        newValues: { key: feature.key, name: feature.name, enabled: feature.enabled },
        ...clientInfo,
      });
      await deleteCacheByPrefix('public:config:');

      return created(feature);
    }

    // Update feature
    const { id } = event.pathParameters || {};
    if (!id) return badRequest('Feature ID or key is required');

    let existingFeature = await prisma.feature.findUnique({ where: { id } });
    if (!existingFeature) {
      existingFeature = await prisma.feature.findUnique({
        where: { key: sanitizeString(id).toLowerCase() },
      });
    }
    if (!existingFeature) return badRequest('Feature not found');

    const updateData = {};
    if (body.name !== undefined) updateData.name = sanitizeString(body.name);
    if (body.description !== undefined) updateData.description = sanitizeString(body.description);
    if (body.enabled !== undefined) updateData.enabled = Boolean(body.enabled);
    if (body.rolloutPercentage !== undefined) {
      updateData.rolloutPercentage = Math.min(100, Math.max(0, body.rolloutPercentage));
    }
    if (body.trialDurationDays !== undefined) {
      updateData.trialDurationDays = Math.max(0, body.trialDurationDays);
    }
    if (body.requiredTier !== undefined) {
      const validTiers = ['FREE', 'PRO', 'ENTERPRISE'];
      if (!validTiers.includes(body.requiredTier)) return badRequest('Invalid tier');
      updateData.requiredTier = body.requiredTier;
    }
    if (body.metadata !== undefined) updateData.metadata = body.metadata;

    const updatedFeature = await prisma.feature.update({
      where: { id: existingFeature.id },
      data: updateData,
    });

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'UPDATE_FEATURE',
      entity: 'feature',
      entityId: existingFeature.id,
      oldValues: { enabled: existingFeature.enabled, rolloutPercentage: existingFeature.rolloutPercentage },
      newValues: updateData,
      ...clientInfo,
    });
    await deleteCacheByPrefix('public:config:');

    return success(updatedFeature);
  } catch (error) {
    console.error('Manage features error:', error);
    if (error.code === 'P2002') return badRequest('Feature with this key already exists');
    return serverError('Failed to manage feature');
  }
};
