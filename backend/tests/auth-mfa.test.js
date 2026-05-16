const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('Auth - MFA Handlers', () => {
  afterEach(() => {
    sinon.restore();
  });

  describe('Setup MFA', () => {
    it('should initialize Cognito software token setup and return secret details', async () => {
      const associateSoftwareToken = sinon.stub().resolves({
        SecretCode: 'ABCD1234EFGH5678',
        Session: 'setup-session',
      });
      const createAuditLog = sinon.stub().resolves();

      const handler = proxyquire('../src/functions/auth/setupMfa', {
        '../../middleware/auth': {
          authenticateUser: sinon.stub().resolves({
            user: { id: 'user-1', email: 'admin@example.com' },
          }),
        },
        '../../utils/cognito': {
          isCognitoBypassEnabled: () => false,
          associateSoftwareToken,
        },
        '../../utils/audit': {
          createAuditLog,
          getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
        },
      });

      const result = await handler.handler({
        headers: {
          Authorization: 'Bearer token-123',
        },
      });
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(200);
      expect(body.success).to.equal(true);
      expect(body.data.setupInfo.mode).to.equal('COGNITO');
      expect(body.data.setupInfo.secretCode).to.equal('ABCD1234EFGH5678');
      expect(body.data.setupInfo.manualEntryKey).to.equal('ABCD 1234 EFGH 5678');
      expect(body.data.setupInfo.otpauthUri).to.include('otpauth://totp/');
      expect(body.data.setupInfo.otpauthUri).to.include('secret=ABCD1234EFGH5678');
      expect(body.data.setupInfo.session).to.equal('setup-session');
      expect(associateSoftwareToken.calledOnce).to.equal(true);
      expect(createAuditLog.calledWithMatch(sinon.match({ action: 'MFA_SETUP_INITIATED' }))).to.equal(true);
    });

    it('should reject setup when bearer token is missing', async () => {
      const handler = proxyquire('../src/functions/auth/setupMfa', {
        '../../middleware/auth': {
          authenticateUser: sinon.stub().resolves({
            user: { id: 'user-1', email: 'admin@example.com' },
          }),
        },
        '../../utils/cognito': {
          isCognitoBypassEnabled: () => false,
          associateSoftwareToken: sinon.stub(),
        },
        '../../utils/audit': {
          createAuditLog: sinon.stub().resolves(),
          getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
        },
      });

      const result = await handler.handler({
        headers: {},
      });
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(400);
      expect(body.success).to.equal(false);
    });
  });

  describe('Verify MFA', () => {
    it('should verify setup code with Cognito and enable MFA for the user', async () => {
      const verifySoftwareToken = sinon.stub().resolves({ Status: 'SUCCESS' });
      const adminSetUserMfaPreference = sinon.stub().resolves({});
      const createAuditLog = sinon.stub().resolves();
      const update = sinon.stub().resolves({});

      const handler = proxyquire('../src/functions/auth/verifyMfa', {
        '../../middleware/rateLimit': {
          checkRateLimit: () => null,
          getClientIp: () => '127.0.0.1',
        },
        '../../middleware/auth': {
          authenticateUser: sinon.stub().resolves({
            user: { id: 'user-1', email: 'admin@example.com' },
          }),
        },
        '../../utils/cognito': {
          isCognitoBypassEnabled: () => false,
          adminRespondToAuthChallenge: sinon.stub(),
          verifySoftwareToken,
          adminSetUserMfaPreference,
        },
        '../../utils/db': {
          getPrismaClient: () => ({
            user: { update },
          }),
        },
        '../../utils/audit': {
          createAuditLog,
          getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
        },
        '../../utils/localAuth': {
          generateLocalTokens: sinon.stub(),
        },
      });

      const result = await handler.handler({
        body: JSON.stringify({ code: '123456', setupSession: 'setup-session' }),
        headers: {
          Authorization: 'Bearer token-123',
        },
      });
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(200);
      expect(body.success).to.equal(true);
      expect(verifySoftwareToken.calledWithMatch({
        UserCode: '123456',
        Session: 'setup-session',
      })).to.equal(true);
      expect(adminSetUserMfaPreference.calledOnce).to.equal(true);
      expect(update.calledWithMatch({
        data: { mfaEnabled: true },
      })).to.equal(true);
      expect(createAuditLog.calledWithMatch(sinon.match({ action: 'MFA_ENABLED' }))).to.equal(true);
    });

    it('should reject invalid setup codes from Cognito', async () => {
      const verifySoftwareToken = sinon.stub().resolves({ Status: 'ERROR' });

      const handler = proxyquire('../src/functions/auth/verifyMfa', {
        '../../middleware/rateLimit': {
          checkRateLimit: () => null,
          getClientIp: () => '127.0.0.1',
        },
        '../../middleware/auth': {
          authenticateUser: sinon.stub().resolves({
            user: { id: 'user-1', email: 'admin@example.com' },
          }),
        },
        '../../utils/cognito': {
          isCognitoBypassEnabled: () => false,
          adminRespondToAuthChallenge: sinon.stub(),
          verifySoftwareToken,
          adminSetUserMfaPreference: sinon.stub(),
        },
        '../../utils/db': {
          getPrismaClient: () => ({
            user: { update: sinon.stub().resolves({}) },
          }),
        },
        '../../utils/audit': {
          createAuditLog: sinon.stub().resolves(),
          getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
        },
        '../../utils/localAuth': {
          generateLocalTokens: sinon.stub(),
        },
      });

      const result = await handler.handler({
        body: JSON.stringify({ code: '123456', setupSession: 'setup-session' }),
        headers: {
          Authorization: 'Bearer token-123',
        },
      });
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(400);
      expect(body.success).to.equal(false);
    });

    it('should allow local bypass MFA verification with email fallback when auth token is missing', async () => {
      const createAuditLog = sinon.stub().resolves();
      const update = sinon.stub().resolves({});
      const findUnique = sinon.stub().resolves({
        id: 'user-1',
        email: 'admin@example.com',
      });

      const handler = proxyquire('../src/functions/auth/verifyMfa', {
        '../../middleware/rateLimit': {
          checkRateLimit: () => null,
          getClientIp: () => '127.0.0.1',
        },
        '../../middleware/auth': {
          authenticateUser: sinon.stub().resolves({
            error: {
              statusCode: 401,
              body: JSON.stringify({ success: false, error: { message: 'Authentication required' } }),
            },
          }),
        },
        '../../utils/cognito': {
          isCognitoBypassEnabled: () => true,
          adminRespondToAuthChallenge: sinon.stub(),
          verifySoftwareToken: sinon.stub(),
          adminSetUserMfaPreference: sinon.stub(),
        },
        '../../utils/db': {
          getPrismaClient: () => ({
            user: {
              findUnique,
              update,
            },
          }),
        },
        '../../utils/audit': {
          createAuditLog,
          getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
        },
        '../../utils/localAuth': {
          generateLocalTokens: sinon.stub(),
        },
      });

      const result = await handler.handler({
        body: JSON.stringify({ code: '123456', email: 'admin@example.com' }),
        headers: {},
      });
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(200);
      expect(body.success).to.equal(true);
      expect(findUnique.calledWithMatch({
        where: { email: 'admin@example.com' },
      })).to.equal(true);
      expect(update.calledWithMatch({
        data: { mfaEnabled: true },
      })).to.equal(true);
      expect(createAuditLog.calledWithMatch(sinon.match({ action: 'MFA_ENABLED' }))).to.equal(true);
    });
  });
});
