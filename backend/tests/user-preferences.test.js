const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('Users - Update Preferences Handler', () => {
  let handler;
  let authenticateUserStub;
  let applyVersionedMutationStub;
  let createAuditLogStub;

  const mockUser = {
    id: 'user-1',
    themePreference: 'SYSTEM',
    locale: 'en',
    adminWidgetLayouts: {},
  };

  beforeEach(() => {
    authenticateUserStub = sinon.stub().resolves({ user: mockUser });
    applyVersionedMutationStub = sinon.stub().callsFake(async ({ payload }) => ({
      conflict: false,
      duplicate: false,
      data: {
        themePreference: payload.themePreference || mockUser.themePreference,
        locale: payload.locale || mockUser.locale,
        adminWidgetLayouts: payload.adminWidgetLayouts || {},
      },
    }));
    createAuditLogStub = sinon.stub().resolves();

    handler = proxyquire('../src/functions/users/updatePreferences', {
      '../../middleware/auth': { authenticateUser: authenticateUserStub },
      '../../utils/db': { getPrismaClient: sinon.stub().returns({}) },
      '../../utils/audit': {
        createAuditLog: createAuditLogStub,
        getClientInfo: sinon.stub().returns({ ipAddress: '127.0.0.1', userAgent: 'test-agent' }),
      },
      '../../utils/sync': {
        applyVersionedMutation: applyVersionedMutationStub,
        buildSyncConflictResponse: sinon.stub(),
        withSyncMetadata: (data) => data,
      },
    });
  });

  afterEach(() => sinon.restore());

  it('should accept legacy widget order format and normalize it', async () => {
    const result = await handler.handler({
      body: JSON.stringify({
        adminWidgetLayouts: {
          'admin-dashboard': ['kpis', 'activity', 'kpis'],
        },
      }),
    });

    expect(result.statusCode).to.equal(200);
    const body = JSON.parse(result.body);
    expect(body.success).to.equal(true);

    const payload = applyVersionedMutationStub.firstCall.args[0].payload;
    expect(payload.adminWidgetLayouts).to.deep.equal({
      'admin-dashboard': {
        order: ['kpis', 'activity'],
      },
    });
  });

  it('should persist widget spans in the new layout format', async () => {
    const result = await handler.handler({
      body: JSON.stringify({
        adminWidgetLayouts: {
          'admin-dashboard': {
            order: ['kpis', 'activity'],
            spans: {
              kpis: { md: 20, lg: 8, xl: '9' },
              activity: 7,
              unknown_widget: { lg: 4 },
            },
          },
        },
      }),
    });

    expect(result.statusCode).to.equal(200);
    const payload = applyVersionedMutationStub.firstCall.args[0].payload;
    expect(payload.adminWidgetLayouts).to.deep.equal({
      'admin-dashboard': {
        order: ['kpis', 'activity'],
        spans: {
          kpis: { md: 12, lg: 8, xl: 9 },
          activity: { lg: 7 },
        },
      },
    });
  });

  it('should persist widget heights in the layout format', async () => {
    const result = await handler.handler({
      body: JSON.stringify({
        adminWidgetLayouts: {
          'admin-dashboard': {
            order: ['kpis', 'activity'],
            heights: {
              kpis: { md: 160, lg: 540, xl: '620' },
              activity: 450,
              unknown_widget: { lg: 400 },
            },
          },
        },
      }),
    });

    expect(result.statusCode).to.equal(200);
    const payload = applyVersionedMutationStub.firstCall.args[0].payload;
    expect(payload.adminWidgetLayouts).to.deep.equal({
      'admin-dashboard': {
        order: ['kpis', 'activity'],
        heights: {
          kpis: { md: 200, lg: 540, xl: 620 },
          activity: { lg: 450 },
        },
      },
    });
  });

  it('should reject invalid adminWidgetLayouts payload', async () => {
    const result = await handler.handler({
      body: JSON.stringify({
        adminWidgetLayouts: ['invalid'],
      }),
    });

    expect(result.statusCode).to.equal(400);
    const body = JSON.parse(result.body);
    expect(body.success).to.equal(false);
    expect(body.error.message).to.match(/Invalid admin widget layouts/i);
  });
});
