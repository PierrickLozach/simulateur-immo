const { getPrismaClient } = require('../../utils/db');
const { success, serverError } = require('../../utils/response');
const { createAuditLog } = require('../../utils/audit');
const { isCognitoBypassEnabled, adminDeleteUser } = require('../../utils/cognito');

function getDeletionGracePeriodDays() {
  const parsed = Number.parseInt(process.env.GDPR_DELETION_GRACE_PERIOD_DAYS, 10);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return 30;
}

function getDeletionCutoffDate() {
  const gracePeriodDays = getDeletionGracePeriodDays();
  return new Date(Date.now() - (gracePeriodDays * 24 * 60 * 60 * 1000));
}

function buildDeletedEmail(userId) {
  return `deleted+${userId}@deleted.local`;
}

/**
 * Process pending GDPR deletion requests after the grace period.
 * Triggered on schedule.
 */
module.exports.handler = async () => {
  try {
    const prisma = getPrismaClient();
    const cutoffDate = getDeletionCutoffDate();

    const pendingRequests = await prisma.gdprRequest.findMany({
      where: {
        type: 'DATA_DELETION',
        status: { in: ['PENDING', 'PROCESSING'] },
        createdAt: { lte: cutoffDate },
      },
      orderBy: { createdAt: 'asc' },
    });

    let processed = 0;
    let failed = 0;

    for (const request of pendingRequests) {
      try {
        const user = await prisma.user.findUnique({
          where: { id: request.userId },
          select: {
            id: true,
            email: true,
          },
        });

        if (user && !isCognitoBypassEnabled()) {
          try {
            await adminDeleteUser({
              UserPoolId: process.env.COGNITO_USER_POOL_ID,
              Username: user.email,
            });
          } catch (error) {
            // eslint-disable-next-line no-console
            console.error(`Failed to delete Cognito user for GDPR request ${request.id}:`, error.message);
          }
        }

        if (user) {
          await prisma.$transaction([
            prisma.blogPost.deleteMany({
              where: { authorId: user.id },
            }),
            prisma.subscription.deleteMany({
              where: { userId: user.id },
            }),
            prisma.socialLogin.deleteMany({
              where: { userId: user.id },
            }),
            prisma.oauthToken.deleteMany({
              where: { userId: user.id },
            }),
            prisma.featureTrial.deleteMany({
              where: { userId: user.id },
            }),
            prisma.feedback.deleteMany({
              where: { userId: user.id },
            }),
            prisma.syncMutation.deleteMany({
              where: { userId: user.id },
            }),
            prisma.userSyncState.deleteMany({
              where: { userId: user.id },
            }),
            prisma.userConsent.deleteMany({
              where: { userId: user.id },
            }),
            prisma.auditLog.updateMany({
              where: { userId: user.id },
              data: { userId: null },
            }),
            prisma.user.update({
              where: { id: user.id },
              data: {
                email: buildDeletedEmail(user.id),
                passwordHash: null,
                firstName: null,
                lastName: null,
                avatarUrl: null,
                mfaEnabled: false,
                emailVerified: false,
                role: 'USER',
                status: 'DELETED',
                onboardingCompleted: false,
                onboardingStep: 0,
                deletedAt: new Date(),
              },
            }),
          ]);
        }

        await prisma.gdprRequest.updateMany({
          where: {
            userId: request.userId,
            type: 'DATA_DELETION',
            status: { in: ['PENDING', 'PROCESSING'] },
          },
          data: {
            status: 'COMPLETED',
            processedAt: new Date(),
          },
        });

        await createAuditLog({
          action: 'GDPR_DELETION_COMPLETED',
          entity: 'gdpr_request',
          entityId: request.id,
          newValues: {
            userId: request.userId,
          },
        });

        processed += 1;
      } catch (error) {
        failed += 1;
        // eslint-disable-next-line no-console
        console.error(`Failed processing GDPR deletion request ${request.id}:`, error);
        await prisma.gdprRequest.update({
          where: { id: request.id },
          data: { status: 'FAILED' },
        }).catch(() => null);
      }
    }

    return success({
      scanned: pendingRequests.length,
      processed,
      failed,
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('GDPR deletion processor error:', error);
    return serverError('Failed to process GDPR deletion queue');
  }
};
