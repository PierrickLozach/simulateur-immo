const { expect } = require('chai');
const { checkRateLimit } = require('../src/middleware/rateLimit');

describe('Rate Limiting Middleware', () => {
  it('should allow requests within the limit', async () => {
    const identifier = `test_${Date.now()}`;
    const result = await checkRateLimit(identifier, 60000, 5);
    expect(result).to.be.null;
  });

  it('should block requests exceeding the limit', async () => {
    const identifier = `test_block_${Date.now()}`;
    // Make requests up to limit
    for (let i = 0; i < 5; i++) {
      await checkRateLimit(identifier, 60000, 5);
    }
    // Next request should be blocked
    const result = await checkRateLimit(identifier, 60000, 5);
    expect(result).to.not.be.null;
    expect(result.statusCode).to.equal(429);
  });

  it('should return proper rate limit headers when blocked', async () => {
    const identifier = `test_headers_${Date.now()}`;
    for (let i = 0; i < 3; i++) {
      await checkRateLimit(identifier, 60000, 3);
    }
    const result = await checkRateLimit(identifier, 60000, 3);

    expect(result.headers['X-RateLimit-Limit']).to.equal(3);
    expect(result.headers['X-RateLimit-Remaining']).to.equal(0);
    expect(result.headers['Retry-After']).to.be.a('number');
  });
});
