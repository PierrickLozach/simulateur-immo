const { getPrismaClient } = require('../../utils/db');
const { requireAdmin } = require('../../middleware/auth');
const { success, badRequest, serverError } = require('../../utils/response');
const { validatePagination, isValidDateString } = require('../../utils/validators');

/**
 * Get audit logs (admin only).
 * GET /api/v1/admin/audit-logs
 *
 * Query: { page, limit, userId, userEmail, action, entity, path, startDate, endDate }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;

    const params = event.queryStringParameters || {};
    const { page, limit, skip } = validatePagination(params.page, params.limit);

    const prisma = getPrismaClient();
    const where = {};

    if (params.userId) where.userId = params.userId;
    if (params.userEmail) {
      where.user = {
        is: {
          email: {
            contains: params.userEmail,
            mode: 'insensitive',
          },
        },
      };
    }
    if (params.action) where.action = params.action;
    if (params.entity) where.entity = params.entity;
    if (params.path) {
      where.entityId = {
        contains: String(params.path).slice(0, 200),
      };
    }

    if (params.startDate || params.endDate) {
      if (params.startDate && !isValidDateString(params.startDate)) {
        return badRequest('Invalid startDate');
      }
      if (params.endDate && !isValidDateString(params.endDate)) {
        return badRequest('Invalid endDate');
      }
      where.createdAt = {};
      if (params.startDate) where.createdAt.gte = new Date(params.startDate);
      if (params.endDate) where.createdAt.lte = new Date(params.endDate);
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: {
          user: { select: { id: true, email: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return success(logs, {
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Get audit logs error:', error);
    return serverError('Failed to fetch audit logs');
  }
};
