const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, serverError } = require('../../utils/response');
const { validatePagination } = require('../../utils/validators');

/**
 * List user's own feedback submissions.
 * GET /api/v1/feedback
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const params = event.queryStringParameters || {};
    const { page, limit, skip } = validatePagination(params.page, params.limit);

    const prisma = getPrismaClient();

    const [feedbacks, total] = await Promise.all([
      prisma.feedback.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.feedback.count({ where: { userId: user.id } }),
    ]);

    return success(
      feedbacks.map((f) => ({
        id: f.id,
        type: f.type,
        subject: f.subject,
        message: f.message,
        rating: f.rating,
        status: f.status,
        createdAt: f.createdAt,
      })),
      { pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }
    );
  } catch (error) {
    console.error('List feedback error:', error);
    return serverError('Failed to fetch feedback');
  }
};
