const { getPrismaClient } = require('../../utils/db');
const { requireAdmin } = require('../../middleware/auth');
const { success, badRequest, notFound, serverError } = require('../../utils/response');
const { isValidUuid } = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');

/**
 * Update a user (admin only).
 * PUT /api/v1/admin/users/{id}
 *
 * Body: { role, status, subscriptionTier }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;
    const { user: admin } = authResult;

    const { id } = event.pathParameters || {};
    if (!id || !isValidUuid(id)) return badRequest('Invalid user ID');

    const prisma = getPrismaClient();
    const targetUser = await prisma.user.findUnique({
      where: { id },
      include: { subscription: true },
    });
    if (!targetUser) return notFound('User not found');
    if (targetUser.status === 'DELETED') return badRequest('Deleted users cannot be modified');

    const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body || {};
    const { role, status, subscriptionTier } = body;
    const isSelfUpdate = admin.id === targetUser.id;

    const updateData = {};
    const subscriptionData = {};

    if (role) {
      const validRoles = ['USER', 'ADMIN', 'SUPER_ADMIN'];
      if (!validRoles.includes(role)) return badRequest('Invalid role');
      if (isSelfUpdate && !['ADMIN', 'SUPER_ADMIN'].includes(role)) {
        return badRequest('You cannot remove your own admin access');
      }
      if (role === 'SUPER_ADMIN' && admin.role !== 'SUPER_ADMIN') {
        return badRequest('Only super admins can assign the super admin role');
      }
      updateData.role = role;
    }

    if (status) {
      const validStatuses = ['ACTIVE', 'SUSPENDED', 'PENDING_DELETION'];
      if (!validStatuses.includes(status)) return badRequest('Invalid status');
      if (isSelfUpdate && status !== 'ACTIVE') {
        return badRequest('You cannot deactivate your own account');
      }
      updateData.status = status;
    }

    if (subscriptionTier) {
      const validTiers = ['FREE', 'PRO', 'ENTERPRISE'];
      if (!validTiers.includes(subscriptionTier)) return badRequest('Invalid subscription tier');
      subscriptionData.tier = subscriptionTier;
      subscriptionData.status = 'ACTIVE';
      subscriptionData.cancelAtPeriodEnd = false;
    }

    if (Object.keys(updateData).length === 0 && Object.keys(subscriptionData).length === 0) {
      return badRequest('No fields to update');
    }

    const oldValues = {
      role: targetUser.role,
      status: targetUser.status,
      subscriptionTier: targetUser.subscription?.tier || 'FREE',
      subscriptionStatus: targetUser.subscription?.status || 'ACTIVE',
    };

    let updatedUser;
    if (typeof prisma.$transaction === 'function') {
      updatedUser = await prisma.$transaction(async (tx) => {
        if (Object.keys(updateData).length > 0) {
          await tx.user.update({
            where: { id },
            data: updateData,
          });
        }

        if (Object.keys(subscriptionData).length > 0) {
          await tx.subscription.upsert({
            where: { userId: id },
            update: subscriptionData,
            create: {
              userId: id,
              ...subscriptionData,
            },
          });
        }

        return tx.user.findUnique({
          where: { id },
          include: { subscription: true },
        });
      });
    } else {
      if (Object.keys(updateData).length > 0) {
        updatedUser = await prisma.user.update({
          where: { id },
          data: updateData,
          include: { subscription: true },
        });
      }

      if (Object.keys(subscriptionData).length > 0) {
        if (prisma.subscription?.upsert) {
          await prisma.subscription.upsert({
            where: { userId: id },
            update: subscriptionData,
            create: {
              userId: id,
              ...subscriptionData,
            },
          });
        }

        const refreshedUser = await prisma.user.findUnique({
          where: { id },
          include: { subscription: true },
        });
        updatedUser = refreshedUser || updatedUser;
      }
    }

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: admin.id,
      action: 'ADMIN_UPDATE_USER',
      entity: 'user',
      entityId: id,
      oldValues,
      newValues: {
        ...updateData,
        ...(Object.keys(subscriptionData).length > 0
          ? { subscriptionTier: subscriptionData.tier, subscriptionStatus: subscriptionData.status }
          : {}),
      },
      ...clientInfo,
    });

    return success({
      id: updatedUser.id,
      email: updatedUser.email,
      role: updatedUser.role,
      status: updatedUser.status,
      subscription: {
        tier: updatedUser.subscription?.tier || 'FREE',
        status: updatedUser.subscription?.status || 'ACTIVE',
      },
    });
  } catch (error) {
    console.error('Update user error:', error);
    return serverError('Failed to update user');
  }
};
