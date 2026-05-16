const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, badRequest, serverError } = require('../../utils/response');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { parseJsonBody } = require('../../utils/security');

/**
 * Manage user consent preferences (GDPR).
 * POST /api/v1/gdpr/consent
 *
 * Body: { consents: [{ type, granted }] }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const { value: body, error: bodyError } = parseJsonBody(event, {});
    if (bodyError) return badRequest(bodyError);
    const { consents } = body;

    if (!Array.isArray(consents) || consents.length === 0) {
      return badRequest('Consents array is required');
    }

    const validTypes = ['TERMS_OF_SERVICE', 'PRIVACY_POLICY', 'MARKETING_EMAIL', 'ANALYTICS', 'COOKIES'];
    const prisma = getPrismaClient();
    const clientInfo = getClientInfo(event);
    const results = [];

    for (const consent of consents) {
      if (!validTypes.includes(consent.type)) {
        return badRequest(`Invalid consent type: ${consent.type}`);
      }

      const existing = await prisma.userConsent.findFirst({
        where: { userId: user.id, type: consent.type, revokedAt: null },
        orderBy: { grantedAt: 'desc' },
      });

      if (consent.granted) {
        if (!existing) {
          const newConsent = await prisma.userConsent.create({
            data: {
              userId: user.id,
              type: consent.type,
              granted: true,
              ipAddress: clientInfo.ipAddress,
            },
          });
          results.push({ type: consent.type, granted: true, id: newConsent.id });
        } else {
          results.push({ type: consent.type, granted: true, id: existing.id, unchanged: true });
        }
      } else {
        // Revoke consent
        if (existing) {
          await prisma.userConsent.update({
            where: { id: existing.id },
            data: { revokedAt: new Date() },
          });
        }
        results.push({ type: consent.type, granted: false });
      }
    }

    await createAuditLog({
      userId: user.id,
      action: 'UPDATE_CONSENT',
      entity: 'user_consent',
      newValues: { consents: consents.map((c) => ({ type: c.type, granted: c.granted })) },
      ...clientInfo,
    });

    return success({ consents: results });
  } catch (error) {
    console.error('Manage consent error:', error);
    return serverError('Failed to update consent preferences');
  }
};
