const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, badRequest, serverError } = require('../../utils/response');
const { validateRequired } = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const {
  isCognitoBypassEnabled,
  adminRespondToAuthChallenge,
  verifySoftwareToken,
  adminSetUserMfaPreference,
} = require('../../utils/cognito');
const { generateLocalTokens } = require('../../utils/localAuth');
const {
  parseJsonBody,
  buildRefreshTokenCookie,
  extractBearerToken,
  isOfflineRuntime,
} = require('../../utils/security');
const { checkRateLimit, getClientIp } = require('../../middleware/rateLimit');

/**
 * Verify MFA token.
 * POST /api/v1/auth/mfa/verify
 *
 * Body: { code, session?, setupSession? }
 */
module.exports.handler = async (event) => {
  try {
    const ip = getClientIp(event);
    const rateLimited = await checkRateLimit(`verify_mfa_${ip}`, 300000, 20); // 20 attempts per 5 min
    if (rateLimited) return rateLimited;

    const { value: body, error: bodyError } = parseJsonBody(event);
    if (bodyError) return badRequest(bodyError);

    const errors = validateRequired(body, ['code']);
    if (errors.length > 0) return badRequest('Validation failed', errors);

    const code = String(body.code || '').trim();
    const session = String(body.session || '').trim();
    const setupSession = String(body.setupSession || '').trim();

    // If session is provided, this is during login MFA challenge
    if (session) {
      if (isCognitoBypassEnabled()) {
        if (!body.email) {
          return badRequest('Email is required in local mode when session is provided');
        }

        const prisma = getPrismaClient();
        const mfaUser = await prisma.user.findUnique({
          where: { email: body.email.toLowerCase() },
        });

        if (!mfaUser) {
          return badRequest('User account not found');
        }

        const localTokens = generateLocalTokens(mfaUser);
        return success({
          tokens: {
            accessToken: localTokens.accessToken,
            idToken: localTokens.idToken,
            expiresIn: localTokens.expiresIn,
            refreshToken: localTokens.refreshToken,
          },
        }, {}, {
          cookies: [buildRefreshTokenCookie(localTokens.refreshToken, event)],
          event,
        });
      }

      const result = await adminRespondToAuthChallenge({
        UserPoolId: process.env.COGNITO_USER_POOL_ID,
        ClientId: process.env.COGNITO_CLIENT_ID,
        ChallengeName: 'SOFTWARE_TOKEN_MFA',
        Session: session,
        ChallengeResponses: {
          USERNAME: body.email,
          SOFTWARE_TOKEN_MFA_CODE: code,
        },
      });

      const tokens = result.AuthenticationResult;
      const refreshTokenCookie = tokens.RefreshToken
        ? [buildRefreshTokenCookie(tokens.RefreshToken, event)]
        : [];
      const responseTokens = {
        accessToken: tokens.AccessToken,
        idToken: tokens.IdToken,
        expiresIn: tokens.ExpiresIn,
      };
      if ((isCognitoBypassEnabled() || isOfflineRuntime()) && tokens.RefreshToken) {
        responseTokens.refreshToken = tokens.RefreshToken;
      }
      // Same response shape as normal login so frontend can share token-handling code.
      return success({
        tokens: responseTokens,
      }, {}, {
        cookies: refreshTokenCookie,
        event,
      });
    }

    // Otherwise, verifying MFA setup
    let user;
    const authResult = await authenticateUser(event);
    if (authResult.error) {
      if (!isCognitoBypassEnabled()) {
        return authResult.error;
      }

      const fallbackEmail = String(body.email || '').trim().toLowerCase();
      if (!fallbackEmail) {
        return authResult.error;
      }

      const prisma = getPrismaClient();
      user = await prisma.user.findUnique({
        where: { email: fallbackEmail },
      });

      if (!user) {
        return authResult.error;
      }
    } else {
      user = authResult.user;
    }

    if (!isCognitoBypassEnabled()) {
      const accessToken = extractBearerToken(event);
      if (!setupSession && !accessToken) {
        return badRequest('Missing access token for MFA verification');
      }

      const verificationPayload = {
        UserCode: code,
      };
      if (setupSession) {
        verificationPayload.Session = setupSession;
      } else {
        verificationPayload.AccessToken = accessToken;
      }

      const verificationResult = await verifySoftwareToken(verificationPayload);
      if (String(verificationResult?.Status || '').toUpperCase() !== 'SUCCESS') {
        return badRequest('Invalid MFA code');
      }

      // Mark software token as enabled/preferred in Cognito user settings.
      await adminSetUserMfaPreference({
        UserPoolId: process.env.COGNITO_USER_POOL_ID,
        Username: user.email,
        SoftwareTokenMfaSettings: {
          Enabled: true,
          PreferredMfa: true,
        },
      });
    }

    const prisma = getPrismaClient();
    // Persist MFA status in our DB so policy/UI checks do not depend on Cognito roundtrips.
    await prisma.user.update({
      where: { id: user.id },
      data: { mfaEnabled: true },
    });

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'MFA_ENABLED',
      entity: 'user',
      entityId: user.id,
      ...clientInfo,
    });

    return success({ message: 'MFA has been enabled successfully.' });
  } catch (error) {
    console.error('MFA verify error:', error);
    if (
      error.code === 'CodeMismatchException'
      || error.name === 'CodeMismatchException'
      || error.code === 'EnableSoftwareTokenMFAException'
      || error.name === 'EnableSoftwareTokenMFAException'
    ) {
      return badRequest('Invalid MFA code');
    }
    if (error.code === 'NotAuthorizedException' || error.name === 'NotAuthorizedException') {
      return badRequest('MFA verification session expired. Please restart MFA setup.');
    }
    return serverError('MFA verification failed');
  }
};
