const { getPrismaClient } = require('../../utils/db');
const { requireAdmin } = require('../../middleware/auth');
const { success, serverError } = require('../../utils/response');
const { validatePagination } = require('../../utils/validators');

/**
 * List blog posts for admin (includes drafts/archived).
 * GET /api/v1/admin/blog/posts
 *
 * Query: { page, limit, search, status, locale }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;

    const params = event.queryStringParameters || {};
    const { page, limit, skip } = validatePagination(params.page, params.limit);

    const where = {};
    if (params.status) where.status = params.status;
    if (params.locale) where.locale = params.locale;
    if (params.search) {
      where.OR = [
        { title: { contains: params.search, mode: 'insensitive' } },
        { excerpt: { contains: params.search, mode: 'insensitive' } },
        { content: { contains: params.search, mode: 'insensitive' } },
      ];
    }

    const prisma = getPrismaClient();

    const [posts, total] = await Promise.all([
      prisma.blogPost.findMany({
        where,
        include: {
          author: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
            },
          },
          categories: { include: { category: true } },
          tags: { include: { tag: true } },
        },
        orderBy: { updatedAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.blogPost.count({ where }),
    ]);

    const data = posts.map((post) => ({
      id: post.id,
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      content: post.content,
      featuredImage: post.featuredImage,
      status: post.status,
      publishedAt: post.publishedAt,
      locale: post.locale,
      metaTitle: post.metaTitle,
      metaDescription: post.metaDescription,
      author: post.author,
      categories: post.categories.map((pc) => pc.category),
      tags: post.tags.map((pt) => pt.tag),
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
    }));

    return success(data, {
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Admin list blog posts error:', error);
    return serverError('Failed to fetch blog posts');
  }
};
