const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('GDPR - Manage Consent Handler', () => {
  let handler;
  let mockPrisma;

  const mockUser = {
    id: 'user-1',
    cognitoId: 'cog-1',
    email: 'test@example.com',
    role: 'USER',
    status: 'ACTIVE',
    subscription: { tier: 'FREE' },
  };

  beforeEach(() => {
    mockPrisma = {
      user: { findUnique: sinon.stub().resolves(mockUser) },
      userConsent: {
        findFirst: sinon.stub().resolves(null),
        create: sinon.stub().resolves({ id: 'consent-1', type: 'MARKETING_EMAIL', granted: true }),
        update: sinon.stub().resolves({}),
      },
      auditLog: { create: sinon.stub().resolves({}) },
    };

    handler = proxyquire('../src/functions/gdpr/manageConsent', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../middleware/auth': {
        authenticateUser: sinon.stub().resolves({ user: mockUser }),
      },
      '../../utils/audit': {
        createAuditLog: sinon.stub().resolves(),
        getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
      },
    });
  });

  afterEach(() => sinon.restore());

  it('should grant marketing consent', async () => {
    const event = {
      body: JSON.stringify({
        consents: [{ type: 'MARKETING_EMAIL', granted: true }],
      }),
      headers: { Authorization: 'Bearer test-token', 'x-forwarded-for': '1.2.3.4' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.success).to.be.true;
    expect(body.data.consents).to.have.lengthOf(1);
    expect(body.data.consents[0].granted).to.be.true;
  });

  it('should revoke existing consent', async () => {
    mockPrisma.userConsent.findFirst.resolves({ id: 'existing-consent', type: 'ANALYTICS', granted: true });

    const event = {
      body: JSON.stringify({
        consents: [{ type: 'ANALYTICS', granted: false }],
      }),
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.consents[0].granted).to.be.false;
    expect(mockPrisma.userConsent.update.calledOnce).to.be.true;
  });

  it('should reject invalid consent type', async () => {
    const event = {
      body: JSON.stringify({
        consents: [{ type: 'INVALID_TYPE', granted: true }],
      }),
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(400);
  });

  it('should reject empty consents array', async () => {
    const event = {
      body: JSON.stringify({ consents: [] }),
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(400);
  });

  it('should handle multiple consent updates at once', async () => {
    const event = {
      body: JSON.stringify({
        consents: [
          { type: 'MARKETING_EMAIL', granted: true },
          { type: 'ANALYTICS', granted: true },
          { type: 'COOKIES', granted: false },
        ],
      }),
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.consents).to.have.lengthOf(3);
  });
});

describe('GDPR - Export Data Handler', () => {
  let handler;
  let mockPrisma;

  const mockUser = {
    id: 'user-1',
    cognitoId: 'cog-1',
    email: 'test@example.com',
    role: 'USER',
    status: 'ACTIVE',
    subscription: { tier: 'FREE' },
  };

  const fullUserData = {
    ...mockUser,
    firstName: 'John',
    lastName: 'Doe',
    locale: 'en',
    themePreference: 'SYSTEM',
    createdAt: new Date(),
    lastLoginAt: new Date(),
    subscription: { tier: 'FREE', status: 'ACTIVE', createdAt: new Date() },
    socialLogins: [],
    feedbacks: [],
    blogPosts: [],
    auditLogs: [],
    featureTrials: [],
    consents: [{ type: 'TERMS_OF_SERVICE', granted: true, grantedAt: new Date(), revokedAt: null }],
    gdprRequests: [],
  };

  beforeEach(() => {
    mockPrisma = {
      user: {
        findUnique: sinon.stub(),
      },
      gdprRequest: {
        findFirst: sinon.stub().resolves(null),
        create: sinon.stub().resolves({ id: 'req-1' }),
        update: sinon.stub().resolves({}),
      },
    };

    // First call is for auth, second is for full data export
    mockPrisma.user.findUnique
      .onFirstCall().resolves(mockUser)
      .onSecondCall().resolves(fullUserData);

    handler = proxyquire('../src/functions/gdpr/exportData', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../middleware/auth': {
        authenticateUser: sinon.stub().resolves({ user: mockUser }),
      },
      '../../utils/audit': {
        createAuditLog: sinon.stub().resolves(),
        getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
      },
      '../../utils/s3': {
        uploadBuffer: sinon.stub().resolves({}),
        getSignedReadUrl: sinon.stub().resolves('https://s3.example.com/export.json'),
      },
      '../../utils/email': {
        sendDataExportReady: sinon.stub().resolves(),
      },
    });
  });

  afterEach(() => sinon.restore());

  it('should create a data export and return download URL', async () => {
    const event = {
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.success).to.be.true;
    expect(body.data.status).to.equal('COMPLETED');
    expect(body.data.downloadUrl).to.include('https://');
    expect(body.data.requestId).to.equal('req-1');
  });

  it('should reject if export is already in progress', async () => {
    mockPrisma.gdprRequest.findFirst.resolves({ id: 'existing', status: 'PROCESSING' });

    const event = {
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(409);
  });
});

describe('GDPR - Delete Data Handler', () => {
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
      user: {
        findUnique: sinon.stub().resolves(mockUser),
        update: sinon.stub().resolves({}),
      },
      gdprRequest: {
        findFirst: sinon.stub().resolves(null),
        create: sinon.stub().resolves({ id: 'del-req-1' }),
      },
      subscription: { update: sinon.stub().resolves({}) },
    };

    handler = proxyquire('../src/functions/gdpr/deleteData', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../middleware/auth': {
        authenticateUser: sinon.stub().resolves({ user: mockUser }),
      },
      '../../utils/audit': {
        createAuditLog: sinon.stub().resolves(),
        getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
      },
      '../../utils/email': {
        sendDeletionConfirmation: sinon.stub().resolves(),
      },
    });
  });

  afterEach(() => sinon.restore());

  it('should create deletion request and mark user as pending deletion', async () => {
    const event = {
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.status).to.equal('PENDING');
    expect(body.data.requestId).to.equal('del-req-1');
    expect(mockPrisma.user.update.calledOnce).to.be.true;
  });

  it('should reject if deletion already pending', async () => {
    mockPrisma.gdprRequest.findFirst.resolves({ id: 'existing', status: 'PENDING' });

    const event = {
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(409);
  });
});
