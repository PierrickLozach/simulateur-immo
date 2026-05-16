const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, conflict, serverError } = require('../../utils/response');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { sendDeletionConfirmation } = require('../../utils/email');

/**
 * Request account and data deletion (GDPR right to be forgotten).
 * POST /api/v1/gdpr/delete
 *
 * This initiates a grace period before permanent deletion.
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const prisma = getPrismaClient();

    // Check for existing deletion request
    const existingRequest = await prisma.gdprRequest.findFirst({
      where: {
        userId: user.id,
        type: 'DATA_DELETION',
        status: { in: ['PENDING', 'PROCESSING'] },
      },
    });

    if (existingRequest) {
      return conflict('A deletion request is already pending');
    }

    const gracePeriodDays = parseInt(process.env.GDPR_DELETION_GRACE_PERIOD_DAYS, 10) || 30;

    // Create deletion request
    const request = await prisma.gdprRequest.create({
      data: {
        userId: user.id,
        type: 'DATA_DELETION',
        status: 'PENDING',
      },
    });

    // Mark user as pending deletion
    await prisma.user.update({
      where: { id: user.id },
      data: { status: 'PENDING_DELETION' },
    });

    // Cancel active subscription if any
    if (user.subscription && user.subscription.tier !== 'FREE') {
      if (user.subscription.paymentProvider === 'STRIPE' && user.subscription.providerSubscriptionId) {
        try {
          const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
          await stripe.subscriptions.cancel(user.subscription.providerSubscriptionId);
        } catch (err) {
          console.error('Stripe cancel error:', err.message);
        }
      }

      await prisma.subscription.update({
        where: { userId: user.id },
        data: { status: 'CANCELED' },
      });
    }

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'GDPR_DELETION_REQUESTED',
      entity: 'gdpr_request',
      entityId: request.id,
      newValues: { gracePeriodDays },
      ...clientInfo,
    });

    // Send confirmation email
    sendDeletionConfirmation(user.email).catch((err) =>
      console.error('Deletion confirmation email error:', err.message)
    );

    return success({
      requestId: request.id,
      status: 'PENDING',
      message: `Your account and data will be permanently deleted in ${gracePeriodDays} days. Contact support to cancel this request.`,
      deletionDate: new Date(
        Date.now() + gracePeriodDays * 24 * 60 * 60 * 1000
      ).toISOString(),
    });
  } catch (error) {
    console.error('GDPR delete error:', error);
    return serverError('Failed to process deletion request');
  }
};
