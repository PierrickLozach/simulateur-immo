const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, badRequest, serverError } = require('../../utils/response');
const { sanitizeString } = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const {
  applyVersionedMutation,
  buildSyncConflictResponse,
  withSyncMetadata,
} = require('../../utils/sync');

/**
 * Update the authenticated user's profile.
 * PUT /api/v1/users/me
 *
 * Body: { firstName, lastName, locale }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body || {};
    const { firstName, lastName, locale } = body;

    // Build partial update only from provided fields.
    const updateData = {};
    if (firstName !== undefined) updateData.firstName = sanitizeString(firstName);
    if (lastName !== undefined) updateData.lastName = sanitizeString(lastName);
    if (locale !== undefined) {
      const supportedLocales = ['en', 'fr'];
      if (!supportedLocales.includes(locale)) {
        return badRequest('Unsupported locale');
      }
      updateData.locale = locale;
    }

    if (Object.keys(updateData).length === 0) {
      return badRequest('No fields to update');
    }

    const prisma = getPrismaClient();
    const oldValues = { firstName: user.firstName, lastName: user.lastName, locale: user.locale };
    // applyVersionedMutation handles optimistic concurrency and duplicate
    // mutation IDs for offline/outbox synchronization.
    const syncResult = await applyVersionedMutation({
      prisma,
      event,
      userId: user.id,
      method: 'PUT',
      route: '/users/me',
      payload: updateData,
      readCurrentSnapshot: async (tx) => {
        const current = await tx.user.findUnique({
          where: { id: user.id },
          select: {
            firstName: true,
            lastName: true,
            locale: true,
          },
        });
        return current || {};
      },
      applyMutation: async (tx) => {
        const updatedUser = await tx.user.update({
          where: { id: user.id },
          data: updateData,
          include: { subscription: true },
        });

        return {
          id: updatedUser.id,
          email: updatedUser.email,
          firstName: updatedUser.firstName,
          lastName: updatedUser.lastName,
          locale: updatedUser.locale,
          themePreference: updatedUser.themePreference,
          role: updatedUser.role,
          subscription: {
            tier: updatedUser.subscription?.tier || 'FREE',
            status: updatedUser.subscription?.status || 'ACTIVE',
          },
        };
      },
    });

    if (syncResult.conflict) {
      return buildSyncConflictResponse(syncResult.conflictData);
    }

    if (!syncResult.duplicate) {
      // Skip duplicate audit entries when the same mutation is replayed.
      const clientInfo = getClientInfo(event);
      await createAuditLog({
        userId: user.id,
        action: 'UPDATE_PROFILE',
        entity: 'user',
        entityId: user.id,
        oldValues,
        newValues: updateData,
        ...clientInfo,
      });
    }

    return success(withSyncMetadata(syncResult.data, syncResult));
  } catch (error) {
    console.error('Update profile error:', error);
    return serverError('Failed to update profile');
  }
};
