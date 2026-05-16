const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, badRequest, notFound, conflict, serverError } = require('../../utils/response');
const { createAuditLog, getClientInfo } = require('../../utils/audit');

/**
 * Start a free trial for a feature.
 * POST /api/v1/features/{featureKey}/trial
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const { featureKey } = event.pathParameters || {};

    const prisma = getPrismaClient();
    const feature = await prisma.feature.findUnique({ where: { key: featureKey } });

    if (!feature) return notFound('Feature not found');
    if (!feature.enabled) return badRequest('Feature is not currently available');
    if (feature.trialDurationDays <= 0) return badRequest('No trial available for this feature');

    const rolloutPercentage = Number.isFinite(feature.rolloutPercentage)
      ? feature.rolloutPercentage
      : 100;
    const inRollout = (simpleHash(user.id + feature.key) % 100) < rolloutPercentage;
    if (!inRollout) return badRequest('Feature is not yet available for your account');

    // Check tier - if user already has access, no need for trial
    const tierHierarchy = { FREE: 0, PRO: 1, ENTERPRISE: 2 };
    const userTier = user.subscription?.tier || 'FREE';
    if (tierHierarchy[userTier] >= tierHierarchy[feature.requiredTier]) {
      return badRequest('You already have access to this feature with your current subscription');
    }

    // Check existing trial
    const existingTrial = await prisma.featureTrial.findUnique({
      where: { userId_featureId: { userId: user.id, featureId: feature.id } },
    });

    if (existingTrial) {
      return conflict('You have already used a trial for this feature');
    }

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + feature.trialDurationDays);

    const trial = await prisma.featureTrial.create({
      data: {
        userId: user.id,
        featureId: feature.id,
        expiresAt,
        isActive: true,
      },
    });

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'TRIAL_STARTED',
      entity: 'feature_trial',
      entityId: trial.id,
      newValues: { featureKey, durationDays: feature.trialDurationDays },
      ...clientInfo,
    });

    return success({
      featureKey: feature.key,
      featureName: feature.name,
      trialStarted: trial.startedAt,
      trialExpiresAt: trial.expiresAt,
      durationDays: feature.trialDurationDays,
    });
  } catch (error) {
    console.error('Start trial error:', error);
    return serverError('Failed to start trial');
  }
};

function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash &= hash;
  }
  return Math.abs(hash);
}
