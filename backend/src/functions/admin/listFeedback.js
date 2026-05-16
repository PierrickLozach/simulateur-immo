const { getPrismaClient } = require('../../utils/db');
const { requireAdmin } = require('../../middleware/auth');
const { success, serverError } = require('../../utils/response');
const { validatePagination } = require('../../utils/validators');

/**
 * List all feedback (admin only).
 * GET /api/v1/admin/feedback
 *
 * Query: { page, limit, status, type }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;

    const params = event.queryStringParameters || {};
    const { page, limit, skip } = validatePagination(params.page, params.limit);

    const prisma = getPrismaClient();
    const where = {};
    if (params.status) where.status = params.status;
    if (params.type) where.type = params.type;

    const [feedbacks, total] = await Promise.all([
      prisma.feedback.findMany({
        where,
        include: {
          user: { select: { id: true, email: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.feedback.count({ where }),
    ]);

    return success(feedbacks, {
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Admin list feedback error:', error);
    return serverError('Failed to fetch feedback');
  }
};
