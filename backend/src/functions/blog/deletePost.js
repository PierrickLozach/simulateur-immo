const { getPrismaClient } = require('../../utils/db');
const { deleteCacheByPrefix, deleteCacheKey } = require('../../utils/cache');
const { requireAdmin } = require('../../middleware/auth');
const { noContent, badRequest, notFound, serverError } = require('../../utils/response');
const { isValidUuid } = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');

/**
 * Delete a blog post (admin only).
 * DELETE /api/v1/blog/posts/{id}
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const { id } = event.pathParameters || {};
    if (!id || !isValidUuid(id)) return badRequest('Invalid post ID');

    const prisma = getPrismaClient();
    const post = await prisma.blogPost.findUnique({ where: { id } });
    if (!post) return notFound('Post not found');

    await prisma.blogPost.delete({ where: { id } });

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'DELETE_BLOG_POST',
      entity: 'blog_post',
      entityId: id,
      oldValues: { title: post.title, slug: post.slug },
      ...clientInfo,
    });

    await Promise.all([
      deleteCacheByPrefix('blog:'),
      deleteCacheKey('admin:dashboard:v1'),
    ]);

    return noContent();
  } catch (error) {
    console.error('Delete post error:', error);
    return serverError('Failed to delete blog post');
  }
};
