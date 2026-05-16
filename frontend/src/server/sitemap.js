const http = require('http');
const https = require('https');

const MAX_URLS_PER_FILE = 50000;
const BLOG_PAGE_SIZE = 100;
const LOCATION_PATH_PATTERN = /^\/(?:locations?|cities?|city|areas?|service-areas?)(?:\/|$)/i;
const STATIC_PUBLIC_PATHS = Object.freeze([
  '/',
  '/pricing',
  '/blog',
  '/docs',
  '/privacy-policy',
  '/terms-of-use',
  '/about',
  '/contact',
  '/accessibility',
  '/website-compliance',
]);

function resolveBaseUrl(value) {
  const fallback = 'http://localhost:3000';
  const raw = String(value || fallback).trim();
  try {
    const parsed = new URL(raw);
    return parsed.toString().replace(/\/+$/, '');
  } catch (_) {
    return fallback;
  }
}

function formatLastmod(value) {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toAbsoluteUrl(baseUrl, pathname) {
  try {
    return new URL(pathname, `${baseUrl}/`).toString();
  } catch (_) {
    return '';
  }
}

function normalizeSitemapEntry(baseUrl, entry) {
  const loc = toAbsoluteUrl(baseUrl, entry?.loc || '');
  if (!loc) return null;
  const lastmod = formatLastmod(entry?.lastmod);
  return lastmod ? { loc, lastmod } : { loc };
}

function dedupeEntries(entries) {
  const deduped = new Map();
  for (const entry of entries || []) {
    if (!entry?.loc) continue;
    if (!deduped.has(entry.loc)) {
      deduped.set(entry.loc, entry);
      continue;
    }
    const previous = deduped.get(entry.loc);
    if (!previous?.lastmod && entry.lastmod) {
      deduped.set(entry.loc, entry);
    }
  }
  return Array.from(deduped.values());
}

function splitEntries(entries, maxUrlsPerFile = MAX_URLS_PER_FILE) {
  const max = Math.max(1, Number(maxUrlsPerFile) || MAX_URLS_PER_FILE);
  if (!entries.length) return [[]];
  const chunks = [];
  for (let i = 0; i < entries.length; i += max) {
    chunks.push(entries.slice(i, i + max));
  }
  return chunks;
}

function buildUrlsetXml(entries) {
  const rows = entries.map((entry) => {
    const lastmodXml = entry.lastmod ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
    return `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>${lastmodXml}\n  </url>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n`
    + `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`
    + `${rows}\n`
    + `</urlset>\n`;
}

function buildSitemapIndexXml(indexEntries) {
  const rows = indexEntries.map((entry) => {
    const lastmodXml = entry.lastmod ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
    return `  <sitemap>\n    <loc>${escapeXml(entry.loc)}</loc>${lastmodXml}\n  </sitemap>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n`
    + `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`
    + `${rows}\n`
    + `</sitemapindex>\n`;
}

function buildSitemapArtifacts({ baseUrl, entries, maxUrlsPerFile = MAX_URLS_PER_FILE }) {
  const normalized = dedupeEntries(
    (entries || [])
      .map((entry) => normalizeSitemapEntry(baseUrl, entry))
      .filter(Boolean)
      .sort((a, b) => a.loc.localeCompare(b.loc))
  );

  const chunks = splitEntries(normalized, maxUrlsPerFile);
  const hasIndex = chunks.length > 1;

  if (!hasIndex) {
    return {
      totalUrls: normalized.length,
      hasIndex: false,
      indexXml: '',
      files: [
        {
          pathname: '/sitemap.xml',
          url: toAbsoluteUrl(baseUrl, '/sitemap.xml'),
          xml: buildUrlsetXml(chunks[0]),
          count: chunks[0].length,
        },
      ],
    };
  }

  const files = chunks.map((chunk, index) => {
    const pathname = `/sitemap-${index + 1}.xml`;
    return {
      pathname,
      url: toAbsoluteUrl(baseUrl, pathname),
      xml: buildUrlsetXml(chunk),
      count: chunk.length,
    };
  });

  const newestLastmod = normalized.reduce((latest, entry) => {
    if (!entry.lastmod) return latest;
    if (!latest) return entry.lastmod;
    return entry.lastmod > latest ? entry.lastmod : latest;
  }, '');

  const indexEntries = files.map((file) => ({
    loc: file.url,
    ...(newestLastmod ? { lastmod: newestLastmod } : {}),
  }));

  return {
    totalUrls: normalized.length,
    hasIndex: true,
    indexXml: buildSitemapIndexXml(indexEntries),
    files,
  };
}

function createStaticEntries(baseUrl, staticLastmod = '') {
  const normalizedLastmod = formatLastmod(staticLastmod);
  return STATIC_PUBLIC_PATHS.map((pathname) => ({
    loc: toAbsoluteUrl(baseUrl, pathname),
    ...(normalizedLastmod ? { lastmod: normalizedLastmod } : {}),
  }));
}

function parseJsonPayload(payload) {
  if (!payload) return null;
  try {
    return JSON.parse(payload);
  } catch (_) {
    return null;
  }
}

function requestJson(targetUrl, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(targetUrl);
    } catch (error) {
      reject(error);
      return;
    }

    const transport = parsedUrl.protocol === 'https:' ? https : http;
    const req = transport.request(
      {
        protocol: parsedUrl.protocol,
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || (parsedUrl.protocol === 'https:' ? 443 : 80),
        method: 'GET',
        path: `${parsedUrl.pathname}${parsedUrl.search}`,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'BaseSaaSPortalSitemap/1.0',
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
        res.on('end', () => {
          const body = Buffer.concat(chunks).toString('utf-8');
          resolve({
            statusCode: res.statusCode || 0,
            json: parseJsonPayload(body),
            body,
          });
        });
      }
    );

    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error('Sitemap API request timeout'));
    });

    req.on('error', reject);
    req.end();
  });
}

