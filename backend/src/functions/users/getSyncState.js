const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, serverError } = require('../../utils/response');
const { getOrCreateUserSyncState } = require('../../utils/sync');

/**
 * Get current sync version and recent conflict entries.
 * GET /api/v1/users/me/sync-state
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const prisma = getPrismaClient();
    const syncState = await getOrCreateUserSyncState(prisma, user.id);

    // Return a compact recent conflict list so clients can surface
    // actionable sync issues without downloading full mutation history.
    const conflicts = await prisma.syncMutation.findMany({
      where: {
        userId: user.id,
        status: 'CONFLICT',
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        clientMutationId: true,
        method: true,
        route: true,
        baseVersion: true,
        appliedVersion: true,
        conflictData: true,
        createdAt: true,
      },
    });

    return success({
      version: syncState.dataVersion,
      lastMutationAt: syncState.lastMutationAt,
      recentConflicts: conflicts,
    });
  } catch (error) {
    console.error('Get sync state error:', error);
    return serverError('Failed to fetch sync state');
  }
};
