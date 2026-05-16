const { authenticateUser } = require('../../middleware/auth');
const { success, serverError } = require('../../utils/response');
const { getSignedReadUrl } = require('../../utils/s3');
const { buildAppUrl } = require('../../utils/localAssets');
const { getPrismaClient } = require('../../utils/db');
const { getOrCreateUserSyncState } = require('../../utils/sync');

async function resolveAvatarUrl(avatarUrl) {
  if (!avatarUrl) return null;

  const raw = String(avatarUrl);
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith('/')) return buildAppUrl(raw);

  try {
    // Private/object-key style avatar paths are signed for temporary access.
    return await getSignedReadUrl(raw, 6 * 60 * 60);
  } catch (_) {
    // Fallback to direct S3 URL if signing is unavailable.
    const bucket = process.env.ASSETS_BUCKET || 'saas-portal-assets-dev';
    const region = process.env.AWS_REGION || 'eu-central-1';
    return `https://${bucket}.s3.${region}.amazonaws.com/${raw}`;
  }
}

/**
 * Get the authenticated user's profile.
 * GET /api/v1/users/me
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;
    const prisma = getPrismaClient();
    const syncState = await getOrCreateUserSyncState(prisma, user.id);
    const avatarUrl = await resolveAvatarUrl(user.avatarUrl);

    // Keep profile payload aligned with frontend AuthContext expectations.
    return success({
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      avatarUrl,
      locale: user.locale,
      themePreference: user.themePreference,
      adminWidgetLayouts: user.adminWidgetLayouts || {},
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerified,
      mfaEnabled: user.mfaEnabled,
      onboardingCompleted: user.onboardingCompleted,
      onboardingStep: user.onboardingStep,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      sync: {
        version: syncState.dataVersion,
        status: 'applied',
        mutationId: null,
        duplicate: false,
      },
      subscription: user.subscription
        ? {
            tier: user.subscription.tier,
            status: user.subscription.status,
            currentPeriodEnd: user.subscription.currentPeriodEnd,
            cancelAtPeriodEnd: user.subscription.cancelAtPeriodEnd,
            trialEndsAt: user.subscription.trialEndsAt,
          }
        : { tier: 'FREE', status: 'ACTIVE' },
    });
  } catch (error) {
    console.error('Get profile error:', error);
    return serverError('Failed to fetch profile');
  }
};
