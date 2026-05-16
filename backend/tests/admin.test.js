const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('Admin - Dashboard Handler', () => {
  let handler;
  let mockPrisma;

  const mockAdmin = {
    id: 'admin-1', cognitoId: 'cog-admin', email: 'admin@example.com',
    role: 'ADMIN', status: 'ACTIVE', subscription: { tier: 'FREE' },
  };

  beforeEach(() => {
    mockPrisma = {
      user: {
        findUnique: sinon.stub().resolves(mockAdmin),
        count: sinon.stub(),
      },
      subscription: { count: sinon.stub() },
      feedback: { count: sinon.stub() },
      blogPost: { count: sinon.stub() },
      systemConfig: { findMany: sinon.stub() },
      auditLog: { count: sinon.stub() },
    };

    // Setup count stubs to return different values based on where clause
    mockPrisma.user.count
      .withArgs(sinon.match({ where: { status: { not: 'DELETED' } } })).resolves(150)
      .withArgs(sinon.match({ where: sinon.match.has('lastLoginAt') })).resolves(80)
      .withArgs(sinon.match({ where: sinon.match.has('createdAt') })).resolves(25);

    mockPrisma.subscription.count
      .withArgs().resolves(150)
      .withArgs(sinon.match({ where: { tier: 'PRO', status: 'ACTIVE' } })).resolves(30)
      .withArgs(sinon.match({ where: { tier: 'ENTERPRISE', status: 'ACTIVE' } })).resolves(5);

    mockPrisma.feedback.count
      .withArgs().resolves(45)
      .withArgs(sinon.match({ where: { status: 'NEW' } })).resolves(12);

    mockPrisma.blogPost.count
      .withArgs().resolves(20)
      .withArgs(sinon.match({ where: { status: 'PUBLISHED' } })).resolves(15);

    mockPrisma.systemConfig.findMany.resolves([
      { key: 'payment_provider', value: JSON.stringify({ active: 'paddle', fallback: 'stripe' }) },
      { key: 'paddle_config', value: JSON.stringify({ plans: { pro_monthly: { priceId: 'pri_1' } } }) },
      { key: 'stripe_config', value: JSON.stringify({ plans: { pro_monthly: { priceId: '' } } }) },
      { key: 'zendesk_config', value: JSON.stringify({ enabled: true, chatKey: 'key', subdomain: 'acme' }) },
      { key: 'social_login_config', value: JSON.stringify({ google: { enabled: true }, github: { enabled: true } }) },
      {
        key: 'cognito_security_config',
        value: JSON.stringify({ requireMfaForAdmins: true, requireMfaForAllUsers: false }),
      },
    ]);
    mockPrisma.auditLog.count.resolves(100);

    handler = proxyquire('../src/functions/admin/dashboard', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../middleware/auth': {
        requireAdmin: sinon.stub().resolves({ user: mockAdmin }),
      },
    });
  });

  afterEach(() => sinon.restore());

  it('should return dashboard statistics for admin user', async () => {
    const event = {
      headers: { Authorization: 'Bearer admin-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-admin' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.success).to.be.true;
    expect(body.data).to.have.property('users');
    expect(body.data).to.have.property('subscriptions');
    expect(body.data).to.have.property('feedback');
    expect(body.data).to.have.property('blog');
    expect(body.data).to.have.property('kpi');
    expect(body.data).to.have.property('charts');
    expect(body.data).to.have.property('integrations');
  });

  it('should respect requested range and include range-scoped fields', async () => {
    const event = {
      headers: { Authorization: 'Bearer admin-token' },
      queryStringParameters: { range: 'last_year' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-admin' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.range.key).to.equal('last_year');
    expect(body.data.range).to.have.property('hours');
    expect(body.data.users).to.have.property('inRange');
    expect(body.data.users).to.have.property('newInRange');
    expect(body.data.subscriptions).to.have.property('proInRange');
    expect(body.data.feedback).to.have.property('totalInRange');
    expect(body.data.blog).to.have.property('publishedInRange');
    expect(body.data.integrations.audit).to.have.property('pageViewsInRange');
    expect(body.data.kpi).to.have.property('newUsers');
    expect(body.data.charts).to.have.property('activityPulse');
  });

  it('should deny access to non-admin users', async () => {
    const nonAdminHandler = proxyquire('../src/functions/admin/dashboard', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../middleware/auth': {
        requireAdmin: sinon.stub().resolves({
          error: { statusCode: 403, body: JSON.stringify({ success: false, error: { message: 'Forbidden' } }) },
        }),
      },
    });

    const event = {
      headers: { Authorization: 'Bearer user-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-user' } } } },
    };

    const result = await nonAdminHandler.handler(event);
    expect(result.statusCode).to.equal(403);
  });
});

