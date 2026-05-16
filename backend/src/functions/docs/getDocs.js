const crypto = require('crypto');
const { buildDefaultSecurityHeaders, notFound } = require('../../utils/response');
const { isProductionLike } = require('../../utils/security');
const ABSOLUTE_URL_PATTERN = /^https?:\/\//i;

function buildHtmlResponse(body, nonce, event = {}) {
  const headers = buildDefaultSecurityHeaders(event, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Security-Policy': [
      "default-src 'self'",
      `script-src 'nonce-${nonce}' https://cdn.jsdelivr.net`,
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
      "img-src 'self' data: https:",
      "font-src 'self' https:",
      "connect-src 'self'",
      "frame-ancestors 'self'",
      "base-uri 'self'",
    ].join('; '),
  });

  return {
    statusCode: 200,
    headers,
    body,
  };
}

function isApiDocsEnabled() {
  const configured = String(process.env.ENABLE_API_DOCS || '').trim().toLowerCase();
  if (configured === 'true') return true;
  if (configured === 'false') return !isProductionLike();
  return !isProductionLike();
}

function getExternalDocsUrl() {
  const configured = String(process.env.DOCS_URL || process.env.REACT_APP_DOCS_URL || '').trim();
  if (!configured || !ABSOLUTE_URL_PATTERN.test(configured)) return '';
  return configured.replace(/\/+$/, '');
}

function redirect(location, event = {}) {
  return {
    statusCode: 302,
    headers: buildDefaultSecurityHeaders(event, {
      Location: location,
      'Cache-Control': 'no-store',
    }),
    body: '',
  };
}

function resolveOpenApiUrl(event) {
  const docsPath = (event?.rawPath || event?.path || '/api/v1/docs').replace(/\/+$/, '');
  if (!/^\/[a-zA-Z0-9/_-]+$/.test(docsPath)) {
    return '/api/v1/docs/openapi';
  }
  return `${docsPath}/openapi`;
}

module.exports.handler = async (event = {}) => {
  if (!isApiDocsEnabled()) {
    return notFound('Not Found', { event });
  }

  const externalDocsUrl = getExternalDocsUrl();
  if (externalDocsUrl) {
    return redirect(externalDocsUrl, event);
  }

  const nonce = crypto.randomBytes(16).toString('base64');
  const openApiUrl = resolveOpenApiUrl(event);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Base SaaS Portal API Docs</title>
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      min-height: 100%;
    }

    #scalar-api-reference {
      width: 100%;
      min-height: 100vh;
    }
  </style>
</head>
<body>
  <div id="scalar-api-reference"></div>
  <script nonce="${nonce}" src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
  <script nonce="${nonce}">
    window.Scalar.createApiReference('#scalar-api-reference', {
      url: '${openApiUrl}',
      agent: {
        disabled: true
      }
    });
  </script>
</body>
</html>`;

  return buildHtmlResponse(html, nonce, event);
};
