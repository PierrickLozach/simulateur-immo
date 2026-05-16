const slugify = require('slugify');
const sanitizeHtml = require('sanitize-html');
const { getPrismaClient } = require('../../utils/db');
const { deleteCacheByPrefix, deleteCacheKey } = require('../../utils/cache');
const { requireAdmin } = require('../../middleware/auth');
const { created, badRequest, serverError } = require('../../utils/response');
const {
  validateRequired,
  sanitizeStringWithLimit,
  isValidLocale,
  isValidHttpUrl,
} = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { parseJsonBody } = require('../../utils/security');

/**
 * Create a new blog post (admin only).
 * POST /api/v1/blog/posts
 *
 * Body: { title, content, excerpt, featuredImage, status, categoryIds, tagIds, locale, metaTitle, metaDescription }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const { value: body, error: bodyError } = parseJsonBody(event);
    if (bodyError) return badRequest(bodyError);

    const errors = validateRequired(body, ['title', 'content']);
    if (errors.length > 0) return badRequest('Validation failed', errors);

    const {
      title,
      content,
      excerpt,
      featuredImage,
      status = 'DRAFT',
      categoryIds = [],
      tagIds = [],
      locale = 'en',
      metaTitle,
      metaDescription,
    } = body;

    const validStatuses = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];
    if (!validStatuses.includes(status)) {
      return badRequest('Invalid status. Must be DRAFT, PUBLISHED, or ARCHIVED');
    }

    if (!isValidLocale(locale)) {
      return badRequest('Invalid locale');
    }

    if (featuredImage && !isValidHttpUrl(featuredImage, { allowHttp: process.env.NODE_ENV !== 'production' })) {
      return badRequest('Invalid featured image URL');
    }

    // Generate unique slug
    let slug = slugify(title, { lower: true, strict: true });
    const prisma = getPrismaClient();

    const existingSlug = await prisma.blogPost.findUnique({ where: { slug } });
    if (existingSlug) {
      slug = `${slug}-${Date.now()}`;
    }

    // Sanitize HTML content
    const sanitizedContent = sanitizeHtml(content, {
      allowedTags: sanitizeHtml.defaults.allowedTags.concat([
        'img', 'h1', 'h2', 'h3', 'figure', 'figcaption', 'iframe',
        'video', 'source', 'pre', 'code', 'span',
      ]),
        allowedAttributes: {
          ...sanitizeHtml.defaults.allowedAttributes,
          img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
          a: ['href', 'name', 'target', 'rel'],
          iframe: ['src', 'width', 'height', 'frameborder', 'allowfullscreen', 'allow'],
          span: ['class'],
          code: ['class'],
          pre: ['class'],
        },
        allowedSchemes: ['http', 'https', 'mailto'],
        allowedSchemesByTag: {
          img: ['http', 'https'],
          iframe: ['https'],
        },
        allowedIframeHostnames: ['www.youtube.com', 'youtube.com', 'player.vimeo.com'],
      });

    const post = await prisma.blogPost.create({
      data: {
        authorId: user.id,
        title: sanitizeStringWithLimit(title, 200),
        slug,
        excerpt: excerpt ? sanitizeStringWithLimit(excerpt, 500) : null,
        content: sanitizedContent,
        featuredImage: featuredImage || null,
        status,
        publishedAt: status === 'PUBLISHED' ? new Date() : null,
        locale,
        metaTitle: metaTitle ? sanitizeStringWithLimit(metaTitle, 200) : null,
        metaDescription: metaDescription ? sanitizeStringWithLimit(metaDescription, 300) : null,
        categories: {
          create: categoryIds.map((categoryId) => ({ categoryId })),
        },
        tags: {
          create: tagIds.map((tagId) => ({ tagId })),
        },
      },
      include: {
        author: { select: { id: true, firstName: true, lastName: true } },
        categories: { include: { category: true } },
        tags: { include: { tag: true } },
      },
    });

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'CREATE_BLOG_POST',
      entity: 'blog_post',
      entityId: post.id,
      newValues: { title: post.title, status: post.status },
      ...clientInfo,
    });

    await Promise.all([
      deleteCacheByPrefix('blog:'),
      deleteCacheKey('admin:dashboard:v1'),
    ]);

    return created({
      id: post.id,
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      content: post.content,
      featuredImage: post.featuredImage,
      status: post.status,
      publishedAt: post.publishedAt,
      locale: post.locale,
      author: post.author,
      categories: post.categories.map((pc) => pc.category),
      tags: post.tags.map((pt) => pt.tag),
    });
  } catch (error) {
    console.error('Create post error:', error);
    return serverError('Failed to create blog post');
  }
};