describe('Admin - Update User Handler', () => {
  let handler;
  let mockPrisma;

  const mockAdmin = {
    id: 'admin-1', role: 'ADMIN', status: 'ACTIVE',
    subscription: { tier: 'FREE' },
  };

  beforeEach(() => {
    mockPrisma = {
      user: {
        findUnique: sinon.stub(),
        update: sinon.stub(),
      },
    };

    handler = proxyquire('../src/functions/admin/updateUser', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../middleware/auth': {
        requireAdmin: sinon.stub().resolves({ user: mockAdmin }),
      },
      '../../utils/audit': {
        createAuditLog: sinon.stub().resolves(),
        getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
      },
      '../../utils/validators': {
        isValidUuid: sinon.stub().returns(true),
      },
    });
  });

  afterEach(() => sinon.restore());

  it('should update user role to ADMIN', async () => {
    const targetUser = { id: 'user-2', role: 'USER', status: 'ACTIVE' };
    mockPrisma.user.findUnique.resolves(targetUser);
    mockPrisma.user.update.resolves({ ...targetUser, role: 'ADMIN', subscription: { tier: 'FREE' } });

    const event = {
      pathParameters: { id: 'user-2' },
      body: JSON.stringify({ role: 'ADMIN' }),
      headers: { Authorization: 'Bearer admin-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-admin' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.role).to.equal('ADMIN');
  });

  it('should suspend a user', async () => {
    const targetUser = { id: 'user-2', role: 'USER', status: 'ACTIVE' };
    mockPrisma.user.findUnique.resolves(targetUser);
    mockPrisma.user.update.resolves({ ...targetUser, status: 'SUSPENDED', subscription: { tier: 'FREE' } });

    const event = {
      pathParameters: { id: 'user-2' },
      body: JSON.stringify({ status: 'SUSPENDED' }),
      headers: { Authorization: 'Bearer admin-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-admin' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.status).to.equal('SUSPENDED');
  });

  it('should set a user to pending deletion', async () => {
    const targetUser = { id: 'user-2', role: 'USER', status: 'ACTIVE' };
    mockPrisma.user.findUnique.resolves(targetUser);
    mockPrisma.user.update.resolves({
      ...targetUser,
      status: 'PENDING_DELETION',
      subscription: { tier: 'FREE' },
    });

    const event = {
      pathParameters: { id: 'user-2' },
      body: JSON.stringify({ status: 'PENDING_DELETION' }),
      headers: { Authorization: 'Bearer admin-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-admin' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.status).to.equal('PENDING_DELETION');
  });

  it('should return 404 for non-existent user', async () => {
    mockPrisma.user.findUnique.resolves(null);

    const event = {
      pathParameters: { id: '550e8400-e29b-41d4-a716-446655440000' },
      body: JSON.stringify({ role: 'ADMIN' }),
      headers: { Authorization: 'Bearer admin-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-admin' } } } },
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(404);
  });

  it('should reject updates for deleted users', async () => {
    const targetUser = { id: 'user-2', role: 'USER', status: 'DELETED' };
    mockPrisma.user.findUnique.resolves(targetUser);

    const event = {
      pathParameters: { id: 'user-2' },
      body: JSON.stringify({ role: 'ADMIN' }),
      headers: { Authorization: 'Bearer admin-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-admin' } } } },
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(400);
  });

  it('should reject update with no fields', async () => {
    const targetUser = { id: 'user-2', role: 'USER', status: 'ACTIVE' };
    mockPrisma.user.findUnique.resolves(targetUser);

    const event = {
      pathParameters: { id: 'user-2' },
      body: JSON.stringify({}),
      headers: { Authorization: 'Bearer admin-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-admin' } } } },
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(400);
  });
});

