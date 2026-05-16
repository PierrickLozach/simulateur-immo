const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

function createForgotPasswordHandler({
  bypassEnabled = false,
  forgotPasswordStub = sinon.stub().resolves({}),
} = {}) {
  return proxyquire('../src/functions/auth/forgotPassword', {
    '../../utils/cognito': {
      isCognitoBypassEnabled: () => bypassEnabled,
      forgotPassword: forgotPasswordStub,
    },
    '../../middleware/rateLimit': {
      checkRateLimit: () => null,
      getClientIp: () => '127.0.0.1',
    },
  });
}

function createResetPasswordHandler({
  bypassEnabled = false,
  confirmForgotPasswordStub = sinon.stub().resolves({}),
  hashPasswordStub = sinon.stub().resolves('hashed-password'),
  prisma = {
    user: {
      findUnique: sinon.stub().resolves(null),
      update: sinon.stub().resolves({}),
    },
  },
  createAuditLogStub = sinon.stub().resolves(),
} = {}) {
  return proxyquire('../src/functions/auth/resetPassword', {
    '../../utils/cognito': {
      isCognitoBypassEnabled: () => bypassEnabled,
      confirmForgotPassword: confirmForgotPasswordStub,
    },
    '../../utils/localAuth': {
      hashPassword: hashPasswordStub,
    },
    '../../utils/db': {
      getPrismaClient: () => prisma,
    },
    '../../utils/audit': {
      createAuditLog: createAuditLogStub,
      getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
    },
    '../../middleware/rateLimit': {
      checkRateLimit: () => null,
      getClientIp: () => '127.0.0.1',
    },
  });
}

describe('Auth - Password Recovery Handlers', () => {
  afterEach(() => {
    sinon.restore();
  });

  describe('Forgot Password', () => {
    it('should request a reset code through Cognito when bypass is disabled', async () => {
      const forgotPasswordStub = sinon.stub().resolves({});
      const handler = createForgotPasswordHandler({
        bypassEnabled: false,
        forgotPasswordStub,
      });

      const result = await handler.handler({
        body: JSON.stringify({ email: 'Test@Example.com' }),
        headers: {},
      });
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(200);
      expect(body.success).to.equal(true);
      expect(body.data.requiresCode).to.equal(true);
      expect(forgotPasswordStub.calledOnce).to.equal(true);
      expect(forgotPasswordStub.firstCall.args[0].Username).to.equal('test@example.com');
    });

    it('should skip Cognito and return requiresCode=false when bypass is enabled', async () => {
      const forgotPasswordStub = sinon.stub().resolves({});
      const handler = createForgotPasswordHandler({
        bypassEnabled: true,
        forgotPasswordStub,
      });

      const result = await handler.handler({
        body: JSON.stringify({ email: 'test@example.com' }),
        headers: {},
      });
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(200);
      expect(body.success).to.equal(true);
      expect(body.data.requiresCode).to.equal(false);
      expect(forgotPasswordStub.called).to.equal(false);
    });

    it('should reject invalid emails', async () => {
      const handler = createForgotPasswordHandler();

      const result = await handler.handler({
        body: JSON.stringify({ email: 'invalid-email' }),
        headers: {},
      });
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(400);
      expect(body.success).to.equal(false);
    });
  });

  describe('Reset Password', () => {
    it('should reject reset when password confirmation does not match', async () => {
      const handler = createResetPasswordHandler({ bypassEnabled: true });

      const result = await handler.handler({
        body: JSON.stringify({
          email: 'test@example.com',
          newPassword: 'MyN3wP@ssword!',
          confirmPassword: 'AnotherN3wP@ss!',
        }),
        headers: {},
      });
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(400);
      expect(body.success).to.equal(false);
      expect(body.error.message).to.equal('Passwords do not match');
    });

    it('should reset local password without a code when bypass is enabled', async () => {
      const confirmForgotPasswordStub = sinon.stub().resolves({});
      const hashPasswordStub = sinon.stub().resolves('hashed-new-password');
      const findUniqueStub = sinon.stub();
      findUniqueStub.onFirstCall().resolves({ id: 'user-123', email: 'test@example.com' });
      findUniqueStub.onSecondCall().resolves({ id: 'user-123', email: 'test@example.com' });
      const updateStub = sinon.stub().resolves({});
      const createAuditLogStub = sinon.stub().resolves();
      const prisma = {
        user: {
          findUnique: findUniqueStub,
          update: updateStub,
        },
      };

      const handler = createResetPasswordHandler({
        bypassEnabled: true,
        confirmForgotPasswordStub,
        hashPasswordStub,
        prisma,
        createAuditLogStub,
      });

      const result = await handler.handler({
        body: JSON.stringify({
          email: 'test@example.com',
          newPassword: 'MyN3wP@ssword!',
          confirmPassword: 'MyN3wP@ssword!',
        }),
        headers: {},
      });
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(200);
      expect(body.success).to.equal(true);
      expect(updateStub.calledOnce).to.equal(true);
      expect(updateStub.firstCall.args[0].data.passwordHash).to.equal('hashed-new-password');
      expect(confirmForgotPasswordStub.called).to.equal(false);
    });

    it('should require a verification code when bypass is disabled', async () => {
      const handler = createResetPasswordHandler({ bypassEnabled: false });

      const result = await handler.handler({
        body: JSON.stringify({
          email: 'test@example.com',
          newPassword: 'MyN3wP@ssword!',
          confirmPassword: 'MyN3wP@ssword!',
        }),
        headers: {},
      });
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(400);
      expect(body.success).to.equal(false);
    });

    it('should use Cognito confirmation when bypass is disabled', async () => {
      const confirmForgotPasswordStub = sinon.stub().resolves({});
      const findUniqueStub = sinon.stub().resolves({ id: 'user-123', email: 'test@example.com' });
      const handler = createResetPasswordHandler({
        bypassEnabled: false,
        confirmForgotPasswordStub,
        prisma: {
          user: {
            findUnique: findUniqueStub,
            update: sinon.stub(),
          },
        },
      });

      const result = await handler.handler({
        body: JSON.stringify({
          email: 'test@example.com',
          code: '123456',
          newPassword: 'MyN3wP@ssword!',
          confirmPassword: 'MyN3wP@ssword!',
        }),
        headers: {},
      });
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(200);
      expect(body.success).to.equal(true);
      expect(confirmForgotPasswordStub.calledOnce).to.equal(true);
      expect(confirmForgotPasswordStub.firstCall.args[0].ConfirmationCode).to.equal('123456');
    });
  });
});
