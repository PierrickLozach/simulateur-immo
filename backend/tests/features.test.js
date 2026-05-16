const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('Feature Flags - Check Access Handler', () => {
  let handler;
  let mockPrisma;

  const mockUser = {
    id: 'user-1',
    cognitoId: 'cog-1',
    email: 'test@example.com',
    role: 'USER',
    status: 'ACTIVE',
    subscription: { tier: 'FREE', status: 'ACTIVE' },
  };

  beforeEach(() => {
    mockPrisma = {
      user: { findUnique: sinon.stub().resolves(mockUser) },
      feature: { findUnique: sinon.stub() },
    };

    handler = proxyquire('../src/functions/features/checkAccess', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../middleware/auth': {
        authenticateUser: sinon.stub().resolves({ user: mockUser }),
      },
    });
  });

  afterEach(() => sinon.restore());

  it('should return hasAccess true for free features on free tier', async () => {
    mockPrisma.feature.findUnique.resolves({
      key: 'dashboard_analytics',
      enabled: true,
      requiredTier: 'FREE',
      trials: [],
    });

    const event = {
      pathParameters: { featureKey: 'dashboard_analytics' },
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1', email: 'test@example.com' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.hasAccess).to.be.true;
    expect(body.data.reason).to.equal('subscription');
  });

  it('should return hasAccess false for pro features on free tier', async () => {
    mockPrisma.feature.findUnique.resolves({
      key: 'api_access',
      enabled: true,
      requiredTier: 'PRO',
      trials: [],
    });

    const event = {
      pathParameters: { featureKey: 'api_access' },
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1', email: 'test@example.com' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.hasAccess).to.be.false;
    expect(body.data.reason).to.equal('upgrade_required');
  });

  it('should return hasAccess true when user has active trial', async () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 7);

    mockPrisma.feature.findUnique.resolves({
      key: 'api_access',
      enabled: true,
      requiredTier: 'PRO',
      trials: [{ isActive: true, expiresAt: futureDate }],
    });

    const event = {
      pathParameters: { featureKey: 'api_access' },
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1', email: 'test@example.com' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(body.data.hasAccess).to.be.true;
    expect(body.data.reason).to.equal('trial');
  });

  it('should return 404 for non-existent feature', async () => {
    mockPrisma.feature.findUnique.resolves(null);

    const event = {
      pathParameters: { featureKey: 'nonexistent' },
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1', email: 'test@example.com' } } } },
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(404);
  });

  it('should deny access when feature is disabled', async () => {
    mockPrisma.feature.findUnique.resolves({
      key: 'disabled_feature',
      enabled: false,
      requiredTier: 'FREE',
      trials: [],
    });

    const event = {
      pathParameters: { featureKey: 'disabled_feature' },
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1', email: 'test@example.com' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(body.data.hasAccess).to.be.false;
    expect(body.data.reason).to.equal('feature_disabled');
  });

  it('should grant admin access even when tier or feature status would block regular users', async () => {
    const adminUser = {
      ...mockUser,
      role: 'ADMIN',
      subscription: { tier: 'FREE', status: 'ACTIVE' },
    };

    handler = proxyquire('../src/functions/features/checkAccess', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../middleware/auth': {
        authenticateUser: sinon.stub().resolves({ user: adminUser }),
      },
    });

    mockPrisma.feature.findUnique.resolves({
      id: 'feature-1',
      key: 'enterprise_only_feature',
      enabled: false,
      requiredTier: 'ENTERPRISE',
      rolloutPercentage: 0,
      trials: [],
    });

    const event = {
      pathParameters: { featureKey: 'enterprise_only_feature' },
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1', email: 'test@example.com' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.hasAccess).to.be.true;
    expect(body.data.reason).to.equal('admin_override');
  });

  it('should grant admin access when a feature key is not yet created', async () => {
    const adminUser = {
      ...mockUser,
      role: 'SUPER_ADMIN',
    };

    handler = proxyquire('../src/functions/features/checkAccess', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../middleware/auth': {
        authenticateUser: sinon.stub().resolves({ user: adminUser }),
      },
    });

    mockPrisma.feature.findUnique.resolves(null);

    const event = {
      pathParameters: { featureKey: 'new_feature' },
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1', email: 'test@example.com' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.hasAccess).to.be.true;
    expect(body.data.reason).to.equal('admin_override');
    expect(body.data.featureMissing).to.be.true;
  });
});