describe('Admin - Reset User Password Handler', () => {
  const adminId = '550e8400-e29b-41d4-a716-446655440000';
  const targetId = '550e8400-e29b-41d4-a716-446655440001';
  let mockPrisma;
  let hashPasswordStub;
  let adminSetUserPasswordStub;
  let localBypassHandler;
  let cognitoHandler;

  const mockAdmin = {
    id: adminId,
    role: 'ADMIN',
    status: 'ACTIVE',
    subscription: { tier: 'FREE' },
  };

  beforeEach(() => {
    hashPasswordStub = sinon.stub().resolves('hashed-password');
    adminSetUserPasswordStub = sinon.stub().resolves({});
    mockPrisma = {
      user: {
        findUnique: sinon.stub().resolves({
          id: targetId,
          email: 'user@example.com',
          cognitoId: 'cognito-user-id',
        }),
        update: sinon.stub().resolves({ id: targetId }),
      },
    };

    localBypassHandler = proxyquire('../src/functions/admin/resetUserPassword', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../middleware/auth': {
        requireAdmin: sinon.stub().resolves({ user: mockAdmin }),
      },
      '../../utils/cognito': {
        isCognitoBypassEnabled: () => true,
        adminSetUserPassword: adminSetUserPasswordStub,
      },
      '../../utils/localAuth': {
        hashPassword: hashPasswordStub,
      },
      '../../utils/audit': {
        createAuditLog: sinon.stub().resolves(),
        getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
      },
    });

    cognitoHandler = proxyquire('../src/functions/admin/resetUserPassword', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../middleware/auth': {
        requireAdmin: sinon.stub().resolves({ user: mockAdmin }),
      },
      '../../utils/cognito': {
        isCognitoBypassEnabled: () => false,
        adminSetUserPassword: adminSetUserPasswordStub,
      },
      '../../utils/localAuth': {
        hashPassword: hashPasswordStub,
      },
      '../../utils/audit': {
        createAuditLog: sinon.stub().resolves(),
        getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
      },
    });
  });

  afterEach(() => sinon.restore());

  it('should reset password in local bypass mode', async () => {
    const result = await localBypassHandler.handler({
      pathParameters: { id: targetId },
      body: JSON.stringify({
        newPassword: 'Str0ngP@ssword!',
        confirmPassword: 'Str0ngP@ssword!',
      }),
    });
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.success).to.equal(true);
    expect(hashPasswordStub.calledWith('Str0ngP@ssword!')).to.equal(true);
    expect(mockPrisma.user.update.calledOnce).to.equal(true);
    expect(adminSetUserPasswordStub.called).to.equal(false);
  });

  it('should reset password in Cognito mode', async () => {
    const result = await cognitoHandler.handler({
      pathParameters: { id: targetId },
      body: JSON.stringify({
        newPassword: 'Str0ngP@ssword!',
        confirmPassword: 'Str0ngP@ssword!',
      }),
    });
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.success).to.equal(true);
    expect(adminSetUserPasswordStub.calledOnce).to.equal(true);
    expect(mockPrisma.user.update.called).to.equal(false);
  });

  it('should reject mismatched passwords', async () => {
    const result = await localBypassHandler.handler({
      pathParameters: { id: targetId },
      body: JSON.stringify({
        newPassword: 'Str0ngP@ssword!',
        confirmPassword: 'Diff3rentP@ssword!',
      }),
    });

    expect(result.statusCode).to.equal(400);
  });

  it('should reject weak passwords', async () => {
    const result = await localBypassHandler.handler({
      pathParameters: { id: targetId },
      body: JSON.stringify({
        newPassword: 'weak',
        confirmPassword: 'weak',
      }),
    });

    expect(result.statusCode).to.equal(400);
  });

  it('should return 404 when user does not exist', async () => {
    mockPrisma.user.findUnique.resolves(null);

    const result = await localBypassHandler.handler({
      pathParameters: { id: targetId },
      body: JSON.stringify({
        newPassword: 'Str0ngP@ssword!',
        confirmPassword: 'Str0ngP@ssword!',
      }),
    });

    expect(result.statusCode).to.equal(404);
  });

  it('should reject password reset when user is deleted', async () => {
    mockPrisma.user.findUnique.resolves({
      id: targetId,
      email: 'user@example.com',
      cognitoId: 'cognito-user-id',
      status: 'DELETED',
    });

    const result = await localBypassHandler.handler({
      pathParameters: { id: targetId },
      body: JSON.stringify({
        newPassword: 'Str0ngP@ssword!',
        confirmPassword: 'Str0ngP@ssword!',
      }),
    });

    expect(result.statusCode).to.equal(400);
  });
});

