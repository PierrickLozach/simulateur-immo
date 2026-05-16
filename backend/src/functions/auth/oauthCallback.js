const { success, badRequest, serverError } = require('../../utils/response');
const {
  parseJsonBody,
  getConfiguredCorsOrigins,
  buildRefreshTokenCookie,
  isOfflineRuntime,
} = require('../../utils/security');
const { isCognitoBypassEnabled } = require('../../utils/cognito');
const { verifyCognitoToken } = require('../../utils/auth');
const { checkRateLimit, getClientIp } = require('../../middleware/rateLimit');

function normalizeOrigin(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    return new URL(raw).origin;
  } catch (_) {
    return '';
  }
}

function isAllowedRedirectUri(redirectUri) {
  const allowedOrigins = getConfiguredCorsOrigins().map((origin) => normalizeOrigin(origin));
  const normalizedRedirectOrigin = normalizeOrigin(redirectUri);
  if (!normalizedRedirectOrigin) return false;
  return allowedOrigins.includes(normalizedRedirectOrigin);
}

/**
 * Exchanges OAuth authorization code for tokens and sets refresh token cookie.
 * POST /api/v1/auth/oauth/callback
 *
 * Body: { code, codeVerifier, redirectUri }
 */
module.exports.handler = async (event) => {
  try {
    const ip = getClientIp(event);
    const rateLimited = await checkRateLimit(`oauth_callback_${ip}`, 900000, 40);
    if (rateLimited) return rateLimited;

    if (isCognitoBypassEnabled()) {
      return badRequest('OAuth callback requires Cognito');
    }

    const { value: body, error: bodyError } = parseJsonBody(event);
    if (bodyError) return badRequest(bodyError);

    const code = String(body.code || '').trim();
    const codeVerifier = String(body.codeVerifier || '').trim();
    const redirectUri = String(body.redirectUri || '').trim();

    if (!code || !codeVerifier || !redirectUri) {
      return badRequest('Missing OAuth callback fields');
    }

    if (!isAllowedRedirectUri(redirectUri)) {
      return badRequest('Invalid redirect URI');
    }

    const domain = String(process.env.COGNITO_DOMAIN || '').trim();
    const clientId = String(process.env.COGNITO_CLIENT_ID || '').trim();
    if (!domain || !clientId) {
      return serverError('OAuth integration is not configured');
    }

    const tokenRequestPayload = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      code,
      code_verifier: codeVerifier,
      redirect_uri: redirectUri,
    });

    const tokenResponse = await fetch(`https://${domain}/oauth2/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: tokenRequestPayload.toString(),
    });

    const rawTokenPayload = await tokenResponse.text();
    let tokenPayload = {};
    try {
      tokenPayload = rawTokenPayload ? JSON.parse(rawTokenPayload) : {};
    } catch (_) {
      tokenPayload = {};
    }

    if (!tokenResponse.ok) {
      return badRequest('OAuth token exchange failed');
    }

    const accessToken = String(tokenPayload.access_token || '').trim();
    const idToken = String(tokenPayload.id_token || '').trim();
    const refreshToken = String(tokenPayload.refresh_token || '').trim();
    const expiresIn = Number(tokenPayload.expires_in) || 3600;

    if (!accessToken || !idToken) {
      return badRequest('OAuth token response was incomplete');
    }

    await verifyCognitoToken(idToken, 'id');

    const cookies = refreshToken
      ? [buildRefreshTokenCookie(refreshToken, event)]
      : [];

    const responseData = {
      accessToken,
      idToken,
      expiresIn,
    };
    if (isOfflineRuntime() && refreshToken) {
      // Local/offline fallback when browser cookie behavior differs under dev proxies.
      responseData.refreshToken = refreshToken;
    }

    return success(responseData, {}, {
      cookies,
      event,
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('OAuth callback error:', error);
    return serverError('OAuth login failed');
  }
};
