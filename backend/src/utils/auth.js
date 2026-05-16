const jwt = require('jsonwebtoken');
const jwksRsa = require('jwks-rsa');
const { verifyLocalToken } = require('./localAuth');
const { logSecurityEvent } = require('./securityLogger');
const { extractBearerToken } = require('./security');

const jwksClients = {};

/**
 * Gets or creates a JWKS client for a Cognito User Pool.
 */
function getJwksClient(userPoolId, region) {
  // JWKS clients are cached in-process so we do not refetch signing keys
  // for every token validation.
  const key = `${region}_${userPoolId}`;
  if (!jwksClients[key]) {
    jwksClients[key] = jwksRsa({
      cache: true,
      cacheMaxEntries: 5,
      cacheMaxAge: 600000, // 10 minutes
      jwksUri: `https://cognito-idp.${region}.amazonaws.com/${userPoolId}/.well-known/jwks.json`,
    });
  }
  return jwksClients[key];
}

function normalizeGroups(groupsClaim) {
  if (Array.isArray(groupsClaim)) return groupsClaim;
  if (typeof groupsClaim === 'string' && groupsClaim.trim()) {
    return groupsClaim
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean);
  }
  return [];
}

function assertExpectedTokenUse(claims, expectedUse = 'access') {
  if (!claims || typeof claims !== 'object') {
    throw new Error('Invalid token claims');
  }

  const tokenUse = String(claims.token_use || '').toLowerCase();
  if (!tokenUse) {
    throw new Error('Invalid token: missing token_use');
  }

  if (tokenUse !== String(expectedUse).toLowerCase()) {
    throw new Error(`Invalid token_use. Expected ${expectedUse}, received ${tokenUse}`);
  }
}

/**
 * Verifies and decodes a Cognito JWT token.
 */
async function verifyCognitoToken(token, expectedUse = 'access') {
  const region = process.env.AWS_REGION || 'eu-central-1';
  const userPoolId = process.env.COGNITO_USER_POOL_ID;
  const clientId = process.env.COGNITO_CLIENT_ID;

  if (!userPoolId) {
    throw new Error('COGNITO_USER_POOL_ID is not configured');
  }

  // Decode header to get the kid
  const decoded = jwt.decode(token, { complete: true });
  if (!decoded || !decoded.header || !decoded.header.kid) {
    throw new Error('Invalid token: missing kid');
  }

  const client = getJwksClient(userPoolId, region);

  const key = await client.getSigningKey(decoded.header.kid);
  const signingKey = key.getPublicKey();

  const verified = jwt.verify(token, signingKey, {
    algorithms: ['RS256'],
    issuer: `https://cognito-idp.${region}.amazonaws.com/${userPoolId}`,
  });

  assertExpectedTokenUse(verified, expectedUse);

  // Access tokens and ID tokens use different client/audience claims.
  // We validate the correct one depending on the expected token type.
  if (expectedUse === 'access') {
    if (verified.client_id !== clientId) {
      throw new Error('Invalid token: unexpected client_id');
    }
  } else if (expectedUse === 'id' && verified.aud !== clientId) {
    throw new Error('Invalid token: unexpected aud');
  }

  return verified;
}

/**
 * Extracts and verifies the user from the event.
 * Works with both API Gateway JWT authorizer and manual verification.
 */
async function extractUser(event) {
  // If using API Gateway HTTP API JWT authorizer
  if (event.requestContext?.authorizer?.jwt?.claims) {
    const claims = event.requestContext.authorizer.jwt.claims;
    if (!claims.sub) return null;

    if (claims.token_use && String(claims.token_use).toLowerCase() !== 'access') {
      return null;
    }

    return {
      cognitoId: claims.sub,
      email: claims.email,
      groups: normalizeGroups(claims['cognito:groups']),
    };
  }

  // Manual token verification (for serverless-offline)
  const token = extractBearerToken(event);

  if (!token) {
    return null;
  }

  try {
    // Offline/test mode validates locally-signed tokens.
    if (process.env.IS_OFFLINE === 'true' || process.env.NODE_ENV === 'test') {
      const decoded = verifyLocalToken(token, 'access');
      if (!decoded) return null;
      return {
        cognitoId: decoded?.sub || 'dev-user-id',
        email: decoded?.email || 'dev@example.com',
        groups: normalizeGroups(decoded?.['cognito:groups']),
      };
    }

    const verified = await verifyCognitoToken(token, 'access');
    return {
      cognitoId: verified.sub,
      email: verified.email,
      groups: normalizeGroups(verified['cognito:groups']),
    };
  } catch (error) {
    logSecurityEvent('TOKEN_VERIFICATION_FAILED', {
      message: error?.message,
    });
    return null;
  }
}

module.exports = { verifyCognitoToken, extractUser };
