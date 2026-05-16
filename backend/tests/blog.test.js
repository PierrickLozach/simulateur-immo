const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('Blog - List Posts Handler', () => {
  let handler;
  let mockPrisma;

  const mockPosts = [
    {
      id: 'post-1',
      title: 'Test Post',
      slug: 'test-post',
      excerpt: 'A test post',
      featuredImage: null,
      publishedAt: new Date(),
      locale: 'en',
      author: { id: 'author-1', firstName: 'John', lastName: 'Doe', avatarUrl: null },
      categories: [{ category: { id: 'cat-1', name: 'Tech', slug: 'tech' } }],
      tags: [{ tag: { id: 'tag-1', name: 'SaaS', slug: 'saas' } }],
    },
  ];

  beforeEach(() => {
    mockPrisma = {
      blogPost: {
        findMany: sinon.stub().resolves(mockPosts),
        count: sinon.stub().resolves(1),
      },
    };

    handler = proxyquire('../src/functions/blog/listPosts', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../utils/cache': {
        getJsonCache: sinon.stub().resolves(null),
        setJsonCache: sinon.stub().resolves(),
      },
    });
  });

  afterEach(() => {
    sinon.restore();
  });

  it('should return paginated list of published posts', async () => {
    const event = { queryStringParameters: { page: '1', limit: '10' } };
    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.success).to.be.true;
    expect(body.data).to.have.lengthOf(1);
    expect(body.pagination.total).to.equal(1);
  });

  it('should filter by category', async () => {
    const event = { queryStringParameters: { category: 'tech' } };
    await handler.handler(event);

    const findManyCall = mockPrisma.blogPost.findMany.firstCall;
    expect(findManyCall.args[0].where.categories).to.exist;
  });

  it('should filter by tag', async () => {
    const event = { queryStringParameters: { tag: 'saas' } };
    await handler.handler(event);

    const findManyCall = mockPrisma.blogPost.findMany.firstCall;
    expect(findManyCall.args[0].where.tags).to.exist;
  });

  it('should support search', async () => {
    const event = { queryStringParameters: { search: 'test' } };
    await handler.handler(event);

    const findManyCall = mockPrisma.blogPost.findMany.firstCall;
    expect(findManyCall.args[0].where.OR).to.have.lengthOf(3);
  });

  it('should handle empty results', async () => {
    mockPrisma.blogPost.findMany.resolves([]);
    mockPrisma.blogPost.count.resolves(0);

    const event = { queryStringParameters: {} };
    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(body.data).to.have.lengthOf(0);
    expect(body.pagination.total).to.equal(0);
  });
});

describe('Blog - Get Post Handler', () => {
  let handler;
  let mockPrisma;

  beforeEach(() => {
    mockPrisma = {
      blogPost: {
        findUnique: sinon.stub(),
      },
    };

    handler = proxyquire('../src/functions/blog/getPost', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
    });
  });

  it('should return a published post by slug', async () => {
    mockPrisma.blogPost.findUnique.resolves({
      id: 'post-1',
      title: 'Test',
      slug: 'test',
      content: '<p>Hello</p>',
      status: 'PUBLISHED',
      author: { id: 'a-1', firstName: 'John', lastName: 'Doe', avatarUrl: null },
      categories: [],
      tags: [],
    });

    const event = { pathParameters: { slug: 'test' } };
    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.title).to.equal('Test');
  });

  it('should return 404 for non-existent post', async () => {
    mockPrisma.blogPost.findUnique.resolves(null);

    const event = { pathParameters: { slug: 'nonexistent' } };
    const result = await handler.handler(event);

    expect(result.statusCode).to.equal(404);
  });

  it('should return 404 for draft post', async () => {
    mockPrisma.blogPost.findUnique.resolves({
      id: 'post-1',
      status: 'DRAFT',
    });

    const event = { pathParameters: { slug: 'draft-post' } };
    const result = await handler.handler(event);

    expect(result.statusCode).to.equal(404);
  });
});
