#!/usr/bin/env node

const fs = require('fs');
const http = require('http');
const https = require('https');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_DOCS_PORT = 3003;
const DEFAULT_API_BASE_URL = 'http://localhost:3001';
const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'content-length',
]);

function loadEnvFile(filePath, options = {}) {
  if (!fs.existsSync(filePath)) return;

  const { override = false } = options;
  const content = fs.readFileSync(filePath, 'utf8');

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const eqIndex = line.indexOf('=');
    if (eqIndex < 0) continue;

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();

    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    if (override || !(key in process.env) || String(process.env[key]).trim() === '') {
      process.env[key] = value;
    }
  }
}

function resolveApiBaseUrl() {
  const raw = String(process.env.DOCS_API_URL || process.env.API_URL || DEFAULT_API_BASE_URL).trim();
  try {
    const parsed = new URL(raw);
    return parsed.toString().replace(/\/+$/, '');
  } catch (_) {
    return DEFAULT_API_BASE_URL;
  }
}

function resolveDocsPort() {
  const parsed = Number.parseInt(process.env.DOCS_PORT, 10);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return DEFAULT_DOCS_PORT;
}

function buildDocsHtml({ appName }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${appName} API Docs</title>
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
  <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
  <script>
    window.Scalar.createApiReference('#scalar-api-reference', {
      url: '/api/v1/docs/openapi',
      agent: {
        disabled: true
      }
    });
  </script>
</body>
</html>`;
}

function sendHtml(res, html) {
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN',
  });
  res.end(html);
}

function sendNotFound(res) {
  res.writeHead(404, {
    'Content-Type': 'text/plain; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end('Not Found');
}

function sendHealth(res) {
  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify({ ok: true }));
}

function proxyToApi(req, res, url, apiBaseUrl) {
  const target = new URL(apiBaseUrl);
  const transport = target.protocol === 'https:' ? https : http;

  const forwardedHeaders = Object.entries(req.headers || {}).reduce((acc, [key, value]) => {
    if (HOP_BY_HOP_HEADERS.has(String(key).toLowerCase())) return acc;
    acc[key] = value;
    return acc;
  }, {});

  forwardedHeaders.host = target.host;
  forwardedHeaders['x-forwarded-host'] = req.headers.host || '';
  forwardedHeaders['x-forwarded-proto'] = req.socket.encrypted ? 'https' : 'http';

  const proxyReq = transport.request(
    {
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port || (target.protocol === 'https:' ? 443 : 80),
      method: req.method,
      path: `${url.pathname}${url.search}`,
      headers: forwardedHeaders,
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res);
    }
  );

  proxyReq.setTimeout(15000, () => {
    proxyReq.destroy(new Error('Proxy timeout'));
  });

  req.pipe(proxyReq);

  proxyReq.on('error', () => {
    if (res.headersSent) return;
    res.writeHead(502, {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end('Bad Gateway');
  });
}

function createServer() {
  loadEnvFile(path.join(ROOT_DIR, '.env'), { override: false });
  loadEnvFile(path.join(ROOT_DIR, 'backend', '.env'), { override: false });

  const docsPort = resolveDocsPort();
  const apiBaseUrl = resolveApiBaseUrl();
  const appName = String(process.env.APP_NAME || 'Base SaaS Portal').trim() || 'Base SaaS Portal';
  const docsHtml = buildDocsHtml({ appName });

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${docsPort}`);

    if (url.pathname === '/healthz') {
      sendHealth(res);
      return;
    }

    if (url.pathname.startsWith('/api/')) {
      proxyToApi(req, res, url, apiBaseUrl);
      return;
    }

    if (url.pathname === '/' || url.pathname === '/docs' || url.pathname === '/index.html') {
      sendHtml(res, docsHtml);
      return;
    }

    sendNotFound(res);
  });

  server.requestTimeout = 15000;
  server.headersTimeout = 16000;
  server.keepAliveTimeout = 5000;

  server.listen(docsPort, () => {
    // eslint-disable-next-line no-console
    console.log(`Docs frontend listening on http://localhost:${docsPort} (proxying API to ${apiBaseUrl})`);
  });
}

createServer();
