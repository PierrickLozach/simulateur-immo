const { resolveCorsOrigin, isHttpsRequest, isProductionLike } = require('./security');

const DEFAULT_CORS_ALLOWED_METHODS = 'GET,POST,PUT,PATCH,DELETE,OPTIONS';
const DEFAULT_CORS_ALLOWED_HEADERS = [
  'Content-Type',
  'Authorization',
  'Accept',
  'Accept-Language',
  'Origin',
  'X-Requested-With',
  'X-CSRF-Token',
  'X-Request-Id',
  'x-request-id',
  'x-amzn-requestid',
  'x-sync-device-id',
  'x-sync-mutation-id',
  'x-sync-base-version',
].join(', ');
const DEFAULT_CORS_EXPOSE_HEADERS = 'Retry-After, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset';
const DEFAULT_CORS_MAX_AGE = '86400';

function getConfiguredHeaderValue(envKey, fallback) {
  const configured = String(process.env[envKey] || '').trim();
  return configured || fallback;
}

function buildDefaultSecurityHeaders(event = {}, headers = {}) {
  const includeHsts = isProductionLike() && isHttpsRequest(event);
  // Security-first default headers are applied to every response.
  // Individual handlers can still add/override headers through `headers`.
  const baseHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': resolveCorsOrigin(event),
    'Access-Control-Allow-Credentials': true,
    'Access-Control-Allow-Methods': getConfiguredHeaderValue('CORS_ALLOWED_METHODS', DEFAULT_CORS_ALLOWED_METHODS),
    'Access-Control-Allow-Headers': getConfiguredHeaderValue('CORS_ALLOWED_HEADERS', DEFAULT_CORS_ALLOWED_HEADERS),
    'Access-Control-Expose-Headers': getConfiguredHeaderValue('CORS_EXPOSE_HEADERS', DEFAULT_CORS_EXPOSE_HEADERS),
    'Access-Control-Max-Age': getConfiguredHeaderValue('CORS_MAX_AGE', DEFAULT_CORS_MAX_AGE),
    'Cache-Control': 'no-store',
    Pragma: 'no-cache',
    Vary: 'Origin, Access-Control-Request-Headers',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'X-XSS-Protection': '0',
    'Permissions-Policy': 'camera=(), geolocation=(), microphone=()',
    'Cross-Origin-Resource-Policy': 'same-site',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  };

  if (includeHsts) {
    baseHeaders['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }

  return {
    ...baseHeaders,
    ...headers,
  };
}

/**
 * Standard JSON response builder
 */
function buildResponse(statusCode, body, headers = {}, cookies = [], event = {}) {
  const response = {
    statusCode,
    headers: buildDefaultSecurityHeaders(event, headers),
    body: JSON.stringify(body),
  };

  if (Array.isArray(cookies) && cookies.length > 0) {
    response.cookies = cookies;
  }

  return response;
}

function success(data, meta = {}, options = {}) {
  const { headers = {}, cookies = [], event = {} } = options;
  return buildResponse(200, {
    success: true,
    data,
    ...meta,
  }, headers, cookies, event);
}

function created(data, options = {}) {
  const { headers = {}, cookies = [], event = {} } = options;
  return buildResponse(201, {
    success: true,
    data,
  }, headers, cookies, event);
}

function noContent(options = {}) {
  const { headers = {}, cookies = [], event = {} } = options;
  const response = {
    statusCode: 204,
    headers: buildDefaultSecurityHeaders(event, headers),
    body: '',
  };
  if (Array.isArray(cookies) && cookies.length > 0) {
    response.cookies = cookies;
  }

  // Keep shape aligned with other helpers even when body is empty.
  return {
    ...response,
  };
}

function badRequest(message = 'Bad Request', errors = [], options = {}) {
  const { headers = {}, cookies = [], event = {} } = options;
  return buildResponse(400, {
    success: false,
    error: { message, errors },
  }, headers, cookies, event);
}

function unauthorized(message = 'Unauthorized', options = {}) {
  const { headers = {}, cookies = [], event = {} } = options;
  return buildResponse(401, {
    success: false,
    error: { message },
  }, headers, cookies, event);
}

function forbidden(message = 'Forbidden', options = {}) {
  const { headers = {}, cookies = [], event = {} } = options;
  return buildResponse(403, {
    success: false,
    error: { message },
  }, headers, cookies, event);
}

function notFound(message = 'Not Found', options = {}) {
  const { headers = {}, cookies = [], event = {} } = options;
  return buildResponse(404, {
    success: false,
    error: { message },
  }, headers, cookies, event);
}

function conflict(message = 'Conflict', options = {}) {
  const { headers = {}, cookies = [], event = {} } = options;
  return buildResponse(409, {
    success: false,
    error: { message },
  }, headers, cookies, event);
}

function tooManyRequests(message = 'Too Many Requests', options = {}) {
  const { headers = {}, cookies = [], event = {} } = options;
  return buildResponse(429, {
    success: false,
    error: { message },
  }, headers, cookies, event);
}

function serverError(message = 'Internal Server Error', options = {}) {
  const { headers = {}, cookies = [], event = {} } = options;
  return buildResponse(500, {
    success: false,
    error: { message },
  }, headers, cookies, event);
}

module.exports = {
  buildResponse,
  buildDefaultSecurityHeaders,
  success,
  created,
  noContent,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  conflict,
  tooManyRequests,
  serverError,
};
