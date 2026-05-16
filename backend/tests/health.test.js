const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('Health Check Handler', () => {
  let handler;
  let mockPrisma;

  beforeEach(() => {
    mockPrisma = {
      $queryRaw: sinon.stub().resolves([{ '?column?': 1 }]),
    };

    handler = proxyquire('../src/functions/health', {
      '../utils/db': {
        getPrismaClient: () => mockPrisma,
      },
    });
  });

  afterEach(() => {
    sinon.restore();
  });

  it('should return healthy status when database is connected', async () => {
    const result = await handler.handler({});
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(body.success).to.be.true;
    expect(body.data.status).to.equal('healthy');
    expect(body.data.services.database).to.equal('connected');
    expect(body.data.services.api).to.equal('running');
    expect(body.data.version).to.equal('1.0.0');
  });

  it('should return 500 when database connection fails', async () => {
    mockPrisma.$queryRaw.rejects(new Error('Connection refused'));

    const result = await handler.handler({});
    const body = JSON.parse(result.body);

    expect(result.statusCode).to.equal(500);
    expect(body.success).to.be.false;
  });
});
