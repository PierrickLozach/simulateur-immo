const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('Audit - Track Handler', () => {
  let handler;
  let createAuditLogStub;
  let consentLookupStub;

  const mockUser = {
    id: 'user-1',
    cognitoId: 'cog-user-1',
    email: 'user@example.com',
    role: 'USER',
    subscription: { tier: 'FREE' },
  };

  beforeEach(() => {
    createAuditLogStub = sinon.stub().resolves();
    consentLookupStub = sinon.stub().resolves({ id: 'consent-1' });

    handler = proxyquire('../src/functions/audit/track', {
      '../../middleware/auth': {
        authenticateUser: sinon.stub().resolves({ user: mockUser }),
      },
      '../../utils/db': {
        getPrismaClient: sinon.stub().returns({
          userConsent: {
            findFirst: consentLookupStub,
          },
        }),
      },
      '../../utils/audit': {
        createAuditLog: createAuditLogStub,
        getClientInfo: sinon.stub().returns({ ipAddress: '127.0.0.1', userAgent: 'test-agent' }),
      },
    });
  });

  afterEach(() => sinon.restore());

  it('should track a page view', async () => {
    const event = {
      body: JSON.stringify({
        type: 'PAGE_VIEW',
        path: '/dashboard',
        title: 'Dashboard',
      }),
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.tracked).to.equal(true);
    expect(createAuditLogStub.calledOnce).to.equal(true);
    expect(consentLookupStub.calledOnce).to.equal(true);
    const payload = createAuditLogStub.firstCall.args[0];
    expect(payload.action).to.equal('PAGE_VIEW');
    expect(payload.entity).to.equal('page');
    expect(payload.entityId).to.equal('/dashboard');
  });

  it('should reject invalid path', async () => {
    const event = {
      body: JSON.stringify({
        type: 'PAGE_VIEW',
        path: 'dashboard',
      }),
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(400);
  });

  it('should accept client error telemetry events', async () => {
    const event = {
      body: JSON.stringify({
        type: 'CLIENT_ERROR',
        path: '/dashboard',
        metadata: {
          source: 'api',
          message: 'Something failed',
          status: 500,
          stack: 'line1\nline2',
        },
      }),
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(200);
    expect(createAuditLogStub.calledOnce).to.equal(true);
    const payload = createAuditLogStub.firstCall.args[0];
    expect(payload.action).to.equal('CLIENT_ERROR');
    expect(payload.entity).to.equal('client_error');
    expect(payload.newValues.metadata.source).to.equal('api');
  });
});
