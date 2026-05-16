const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, serverError } = require('../../utils/response');

/**
 * Get user's GDPR requests history.
 * GET /api/v1/gdpr/requests
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const prisma = getPrismaClient();

    const requests = await prisma.gdprRequest.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });

    const activeConsents = await prisma.userConsent.findMany({
      where: {
        userId: user.id,
        granted: true,
        revokedAt: null,
      },
    });

    const consentFlags = {
      marketing: false,
      analytics: false,
      cookies: false,
    };

    activeConsents.forEach((consent) => {
      if (consent.type === 'MARKETING_EMAIL') consentFlags.marketing = true;
      if (consent.type === 'ANALYTICS') consentFlags.analytics = true;
      if (consent.type === 'COOKIES') consentFlags.cookies = true;
    });

    return success(
      {
        requests: requests.map((r) => ({
          id: r.id,
          type: r.type,
          status: r.status,
          processedAt: r.processedAt,
          createdAt: r.createdAt,
        })),
        consents: consentFlags,
      }
    );
  } catch (error) {
    console.error('Get GDPR requests error:', error);
    return serverError('Failed to fetch GDPR requests');
  }
};
