const { getPrismaClient } = require('../../utils/db');
const { getJsonCache, setJsonCache } = require('../../utils/cache');
const { success, badRequest, serverError } = require('../../utils/response');
const { validatePagination, isValidLocale, isValidSlug } = require('../../utils/validators');

/**
 * List published blog posts (public endpoint).
 * GET /api/v1/blog/posts
 *
 * Query: { page, limit, category, tag, search, locale }
 */
module.exports.handler = async (event) => {
  try {
    const params = event.queryStringParameters || {};
    const { page, limit, skip } = validatePagination(params.page, params.limit);
    const { category, tag, search, locale } = params;

    if (category && !isValidSlug(category)) {
      return badRequest('Invalid category');
    }
    if (tag && !isValidSlug(tag)) {
      return badRequest('Invalid tag');
    }
    if (locale && !isValidLocale(locale)) {
      return badRequest('Invalid locale');
    }
    if (search && String(search).length > 200) {
      return badRequest('Search query too long');
    }
    const cachePayload = {
      page,
      limit,
      category: category || '',
      tag: tag || '',
      search: search || '',
      locale: locale || '',
    };
    const cacheKey = `blog:listPosts:v1:${Buffer.from(JSON.stringify(cachePayload)).toString('base64url')}`;

    const cached = await getJsonCache(cacheKey);
    if (cached) {
      return success(cached.posts, cached.meta);
    }

    const prisma = getPrismaClient();

    const where = { status: 'PUBLISHED' };

    if (category) {
      where.categories = { some: { category: { slug: category } } };
    }

    if (tag) {
      where.tags = { some: { tag: { slug: tag } } };
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { excerpt: { contains: search, mode: 'insensitive' } },
        { content: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (locale) {
      where.locale = locale;
    }

    const [posts, total] = await Promise.all([
      prisma.blogPost.findMany({
        where,
        include: {
          author: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
          categories: { include: { category: true } },
          tags: { include: { tag: true } },
        },
        orderBy: { publishedAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.blogPost.count({ where }),
    ]);

    const formattedPosts = posts.map((post) => ({
      id: post.id,
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      featuredImage: post.featuredImage,
      publishedAt: post.publishedAt,
      locale: post.locale,
      author: post.author,
      categories: post.categories.map((pc) => pc.category),
      tags: post.tags.map((pt) => pt.tag),
    }));

    const meta = {
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };

    await setJsonCache(cacheKey, { posts: formattedPosts, meta }, 120);
    return success(formattedPosts, meta);
  } catch (error) {
    console.error('List posts error:', error);
    return serverError('Failed to fetch blog posts');
  }
};
