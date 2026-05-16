const slugify = require('slugify');
const sanitizeHtml = require('sanitize-html');
const { getPrismaClient } = require('../../utils/db');
const { deleteCacheByPrefix, deleteCacheKey } = require('../../utils/cache');
const { requireAdmin } = require('../../middleware/auth');
const { success, badRequest, notFound, serverError } = require('../../utils/response');
const {
  isValidUuid,
  sanitizeStringWithLimit,
  isValidLocale,
  isValidHttpUrl,
} = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { parseJsonBody } = require('../../utils/security');

/**
 * Update a blog post (admin only).
 * PUT /api/v1/blog/posts/{id}
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const { id } = event.pathParameters || {};
    if (!id || !isValidUuid(id)) return badRequest('Invalid post ID');

    const prisma = getPrismaClient();
    const existingPost = await prisma.blogPost.findUnique({ where: { id } });
    if (!existingPost) return notFound('Post not found');

    const { value: body, error: bodyError } = parseJsonBody(event);
    if (bodyError) return badRequest(bodyError);
    const {
      title, content, excerpt, featuredImage, status,
      categoryIds, tagIds, locale, metaTitle, metaDescription,
    } = body;

    const updateData = {};

    if (title !== undefined) {
      updateData.title = sanitizeStringWithLimit(title, 200);
      updateData.slug = slugify(title, { lower: true, strict: true });
      // Check slug uniqueness
      const slugExists = await prisma.blogPost.findFirst({
        where: { slug: updateData.slug, id: { not: id } },
      });
      if (slugExists) {
        updateData.slug = `${updateData.slug}-${Date.now()}`;
      }
    }

    if (content !== undefined) {
      updateData.content = sanitizeHtml(content, {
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
        },
        allowedSchemes: ['http', 'https', 'mailto'],
        allowedSchemesByTag: {
          img: ['http', 'https'],
          iframe: ['https'],
        },
        allowedIframeHostnames: ['www.youtube.com', 'youtube.com', 'player.vimeo.com'],
      });
    }

    if (excerpt !== undefined) updateData.excerpt = sanitizeStringWithLimit(excerpt, 500);
    if (featuredImage !== undefined) {
      if (featuredImage && !isValidHttpUrl(featuredImage, { allowHttp: process.env.NODE_ENV !== 'production' })) {
        return badRequest('Invalid featured image URL');
      }
      updateData.featuredImage = featuredImage;
    }
    if (metaTitle !== undefined) updateData.metaTitle = sanitizeStringWithLimit(metaTitle, 200);
    if (metaDescription !== undefined) updateData.metaDescription = sanitizeStringWithLimit(metaDescription, 300);
    if (locale !== undefined) {
      if (!isValidLocale(locale)) return badRequest('Invalid locale');
      updateData.locale = locale;
    }

    if (status !== undefined) {
      const validStatuses = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];
      if (!validStatuses.includes(status)) {
        return badRequest('Invalid status');
      }
      updateData.status = status;
      if (status === 'PUBLISHED' && !existingPost.publishedAt) {
        updateData.publishedAt = new Date();
      }
    }

    // Update categories if provided
    if (categoryIds !== undefined) {
      await prisma.blogPostCategory.deleteMany({ where: { postId: id } });
      if (categoryIds.length > 0) {
        await prisma.blogPostCategory.createMany({
          data: categoryIds.map((categoryId) => ({ postId: id, categoryId })),
        });
      }
    }

    // Update tags if provided
    if (tagIds !== undefined) {
      await prisma.blogPostTag.deleteMany({ where: { postId: id } });
      if (tagIds.length > 0) {
        await prisma.blogPostTag.createMany({
          data: tagIds.map((tagId) => ({ postId: id, tagId })),
        });
      }
    }

    const updatedPost = await prisma.blogPost.update({
      where: { id },
      data: updateData,
      include: {
        author: { select: { id: true, firstName: true, lastName: true } },
        categories: { include: { category: true } },
        tags: { include: { tag: true } },
      },
    });

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'UPDATE_BLOG_POST',
      entity: 'blog_post',
      entityId: id,
      oldValues: { title: existingPost.title, status: existingPost.status },
      newValues: updateData,
      ...clientInfo,
    });

    await Promise.all([
      deleteCacheByPrefix('blog:'),
      deleteCacheKey('admin:dashboard:v1'),
    ]);

    return success({
      id: updatedPost.id,
      title: updatedPost.title,
      slug: updatedPost.slug,
      excerpt: updatedPost.excerpt,
      content: updatedPost.content,
      featuredImage: updatedPost.featuredImage,
      status: updatedPost.status,
      publishedAt: updatedPost.publishedAt,
      locale: updatedPost.locale,
      author: updatedPost.author,
      categories: updatedPost.categories.map((pc) => pc.category),
      tags: updatedPost.tags.map((pt) => pt.tag),
    });
  } catch (error) {
    console.error('Update post error:', error);
    return serverError('Failed to update blog post');
  }
};
