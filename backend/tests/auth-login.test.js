const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

function createLoginHandler({
  userOverrides = {},
  securityConfig = { requireMfaForAdmins: false, requireMfaForAllUsers: false },
} = {}) {
  const user = {
    id: 'user-1',
    email: 'admin@example.com',
    role: 'ADMIN',
    status: 'ACTIVE',
    mfaEnabled: false,
    emailVerified: true,
    firstName: 'Admin',
    lastName: 'User',
    locale: 'en',
    themePreference: 'SYSTEM',
    onboardingCompleted: true,
    subscription: { tier: 'FREE', status: 'ACTIVE' },
    ...userOverrides,
  };

  const createAuditLog = sinon.stub().resolves();
  const mockPrisma = {
    user: {
      findUnique: sinon.stub().resolves(user),
      update: sinon.stub().resolves({ ...user, lastLoginAt: new Date() }),
    },
  };

  const handlerModule = proxyquire('../src/functions/auth/login', {
    '../../utils/db': { getPrismaClient: () => mockPrisma },
    '../../utils/audit': {
      createAuditLog,
      getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
    },
    '../../middleware/rateLimit': {
      checkRateLimit: () => null,
      getClientIp: () => '127.0.0.1',
    },
    '../../utils/cognito': {
      isCognitoBypassEnabled: () => true,
      adminInitiateAuth: sinon.stub(),
    },
    '../../utils/localAuth': {
      verifyPassword: sinon.stub().resolves(true),
      generateLocalTokens: sinon.stub().returns({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        idToken: 'id-token',
        expiresIn: 3600,
      }),
    },
    '../../utils/systemConfig': {
      getCognitoSecurityConfig: sinon.stub().resolves(securityConfig),
    },
    '../../utils/securityLogger': {
      logSecurityEvent: sinon.stub(),
    },
  });

  return {
    handler: handlerModule.handler,
    createAuditLog,
    mockPrisma,
  };
}

describe('Auth - Login Handler', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('should allow admin login and flag MFA enrollment when policy requires MFA', async () => {
    const { handler, createAuditLog, mockPrisma } = createLoginHandler({
      securityConfig: { requireMfaForAdmins: true, requireMfaForAllUsers: false },
      userOverrides: { role: 'ADMIN', mfaEnabled: false },
    });

    const result = await handler({
      body: JSON.stringify({ email: 'admin@example.com', password: 'MyP@ssw0rd!' }),
      headers: {},
    });
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.success).to.equal(true);
    expect(body.data.tokens.accessToken).to.equal('access-token');
    expect(body.data.mfaEnrollmentRequired).to.equal(true);
    expect(mockPrisma.user.update.calledOnce).to.equal(true);
    expect(
      createAuditLog.calledWithMatch(sinon.match({ action: 'LOGIN_MFA_ENROLLMENT_REQUIRED' }))
    ).to.equal(true);
  });

  it('should not flag MFA enrollment for non-admin users when admin-only policy is enabled', async () => {
    const { handler } = createLoginHandler({
      securityConfig: { requireMfaForAdmins: true, requireMfaForAllUsers: false },
      userOverrides: { role: 'USER', mfaEnabled: false },
    });

    const result = await handler({
      body: JSON.stringify({ email: 'user@example.com', password: 'MyP@ssw0rd!' }),
      headers: {},
    });
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.success).to.equal(true);
    expect(body.data.mfaEnrollmentRequired).to.equal(false);
  });
});
