const { expect } = require('chai');
const sinon = require('sinon');
const proxyquire = require('proxyquire');

describe('Blog - Upload Image Handler', () => {
  const previousEnv = {};

  beforeEach(() => {
    previousEnv.IS_OFFLINE = process.env.IS_OFFLINE;
    previousEnv.S3_BYPASS_OFFLINE = process.env.S3_BYPASS_OFFLINE;
    previousEnv.CLOUDFRONT_DOMAIN = process.env.CLOUDFRONT_DOMAIN;
    previousEnv.ASSETS_BUCKET = process.env.ASSETS_BUCKET;
    previousEnv.AWS_REGION = process.env.AWS_REGION;
  });

  afterEach(() => {
    sinon.restore();
    process.env.IS_OFFLINE = previousEnv.IS_OFFLINE;
    process.env.S3_BYPASS_OFFLINE = previousEnv.S3_BYPASS_OFFLINE;
    process.env.CLOUDFRONT_DOMAIN = previousEnv.CLOUDFRONT_DOMAIN;
    process.env.ASSETS_BUCKET = previousEnv.ASSETS_BUCKET;
    process.env.AWS_REGION = previousEnv.AWS_REGION;
  });

  it('should return direct upload mode when offline S3 bypass is enabled', async () => {
    process.env.IS_OFFLINE = 'true';
    process.env.S3_BYPASS_OFFLINE = 'true';

    const handler = proxyquire('../src/functions/blog/uploadImage', {
      '../../middleware/auth': {
        requireAdmin: sinon.stub().resolves({ user: { id: 'admin-1', role: 'ADMIN' } }),
      },
      '../../utils/s3': {
        getSignedUploadUrl: sinon.stub().resolves('https://signed-url'),
      },
      '../../utils/localAssets': {
        saveLocalAsset: sinon.stub(),
        buildAppUrl: sinon.stub(),
      },
    });

    const result = await handler.handler({
      body: JSON.stringify({ contentType: 'image/png', fileName: 'hero.png' }),
    });
    const payload = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(payload.data.uploadMode).to.equal('direct');
    expect(payload.data.key).to.match(/^blog\/images\/.+\.png$/);
  });

  it('should complete direct upload and return local public url', async () => {
    process.env.IS_OFFLINE = 'true';
    process.env.S3_BYPASS_OFFLINE = 'true';

    const saveLocalAsset = sinon.stub().returns('/uploads/blog/images/test.png');
    const buildAppUrl = sinon.stub().returns('http://localhost:3000/uploads/blog/images/test.png');

    const handler = proxyquire('../src/functions/blog/uploadImage', {
      '../../middleware/auth': {
        requireAdmin: sinon.stub().resolves({ user: { id: 'admin-1', role: 'ADMIN' } }),
      },
      '../../utils/s3': {
        getSignedUploadUrl: sinon.stub().resolves('https://signed-url'),
      },
      '../../utils/localAssets': {
        saveLocalAsset,
        buildAppUrl,
      },
    });

    const result = await handler.handler({
      body: JSON.stringify({
        contentType: 'image/png',
        fileName: 'hero.png',
        key: 'blog/images/test.png',
        directUpload: true,
        dataBase64: Buffer.from('png-bytes').toString('base64'),
      }),
    });
    const payload = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(saveLocalAsset.calledOnce).to.be.true;
    expect(buildAppUrl.calledOnce).to.be.true;
    expect(payload.data.publicUrl).to.equal('http://localhost:3000/uploads/blog/images/test.png');
  });

  it('should return presigned upload url when offline bypass is disabled', async () => {
    process.env.IS_OFFLINE = 'false';
    process.env.S3_BYPASS_OFFLINE = 'false';
    process.env.CLOUDFRONT_DOMAIN = '';
    process.env.ASSETS_BUCKET = 'saas-portal-assets-dev';
    process.env.AWS_REGION = 'eu-central-1';

    const getSignedUploadUrl = sinon.stub().resolves('https://signed-url');

    const handler = proxyquire('../src/functions/blog/uploadImage', {
      '../../middleware/auth': {
        requireAdmin: sinon.stub().resolves({ user: { id: 'admin-1', role: 'ADMIN' } }),
      },
      '../../utils/s3': {
        getSignedUploadUrl,
      },
      '../../utils/localAssets': {
        saveLocalAsset: sinon.stub(),
        buildAppUrl: sinon.stub(),
      },
    });

    const result = await handler.handler({
      body: JSON.stringify({ contentType: 'image/png', fileName: 'hero.png' }),
    });
    const payload = JSON.parse(result.body);

    expect(result.statusCode).to.equal(200);
    expect(getSignedUploadUrl.calledOnce).to.be.true;
    expect(payload.data.uploadUrl).to.equal('https://signed-url');
    expect(payload.data.publicUrl).to.match(
      /^https:\/\/saas-portal-assets-dev\.s3\.eu-central-1\.amazonaws\.com\/blog\/images\/.+\.png$/
    );
  });
});
