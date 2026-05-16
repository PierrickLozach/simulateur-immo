const { expect } = require('chai');
const proxyquire = require('proxyquire');

describe('Audit Utils - getClientInfo', () => {
  const { getClientInfo } = proxyquire('../src/utils/audit', {
    './db': { getPrismaClient: () => null },
  });

  it('prefers Forwarded header and reads mixed-case user-agent', () => {
    const clientInfo = getClientInfo({
      headers: {
        Forwarded: 'for=198.51.100.10;proto=https, for=203.0.113.12',
        'User-Agent': 'Mozilla/Test',
      },
      requestContext: {
        http: {
          sourceIp: '10.0.0.2',
        },
      },
    });

    expect(clientInfo.ipAddress).to.equal('198.51.100.10');
    expect(clientInfo.userAgent).to.equal('Mozilla/Test');
  });

  it('extracts first valid address from x-forwarded-for and normalizes ipv4-mapped ipv6', () => {
    const clientInfo = getClientInfo({
      headers: {
        'x-forwarded-for': '::ffff:203.0.113.8, 10.0.0.8',
      },
      requestContext: {
        http: {
          sourceIp: '10.0.0.9',
          userAgent: 'ServerlessUA',
        },
      },
    });

    expect(clientInfo.ipAddress).to.equal('203.0.113.8');
    expect(clientInfo.userAgent).to.equal('ServerlessUA');
  });

  it('falls back to request context source IP', () => {
    const clientInfo = getClientInfo({
      headers: {},
      requestContext: {
        http: {
          sourceIp: '2001:db8::1234',
          userAgent: 'LambdaAgent',
        },
      },
    });

    expect(clientInfo.ipAddress).to.equal('2001:db8::1234');
    expect(clientInfo.userAgent).to.equal('LambdaAgent');
  });

  it('returns unknown when no valid IP is present', () => {
    const clientInfo = getClientInfo({
      headers: {
        forwarded: 'for=_hidden',
        'x-forwarded-for': 'unknown, _',
      },
    });

    expect(clientInfo.ipAddress).to.equal('unknown');
    expect(clientInfo.userAgent).to.equal('unknown');
  });
});
