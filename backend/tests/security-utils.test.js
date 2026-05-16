const { expect } = require('chai');

const {
  parseCookies,
  extractBearerToken,
  parseJsonBody,
  buildRefreshTokenCookie,
  secureCompare,
  getConfiguredCorsOrigin,
  getConfiguredCorsOrigins,
  getRefreshTokenCookiePath,
  resolveCorsOrigin,
} = require('../src/utils/security');

describe('Security Utilities', () => {
  const originalCorsOrigin = process.env.CORS_ORIGIN;
  const originalCorsOrigins = process.env.CORS_ORIGINS;
  const originalAppUrl = process.env.APP_URL;

  afterEach(() => {
    process.env.CORS_ORIGIN = originalCorsOrigin;
    process.env.CORS_ORIGINS = originalCorsOrigins;
    process.env.APP_URL = originalAppUrl;
  });

  it('should parse cookies from request headers', () => {
    const cookies = parseCookies({
      headers: {
        cookie: 'foo=bar; refresh_token=test-token',
      },
    });

    expect(cookies.foo).to.equal('bar');
    expect(cookies.refresh_token).to.equal('test-token');
  });

  it('should extract bearer token from Authorization header', () => {
    const token = extractBearerToken({
      headers: {
        Authorization: 'Bearer abc.def.ghi',
      },
    });

    expect(token).to.equal('abc.def.ghi');
  });

  it('should return null when Authorization header is not a bearer token', () => {
    const token = extractBearerToken({
      headers: {
        Authorization: 'Basic abc123',
      },
    });

    expect(token).to.equal(null);
  });

  it('should parse valid json body', () => {
    const { value, error } = parseJsonBody({
      body: JSON.stringify({ email: 'user@example.com' }),
    });

    expect(error).to.be.undefined;
    expect(value.email).to.equal('user@example.com');
  });

  it('should reject malformed json body', () => {
    const { error } = parseJsonBody({
      body: '{bad-json',
    });

    expect(error).to.equal('Malformed JSON body');
  });

  it('should build secure refresh cookie', () => {
    const cookie = buildRefreshTokenCookie('abc', {
      rawPath: '/api/v1/auth/login',
      headers: {
        'x-forwarded-proto': 'https',
      },
    });

    expect(cookie).to.include('refresh_token=abc');
    expect(cookie).to.include('HttpOnly');
    expect(cookie).to.include('SameSite=Strict');
    expect(cookie).to.include('Path=/api/v1/auth');
  });

  it('should derive refresh cookie path from stage-prefixed auth routes', () => {
    const path = getRefreshTokenCookiePath({
      rawPath: '/dev/api/v1/auth/login',
    });
    expect(path).to.equal('/dev/api/v1/auth');
  });

  it('should compare signatures with timing-safe compare', () => {
    expect(secureCompare('abc123', 'abc123')).to.equal(true);
    expect(secureCompare('abc123', 'abc124')).to.equal(false);
  });

  it('should never return wildcard CORS origin default', () => {
    delete process.env.CORS_ORIGIN;
    delete process.env.CORS_ORIGINS;
    delete process.env.APP_URL;
    expect(getConfiguredCorsOrigin()).to.equal('http://localhost:3000');
  });

  it('should support comma-separated CORS origins', () => {
    process.env.CORS_ORIGINS = 'https://app.example.com, https://admin.example.com/';
    delete process.env.CORS_ORIGIN;
    delete process.env.APP_URL;
    expect(getConfiguredCorsOrigins()).to.deep.equal([
      'https://app.example.com',
      'https://admin.example.com',
    ]);
  });

  it('should fall back to APP_URL when CORS_ORIGIN is not set', () => {
    delete process.env.CORS_ORIGIN;
    delete process.env.CORS_ORIGINS;
    process.env.APP_URL = 'https://portal.example.com/';
    expect(getConfiguredCorsOrigin()).to.equal('https://portal.example.com');
  });

  it('should echo request origin when it is in the allowlist', () => {
    process.env.CORS_ORIGINS = 'https://app.example.com,https://admin.example.com';
    expect(resolveCorsOrigin({
      headers: {
        origin: 'https://admin.example.com',
      },
    })).to.equal('https://admin.example.com');
  });

  it('should fall back to preferred origin when request origin is not allowed', () => {
    process.env.CORS_ORIGINS = 'https://app.example.com,https://admin.example.com';
    expect(resolveCorsOrigin({
      headers: {
        origin: 'https://attacker.example.com',
      },
    })).to.equal('https://app.example.com');
  });
});
