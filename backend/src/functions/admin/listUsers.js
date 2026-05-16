const { getPrismaClient } = require('../../utils/db');
const { requireAdmin } = require('../../middleware/auth');
const { success, serverError } = require('../../utils/response');
const { validatePagination } = require('../../utils/validators');

/**
 * List all users (admin only).
 * GET /api/v1/admin/users
 *
 * Query: { page, limit, search, role, status, tier }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;

    const params = event.queryStringParameters || {};
    const { page, limit, skip } = validatePagination(params.page, params.limit);
    const { search, role, status, tier } = params;

    const prisma = getPrismaClient();
    const where = {};

    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (role) where.role = role;
    if (status) where.status = status;
    if (tier) where.subscription = { is: { tier } };

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: { subscription: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    return success(
      users.map((u) => ({
        id: u.id,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        role: u.role,
        status: u.status,
        emailVerified: u.emailVerified,
        mfaEnabled: u.mfaEnabled,
        locale: u.locale,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        subscription: {
          tier: u.subscription?.tier || 'FREE',
          status: u.subscription?.status || 'ACTIVE',
        },
      })),
      { pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }
    );
  } catch (error) {
    console.error('List users error:', error);
    return serverError('Failed to fetch users');
  }
};
