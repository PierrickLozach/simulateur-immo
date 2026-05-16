const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, badRequest, serverError } = require('../../utils/response');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const {
  applyVersionedMutation,
  buildSyncConflictResponse,
  withSyncMetadata,
} = require('../../utils/sync');

/**
 * Update onboarding progress.
 * PUT /api/v1/users/me/onboarding
 *
 * Body: { step, completed }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body || {};
    const { step, completed } = body;

    const updateData = {};

    if (typeof step === 'number' && step >= 0) {
      updateData.onboardingStep = step;
    }

    if (typeof completed === 'boolean') {
      updateData.onboardingCompleted = completed;
    }

    if (Object.keys(updateData).length === 0) {
      return badRequest('No onboarding data to update');
    }

    const prisma = getPrismaClient();
    const syncResult = await applyVersionedMutation({
      prisma,
      event,
      userId: user.id,
      method: 'PUT',
      route: '/users/me/onboarding',
      payload: updateData,
      readCurrentSnapshot: async (tx) => {
        const current = await tx.user.findUnique({
          where: { id: user.id },
          select: {
            onboardingStep: true,
            onboardingCompleted: true,
          },
        });
        return current || {};
      },
      applyMutation: async (tx) => {
        const updatedUser = await tx.user.update({
          where: { id: user.id },
          data: updateData,
        });

        return {
          onboardingStep: updatedUser.onboardingStep,
          onboardingCompleted: updatedUser.onboardingCompleted,
        };
      },
    });

    if (syncResult.conflict) {
      return buildSyncConflictResponse(syncResult.conflictData);
    }

    if (!syncResult.duplicate) {
      const clientInfo = getClientInfo(event);
      await createAuditLog({
        userId: user.id,
        action: 'ONBOARDING_PROGRESS',
        entity: 'user',
        entityId: user.id,
        newValues: updateData,
        ...clientInfo,
      });
    }

    return success(withSyncMetadata(syncResult.data, syncResult));
  } catch (error) {
    console.error('Onboarding update error:', error);
    return serverError('Failed to update onboarding progress');
  }
};
