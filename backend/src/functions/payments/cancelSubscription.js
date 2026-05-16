const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, badRequest, serverError } = require('../../utils/response');
const { createAuditLog, getClientInfo } = require('../../utils/audit');

/**
 * Cancel the current subscription.
 * POST /api/v1/payments/subscription/cancel
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const prisma = getPrismaClient();
    const subscription = user.subscription;

    if (!subscription || subscription.tier === 'FREE') {
      return badRequest('No active paid subscription to cancel');
    }

    if (subscription.status === 'CANCELED') {
      return badRequest('Subscription is already canceled');
    }

    // Cancel via payment provider
    if (subscription.paymentProvider === 'PADDLE' && subscription.providerSubscriptionId) {
      try {
        // Paddle API v2 cancel
        const response = await fetch(
          `https://${process.env.PADDLE_SANDBOX === 'true' ? 'sandbox-' : ''}api.paddle.com/subscriptions/${subscription.providerSubscriptionId}/cancel`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${process.env.PADDLE_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ effective_from: 'next_billing_period' }),
          }
        );
        if (!response.ok) {
          console.error('Paddle cancel error:', await response.text());
        }
      } catch (err) {
        console.error('Paddle cancel error:', err.message);
      }
    } else if (subscription.paymentProvider === 'STRIPE' && subscription.providerSubscriptionId) {
      try {
        const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
        await stripe.subscriptions.update(subscription.providerSubscriptionId, {
          cancel_at_period_end: true,
        });
      } catch (err) {
        console.error('Stripe cancel error:', err.message);
      }
    }

    await prisma.subscription.update({
      where: { id: subscription.id },
      data: { cancelAtPeriodEnd: true },
    });

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'SUBSCRIPTION_CANCEL_REQUESTED',
      entity: 'subscription',
      entityId: subscription.id,
      ...clientInfo,
    });

    return success({
      message: 'Subscription will be canceled at the end of the current billing period.',
      cancelAtPeriodEnd: true,
      currentPeriodEnd: subscription.currentPeriodEnd,
    });
  } catch (error) {
    console.error('Cancel subscription error:', error);
    return serverError('Failed to cancel subscription');
  }
};
