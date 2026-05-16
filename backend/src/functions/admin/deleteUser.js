const { getPrismaClient } = require('../../utils/db');
const { requireAdmin } = require('../../middleware/auth');
const {
  success,
  badRequest,
  forbidden,
  notFound,
  conflict,
  serverError,
} = require('../../utils/response');
const { isValidUuid, sanitizeStringWithLimit } = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { isCognitoBypassEnabled, adminDeleteUser } = require('../../utils/cognito');
const { parseJsonBody } = require('../../utils/security');

function buildPseudonymIdentity(userId) {
  const suffix = String(userId || '').replace(/-/g, '').slice(0, 24) || Date.now().toString(36);
  return {
    email: `deleted+${suffix}@redacted.invalid`,
    cognitoId: `deleted-${userId}`,
  };
}

async function cancelRemoteSubscription(subscription) {
  if (!subscription) return;
  if (subscription.tier === 'FREE' || subscription.status === 'CANCELED') return;

  if (subscription.paymentProvider === 'PADDLE' && subscription.providerSubscriptionId) {
    if (!process.env.PADDLE_API_KEY) return;

    try {
      const paddleHost = process.env.PADDLE_SANDBOX === 'true' ? 'sandbox-api.paddle.com' : 'api.paddle.com';
      const paddleUrl = `https://${paddleHost}/subscriptions/${subscription.providerSubscriptionId}/cancel`;
      const response = await fetch(
        paddleUrl,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.PADDLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ effective_from: 'immediately' }),
        }
      );
      if (!response.ok) {
        // eslint-disable-next-line no-console
        console.error('Paddle cancel during admin deletion failed:', await response.text());
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Paddle cancel during admin deletion failed:', error.message);
    }
    return;
  }

  if (subscription.paymentProvider === 'STRIPE' && subscription.providerSubscriptionId) {
    if (!process.env.STRIPE_SECRET_KEY) return;

    try {
      const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
      await stripe.subscriptions.cancel(subscription.providerSubscriptionId);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Stripe cancel during admin deletion failed:', error.message);
    }
  }
}

/**
 * Delete a user from admin and pseudonymize their data for GDPR compliance.
 * DELETE /api/v1/admin/users/{id}
 *
 * Body (optional): { reason }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;
    const { user: admin } = authResult;

    const { id } = event.pathParameters || {};
    if (!id || !isValidUuid(id)) return badRequest('Invalid user ID');

    const { value: body, error: bodyError } = parseJsonBody(event, {});
    if (bodyError) return badRequest(bodyError);
    const reason = body?.reason ? sanitizeStringWithLimit(body.reason, 300) : null;

    const prisma = getPrismaClient();
    const targetUser = await prisma.user.findUnique({
      where: { id },
      include: { subscription: true },
    });
    if (!targetUser) return notFound('User not found');

    if (targetUser.status === 'DELETED') {
      return conflict('User is already deleted');
    }

    if (targetUser.id === admin.id) {
      return badRequest('You cannot delete your own account from the admin panel');
    }

    if (targetUser.role === 'SUPER_ADMIN' && admin.role !== 'SUPER_ADMIN') {
      return forbidden('Only super admins can delete a super admin account');
    }

    const now = new Date();
    const pseudonymIdentity = buildPseudonymIdentity(targetUser.id);

    if (!isCognitoBypassEnabled()) {
      try {
        await adminDeleteUser({
          UserPoolId: process.env.COGNITO_USER_POOL_ID,
          Username: targetUser.cognitoId || targetUser.email.toLowerCase(),
        });
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('Cognito delete during admin deletion failed:', error.message);
      }
    }

    await cancelRemoteSubscription(targetUser.subscription);

    const cleanupTasks = [];

    if (prisma.oauthToken?.deleteMany) cleanupTasks.push(prisma.oauthToken.deleteMany({ where: { userId: id } }));
    if (prisma.socialLogin?.deleteMany) cleanupTasks.push(prisma.socialLogin.deleteMany({ where: { userId: id } }));
    if (prisma.featureTrial?.deleteMany) cleanupTasks.push(prisma.featureTrial.deleteMany({ where: { userId: id } }));
    if (prisma.userConsent?.deleteMany) cleanupTasks.push(prisma.userConsent.deleteMany({ where: { userId: id } }));
    if (prisma.syncMutation?.deleteMany) cleanupTasks.push(prisma.syncMutation.deleteMany({ where: { userId: id } }));
    if (prisma.userSyncState?.deleteMany) cleanupTasks.push(prisma.userSyncState.deleteMany({ where: { userId: id } }));

    if (prisma.subscription?.updateMany) {
      cleanupTasks.push(prisma.subscription.updateMany({
        where: { userId: id },
        data: {
          tier: 'FREE',
          status: 'CANCELED',
          cancelAtPeriodEnd: true,
          paymentProvider: null,
          providerSubscriptionId: null,
          providerCustomerId: null,
          currentPeriodEnd: now,
        },
      }));
    }

    if (prisma.feedback?.updateMany) {
      cleanupTasks.push(prisma.feedback.updateMany({
        where: { userId: id },
        data: {
          subject: '[redacted]',
          message: '[content removed after GDPR deletion]',
          adminNote: null,
        },
      }));
    }

    if (prisma.auditLog?.updateMany) {
      cleanupTasks.push(prisma.auditLog.updateMany({
        where: { userId: id },
        data: {
          ipAddress: null,
          userAgent: null,
          oldValues: null,
          newValues: null,
        },
      }));
    }

    await Promise.all(cleanupTasks);

    const deletedUser = await prisma.user.update({
      where: { id },
      data: {
        role: 'USER',
        status: 'DELETED',
        deletedAt: now,
        email: pseudonymIdentity.email,
        cognitoId: pseudonymIdentity.cognitoId,
        passwordHash: null,
        firstName: 'Deleted',
        lastName: 'User',
        avatarUrl: null,
        emailVerified: false,
        mfaEnabled: false,
        onboardingCompleted: false,
        onboardingStep: 0,
        lastLoginAt: null,
      },
    });

    if (prisma.gdprRequest?.updateMany) {
      await prisma.gdprRequest.updateMany({
        where: {
          userId: id,
          type: 'DATA_DELETION',
          status: { in: ['PENDING', 'PROCESSING'] },
        },
        data: {
          status: 'COMPLETED',
          processedAt: now,
        },
      });
    }

    let gdprRequestId = null;
    if (prisma.gdprRequest?.create) {
      const gdprRequest = await prisma.gdprRequest.create({
        data: {
          userId: id,
          type: 'DATA_DELETION',
          status: 'COMPLETED',
          processedAt: now,
        },
      });
      gdprRequestId = gdprRequest.id;
    }

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: admin.id,
      action: 'ADMIN_DELETE_USER',
      entity: 'user',
      entityId: id,
      oldValues: {
        role: targetUser.role,
        status: targetUser.status,
        subscriptionTier: targetUser.subscription?.tier || 'FREE',
      },
      newValues: {
        status: deletedUser.status,
        deletedAt: deletedUser.deletedAt,
        pseudonymized: true,
        gdprRequestId,
        reason,
      },
      ...clientInfo,
    });

    return success({
      id: deletedUser.id,
      status: deletedUser.status,
      deletedAt: deletedUser.deletedAt,
      message: 'User deleted and data pseudonymized.',
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Admin delete user error:', error);
    return serverError('Failed to delete user');
  }
};
