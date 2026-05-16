const { expect } = require('chai');
const docsPageHandler = require('../src/functions/docs/getDocs').handler;
const openApiHandler = require('../src/functions/docs/getOpenApi').handler;

describe('Docs Endpoints', () => {
  const originalDocsUrl = process.env.DOCS_URL;
  const originalReactDocsUrl = process.env.REACT_APP_DOCS_URL;

  before(() => {
    process.env.ENABLE_API_DOCS = 'true';
    delete process.env.DOCS_URL;
    delete process.env.REACT_APP_DOCS_URL;
  });

  after(() => {
    delete process.env.ENABLE_API_DOCS;
    if (originalDocsUrl === undefined) {
      delete process.env.DOCS_URL;
    } else {
      process.env.DOCS_URL = originalDocsUrl;
    }

    if (originalReactDocsUrl === undefined) {
      delete process.env.REACT_APP_DOCS_URL;
    } else {
      process.env.REACT_APP_DOCS_URL = originalReactDocsUrl;
    }
  });

  it('should return Scalar API reference HTML page', async () => {
    const response = await docsPageHandler({
      rawPath: '/api/v1/docs',
    });

    expect(response.statusCode).to.equal(200);
    expect(response.headers['Content-Type']).to.include('text/html');
    expect(response.body).to.include('Scalar.createApiReference');
    expect(response.body).to.include('/api/v1/docs/openapi');
    expect(response.body).to.include('agent');
    expect(response.body).to.include('disabled: true');
  });

  it('should return OpenAPI YAML specification', async () => {
    const response = await openApiHandler();

    expect(response.statusCode).to.equal(200);
    expect(response.headers['Content-Type']).to.include('yaml');
    expect(response.body).to.include('openapi: 3.0.3');
    expect(response.body).to.include('/auth/login');
  });

  it('should redirect /api/v1/docs to external docs URL when configured', async () => {
    process.env.REACT_APP_DOCS_URL = 'http://localhost:3003/';

    const response = await docsPageHandler({
      rawPath: '/api/v1/docs',
    });

    expect(response.statusCode).to.equal(302);
    expect(response.headers.Location).to.equal('http://localhost:3003');

    delete process.env.REACT_APP_DOCS_URL;
  });
});
