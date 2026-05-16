const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('Admin - Monitoring Overview Handler', () => {
  let handler;
  let mockPrisma;

  const mockAdmin = {
    id: 'admin-1',
    role: 'ADMIN',
    status: 'ACTIVE',
    subscription: { tier: 'FREE' },
  };

  beforeEach(() => {
    mockPrisma = {
      auditLog: {
        count: sinon.stub(),
        groupBy: sinon.stub(),
        findMany: sinon.stub(),
      },
    };

    mockPrisma.auditLog.count.callsFake(async ({ where }) => {
      switch (where?.action) {
        case 'PAGE_VIEW': return 120;
        case 'API_ACCESS': return 340;
        case 'UI_ACTION': return 68;
        case 'LOGIN': return 26;
        case 'REGISTER': return 8;
        case 'FEEDBACK_SUBMITTED': return 12;
        case 'CHECKOUT_INITIATED': return 5;
        case 'CLIENT_ERROR': return 14;
        case 'CLIENT_METRIC': return 90;
        default: return 0;
      }
    });

    mockPrisma.auditLog.groupBy.callsFake(async (args) => {
      if (args?.by?.includes('entityId') && args?.where?.action === 'PAGE_VIEW') {
        return [
          { entityId: '/dashboard', _count: { _all: 55 } },
          { entityId: '/profile', _count: { _all: 20 } },
        ];
      }

      if (args?.by?.includes('userId') && args?.where?.action === 'CLIENT_ERROR') {
        return [
          { userId: 'user-1', _count: { _all: 5 } },
          { userId: 'user-2', _count: { _all: 2 } },
        ];
      }

      return [];
    });

    mockPrisma.auditLog.findMany.callsFake(async (args) => {
      if (args?.where?.action === 'CLIENT_ERROR' && args?.include?.user) {
        return [
          {
            id: 'err-1',
            action: 'CLIENT_ERROR',
            entityId: '/dashboard',
            ipAddress: '203.0.113.77',
            createdAt: new Date('2026-02-18T10:00:00.000Z'),
            newValues: {
              path: '/dashboard',
              metadata: {
                source: 'api',
                message: 'Request failed',
                status: 500,
                code: 'E_API_FAIL',
                requestId: 'req-123',
              },
            },
            user: { id: 'user-1', email: 'u1@example.com', firstName: 'U1', lastName: 'Test' },
          },
        ];
      }

      if (args?.where?.action === 'CLIENT_ERROR' && args?.select) {
        return [
          {
            id: 'err-1',
            action: 'CLIENT_ERROR',
            entityId: '/dashboard',
            createdAt: new Date('2026-02-18T10:00:00.000Z'),
            newValues: {
              path: '/dashboard',
              metadata: { source: 'api', message: 'Request failed', status: 500, code: 'E_API_FAIL' },
            },
          },
          {
            id: 'err-2',
            action: 'CLIENT_ERROR',
            entityId: '/profile',
            createdAt: new Date('2026-02-18T10:02:00.000Z'),
            newValues: {
              path: '/profile',
              metadata: { source: 'window_error', message: 'Render exploded', status: null, code: 'E_RENDER' },
            },
          },
        ];
      }

      if (args?.where?.action === 'CLIENT_METRIC') {
        return [
          {
            id: 'metric-1',
            action: 'CLIENT_METRIC',
            entityId: '/dashboard',
            createdAt: new Date('2026-02-18T10:01:00.000Z'),
            newValues: {
              path: '/dashboard',
              metadata: { metricType: 'api_latency', durationMs: 1890, status: 200 },
            },
          },
          {
            id: 'metric-2',
            action: 'CLIENT_METRIC',
            entityId: '/profile',
            createdAt: new Date('2026-02-18T10:03:00.000Z'),
            newValues: {
              path: '/profile',
              metadata: { metricType: 'api_latency', durationMs: 2875, status: 500 },
            },
          },
          {
            id: 'metric-lcp-1',
            action: 'CLIENT_METRIC',
            entityId: '/',
            createdAt: new Date('2026-02-18T10:04:00.000Z'),
            newValues: { metadata: { metricType: 'core_web_vital', name: 'LCP', value: 2200, rating: 'good' } },
          },
          {
            id: 'metric-lcp-2',
            action: 'CLIENT_METRIC',
            entityId: '/',
            createdAt: new Date('2026-02-18T10:05:00.000Z'),
            newValues: { metadata: { metricType: 'core_web_vital', name: 'LCP', value: 3000, rating: 'needs_improvement' } },
          },
          {
            id: 'metric-lcp-3',
            action: 'CLIENT_METRIC',
            entityId: '/',
            createdAt: new Date('2026-02-18T10:06:00.000Z'),
            newValues: { metadata: { metricType: 'core_web_vital', name: 'LCP', value: 4100, rating: 'poor' } },
          },
          {
            id: 'metric-inp-1',
            action: 'CLIENT_METRIC',
            entityId: '/',
            createdAt: new Date('2026-02-18T10:07:00.000Z'),
            newValues: { metadata: { metricType: 'core_web_vital', name: 'INP', value: 120, rating: 'good' } },
          },
          {
            id: 'metric-inp-2',
            action: 'CLIENT_METRIC',
            entityId: '/',
            createdAt: new Date('2026-02-18T10:08:00.000Z'),
            newValues: { metadata: { metricType: 'core_web_vital', name: 'INP', value: 380, rating: 'needs_improvement' } },
          },
          {
            id: 'metric-inp-3',
            action: 'CLIENT_METRIC',
            entityId: '/',
            createdAt: new Date('2026-02-18T10:09:00.000Z'),
            newValues: { metadata: { metricType: 'core_web_vital', name: 'INP', value: 680, rating: 'poor' } },
          },
          {
            id: 'metric-cls-1',
            action: 'CLIENT_METRIC',
            entityId: '/',
            createdAt: new Date('2026-02-18T10:10:00.000Z'),
            newValues: { metadata: { metricType: 'core_web_vital', name: 'CLS', value: 0.05, rating: 'good' } },
          },
          {
            id: 'metric-cls-2',
            action: 'CLIENT_METRIC',
            entityId: '/',
            createdAt: new Date('2026-02-18T10:11:00.000Z'),
            newValues: { metadata: { metricType: 'core_web_vital', name: 'CLS', value: 0.14, rating: 'needs_improvement' } },
          },
          {
            id: 'metric-cls-3',
            action: 'CLIENT_METRIC',
            entityId: '/',
            createdAt: new Date('2026-02-18T10:12:00.000Z'),
            newValues: { metadata: { metricType: 'core_web_vital', name: 'CLS', value: 0.32, rating: 'poor' } },
          },
        ];
      }

      return [];
    });

    handler = proxyquire('../src/functions/admin/monitoringOverview', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../middleware/auth': {
        requireAdmin: sinon.stub().resolves({ user: mockAdmin }),
      },
    });
  });

  afterEach(() => sinon.restore());

  it('should return monitoring overview for admin', async () => {
    const result = await handler.handler({
      queryStringParameters: { windowHours: '24' },
    });

    expect(result.statusCode).to.equal(200);
    const body = JSON.parse(result.body);
    expect(body.success).to.equal(true);
    expect(body.data.activity.pageViews).to.equal(120);
    expect(body.data.activity.apiAccesses).to.equal(340);
    expect(body.data.clientHealth.totalErrors).to.equal(14);
    expect(body.data.clientHealth.usersAffected).to.equal(2);
    expect(body.data.clientHealth.slowClientRequests).to.equal(1);
    expect(body.data.clientHealth.p95ClientLatencyMs).to.equal(2875);
    expect(body.data.clientHealth.coreWebVitals.LCP.sampleCount).to.equal(3);
    expect(body.data.clientHealth.coreWebVitals.LCP.p75).to.equal(4100);
    expect(body.data.clientHealth.coreWebVitals.LCP.p75Rating).to.equal('poor');
    expect(body.data.clientHealth.coreWebVitals.INP.p75).to.equal(680);
    expect(body.data.clientHealth.coreWebVitals.CLS.p75).to.equal(0.32);
    expect(body.data.topPaths).to.have.length.greaterThan(0);
    expect(body.data.recentErrors).to.have.length.greaterThan(0);
    expect(body.data.recentErrors[0].ipAddress).to.equal('203.0.113.77');

    const unresolvedCountCall = mockPrisma.auditLog.count
      .getCalls()
      .find((call) => call.args?.[0]?.where?.action === 'CLIENT_ERROR');
    expect(unresolvedCountCall.args[0].where.resolvedAt).to.equal(null);

    const unresolvedRecentErrorsCall = mockPrisma.auditLog.findMany
      .getCalls()
      .find((call) => call.args?.[0]?.where?.action === 'CLIENT_ERROR' && call.args?.[0]?.include?.user);
    expect(unresolvedRecentErrorsCall.args[0].where.resolvedAt).to.equal(null);
  });

  it('should reject invalid monitoring window', async () => {
    const result = await handler.handler({
      queryStringParameters: { windowHours: '0' },
    });

    expect(result.statusCode).to.equal(400);
  });
});
