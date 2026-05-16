const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('Admin Test Integration Security', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('should block private-network chatwoot urls via outbound policy', async () => {
    const fetchStub = sinon.stub(global, 'fetch').resolves({
      ok: true,
      status: 200,
      statusText: 'OK',
    });

    const handler = proxyquire('../src/functions/admin/testIntegration', {
      '../../middleware/auth': {
        requireAdmin: sinon.stub().resolves({ user: { id: 'admin-1', role: 'ADMIN' } }),
      },
      '../../utils/db': {
        getPrismaClient: () => ({
          systemConfig: {
            findMany: sinon.stub().resolves([
              {
                key: 'chatwoot_config',
                value: {
                  enabled: true,
                  baseUrl: 'http://127.0.0.1:1234',
                  websiteToken: 'token',
                },
              },
            ]),
          },
        }),
      },
      '../../utils/networkSecurity': {
        ensureSafeOutboundUrl: sinon.stub().resolves({ ok: false, reason: 'private_ip_literal' }),
      },
    });

    const response = await handler.handler({
      pathParameters: { integration: 'chatwoot' },
      body: JSON.stringify({}),
    });

    const payload = JSON.parse(response.body);
    expect(response.statusCode).to.equal(200);
    expect(payload.data.passed).to.equal(false);
    expect(payload.data.details.ping.error).to.include('blocked');
    expect(fetchStub.called).to.equal(false);
  });
});