describe('Admin - Delete User Handler', () => {
  let handler;
  let mockPrisma;
  let requireAdminStub;

  const mockAdmin = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    role: 'ADMIN',
    status: 'ACTIVE',
    subscription: { tier: 'FREE' },
  };

  beforeEach(() => {
    mockPrisma = {
      user: {
        findUnique: sinon.stub(),
        update: sinon.stub(),
      },
      subscription: {
        updateMany: sinon.stub().resolves({ count: 1 }),
      },
      oauthToken: {
        deleteMany: sinon.stub().resolves({ count: 0 }),
      },
      socialLogin: {
        deleteMany: sinon.stub().resolves({ count: 0 }),
      },
      featureTrial: {
        deleteMany: sinon.stub().resolves({ count: 0 }),
      },
      userConsent: {
        deleteMany: sinon.stub().resolves({ count: 0 }),
      },
      syncMutation: {
        deleteMany: sinon.stub().resolves({ count: 0 }),
      },
      userSyncState: {
        deleteMany: sinon.stub().resolves({ count: 0 }),
      },
      feedback: {
        updateMany: sinon.stub().resolves({ count: 0 }),
      },
      auditLog: {
        updateMany: sinon.stub().resolves({ count: 0 }),
      },
      gdprRequest: {
        updateMany: sinon.stub().resolves({ count: 0 }),
        create: sinon.stub().resolves({ id: 'gdpr-del-1' }),
      },
    };

    requireAdminStub = sinon.stub().resolves({ user: mockAdmin });

    handler = proxyquire('../src/functions/admin/deleteUser', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../middleware/auth': {
        requireAdmin: requireAdminStub,
      },
      '../../utils/validators': {
        isValidUuid: sinon.stub().returns(true),
        sanitizeStringWithLimit: (value) => String(value || ''),
      },
      '../../utils/cognito': {
        isCognitoBypassEnabled: () => true,
        adminDeleteUser: sinon.stub().resolves(),
      },
      '../../utils/audit': {
        createAuditLog: sinon.stub().resolves(),
        getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
      },
    });
  });

  afterEach(() => sinon.restore());

  it('should pseudonymize and delete a user', async () => {
    const targetUser = {
      id: '550e8400-e29b-41d4-a716-446655440001',
      role: 'USER',
      status: 'ACTIVE',
      email: 'target@example.com',
      cognitoId: 'cognito-target',
      subscription: { tier: 'FREE', status: 'ACTIVE' },
    };
    mockPrisma.user.findUnique.resolves(targetUser);
    mockPrisma.user.update.resolves({
      ...targetUser,
      status: 'DELETED',
      email: 'deleted+550e8400e29b41d4a7164466@redacted.invalid',
      deletedAt: new Date('2026-02-25T00:00:00.000Z'),
    });

    const event = {
      pathParameters: { id: targetUser.id },
      body: JSON.stringify({ reason: 'GDPR request from admin panel' }),
      headers: { Authorization: 'Bearer admin-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-admin' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.success).to.equal(true);
    expect(body.data.status).to.equal('DELETED');
    expect(mockPrisma.user.update.calledOnce).to.equal(true);
    expect(mockPrisma.gdprRequest.create.calledOnce).to.equal(true);
  });

  it('should reject deleting the currently authenticated admin user', async () => {
    const targetUser = {
      id: mockAdmin.id,
      role: 'ADMIN',
      status: 'ACTIVE',
      email: 'admin@example.com',
      cognitoId: 'cognito-admin',
      subscription: { tier: 'FREE', status: 'ACTIVE' },
    };
    mockPrisma.user.findUnique.resolves(targetUser);

    const result = await handler.handler({
      pathParameters: { id: mockAdmin.id },
      body: JSON.stringify({ reason: 'test' }),
    });

    expect(result.statusCode).to.equal(400);
    expect(mockPrisma.user.update.called).to.equal(false);
  });

  it('should reject deleting a super admin when requester is not super admin', async () => {
    const targetUser = {
      id: '550e8400-e29b-41d4-a716-446655440099',
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      email: 'super-admin@example.com',
      cognitoId: 'cognito-super-admin',
      subscription: { tier: 'FREE', status: 'ACTIVE' },
    };
    mockPrisma.user.findUnique.resolves(targetUser);

    const result = await handler.handler({
      pathParameters: { id: targetUser.id },
      body: JSON.stringify({ reason: 'test' }),
    });

    expect(result.statusCode).to.equal(403);
    expect(mockPrisma.user.update.called).to.equal(false);
  });
});

