const { getPrismaClient } = require('../../utils/db');
const { getJsonCache, setJsonCache } = require('../../utils/cache');
const { success, serverError } = require('../../utils/response');

/**
 * List all blog categories (public endpoint).
 * GET /api/v1/blog/categories
 */
module.exports.handler = async () => {
  try {
    const cacheKey = 'blog:categories:v1';
    const cachedCategories = await getJsonCache(cacheKey);
    if (cachedCategories) {
      return success(cachedCategories);
    }

    const prisma = getPrismaClient();

    const categories = await prisma.blogCategory.findMany({
      include: {
        _count: { select: { posts: true } },
      },
      orderBy: { name: 'asc' },
    });

    const responseData = categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      postCount: cat._count.posts,
    }));

    await setJsonCache(cacheKey, responseData, 600);
    return success(responseData);
  } catch (error) {
    console.error('List categories error:', error);
    return serverError('Failed to fetch categories');
  }
};
