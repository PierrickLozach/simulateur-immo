const crypto = require('crypto');

const DEFAULT_DEV_ORIGIN = 'http://localhost:3000';
const DEFAULT_LOOPBACK_DEV_ORIGIN = 'http://127.0.0.1:3000';
const DEFAULT_REFRESH_COOKIE_NAME = 'refresh_token';
const DEFAULT_REFRESH_COOKIE_PATH = '/api/v1/auth';

function isProductionLike() {
  const nodeEnv = String(process.env.NODE_ENV || '').toLowerCase();
  const stage = String(process.env.STAGE || process.env.NODE_ENV || '').toLowerCase();
  return nodeEnv === 'production' || stage === 'production' || stage === 'staging';
}

function getConfiguredCorsOrigin() {
  return getPreferredCorsOrigin();
}

function normalizeCorsOrigin(value) {
  const normalized = String(value || '').trim();
  if (!normalized) return '';
  if (normalized === '*') return '*';
  return normalized.replace(/\/+$/, '');
}

function parseCorsOrigins(value) {
  return String(value || '')
    .split(',')
    .map((item) => normalizeCorsOrigin(item))
    .filter(Boolean);
}

function getConfiguredCorsOrigins() {
  const configuredSources = [
    process.env.CORS_ORIGINS,
    process.env.CORS_ORIGIN,
    process.env.APP_URL,
  ];

  const configuredValue = configuredSources.find((item) => String(item || '').trim());
  const parsed = parseCorsOrigins(configuredValue);
  const withoutWildcard = parsed.filter((origin) => origin !== '*');

  if (withoutWildcard.length > 0) {
    return [...new Set(withoutWildcard)];
  }

  return [DEFAULT_DEV_ORIGIN, DEFAULT_LOOPBACK_DEV_ORIGIN];
}

function getPreferredCorsOrigin() {
  const [primaryOrigin] = getConfiguredCorsOrigins();
  if (!primaryOrigin) {
    return DEFAULT_DEV_ORIGIN;
  }
  return primaryOrigin;
}

function getRequestOrigin(event = {}) {
  const headerOrigin = event?.headers?.origin
    || event?.headers?.Origin
    || event?.requestContext?.http?.origin
    || '';
  return normalizeCorsOrigin(headerOrigin);
}

function resolveCorsOrigin(event = {}) {
  const configuredOrigins = getConfiguredCorsOrigins();
  if (configuredOrigins.includes('*')) {
    return getRequestOrigin(event) || '*';
  }

  const requestOrigin = getRequestOrigin(event);
  if (requestOrigin && configuredOrigins.includes(requestOrigin)) {
    return requestOrigin;
  }

  return getPreferredCorsOrigin();
}

function getCookieHeader(event) {
  if (Array.isArray(event?.cookies) && event.cookies.length > 0) {
    return event.cookies.join('; ');
  }
  return event?.headers?.cookie || event?.headers?.Cookie || '';
}

function parseCookies(event = {}) {
  const cookieHeader = getCookieHeader(event);
  if (!cookieHeader || typeof cookieHeader !== 'string') return {};

  return cookieHeader
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce((acc, part) => {
      const index = part.indexOf('=');
      if (index < 0) return acc;
      const key = part.slice(0, index).trim();
      const value = part.slice(index + 1).trim();
      if (!key) return acc;
      acc[key] = decodeURIComponent(value);
      return acc;
    }, {});
}

function getAuthorizationHeader(event = {}) {
  const lower = event?.headers?.authorization;
  if (typeof lower === 'string' && lower.trim()) return lower;
  const upper = event?.headers?.Authorization;
  if (typeof upper === 'string' && upper.trim()) return upper;
  return '';
}

function extractBearerToken(event = {}) {
  const raw = String(getAuthorizationHeader(event) || '').trim();
  if (!raw) return null;
  const match = raw.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = String(match[1] || '').trim();
  return token || null;
}

function parseJsonBody(event, fallback = {}) {
  if (!event || event.body === undefined || event.body === null || event.body === '') {
    return { value: fallback };
  }

  if (typeof event.body === 'object') {
    return { value: event.body };
  }

  if (typeof event.body !== 'string') {
    return { value: fallback, error: 'Request body must be a JSON object' };
  }

  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body, 'base64').toString('utf8')
    : event.body;

  try {
    const parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { value: fallback, error: 'Request body must be a JSON object' };
    }
    return { value: parsed };
  } catch (_) {
    return { value: fallback, error: 'Malformed JSON body' };
  }
}