async function fetchPublishedBlogEntries({
  apiBaseUrl,
  baseUrl,
  timeoutMs = 5000,
  maxPages = 200,
}) {
  const normalizedApiBaseUrl = resolveBaseUrl(apiBaseUrl);
  const entries = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages && page <= maxPages) {
    const requestUrl = new URL('/api/v1/blog/posts', `${normalizedApiBaseUrl}/`);
    requestUrl.searchParams.set('page', String(page));
    requestUrl.searchParams.set('limit', String(BLOG_PAGE_SIZE));

    const response = await requestJson(requestUrl.toString(), timeoutMs);

    if (response.statusCode !== 200 || !response.json?.success) {
      throw new Error(`Failed to fetch blog posts for sitemap (status ${response.statusCode})`);
    }

    const posts = Array.isArray(response.json.data) ? response.json.data : [];
    const pagination = response.json.pagination || {};
    totalPages = Math.min(Number(pagination.totalPages) || 1, maxPages);

    for (const post of posts) {
      const slug = String(post?.slug || '').trim();
      if (!slug) continue;
      entries.push({
        loc: toAbsoluteUrl(baseUrl, `/blog/${slug}`),
        lastmod: formatLastmod(post?.publishedAt),
      });
    }

    if (posts.length === 0) break;
    page += 1;
  }

  return entries;
}

function isLocationUrl(url) {
  try {
    const parsed = new URL(url);
    return LOCATION_PATH_PATTERN.test(parsed.pathname);
  } catch (_) {
    return false;
  }
}

function applyLocationPageQualityGates(entries, options = {}) {
  const locationEntries = (entries || []).filter((entry) => isLocationUrl(entry.loc));
  const locationCount = locationEntries.length;
  const warnings = [];
  const errors = [];
  const uniqueContentPercent = Number(options.uniqueContentPercent);
  const justification = String(options.justification || '').trim();

  if (locationCount >= 30) {
    if (!Number.isFinite(uniqueContentPercent)) {
      warnings.push('Location pages reached 30+ URLs. Provide a measured unique content percentage (minimum 60%).');
    } else if (uniqueContentPercent < 60) {
      warnings.push(`Location pages unique content is ${uniqueContentPercent}%. Minimum required is 60%.`);
    }
  }

  if (locationCount >= 50 && !justification) {
    errors.push('Hard stop: 50+ location pages require explicit justification before sitemap publication.');
  }

  return {
    locationCount,
    warnings,
    errors,
  };
}

function buildCoverageReport(entries, baseUrl) {
  const expected = new Set(STATIC_PUBLIC_PATHS);
  const discovered = new Set(
    (entries || []).map((entry) => {
      try {
        const parsed = new URL(entry.loc);
        if (parsed.origin !== new URL(baseUrl).origin) return '';
        return parsed.pathname.replace(/\/+$/, '') || '/';
      } catch (_) {
        return '';
      }
    }).filter(Boolean)
  );

  const missingPaths = Array.from(expected).filter((pathname) => {
    const normalized = pathname.replace(/\/+$/, '') || '/';
    return !discovered.has(normalized);
  });

  return {
    expectedStaticPaths: expected.size,
    coveredStaticPaths: expected.size - missingPaths.length,
    missingPaths,
  };
}

module.exports = {
  MAX_URLS_PER_FILE,
  STATIC_PUBLIC_PATHS,
  buildCoverageReport,
  buildSitemapArtifacts,
  buildSitemapIndexXml,
  buildUrlsetXml,
  createStaticEntries,
  dedupeEntries,
  fetchPublishedBlogEntries,
  formatLastmod,
  resolveBaseUrl,
  applyLocationPageQualityGates,
  toAbsoluteUrl,
};