describe('Admin - Manage Features Handler', () => {
  let handler;
  let mockPrisma;

  const mockAdmin = {
    id: 'admin-1', role: 'ADMIN', status: 'ACTIVE',
    subscription: { tier: 'FREE' },
  };

  beforeEach(() => {
    mockPrisma = {
      feature: {
        create: sinon.stub(),
        findUnique: sinon.stub(),
        update: sinon.stub(),
      },
    };

    handler = proxyquire('../src/functions/admin/manageFeatures', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../middleware/auth': {
        requireAdmin: sinon.stub().resolves({ user: mockAdmin }),
      },
      '../../utils/audit': {
        createAuditLog: sinon.stub().resolves(),
        getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
      },
      '../../utils/validators': {
        validateRequired: (body, fields) => {
          const errors = [];
          fields.forEach((f) => { if (!body[f]) errors.push({ field: f, message: `${f} required` }); });
          return errors;
        },
        sanitizeString: (s) => s || '',
      },
    });
  });

  afterEach(() => sinon.restore());

  it('should create a new feature flag', async () => {
    const newFeature = {
      id: 'feat-1', key: 'new_feature', name: 'New Feature',
      description: 'A test feature', enabled: false, rolloutPercentage: 0,
      trialDurationDays: 14, requiredTier: 'PRO',
    };
    mockPrisma.feature.create.resolves(newFeature);

    const event = {
      httpMethod: 'POST',
      requestContext: { http: { method: 'POST' }, authorizer: { jwt: { claims: { sub: 'cog-admin' } } } },
      body: JSON.stringify({
        key: 'new_feature',
        name: 'New Feature',
        description: 'A test feature',
        requiredTier: 'PRO',
      }),
      headers: { Authorization: 'Bearer admin-token' },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(201);
    expect(body.data.key).to.equal('new_feature');
    expect(body.data.requiredTier).to.equal('PRO');
  });

  it('should reject feature creation without required fields', async () => {
    const event = {
      httpMethod: 'POST',
      requestContext: { http: { method: 'POST' }, authorizer: { jwt: { claims: { sub: 'cog-admin' } } } },
      body: JSON.stringify({ description: 'Missing key and name' }),
      headers: { Authorization: 'Bearer admin-token' },
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(400);
  });

  it('should update an existing feature', async () => {
    const existing = {
      id: 'feat-1', key: 'existing_feature', enabled: false, rolloutPercentage: 0,
    };
    mockPrisma.feature.findUnique.resolves(existing);
    mockPrisma.feature.update.resolves({ ...existing, enabled: true, rolloutPercentage: 50 });

    const event = {
      httpMethod: 'PUT',
      requestContext: { http: { method: 'PUT' }, authorizer: { jwt: { claims: { sub: 'cog-admin' } } } },
      pathParameters: { id: 'feat-1' },
      body: JSON.stringify({ enabled: true, rolloutPercentage: 50 }),
      headers: { Authorization: 'Bearer admin-token' },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.enabled).to.be.true;
    expect(body.data.rolloutPercentage).to.equal(50);
  });
});
