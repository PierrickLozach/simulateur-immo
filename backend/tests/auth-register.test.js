const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('Auth - Register Handler', () => {
  let handler;
  let mockPrisma;
  let mockCognito;

  const validBody = {
    email: 'test@example.com',
    password: 'MyP@ssw0rd!',
    confirmPassword: 'MyP@ssw0rd!',
    firstName: 'John',
    lastName: 'Doe',
    acceptTerms: true,
    acceptPrivacy: true,
  };

  beforeEach(() => {
    mockPrisma = {
      user: {
        findUnique: sinon.stub().resolves(null),
        create: sinon.stub().resolves({
          id: 'user-123',
          cognitoId: 'cognito-123',
          email: 'test@example.com',
          firstName: 'John',
          lastName: 'Doe',
          locale: 'en',
          role: 'USER',
          subscription: { tier: 'FREE', status: 'ACTIVE' },
        }),
      },
    };

    mockCognito = {
      signUp: sinon.stub().resolves({
        UserSub: 'cognito-123',
      }),
    };

    handler = proxyquire('../src/functions/auth/register', {
      '../../utils/cognito': {
        isCognitoBypassEnabled: () => false,
        signUp: mockCognito.signUp,
      },
      '../../utils/localAuth': {
        hashPassword: sinon.stub().resolves('hashed-password'),
        generateLocalCognitoId: sinon.stub().returns('local-cognito-id'),
      },
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../utils/audit': {
        createAuditLog: sinon.stub().resolves(),
        getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
      },
      '../../utils/email': {
        sendWelcomeEmail: sinon.stub().resolves(),
      },
      '../../middleware/rateLimit': {
        checkRateLimit: () => null,
        getClientIp: () => '127.0.0.1',
      },
    });
  });

  afterEach(() => {
    sinon.restore();
  });

  it('should register a new user successfully', async () => {
    const event = {
      body: JSON.stringify(validBody),
      headers: {},
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.success).to.be.true;
    expect(body.data.user.email).to.equal('test@example.com');
    expect(body.data.user.subscription.tier).to.equal('FREE');
  });

  it('should reject registration without required fields', async () => {
    const event = {
      body: JSON.stringify({ email: 'test@example.com' }),
      headers: {},
    };

    const result = await handler.handler(event);
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(400);
    expect(body.success).to.be.false;
  });

  it('should reject registration without accepting terms', async () => {
    const event = {
      body: JSON.stringify({ ...validBody, acceptTerms: false }),
      headers: {},
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(400);
  });

  it('should reject invalid email', async () => {
    const event = {
      body: JSON.stringify({ ...validBody, email: 'not-an-email' }),
      headers: {},
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(400);
  });

  it('should reject weak password', async () => {
    const event = {
      body: JSON.stringify({ ...validBody, password: 'weak' }),
      headers: {},
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(400);
  });

  it('should reject when passwords do not match', async () => {
    const event = {
      body: JSON.stringify({ ...validBody, confirmPassword: 'DifferentP@ss1!' }),
      headers: {},
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(400);
  });

  it('should return conflict if user already exists', async () => {
    mockPrisma.user.findUnique.resolves({ id: 'existing-user' });

    const event = {
      body: JSON.stringify(validBody),
      headers: {},
    };

    const result = await handler.handler(event);
    expect(result.statusCode).to.equal(409);
  });

  it('should mark local bypass registrations as email verified', async () => {
    const createStub = sinon.stub().resolves({
      id: 'user-local',
      cognitoId: 'local-cognito-id',
      email: 'test@example.com',
      firstName: 'John',
      lastName: 'Doe',
      locale: 'en',
      role: 'USER',
      subscription: { tier: 'FREE', status: 'ACTIVE' },
    });
    const localPrisma = {
      user: {
        findUnique: sinon.stub().resolves(null),
        create: createStub,
      },
    };

    const localHandler = proxyquire('../src/functions/auth/register', {
      '../../utils/cognito': {
        isCognitoBypassEnabled: () => true,
        signUp: sinon.stub(),
      },
      '../../utils/localAuth': {
        hashPassword: sinon.stub().resolves('hashed-password'),
        generateLocalCognitoId: sinon.stub().returns('local-cognito-id'),
      },
      '../../utils/db': { getPrismaClient: () => localPrisma },
      '../../utils/audit': {
        createAuditLog: sinon.stub().resolves(),
        getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
      },
      '../../utils/email': {
        sendWelcomeEmail: sinon.stub().resolves(),
      },
      '../../middleware/rateLimit': {
        checkRateLimit: () => null,
        getClientIp: () => '127.0.0.1',
      },
    });

    const event = {
      body: JSON.stringify(validBody),
      headers: {},
    };

    const result = await localHandler.handler(event);
    expect(result.statusCode).to.equal(200);
    expect(createStub.calledOnce).to.be.true;
    expect(createStub.firstCall.args[0].data.emailVerified).to.equal(true);
  });
});
