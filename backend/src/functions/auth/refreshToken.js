const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, serverError } = require('../../utils/response');
const { validateRequired } = require('../../utils/validators');
const {
  isCognitoBypassEnabled,
  adminInitiateAuth,
  revokeToken,
} = require('../../utils/cognito');
const { verifyLocalToken, generateLocalTokens } = require('../../utils/localAuth');
const {
  parseJsonBody,
  parseCookies,
  getRefreshTokenCookieName,
  buildRefreshTokenCookie,
  buildClearRefreshTokenCookie,
  isOfflineRuntime,
} = require('../../utils/security');
const { checkRateLimit, getClientIp } = require('../../middleware/rateLimit');
const { isRefreshTokenRevoked, revokeRefreshToken } = require('../../utils/tokenRevocation');

/**
 * Refresh authentication tokens.
 * POST /api/v1/auth/refresh
 *
 * Body: { refreshToken }
 */
module.exports.handler = async (event) => {
  try {
    const ip = getClientIp(event);
    const rateLimited = await checkRateLimit(`refresh_token_${ip}`, 900000, 60);
    if (rateLimited) return rateLimited;

    const { value: body, error: bodyError } = parseJsonBody(event, {});
    if (bodyError) return badRequest(bodyError);

    const cookieName = getRefreshTokenCookieName();
    const cookies = parseCookies(event);
    // Support both cookie and body refresh tokens for compatibility.
    // Prefer cookie value when present so stale client-side fallback values
    // cannot override a fresh rotated cookie token.
    const refreshToken = cookies[cookieName] || body.refreshToken;
    const localBypass = isCognitoBypassEnabled();

    if (!refreshToken) {
      const errors = validateRequired(body, ['refreshToken']);
      return badRequest('Validation failed', errors, {
        cookies: [buildClearRefreshTokenCookie(event)],
        event,
      });
    }

    if (!localBypass && await isRefreshTokenRevoked(refreshToken)) {
      return badRequest('Invalid or expired refresh token', [], {
        cookies: [buildClearRefreshTokenCookie(event)],
        event,
      });
    }

    if (localBypass) {
      const decoded = verifyLocalToken(refreshToken, 'refresh');
      if (!decoded?.sub) {
        return badRequest('Invalid or expired refresh token', [], {
          cookies: [buildClearRefreshTokenCookie(event)],
          event,
        });
      }

      const prisma = getPrismaClient();
      const user = await prisma.user.findUnique({
        where: { cognitoId: decoded.sub },
      });

      if (!user) {
        return badRequest('Invalid or expired refresh token', [], {
          cookies: [buildClearRefreshTokenCookie(event)],
          event,
        });
      }

      const tokens = generateLocalTokens(user);
      // In local bypass mode, avoid strict revocation checks to prevent
      // false negatives during hot reload or duplicated startup requests.
      return success({
        accessToken: tokens.accessToken,
        idToken: tokens.idToken,
        expiresIn: tokens.expiresIn,
        refreshToken: tokens.refreshToken,
      }, {}, {
        cookies: [buildRefreshTokenCookie(tokens.refreshToken, event)],
        event,
      });
    }

    const params = {
      AuthFlow: 'REFRESH_TOKEN_AUTH',
      UserPoolId: process.env.COGNITO_USER_POOL_ID,
      ClientId: process.env.COGNITO_CLIENT_ID,
      AuthParameters: {
        REFRESH_TOKEN: refreshToken,
      },
    };

    const authResult = await adminInitiateAuth(params);
    const tokens = authResult.AuthenticationResult;
    // Cognito may or may not rotate refresh token depending on app client settings.
    const nextRefreshToken = tokens.RefreshToken || refreshToken;

    if (tokens.RefreshToken && tokens.RefreshToken !== refreshToken) {
      // Revoke the previous token in both local revocation store and Cognito.
      await revokeRefreshToken(refreshToken);
      if (!isCognitoBypassEnabled()) {
        try {
          const revokePayload = {
            ClientId: process.env.COGNITO_CLIENT_ID,
            Token: refreshToken,
          };
          if (process.env.COGNITO_CLIENT_SECRET) {
            revokePayload.ClientSecret = process.env.COGNITO_CLIENT_SECRET;
          }
          await revokeToken(revokePayload);
        } catch (_) {
          // Ignore revoke failures; Cognito still accepted the refresh operation.
        }
      }
    }

    const responseData = {
      accessToken: tokens.AccessToken,
      idToken: tokens.IdToken,
      expiresIn: tokens.ExpiresIn,
    };
    if (isOfflineRuntime() && nextRefreshToken) {
      responseData.refreshToken = nextRefreshToken;
    }

    return success(responseData, {}, {
      cookies: nextRefreshToken ? [buildRefreshTokenCookie(nextRefreshToken, event)] : [],
      event,
    });
  } catch (error) {
    console.error('Token refresh error:', error);
    if (error.code === 'NotAuthorizedException' || error.name === 'NotAuthorizedException') {
      return badRequest('Invalid or expired refresh token', [], {
        cookies: [buildClearRefreshTokenCookie(event)],
        event,
      });
    }
    return serverError('Token refresh failed');
  }
};