function isHttpsRequest(event = {}) {
  const forwardedProtoHeader = event?.headers?.['x-forwarded-proto']
    || event?.headers?.['X-Forwarded-Proto']
    || '';
  const forwardedProto = String(forwardedProtoHeader).toLowerCase();
  if (forwardedProto) {
    return forwardedProto.split(',')[0].trim() === 'https';
  }

  if (isProductionLike()) return true;
  return false;
}

function getRefreshTokenCookieName() {
  const configured = String(process.env.REFRESH_TOKEN_COOKIE_NAME || '').trim();
  return configured || DEFAULT_REFRESH_COOKIE_NAME;
}

function getCookieDomain() {
  const configured = String(process.env.COOKIE_DOMAIN || '').trim();
  return configured || undefined;
}

function normalizeCookiePath(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const prefixed = raw.startsWith('/') ? raw : `/${raw}`;
  if (prefixed === '/') return '/';
  return prefixed.replace(/\/+$/, '');
}

function deriveRefreshCookiePath(event = {}) {
  const candidates = [
    event?.rawPath,
    event?.requestContext?.http?.path,
    event?.path,
    event?.requestContext?.routeKey,
  ].map((value) => String(value || '').trim()).filter(Boolean);

  for (const candidate of candidates) {
    const pathOnly = String(candidate.split(' ')[1] || candidate).split('?')[0];
    const authMatch = pathOnly.match(/^(.*\/auth)(?:\/.*)?$/i);
    if (authMatch?.[1]) {
      const normalized = normalizeCookiePath(authMatch[1]);
      if (normalized) return normalized;
    }
  }

  return DEFAULT_REFRESH_COOKIE_PATH;
}

function getRefreshTokenCookiePath(event = {}) {
  const configured = normalizeCookiePath(process.env.REFRESH_TOKEN_COOKIE_PATH || '');
  if (configured) return configured;
  return deriveRefreshCookiePath(event);
}

function isOfflineRuntime() {
  return String(process.env.IS_OFFLINE || '').toLowerCase() === 'true';
}

function serializeCookiePair(name, value) {
  return `${name}=${encodeURIComponent(value || '')}`;
}

function serializeCookie(name, value, options = {}) {
  if (!name) {
    throw new Error('Cookie name is required');
  }

  const parts = [`${name}=${encodeURIComponent(value || '')}`];

  if (Number.isFinite(options.maxAge)) {
    parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);
  }

  parts.push(`Path=${options.path || '/'}`);

  if (options.domain) {
    parts.push(`Domain=${options.domain}`);
  }

  if (options.httpOnly) {
    parts.push('HttpOnly');
  }

  if (options.secure) {
    parts.push('Secure');
  }

  if (options.sameSite) {
    parts.push(`SameSite=${options.sameSite}`);
  }

  return parts.join('; ');
}

function buildRefreshTokenCookie(refreshToken, event = {}) {
  const cookieName = getRefreshTokenCookieName();
  if (isOfflineRuntime()) {
    // serverless-offline passes cookie strings to Hapi as raw values.
    // Keep it as name=value locally to avoid value validation failures.
    return serializeCookiePair(cookieName, refreshToken);
  }

  const secure = isHttpsRequest(event) || isProductionLike();

  return serializeCookie(cookieName, refreshToken, {
    maxAge: 60 * 60 * 24 * 30,
    path: getRefreshTokenCookiePath(event),
    httpOnly: true,
    secure,
    sameSite: 'Strict',
    domain: getCookieDomain(),
  });
}

function buildClearRefreshTokenCookie(event = {}) {
  const cookieName = getRefreshTokenCookieName();
  if (isOfflineRuntime()) {
    return serializeCookiePair(cookieName, '');
  }

  const secure = isHttpsRequest(event) || isProductionLike();

  return serializeCookie(cookieName, '', {
    maxAge: 0,
    path: getRefreshTokenCookiePath(event),
    httpOnly: true,
    secure,
    sameSite: 'Strict',
    domain: getCookieDomain(),
  });
}

function secureCompare(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const leftBuffer = Buffer.from(left, 'utf8');
  const rightBuffer = Buffer.from(right, 'utf8');
  if (leftBuffer.length !== rightBuffer.length) return false;
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

module.exports = {
  isProductionLike,
  isOfflineRuntime,
  getConfiguredCorsOrigins,
  getConfiguredCorsOrigin,
  getRequestOrigin,
  resolveCorsOrigin,
  parseCookies,
  extractBearerToken,
  parseJsonBody,
  isHttpsRequest,
  getRefreshTokenCookieName,
  getRefreshTokenCookiePath,
  buildRefreshTokenCookie,
  buildClearRefreshTokenCookie,
  secureCompare,
};
