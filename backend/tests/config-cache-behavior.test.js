const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

function buildSuccessResponse(data) {
  return {
    statusCode: 200,
    body: JSON.stringify({
      success: true,
      data,
    }),
  };
}

describe('Config Cache Behavior', () => {
  afterEach(() => sinon.restore());

  describe('Admin getConfig', () => {
    it('bypasses cache outside production-like environments', async () => {
      const getJsonCache = sinon.stub().resolves([{ key: 'cached' }]);
      const setJsonCache = sinon.stub().resolves();
      const systemConfig = {
        findMany: sinon.stub().resolves([
          {
            id: 'cfg-1',
            key: 'landing_page_config',
            value: { sections: { proof: { enabled: false } } },
            category: 'landing',
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
          },
        ]),
      };

      const handler = proxyquire('../src/functions/admin/getConfig', {
        '../../utils/db': {
          getPrismaClient: () => ({ systemConfig }),
        },
        '../../utils/cache': {
          getJsonCache,
          setJsonCache,
        },
        '../../middleware/auth': {
          requireAdmin: sinon.stub().resolves({ user: { id: 'admin-1' } }),
        },
        '../../utils/response': {
          success: sinon.stub().callsFake(buildSuccessResponse),
          serverError: sinon.stub().callsFake((message) => ({
            statusCode: 500,
            body: JSON.stringify({ success: false, error: { message } }),
          })),
        },
        '../../utils/security': {
          isProductionLike: () => false,
        },
      });

      const response = await handler.handler({
        queryStringParameters: { category: 'landing' },
      });
      const payload = JSON.parse(response.body);

      expect(payload.success).to.equal(true);
      expect(payload.data).to.have.length(1);
      expect(systemConfig.findMany.calledOnce).to.equal(true);
      expect(getJsonCache.called).to.equal(false);
      expect(setJsonCache.called).to.equal(false);
    });

    it('uses cache in production-like environments', async () => {
      const getJsonCache = sinon.stub().resolves([
        {
          id: 'cfg-cache-1',
          key: 'landing_page_config',
          value: { sections: { proof: { enabled: false } } },
          category: 'landing',
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ]);
      const setJsonCache = sinon.stub().resolves();
      const systemConfig = { findMany: sinon.stub().resolves([]) };

      const handler = proxyquire('../src/functions/admin/getConfig', {
        '../../utils/db': {
          getPrismaClient: () => ({ systemConfig }),
        },
        '../../utils/cache': {
          getJsonCache,
          setJsonCache,
        },
        '../../middleware/auth': {
          requireAdmin: sinon.stub().resolves({ user: { id: 'admin-1' } }),
        },
        '../../utils/response': {
          success: sinon.stub().callsFake(buildSuccessResponse),
          serverError: sinon.stub().callsFake((message) => ({
            statusCode: 500,
            body: JSON.stringify({ success: false, error: { message } }),
          })),
        },
        '../../utils/security': {
          isProductionLike: () => true,
        },
      });

      const response = await handler.handler({
        queryStringParameters: { category: 'landing' },
      });
      const payload = JSON.parse(response.body);

      expect(payload.success).to.equal(true);
      expect(payload.data).to.have.length(1);
      expect(getJsonCache.calledOnce).to.equal(true);
      expect(systemConfig.findMany.called).to.equal(false);
      expect(setJsonCache.called).to.equal(false);
    });
  });

  describe('Public getConfig', () => {
    function buildPublicHandler({ isProduction, cachedConfig = null }) {
      const getJsonCache = sinon.stub().resolves(cachedConfig);
      const setJsonCache = sinon.stub().resolves();

      const prisma = {
        systemConfig: {
          findMany: sinon.stub().resolves([
            {
              key: 'landing_page_config',
              value: {
                sections: {
                  proof: { enabled: false },
                },
              },
            },
            {
              key: 'theme_variant',
              value: {
                variant: 'gradient',
              },
            },
          ]),
        },
        feature: {
          findMany: sinon.stub().resolves([]),
        },
      };

      const handler = proxyquire('../src/functions/public/getConfig', {
        '../../utils/db': {
          getPrismaClient: () => prisma,
        },
        '../../utils/cache': {
          getJsonCache,
          setJsonCache,
        },
        '../../utils/response': {
          success: sinon.stub().callsFake(buildSuccessResponse),
          serverError: sinon.stub().callsFake((message) => ({
            statusCode: 500,
            body: JSON.stringify({ success: false, error: { message } }),
          })),
        },
        '../../utils/security': {
          isProductionLike: () => isProduction,
        },
        '../../utils/validators': {
          isValidHttpUrl: sinon.stub().returns(true),
        },
      });

      return {
        handler,
        getJsonCache,
        setJsonCache,
        prisma,
      };
    }

    it('bypasses cache outside production-like environments', async () => {
      const { handler, getJsonCache, setJsonCache, prisma } = buildPublicHandler({
        isProduction: false,
      });

      const response = await handler.handler();
      const payload = JSON.parse(response.body);

      expect(payload.success).to.equal(true);
      expect(payload.data.landingPage.sections.proof.enabled).to.equal(false);
      expect(payload.data.theme.variant).to.equal('GRADIENT');
      expect(getJsonCache.called).to.equal(false);
      expect(setJsonCache.called).to.equal(false);
      expect(prisma.systemConfig.findMany.calledOnce).to.equal(true);
    });

    it('uses cache in production-like environments when available', async () => {
      const { handler, getJsonCache, setJsonCache, prisma } = buildPublicHandler({
        isProduction: true,
        cachedConfig: {
          landingPage: {
            sections: {
              proof: { enabled: false },
            },
          },
        },
      });

      const response = await handler.handler();
      const payload = JSON.parse(response.body);

      expect(payload.success).to.equal(true);
      expect(payload.data.landingPage.sections.proof.enabled).to.equal(false);
      expect(getJsonCache.calledOnce).to.equal(true);
      expect(setJsonCache.called).to.equal(false);
      expect(prisma.systemConfig.findMany.called).to.equal(false);
    });
  });
});
