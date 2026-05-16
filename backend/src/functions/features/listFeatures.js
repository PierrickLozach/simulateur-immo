const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, serverError } = require('../../utils/response');

/**
 * List all features with user's access status.
 * GET /api/v1/features
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;
    const isAdmin = user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';

    const prisma = getPrismaClient();
    const userTier = user.subscription?.tier || 'FREE';
    const tierHierarchy = { FREE: 0, PRO: 1, ENTERPRISE: 2 };

    const features = await prisma.feature.findMany({
      where: { enabled: true },
      include: {
        trials: {
          where: { userId: user.id },
        },
      },
      orderBy: { name: 'asc' },
    });

    const featureList = features.map((feature) => {
      const userTierLevel = tierHierarchy[userTier] || 0;
      const requiredTierLevel = tierHierarchy[feature.requiredTier] || 0;
      const hasTierAccess = userTierLevel >= requiredTierLevel;

      const activeTrial = feature.trials.find(
        (t) => t.isActive && new Date(t.expiresAt) > new Date()
      );

      // Check rollout percentage (using user ID hash for consistency)
      const rolloutPercentage = Number.isFinite(feature.rolloutPercentage)
        ? feature.rolloutPercentage
        : 100;
      const hash = simpleHash(user.id + feature.key);
      const inRollout = (hash % 100) < rolloutPercentage;
      const hasAccess = isAdmin || (inRollout && (hasTierAccess || !!activeTrial));

      let accessReason = 'upgrade_required';
      if (isAdmin) accessReason = 'admin_override';
      else if (!inRollout) accessReason = 'rollout_pending';
      else if (hasTierAccess) accessReason = 'subscription';
      else if (activeTrial) accessReason = 'trial';

      return {
        id: feature.id,
        key: feature.key,
        name: feature.name,
        description: feature.description,
        enabled: feature.enabled,
        rolloutPercentage,
        metadata: feature.metadata,
        requiredTier: feature.requiredTier,
        hasAccess,
        accessReason,
        trial: activeTrial
          ? {
              startedAt: activeTrial.startedAt,
              expiresAt: activeTrial.expiresAt,
            }
          : null,
        trialAvailable: !isAdmin && inRollout && !hasTierAccess && !activeTrial && feature.trialDurationDays > 0,
        trialDurationDays: feature.trialDurationDays,
        inRollout: isAdmin ? true : inRollout,
      };
    });

    return success(featureList);
  } catch (error) {
    console.error('List features error:', error);
    return serverError('Failed to fetch features');
  }
};

function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit int
  }
  return Math.abs(hash);
}
