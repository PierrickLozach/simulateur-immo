const { getPrismaClient } = require('../../utils/db');
const { getJsonCache, setJsonCache } = require('../../utils/cache');
const { success, serverError } = require('../../utils/response');

/**
 * List all blog tags (public endpoint).
 * GET /api/v1/blog/tags
 */
module.exports.handler = async () => {
  try {
    const cacheKey = 'blog:tags:v1';
    const cachedTags = await getJsonCache(cacheKey);
    if (cachedTags) {
      return success(cachedTags);
    }

    const prisma = getPrismaClient();

    const tags = await prisma.blogTag.findMany({
      include: {
        _count: { select: { posts: true } },
      },
      orderBy: { name: 'asc' },
    });

    const responseData = tags.map((tag) => ({
      id: tag.id,
      name: tag.name,
      slug: tag.slug,
      postCount: tag._count.posts,
    }));

    await setJsonCache(cacheKey, responseData, 600);
    return success(responseData);
  } catch (error) {
    console.error('List tags error:', error);
    return serverError('Failed to fetch tags');
  }
};
