const { getPrismaClient } = require('../../utils/db');
const { requireAdmin } = require('../../middleware/auth');
const { success, serverError } = require('../../utils/response');

const NON_PAYING_ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN'];

/**
 * Get MRR (Monthly Recurring Revenue) statistics (admin only).
 * GET /api/v1/admin/stats/mrr
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;

    const prisma = getPrismaClient();
    const payingCustomerUserWhere = {
      role: { notIn: NON_PAYING_ADMIN_ROLES },
      status: { not: 'DELETED' },
    };

    // Get active paid subscriptions for real customers (exclude admin accounts).
    const activeSubscriptions = await prisma.subscription.findMany({
      where: {
        status: 'ACTIVE',
        tier: { not: 'FREE' },
        user: payingCustomerUserWhere,
      },
    });

    // Get payment config for pricing
    const paddleConfig = await prisma.systemConfig.findUnique({ where: { key: 'paddle_config' } });
    const stripeConfig = await prisma.systemConfig.findUnique({ where: { key: 'stripe_config' } });

    const pConfig = paddleConfig
      ? (typeof paddleConfig.value === 'string' ? JSON.parse(paddleConfig.value) : paddleConfig.value)
      : {};
    const sConfig = stripeConfig
      ? (typeof stripeConfig.value === 'string' ? JSON.parse(stripeConfig.value) : stripeConfig.value)
      : {};

    const monthlyPrices = {
      PRO: pConfig.plans?.pro_monthly?.amount || sConfig.plans?.pro_monthly?.amount / 100 || 29,
      ENTERPRISE: pConfig.plans?.enterprise_monthly?.amount || sConfig.plans?.enterprise_monthly?.amount / 100 || 99,
    };

    let mrr = 0;
    let proCount = 0;
    let enterpriseCount = 0;

    activeSubscriptions.forEach((sub) => {
      if (sub.tier === 'PRO') {
        mrr += monthlyPrices.PRO;
        proCount++;
      } else if (sub.tier === 'ENTERPRISE') {
        mrr += monthlyPrices.ENTERPRISE;
        enterpriseCount++;
      }
    });

    // Calculate monthly payment totals for the last 12 months
    const monthlyRevenue = [];
    for (let i = 11; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59);

      const payments = await prisma.payment.aggregate({
        where: {
          status: 'SUCCEEDED',
          createdAt: { gte: startOfMonth, lte: endOfMonth },
          subscription: {
            user: payingCustomerUserWhere,
          },
        },
        _sum: { amount: true },
        _count: true,
      });

      monthlyRevenue.push({
        month: startOfMonth.toISOString().substring(0, 7),
        revenue: payments._sum.amount ? parseFloat(payments._sum.amount) : 0,
        transactions: payments._count,
      });
    }

    // Calculate churn (canceled in last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const churned = await prisma.subscription.count({
      where: {
        status: 'CANCELED',
        tier: { not: 'FREE' },
        updatedAt: { gte: thirtyDaysAgo },
        user: payingCustomerUserWhere,
      },
    });

    const totalPaid = proCount + enterpriseCount;
    const churnRate = totalPaid > 0 ? ((churned / totalPaid) * 100).toFixed(2) : 0;

    return success({
      mrr: Math.round(mrr * 100) / 100,
      arr: Math.round(mrr * 12 * 100) / 100,
      currency: 'EUR',
      subscribers: {
        pro: proCount,
        enterprise: enterpriseCount,
        total: totalPaid,
      },
      churn: {
        count: churned,
        rate: parseFloat(churnRate),
      },
      monthlyRevenue,
    });
  } catch (error) {
    console.error('MRR stats error:', error);
    return serverError('Failed to fetch MRR statistics');
  }
};
