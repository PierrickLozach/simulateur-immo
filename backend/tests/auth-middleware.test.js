const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('Auth Middleware', () => {
  let middleware;
  let mockPrisma;
  let createAuditLogStub;

  beforeEach(() => {
    mockPrisma = {
      user: {
        findUnique: sinon.stub(),
      },
    };
    createAuditLogStub = sinon.stub().resolves();

    middleware = proxyquire('../src/middleware/auth', {
      '../utils/db': { getPrismaClient: () => mockPrisma },
      '../utils/auth': { extractUser: sinon.stub().resolves({ cognitoId: 'cog-1' }) },
      '../utils/audit': {
        createAuditLog: createAuditLogStub,
        getClientInfo: sinon.stub().returns({ ipAddress: '127.0.0.1', userAgent: 'test' }),
      },
    });
  });

  afterEach(() => sinon.restore());

  it('should authenticate user and log API access', async () => {
    mockPrisma.user.findUnique.resolves({
      id: 'user-1',
      cognitoId: 'cog-1',
      email: 'user@example.com',
      role: 'USER',
      status: 'ACTIVE',
      subscription: { tier: 'FREE' },
    });

    const result = await middleware.authenticateUser({
      rawPath: '/api/v1/users/me',
      requestContext: { http: { method: 'GET' } },
    });

    expect(result).to.have.property('user');
    expect(createAuditLogStub.calledOnce).to.equal(true);
    expect(createAuditLogStub.firstCall.args[0].action).to.equal('API_ACCESS');
  });
});

