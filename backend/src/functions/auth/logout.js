const { success } = require('../../utils/response');
const {
  buildClearRefreshTokenCookie,
  parseCookies,
  getRefreshTokenCookieName,
} = require('../../utils/security');
const { isCognitoBypassEnabled, revokeToken } = require('../../utils/cognito');
const { revokeRefreshToken } = require('../../utils/tokenRevocation');
const { logSecurityEvent } = require('../../utils/securityLogger');

/**
 * Logout endpoint.
 * POST /api/v1/auth/logout
 */
module.exports.handler = async (event) => {
  const cookieName = getRefreshTokenCookieName();
  const cookies = parseCookies(event);
  const refreshToken = cookies[cookieName];

  if (refreshToken) {
    // Always revoke locally so replay attempts are rejected even if Cognito call fails.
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
      } catch (error) {
        // Logout should still succeed from user perspective if remote revoke fails.
        logSecurityEvent('LOGOUT_TOKEN_REVOCATION_FAILED', {
          code: error?.name || error?.code || 'unknown',
        }, 'warning');
      }
    }
  }

  // Always clear cookie client-side to remove session from the browser.
  return success(
    { message: 'Logged out successfully' },
    {},
    {
      cookies: [buildClearRefreshTokenCookie(event)],
      event,
    }
  );
};
