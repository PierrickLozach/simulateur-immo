const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('Admin - Resolve Monitoring Incidents Handler', () => {
  let handler;
  let mockPrisma;
  let createAuditLogStub;

  const mockAdmin = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    role: 'ADMIN',
    status: 'ACTIVE',
    subscription: { tier: 'FREE' },
  };

  beforeEach(() => {
    mockPrisma = {
      auditLog: {
        findMany: sinon.stub(),
        updateMany: sinon.stub(),
      },
    };

    createAuditLogStub = sinon.stub().resolves();

    handler = proxyquire('../src/functions/admin/resolveMonitoringIncidents', {
      '../../utils/db': { getPrismaClient: () => mockPrisma },
      '../../middleware/auth': {
        requireAdmin: sinon.stub().resolves({ user: mockAdmin }),
      },
      '../../utils/audit': {
        createAuditLog: createAuditLogStub,
        getClientInfo: () => ({ ipAddress: '127.0.0.1', userAgent: 'test' }),
      },
    });
  });

  afterEach(() => sinon.restore());

  it('should resolve unresolved incidents and report already resolved/missing IDs', async () => {
    const unresolvedId = '550e8400-e29b-41d4-a716-446655440001';
    const alreadyResolvedId = '550e8400-e29b-41d4-a716-446655440002';
    const missingId = '550e8400-e29b-41d4-a716-446655440003';

    mockPrisma.auditLog.findMany.resolves([
      { id: unresolvedId, resolvedAt: null },
      { id: alreadyResolvedId, resolvedAt: new Date('2026-02-20T12:00:00.000Z') },
    ]);
    mockPrisma.auditLog.updateMany.resolves({ count: 1 });

    const result = await handler.handler({
      body: JSON.stringify({
        incidentIds: [unresolvedId, alreadyResolvedId, missingId],
        resolutionNote: 'Incident addressed in production',
      }),
    });

    const body = JSON.parse(result.body);
    expect(result.statusCode).to.equal(200);
    expect(body.success).to.equal(true);
    expect(body.data.resolvedCount).to.equal(1);
    expect(body.data.alreadyResolvedCount).to.equal(1);
    expect(body.data.notFoundCount).to.equal(1);

    expect(mockPrisma.auditLog.updateMany.calledOnce).to.equal(true);
    expect(mockPrisma.auditLog.updateMany.firstCall.args[0].where.id.in).to.deep.equal([unresolvedId]);
    expect(mockPrisma.auditLog.updateMany.firstCall.args[0].data.resolvedBy).to.equal(mockAdmin.id);
    expect(mockPrisma.auditLog.updateMany.firstCall.args[0].data.resolutionNote).to.equal(
      'Incident addressed in production'
    );
    expect(createAuditLogStub.calledOnce).to.equal(true);
  });

  it('should reject empty incident list', async () => {
    const result = await handler.handler({
      body: JSON.stringify({ incidentIds: [] }),
    });

    expect(result.statusCode).to.equal(400);
  });

  it('should reject invalid incident IDs', async () => {
    const result = await handler.handler({
      body: JSON.stringify({ incidentIds: ['not-a-uuid'] }),
    });

    expect(result.statusCode).to.equal(400);
  });

  it('should reject malformed JSON body', async () => {
    const result = await handler.handler({ body: '{invalid json' });
    expect(result.statusCode).to.equal(400);
  });
});
