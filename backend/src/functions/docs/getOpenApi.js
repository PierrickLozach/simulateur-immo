const fs = require('fs');
const path = require('path');
const { serverError, buildDefaultSecurityHeaders, notFound } = require('../../utils/response');
const { isProductionLike } = require('../../utils/security');

function buildTextResponse(contentType, body, event = {}) {
  return {
    statusCode: 200,
    headers: buildDefaultSecurityHeaders(event, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
    }),
    body,
  };
}

function resolveOpenApiPath() {
  const candidates = [
    path.resolve(__dirname, '../../../../docs/api/openapi.yml'),
    path.resolve(__dirname, '../../../docs/openapi.yml'),
  ];

  return candidates.find((candidatePath) => fs.existsSync(candidatePath));
}

function isApiDocsEnabled() {
  const configured = String(process.env.ENABLE_API_DOCS || '').trim().toLowerCase();
  if (configured === 'true') return true;
  if (configured === 'false') return !isProductionLike();
  return !isProductionLike();
}

module.exports.handler = async (event = {}) => {
  try {
    if (!isApiDocsEnabled()) {
      return notFound('Not Found', { event });
    }

    const specPath = resolveOpenApiPath();
    if (!specPath) {
      return serverError('OpenAPI specification file not found');
    }

    const specContent = fs.readFileSync(specPath, 'utf-8');
    return buildTextResponse('application/yaml; charset=utf-8', specContent, event);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('OpenAPI docs error:', error);
    return serverError('Failed to load OpenAPI specification');
  }
};
