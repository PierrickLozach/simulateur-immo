const slugify = require('slugify');
const { getPrismaClient } = require('../../utils/db');
const { deleteCacheByPrefix, deleteCacheKey } = require('../../utils/cache');
const { requireAdmin } = require('../../middleware/auth');
const { created, badRequest, serverError } = require('../../utils/response');
const { validateRequired, sanitizeString } = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');

/**
 * Create a blog tag (admin only).
 * POST /api/v1/blog/tags
 *
 * Body: { name }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body || {};

    const errors = validateRequired(body, ['name']);
    if (errors.length > 0) return badRequest('Validation failed', errors);

    const name = sanitizeString(body.name);
    const slug = slugify(name, { lower: true, strict: true });

    const prisma = getPrismaClient();

    const existing = await prisma.blogTag.findFirst({
      where: {
        OR: [
          { slug },
          { name: { equals: name, mode: 'insensitive' } },
        ],
      },
    });

    if (existing) return badRequest('A tag with this name already exists');

    const tag = await prisma.blogTag.create({
      data: {
        name,
        slug,
      },
    });

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'CREATE_BLOG_TAG',
      entity: 'blog_tag',
      entityId: tag.id,
      newValues: { name: tag.name, slug: tag.slug },
      ...clientInfo,
    });

    await Promise.all([
      deleteCacheByPrefix('blog:'),
      deleteCacheKey('admin:dashboard:v1'),
    ]);

    return created(tag);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Create tag error:', error);
    return serverError('Failed to create tag');
  }
};
