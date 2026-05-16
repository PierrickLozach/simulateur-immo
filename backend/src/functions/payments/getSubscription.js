const { authenticateUser } = require('../../middleware/auth');
const { success, serverError } = require('../../utils/response');

/**
 * Get the current user's subscription details.
 * GET /api/v1/payments/subscription
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const subscription = user.subscription || { tier: 'FREE', status: 'ACTIVE' };

    return success({
      tier: subscription.tier,
      status: subscription.status,
      paymentProvider: subscription.paymentProvider,
      currentPeriodStart: subscription.currentPeriodStart,
      currentPeriodEnd: subscription.currentPeriodEnd,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd || false,
      trialEndsAt: subscription.trialEndsAt,
    });
  } catch (error) {
    console.error('Get subscription error:', error);
    return serverError('Failed to fetch subscription');
  }
};
