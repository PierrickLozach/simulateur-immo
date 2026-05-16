const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, notFound, serverError } = require('../../utils/response');

/**
 * Check if user has access to a specific feature.
 * GET /api/v1/features/{featureKey}/access
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;
    const isAdmin = user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';

    const { featureKey } = event.pathParameters || {};

    const prisma = getPrismaClient();
    const feature = await prisma.feature.findUnique({
      where: { key: featureKey },
      include: {
        trials: { where: { userId: user.id } },
      },
    });

    if (!feature) {
      if (isAdmin) {
        return success({
          featureId: null,
          featureKey,
          hasAccess: true,
          inRollout: true,
          rolloutPercentage: 100,
          reason: 'admin_override',
          trial: null,
          featureMissing: true,
        });
      }
      return notFound('Feature not found');
    }

    if (isAdmin) {
      return success({
        featureId: feature.id,
        featureKey: feature.key,
        hasAccess: true,
        inRollout: true,
        rolloutPercentage: Number.isFinite(feature.rolloutPercentage) ? feature.rolloutPercentage : 100,
        reason: 'admin_override',
        trial: null,
      });
    }

    if (!feature.enabled) {
      return success({ hasAccess: false, reason: 'feature_disabled' });
    }

    const tierHierarchy = { FREE: 0, PRO: 1, ENTERPRISE: 2 };
    const userTier = user.subscription?.tier || 'FREE';
    const hasAccess = tierHierarchy[userTier] >= tierHierarchy[feature.requiredTier];

    const activeTrial = feature.trials.find(
      (t) => t.isActive && new Date(t.expiresAt) > new Date()
    );

    const rolloutPercentage = Number.isFinite(feature.rolloutPercentage)
      ? feature.rolloutPercentage
      : 100;
    const hash = simpleHash(user.id + feature.key);
    const inRollout = (hash % 100) < rolloutPercentage;
    const granted = inRollout && (hasAccess || !!activeTrial);

    return success({
      featureId: feature.id,
      featureKey: feature.key,
      hasAccess: granted,
      inRollout,
      rolloutPercentage,
      reason: !inRollout ? 'rollout_pending' : hasAccess ? 'subscription' : activeTrial ? 'trial' : 'upgrade_required',
      trial: activeTrial
        ? { expiresAt: activeTrial.expiresAt }
        : null,
    });
  } catch (error) {
    console.error('Check feature access error:', error);
    return serverError('Failed to check feature access');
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
