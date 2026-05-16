const slugify = require('slugify');
const { getPrismaClient } = require('../../utils/db');
const { deleteCacheByPrefix, deleteCacheKey } = require('../../utils/cache');
const { requireAdmin } = require('../../middleware/auth');
const { created, badRequest, serverError } = require('../../utils/response');
const { validateRequired, sanitizeString } = require('../../utils/validators');

/**
 * Create a blog category (admin only).
 * POST /api/v1/blog/categories
 *
 * Body: { name, description }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;

    const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body || {};

    const errors = validateRequired(body, ['name']);
    if (errors.length > 0) return badRequest('Validation failed', errors);

    const { name, description } = body;
    const slug = slugify(name, { lower: true, strict: true });

    const prisma = getPrismaClient();

    const existing = await prisma.blogCategory.findUnique({ where: { slug } });
    if (existing) return badRequest('A category with this name already exists');

    const category = await prisma.blogCategory.create({
      data: {
        name: sanitizeString(name),
        slug,
        description: description ? sanitizeString(description) : null,
      },
    });

    await Promise.all([
      deleteCacheByPrefix('blog:'),
      deleteCacheKey('admin:dashboard:v1'),
    ]);

    return created(category);
  } catch (error) {
    console.error('Create category error:', error);
    return serverError('Failed to create category');
  }
};
