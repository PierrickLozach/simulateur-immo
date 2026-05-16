const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('Payments - Create Checkout Handler', () => {
  let handler;
  let mockPrisma;
  let authenticateUserStub;
  let createAuditLogStub;

  const mockUser = {
    id: 'user-1',
    cognitoId: 'cog-1',
    email: 'test@example.com',
    locale: 'en',
    role: 'USER',
    status: 'ACTIVE',
    subscription: { tier: 'FREE', status: 'ACTIVE' },
  };

  const mockPaddleConfig = {
    key: 'paddle_config',
    value: {
      sandbox: true,
      vendorId: 'test-vendor',
      plans: {
        pro_monthly: { priceId: 'pri_pro_monthly', amount: 29, currency: 'EUR' },
        pro_yearly: { priceId: 'pri_pro_yearly', amount: 290, currency: 'EUR' },
        enterprise_monthly: { priceId: 'pri_ent_monthly', amount: 99, currency: 'EUR' },
        enterprise_yearly: { priceId: 'pri_ent_yearly', amount: 990, currency: 'EUR' },
      },
    },
  };

  const mockStripeConfig = {
    key: 'stripe_config',
    value: {
      plans: {
        pro_monthly: { priceId: 'price_pro_monthly' },
        pro_yearly: { priceId: 'price_pro_yearly' },
        enterprise_monthly: { priceId: 'price_ent_monthly' },
        enterprise_yearly: { priceId: 'price_ent_yearly' },
      },
    },
  };

  const mockProviderConfig = {
    key: 'payment_provider',
    value: {
      active: 'paddle',
      fallback: 'stripe',
    },
  };

  const buildHandler = (overrides = {}) => proxyquire('../src/functions/payments/createCheckout', {
    '../../utils/db': { getPrismaClient: () => mockPrisma },
    '../../middleware/auth': {
      authenticateUser: authenticateUserStub,
    },
    '../../utils/audit': {
      createAuditLog: createAuditLogStub,
      getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
    },
    stripe: overrides.stripe || require('stripe'),
  });

  beforeEach(() => {
    authenticateUserStub = sinon.stub().resolves({ user: mockUser });
    createAuditLogStub = sinon.stub().resolves();

    mockPrisma = {
      user: { findUnique: sinon.stub().resolves(mockUser) },
      systemConfig: {
        findMany: sinon.stub().resolves([
          mockProviderConfig,
          mockPaddleConfig,
          mockStripeConfig,
        ]),
      },
    };

    handler = buildHandler();

    process.env.PAYMENT_PROVIDER = 'paddle';
    process.env.APP_URL = 'http://localhost:3000';
  });

  afterEach(() => {
    delete process.env.STRIPE_SECRET_KEY;
    sinon.restore();
  });

  it('should create a Paddle checkout session for PRO tier', async () => {
    const event = {
      body: JSON.stringify({ tier: 'PRO', interval: 'monthly' }),
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.success).to.be.true;
    expect(body.data.provider).to.equal('paddle');
    expect(body.data.priceId).to.equal('pri_pro_monthly');
    expect(body.data.customer.email).to.equal('test@example.com');
  });

  it('should create a checkout session for ENTERPRISE yearly', async () => {
    const event = {
      body: JSON.stringify({ tier: 'ENTERPRISE', interval: 'yearly' }),
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.priceId).to.equal('pri_ent_yearly');
  });

  it('should reject invalid tier', async () => {
    const event = {
      body: JSON.stringify({ tier: 'INVALID', interval: 'monthly' }),
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(400);
  });

  it('should reject invalid interval', async () => {
    const event = {
      body: JSON.stringify({ tier: 'PRO', interval: 'weekly' }),
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(400);
  });

  it('should return error when payment provider is not configured', async () => {
    mockPrisma.systemConfig.findMany.resolves([
      mockProviderConfig,
      { key: 'paddle_config', value: { plans: {} } },
      { key: 'stripe_config', value: { plans: {} } },
    ]);

    const event = {
      body: JSON.stringify({ tier: 'PRO', interval: 'monthly' }),
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(400);
  });

  it('should fallback to Stripe when active provider is missing plan config', async () => {
    const stripeCreateSessionStub = sinon.stub().resolves({
      id: 'cs_test_123',
      url: 'https://checkout.stripe.com/c/pay/cs_test_123',
    });

    const stripeFactoryStub = sinon.stub().returns({
      checkout: {
        sessions: {
          create: stripeCreateSessionStub,
        },
      },
    });

    mockPrisma.systemConfig.findMany.resolves([
      mockProviderConfig,
      { key: 'paddle_config', value: { plans: {} } },
      mockStripeConfig,
    ]);

    process.env.STRIPE_SECRET_KEY = 'sk_test_123';
    handler = buildHandler({ stripe: stripeFactoryStub });

    const event = {
      body: JSON.stringify({ tier: 'PRO', interval: 'monthly' }),
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.success).to.be.true;
    expect(body.data.provider).to.equal('stripe');
    expect(body.data.url).to.contain('checkout.stripe.com');
  });
});

describe('Payments - Get Subscription Handler', () => {
  let handler;

  it('should return subscription details for authenticated user', async () => {
    const mockUser = {
      id: 'user-1',
      subscription: {
        tier: 'PRO',
        status: 'ACTIVE',
        paymentProvider: 'PADDLE',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 86400000),
        cancelAtPeriodEnd: false,
        trialEndsAt: null,
      },
    };

    handler = proxyquire('../src/functions/payments/getSubscription', {
      '../../middleware/auth': {
        authenticateUser: sinon.stub().resolves({ user: mockUser }),
      },
    });

    const event = {
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.tier).to.equal('PRO');
    expect(body.data.status).to.equal('ACTIVE');
    expect(body.data.cancelAtPeriodEnd).to.be.false;
  });

  it('should return FREE tier when no subscription exists', async () => {
    const mockUser = { id: 'user-1', subscription: null };

    handler = proxyquire('../src/functions/payments/getSubscription', {
      '../../middleware/auth': {
        authenticateUser: sinon.stub().resolves({ user: mockUser }),
      },
    });

    const event = {
      headers: { Authorization: 'Bearer test-token' },
      requestContext: { authorizer: { jwt: { claims: { sub: 'cog-1' } } } },
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.data.tier).to.equal('FREE');
  });
});
