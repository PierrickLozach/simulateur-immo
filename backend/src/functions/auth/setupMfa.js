const { authenticateUser } = require('../../middleware/auth');
const { success, badRequest, serverError } = require('../../utils/response');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { isCognitoBypassEnabled, associateSoftwareToken } = require('../../utils/cognito');
const { extractBearerToken } = require('../../utils/security');

function getMfaIssuer() {
  const configuredIssuer = String(process.env.MFA_ISSUER || process.env.APP_NAME || '').trim();
  return configuredIssuer || 'Base SaaS Portal';
}

function buildOtpAuthUri(secretCode, accountName) {
  const issuer = getMfaIssuer();
  const safeSecret = String(secretCode || '').replace(/\s+/g, '').trim();
  const safeAccount = String(accountName || '').trim();
  if (!safeSecret || !safeAccount) return null;

  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(safeAccount)}`;
  const query = new URLSearchParams({
    secret: safeSecret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });

  return `otpauth://totp/${label}?${query.toString()}`;
}

function formatManualEntryKey(secretCode) {
  const safeSecret = String(secretCode || '').replace(/\s+/g, '').trim();
  if (!safeSecret) return '';
  return safeSecret.match(/.{1,4}/g)?.join(' ') || safeSecret;
}

/**
 * Setup MFA for the authenticated user.
 * POST /api/v1/auth/mfa/setup
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    let setupInfo;

    if (isCognitoBypassEnabled()) {
      // Local mode cannot provision real TOTP secrets, so we return a simulated payload.
      setupInfo = {
        mode: 'LOCAL_BYPASS',
        message: 'MFA is simulated in local offline mode',
        secretCode: '',
        manualEntryKey: '',
        otpauthUri: null,
        session: null,
      };
    } else {
      const accessToken = extractBearerToken(event);
      if (!accessToken) {
        return badRequest('Missing access token for MFA setup');
      }

      // Cognito returns a secret used by authenticator apps (TOTP).
      const associateResult = await associateSoftwareToken({
        AccessToken: accessToken,
      });

      const secretCode = String(associateResult?.SecretCode || '').replace(/\s+/g, '').trim();
      if (!secretCode) {
        return serverError('MFA setup could not be initialized');
      }

      setupInfo = {
        mode: 'COGNITO',
        secretCode,
        // Manual entry key is grouped for human readability when QR scan is unavailable.
        manualEntryKey: formatManualEntryKey(secretCode),
        otpauthUri: buildOtpAuthUri(secretCode, user.email),
        session: associateResult?.Session || null,
      };
    }

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'MFA_SETUP_INITIATED',
      entity: 'user',
      entityId: user.id,
      ...clientInfo,
    });

    return success({
      message: 'MFA setup initiated. Use the authenticator app to scan the QR code.',
      setupInfo,
    });
  } catch (error) {
    console.error('MFA setup error:', error);
    if (error?.name === 'NotAuthorizedException' || error?.code === 'NotAuthorizedException') {
      return badRequest('MFA setup is not authorized for this session. Please sign in again.');
    }
    if (error?.name === 'SoftwareTokenMFANotFoundException' || error?.code === 'SoftwareTokenMFANotFoundException') {
      return badRequest('Software token MFA is not enabled in Cognito.');
    }
    return serverError('Failed to setup MFA');
  }
};
