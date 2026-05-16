/**
 * React 19 SSR server (no Next.js/Remix)
 *
 * Renders the React app on the server for SEO and fast first paint.
 * Serves static assets and proxies `/api/*` calls to the backend.
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Writable } = require('stream');
const React = require('react');
const { renderToPipeableStream, renderToStaticMarkup } = require('react-dom/server');
const { MemoryRouter } = require('react-router-dom');
const { HelmetProvider } = require('react-helmet-async');
const { SnackbarProvider } = require('notistack');

// Initialize i18n before rendering React tree.
require('../i18n');

const App = require('../App').default;
const { AuthProvider } = require('../contexts/AuthContext');
const { ThemeProvider } = require('../contexts/ThemeContext');
const StructuredData = require('./components/StructuredData.server');
const {
  buildSitemapIndexXml,
  buildCoverageReport,
  buildSitemapArtifacts,
  createStaticEntries,
  fetchPublishedBlogEntries,
  resolveBaseUrl,
  applyLocationPageQualityGates,
} = require('./sitemap');

const PORT = parseInt(process.env.SSR_PORT, 10) || 3000;
const DIST_STATIC_DIR = path.resolve(__dirname, '../../dist/client');
const PUBLIC_DIR = path.resolve(__dirname, '../../public');
const ROOT_STATIC_ASSET_PATTERN = /\.(?:css|js|mjs|map|json|txt|xml|png|jpe?g|gif|svg|ico|webp|woff2?|ttf|otf)$/i;
const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
  'content-length',
]);
const SITEMAP_FILE_PATTERN = /^\/sitemap-(\d+)\.xml$/;
const SITEMAP_DEFAULT_CACHE_SECONDS = 600;
let sitemapCache = {
  expiresAt: 0,
  value: null,
};

function getStaticDir() {
  return fs.existsSync(DIST_STATIC_DIR) ? DIST_STATIC_DIR : PUBLIC_DIR;
}

function createServer() {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);

    if (url.pathname === '/robots.txt') {
      return serveRobotsTxt(res);
    }

    if (
      url.pathname === '/sitemap.xml'
      || url.pathname === '/sitemap-index.xml'
      || SITEMAP_FILE_PATTERN.test(url.pathname)
    ) {
      return serveSitemapXml(res, url.pathname);
    }

    if (isStaticPath(url.pathname)) {
      return serveStatic(res, url.pathname);
    }

    if (url.pathname.startsWith('/api/')) {
      return proxyToApi(req, res, url);
    }

    return renderApp(res, url);
  });

  server.requestTimeout = 15000;
  server.headersTimeout = 16000;
  server.keepAliveTimeout = 5000;

  server.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`SSR server listening on http://localhost:${PORT}`);
  });

  return server;
}

function isStaticPath(pathname) {
  if (ROOT_STATIC_ASSET_PATTERN.test(pathname)) return true;

  return (
    pathname.startsWith('/static/') ||
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/locales/') ||
    pathname.startsWith('/icons/') ||
    pathname === '/manifest.json' ||
    pathname === '/sw.js' ||
    pathname === '/offline.html' ||
    pathname === '/favicon.ico'
  );
}

function serveStatic(res, pathname) {
  const staticRoot = getStaticDir();
  const normalizedPath = pathname.replace(/^\//, '');
  const staticRootResolved = path.resolve(staticRoot);
  const filePath = path.resolve(staticRootResolved, normalizedPath);

  if (!filePath.startsWith(`${staticRootResolved}${path.sep}`)) {
    res.writeHead(403, {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath);
  const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.webp': 'image/webp',
  };

  const isDynamicStatic = ext === '.html' || ext === '.json' || pathname === '/sw.js';

  res.writeHead(200, {
    'Content-Type': mimeTypes[ext] || 'application/octet-stream',
    'Cache-Control': isDynamicStatic ? 'no-cache' : 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });

  fs.createReadStream(filePath).pipe(res);
}

function getSitemapCacheSeconds() {
  const configured = Number(process.env.SITEMAP_CACHE_TTL_SECONDS);
  if (!Number.isFinite(configured)) return SITEMAP_DEFAULT_CACHE_SECONDS;
  return Math.max(30, Math.floor(configured));
}

async function getSitemapPayload() {
  const now = Date.now();
  if (sitemapCache.value && now < sitemapCache.expiresAt) {
    return sitemapCache.value;
  }

  const baseUrl = resolveBaseUrl(getSafeAppUrl());
  const apiBaseUrl = resolveBaseUrl(process.env.API_URL || 'http://localhost:3001');
  const staticLastmod = process.env.SITEMAP_STATIC_LASTMOD || '';
  const timeoutMs = Math.max(2000, Number(process.env.SITEMAP_BLOG_FETCH_TIMEOUT_MS) || 5000);

  let blogEntries = [];
  const diagnostics = {
    generatedAt: new Date().toISOString(),
    warnings: [],
    errors: [],
    coverage: null,
  };

  try {
    blogEntries = await fetchPublishedBlogEntries({
      apiBaseUrl,
      baseUrl,
      timeoutMs,
      maxPages: 250,
    });
  } catch (error) {
    diagnostics.warnings.push(`Blog URLs were not included: ${error.message}`);
  }

  const entries = [...createStaticEntries(baseUrl, staticLastmod), ...blogEntries];
  diagnostics.coverage = buildCoverageReport(entries, baseUrl);
  if (diagnostics.coverage.missingPaths.length > 0) {
    diagnostics.warnings.push(`Sitemap is missing ${diagnostics.coverage.missingPaths.length} public static paths.`);
  }

  const locationGate = applyLocationPageQualityGates(entries, {
    uniqueContentPercent: process.env.SITEMAP_LOCATION_UNIQUE_CONTENT_PERCENT,
    justification: process.env.SITEMAP_LOCATION_JUSTIFICATION,
  });
  diagnostics.warnings.push(...locationGate.warnings);
  diagnostics.errors.push(...locationGate.errors);

  if (diagnostics.errors.length > 0) {
    throw new Error(diagnostics.errors.join(' '));
  }

  const artifacts = buildSitemapArtifacts({ baseUrl, entries });
  const payload = { baseUrl, artifacts, diagnostics };
  const cacheSeconds = getSitemapCacheSeconds();
  sitemapCache = {
    value: payload,
    expiresAt: now + (cacheSeconds * 1000),
  };

  return payload;
}

function serveRobotsTxt(res) {
  const baseUrl = resolveBaseUrl(getSafeAppUrl());
  const content = [
    'User-agent: *',
    'Allow: /',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    '',
  ].join('\n');

  res.writeHead(200, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(content);
}

async function serveSitemapXml(res, pathname) {
  try {
    const payload = await getSitemapPayload();
    const { artifacts } = payload;
    const cacheSeconds = getSitemapCacheSeconds();

    let xml = '';

    if (pathname === '/sitemap.xml') {
      xml = artifacts.hasIndex ? artifacts.indexXml : artifacts.files[0].xml;
    } else if (pathname === '/sitemap-index.xml') {
      if (artifacts.hasIndex) {
        xml = artifacts.indexXml;
      } else {
        xml = buildSitemapIndexXml([{ loc: artifacts.files[0].url }]);
      }
    } else {
      const match = pathname.match(SITEMAP_FILE_PATTERN);
      const fileIndex = match ? Number(match[1]) - 1 : -1;
      const requestedFile = Number.isInteger(fileIndex) && fileIndex >= 0 ? artifacts.files[fileIndex] : null;
      if (!requestedFile || requestedFile.pathname !== pathname) {
        res.writeHead(404, {
          'Content-Type': 'text/plain; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
        });
        res.end('Not Found');
        return;
      }
      xml = requestedFile.xml;
    }

    res.writeHead(200, {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}`,
      'X-Content-Type-Options': 'nosniff',
      'X-Sitemap-Url-Count': String(artifacts.totalUrls),
      'X-Sitemap-Warnings': String(payload.diagnostics.warnings.length),
    });
    res.end(xml);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Sitemap generation failed:', error);
    res.writeHead(500, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end('Sitemap generation failed');
  }
}

function renderApp(res, url) {
  try {
    const templatePath = fs.existsSync(path.join(DIST_STATIC_DIR, 'index.html'))
      ? path.join(DIST_STATIC_DIR, 'index.html')
      : fs.existsSync(path.join(PUBLIC_DIR, 'index.html'))
        ? path.join(PUBLIC_DIR, 'index.html')
        : null;

    if (!templatePath) {
      const meta = getMetaForRoute(url.pathname);
      const cspNonce = crypto.randomBytes(16).toString('base64');
      const html = getDevHtml({
        appHtml: '',
        titleTag: `<title>${escapeHtml(meta.title)}</title>`,
        descriptionTag: `<meta name="description" content="${escapeAttribute(meta.description)}" />`,
        canonicalTag: buildCanonical(url.pathname),
        devReloadScript: process.env.NODE_ENV !== 'production' ? getDevLiveReloadScript(cspNonce) : '',
      });
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': buildContentSecurityPolicy(cspNonce),
      });
      res.end(html);
      return;
    }

    const template = fs.readFileSync(templatePath, 'utf-8');
    const helmetContext = {};

    const appTree = React.createElement(
      HelmetProvider,
      { context: helmetContext },
      React.createElement(
        MemoryRouter,
        { initialEntries: [`${url.pathname}${url.search}`] },
        React.createElement(
          ThemeProvider,
          null,
          React.createElement(
            AuthProvider,
            null,
            React.createElement(
              SnackbarProvider,
              {
                maxSnack: 3,
                anchorOrigin: { vertical: 'bottom', horizontal: 'right' },
                autoHideDuration: 4000,
              },
              React.createElement(App)
            )
          )
        )
      )
    );

    const meta = getMetaForRoute(url.pathname);
    const cspNonce = crypto.randomBytes(16).toString('base64');
    const structuredDataMarkup = renderToStaticMarkup(
      React.createElement(StructuredData, { pathname: url.pathname, nonce: cspNonce })
    );
    const devReloadScript = process.env.NODE_ENV !== 'production' ? getDevLiveReloadScript(cspNonce) : '';

    let responded = false;
    const send500 = (error) => {
      if (responded) return;
      responded = true;
      // eslint-disable-next-line no-console
      console.error('SSR render error:', error);
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal Server Error');
    };

    const { pipe, abort } = renderToPipeableStream(
      appTree,
      {
        onShellError(error) {
          send500(error);
        },
        onError(error) {
          // eslint-disable-next-line no-console
          console.error('SSR chunk error:', error);
        },
        onAllReady() {
          const chunks = [];
          const collector = new Writable({
            write(chunk, encoding, callback) {
              chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
              callback();
            },
          });

          collector.on('error', (error) => {
            send500(error);
          });

          collector.on('finish', () => {
            if (responded) return;

            const appHtml = Buffer.concat(chunks).toString('utf-8');
            const helmet = helmetContext.helmet || {};
            const titleTag = helmet.title?.toString() || `<title>${escapeHtml(meta.title)}</title>`;

            const helmetMeta = helmet.meta?.toString() || '';
            const hasDescription = /name=["']description["']/i.test(helmetMeta);
            const descriptionTag = hasDescription
              ? ''
              : `<meta name="description" content="${escapeAttribute(meta.description)}" />`;

            const headExtras = [
              descriptionTag,
              helmetMeta,
              helmet.link?.toString() || '',
              helmet.script?.toString() || '',
              helmet.style?.toString() || '',
              buildCanonical(url.pathname),
              structuredDataMarkup,
              devReloadScript,
            ].filter(Boolean).join('\n');

            const finalHtml = injectIntoTemplate(template, { appHtml, titleTag, headExtras });

            responded = true;
            res.writeHead(200, {
              'Content-Type': 'text/html; charset=utf-8',
              'Cache-Control': 'no-cache',
              Vary: 'Accept-Language',
              'X-Content-Type-Options': 'nosniff',
              'X-Frame-Options': 'DENY',
              'Referrer-Policy': 'strict-origin-when-cross-origin',
              'Permissions-Policy': 'camera=(), geolocation=(), microphone=()',
              'Content-Security-Policy': buildContentSecurityPolicy(cspNonce),
            });
            res.end(finalHtml);
          });

          pipe(collector);
        },
      }
    );

    setTimeout(() => {
      if (!responded) {
        abort();
      }
    }, 10000);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('SSR render error:', error);
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Internal Server Error');
  }
}

function injectIntoTemplate(template, { appHtml, titleTag, headExtras }) {
  let html = template;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, '');
  html = html.replace(/<meta\s+name=["']description["'][^>]*>/i, '');

  if (html.includes('</head>')) {
    html = html.replace('</head>', `${titleTag}\n${headExtras}\n</head>`);
  }

  if (html.includes('<div id="root"></div>')) {
    html = html.replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`);
  }

  return html;
}

function buildCanonical(pathname) {
  const appUrl = getSafeAppUrl();
  return `<link rel="canonical" href="${appUrl}${pathname}" />`;
}

function getSafeAppUrl() {
  const fallback = 'http://localhost:3000';
  const value = String(process.env.APP_URL || fallback).trim();

  try {
    const parsed = new URL(value);
    const isProduction = process.env.NODE_ENV === 'production';
    if (isProduction && parsed.protocol !== 'https:') {
      return fallback;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch (_) {
    return fallback;
  }
}

function getOriginFromUrl(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';

  try {
    return new URL(trimmed).origin;
  } catch (_) {
    return '';
  }
}

function buildContentSecurityPolicy(nonce) {
  const isDev = process.env.NODE_ENV !== 'production';
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    'https://cdn.paddle.com',
    'https://cdn.jsdelivr.net',
    'https://static.zdassets.com',
  ];
  if (isDev) {
    scriptSrc.push("'unsafe-eval'");
  }

  const connectSrc = [
    "'self'",
    'https://*.amazonaws.com',
    'https://cdn.jsdelivr.net',
    'https://*.paddle.com',
    'https://*.zdassets.com',
  ];
  const configuredApiOrigins = [
    getOriginFromUrl(process.env.API_URL),
    getOriginFromUrl(process.env.REACT_APP_API_URL),
  ].filter(Boolean);
  configuredApiOrigins.forEach((origin) => {
    if (!connectSrc.includes(origin)) {
      connectSrc.push(origin);
    }
  });

  if (isDev) {
    connectSrc.push('http://localhost:*');
    connectSrc.push('ws://localhost:*');
  }

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc.join(' ')}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https:",
    `connect-src ${connectSrc.join(' ')}`,
    "frame-src 'self' https://*.zdassets.com https://js.stripe.com https://checkout.stripe.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  if (!isDev) {
    directives.push('upgrade-insecure-requests');
  }

  return directives.join('; ');
}

function readHeader(headers, name) {
  const targetName = String(name || '').toLowerCase();
  const matchedEntry = Object.entries(headers || {}).find(
    ([headerName]) => String(headerName).toLowerCase() === targetName
  );

  if (!matchedEntry) return '';
  const [, value] = matchedEntry;
  if (Array.isArray(value)) {
    return value.map((item) => String(item || '').trim()).filter(Boolean).join(', ');
  }
  return String(value || '').trim();
}

function proxyToApi(req, res, url) {
  const apiBaseUrl = process.env.API_URL || 'http://localhost:3001';
  const target = new URL(apiBaseUrl);
  const transport = target.protocol === 'https:' ? https : http;
  const forwardedHeaders = Object.entries(req.headers || {}).reduce((acc, [key, value]) => {
    if (HOP_BY_HOP_HEADERS.has(String(key).toLowerCase())) return acc;
    acc[key] = value;
    return acc;
  }, {});

  const existingForwardedFor = readHeader(req.headers, 'x-forwarded-for')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  const remoteAddress = String(req.socket?.remoteAddress || '').trim();
  if (remoteAddress) {
    existingForwardedFor.push(remoteAddress);
  }
  if (existingForwardedFor.length > 0) {
    const dedupedForwardedFor = existingForwardedFor.filter((value, index, source) => (
      source.indexOf(value) === index
    ));
    forwardedHeaders['x-forwarded-for'] = dedupedForwardedFor.join(', ');
    forwardedHeaders['x-real-ip'] = dedupedForwardedFor[0];
  }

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

  proxyReq.setTimeout(10000, () => {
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

function getMetaForRoute(pathname) {
  const routes = {
    '/': {
      title: 'Base SaaS Portal - Build Your SaaS Faster',
      description: 'A complete, production-ready SaaS template with everything you need to launch your product.',
    },
    '/pricing': {
      title: 'Pricing - Base SaaS Portal',
      description: 'Simple, transparent pricing with Free, Pro, and Enterprise tiers.',
    },
    '/blog': {
      title: 'Blog - Base SaaS Portal',
      description: 'Latest news, tutorials, and SaaS insights.',
    },
    '/docs': {
      title: 'API Docs - Base SaaS Portal',
      description: 'OpenAPI schema, authentication guide, and interactive API reference.',
    },
    '/login': {
      title: 'Sign In - Base SaaS Portal',
      description: 'Sign in to your Base SaaS Portal account.',
    },
    '/register': {
      title: 'Sign Up - Base SaaS Portal',
      description: 'Create your free account and start your trial today.',
    },
  };

  return routes[pathname] || {
    title: 'Base SaaS Portal',
    description: 'Modern SaaS platform for your business.',
  };
}

function getDevLiveReloadScript(nonce) {
  return `<script nonce="${nonce}">
  (function () {
    if (typeof window === 'undefined' || !window.fetch) return;
    var lastBuildId = null;
    async function checkBuildUpdate() {
      try {
        var response = await fetch('/dev-build-meta.json?ts=' + Date.now(), { cache: 'no-store' });
        if (!response.ok) return;
        var payload = await response.json();
        if (!payload || !payload.buildId) return;
        if (lastBuildId && payload.buildId !== lastBuildId) {
          window.location.reload();
          return;
        }
        lastBuildId = payload.buildId;
      } catch (_) {
        // Ignore temporary fetch errors while the dev server restarts.
      }
    }
    checkBuildUpdate();
    setInterval(checkBuildUpdate, 1200);
  })();
  </script>`;
}

function getDevHtml({ appHtml, titleTag, descriptionTag, canonicalTag, devReloadScript = '' }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${titleTag}
  ${descriptionTag}
  ${canonicalTag}
  ${devReloadScript}
  <link rel="icon" href="/favicon.ico" />
  <link rel="manifest" href="/manifest.json" />
  <link rel="apple-touch-icon" href="/icons/icon-192.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Sora:wght@500;600;700;800&display=swap" rel="stylesheet" />
</head>
<body>
  <div id="root">${appHtml}</div>
  <script src="/main.js"></script>
</body>
</html>`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttribute(value) {
  return escapeHtml(value);
}

if (require.main === module) {
  createServer();
}

module.exports = { createServer };
