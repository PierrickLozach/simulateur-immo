const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { isProductionLike } = require('./security');

const ACCESS_TOKEN_TTL = '1h';
const REFRESH_TOKEN_TTL = '30d';
const DEFAULT_BCRYPT_ROUNDS = 10;

function getJwtSecret() {
  const configuredSecret = String(process.env.APP_SECRET || '').trim();
  if (configuredSecret) return configuredSecret;

  if (isProductionLike()) {
    throw new Error('APP_SECRET must be configured when local auth bypass is enabled');
  }

  return 'base-saas-portal-local-dev-secret';
}

function getBcryptRounds() {
  const defaultRounds = isProductionLike() ? 12 : DEFAULT_BCRYPT_ROUNDS;
  const rounds = parseInt(process.env.LOCAL_AUTH_BCRYPT_ROUNDS || defaultRounds, 10);
  const effective = Number.isNaN(rounds) ? defaultRounds : rounds;
  return Math.max(defaultRounds, effective);
}

function getCognitoGroups(role) {
  if (role === 'SUPER_ADMIN') return ['SUPER_ADMIN', 'ADMIN'];
  if (role === 'ADMIN') return ['ADMIN'];
  return [];
}

function getIssuer() {
  const region = process.env.AWS_REGION || 'eu-central-1';
  const userPoolId = process.env.COGNITO_USER_POOL_ID || 'local-user-pool';
  return `https://cognito-idp.${region}.amazonaws.com/${userPoolId}`;
}

function getAudience() {
  return process.env.COGNITO_CLIENT_ID || 'local-client-id';
}

function signToken(payload, expiresIn) {
  return jwt.sign(payload, getJwtSecret(), {
    algorithm: 'HS256',
    expiresIn,
  });
}

function generateLocalTokens(user) {
  const groups = getCognitoGroups(user.role);
  const audience = getAudience();
  const sessionId = uuidv4();
  const basePayload = {
    sub: user.cognitoId,
    email: user.email,
    iss: getIssuer(),
    aud: audience,
    client_id: audience,
    'cognito:groups': groups.join(','),
  };

  return {
    // Include a per-session identifier so tokens minted in the same second
    // are still unique (important for refresh-token rotation and revocation).
    accessToken: signToken({ ...basePayload, token_use: 'access', jti: `${sessionId}:access` }, ACCESS_TOKEN_TTL),
    idToken: signToken({ ...basePayload, token_use: 'id', jti: `${sessionId}:id` }, ACCESS_TOKEN_TTL),
    refreshToken: signToken({ ...basePayload, token_use: 'refresh', jti: `${sessionId}:refresh` }, REFRESH_TOKEN_TTL),
    expiresIn: 3600,
  };
}

function verifyLocalToken(token, expectedUse) {
  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
    });
  } catch (error) {
    return null;
  }

  if (expectedUse && decoded.token_use !== expectedUse) {
    return null;
  }

  return decoded;
}

async function hashPassword(password) {
  return bcrypt.hash(password, getBcryptRounds());
}

async function verifyPassword(password, passwordHash) {
  if (!passwordHash) return false;
  return bcrypt.compare(password, passwordHash);
}

function generateLocalCognitoId() {
  return `local-${uuidv4()}`;
}

module.exports = {
  generateLocalTokens,
  verifyLocalToken,
  hashPassword,
  verifyPassword,
  generateLocalCognitoId,
};
