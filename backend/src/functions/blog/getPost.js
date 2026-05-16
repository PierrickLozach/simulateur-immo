const { getPrismaClient } = require('../../utils/db');
const { getJsonCache, setJsonCache } = require('../../utils/cache');
const { success, notFound, badRequest, serverError } = require('../../utils/response');
const { isValidSlug } = require('../../utils/validators');

/**
 * Get a single blog post by slug (public endpoint).
 * GET /api/v1/blog/posts/{slug}
 */
module.exports.handler = async (event) => {
  try {
    const { slug } = event.pathParameters || {};

    if (!slug) {
      return notFound('Post not found');
    }

    if (!isValidSlug(slug)) {
      return badRequest('Invalid post slug');
    }

    const cacheKey = `blog:getPost:v1:${slug}`;
    const cachedPost = await getJsonCache(cacheKey);
    if (cachedPost) {
      return success(cachedPost);
    }

    const prisma = getPrismaClient();

    const post = await prisma.blogPost.findUnique({
      where: { slug },
      include: {
        author: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
        categories: { include: { category: true } },
        tags: { include: { tag: true } },
      },
    });

    if (!post || post.status !== 'PUBLISHED') {
      return notFound('Post not found');
    }

    const responseData = {
      id: post.id,
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      content: post.content,
      featuredImage: post.featuredImage,
      metaTitle: post.metaTitle,
      metaDescription: post.metaDescription,
      publishedAt: post.publishedAt,
      locale: post.locale,
      author: post.author,
      categories: post.categories.map((pc) => pc.category),
      tags: post.tags.map((pt) => pt.tag),
    };

    await setJsonCache(cacheKey, responseData, 300);
    return success(responseData);
  } catch (error) {
    console.error('Get post error:', error);
    return serverError('Failed to fetch post');
  }
};
