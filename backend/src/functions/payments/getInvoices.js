const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, serverError } = require('../../utils/response');
const { validatePagination } = require('../../utils/validators');

/**
 * Get payment invoices for the current user.
 * GET /api/v1/payments/invoices
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const params = event.queryStringParameters || {};
    const { page, limit, skip } = validatePagination(params.page, params.limit);

    const prisma = getPrismaClient();

    if (!user.subscription) {
      return success([], { pagination: { page, limit, total: 0, totalPages: 0 } });
    }

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where: { subscriptionId: user.subscription.id },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.payment.count({
        where: { subscriptionId: user.subscription.id },
      }),
    ]);

    return success(
      payments.map((p) => ({
        id: p.id,
        amount: p.amount,
        currency: p.currency,
        status: p.status,
        taxAmount: p.taxAmount,
        receiptUrl: p.receiptUrl,
        createdAt: p.createdAt,
      })),
      { pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }
    );
  } catch (error) {
    console.error('Get invoices error:', error);
    return serverError('Failed to fetch invoices');
  }
};
