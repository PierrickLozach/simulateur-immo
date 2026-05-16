#!/usr/bin/env node

/* eslint-disable no-console */

const DEFAULT_TIMEOUT_MS = 10000;
const STATUS_CONCURRENCY = 8;
const CRAWL_MAX_PAGES = 250;
const CRAWL_MAX_DEPTH = 3;
const LOCATION_PATH_PATTERN = /^\/(?:locations?|cities?|city|areas?|service-areas?)(?:\/|$)/i;

function parseArgs(argv) {
  const options = {
    baseUrl: '',
    timeoutMs: DEFAULT_TIMEOUT_MS,
    justification: '',
  };

  for (let i = 2; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--timeout' && argv[i + 1]) {
      options.timeoutMs = Math.max(1000, Number(argv[i + 1]) || DEFAULT_TIMEOUT_MS);
      i += 1;
      continue;
    }
    if (token === '--location-justification' && argv[i + 1]) {
      options.justification = String(argv[i + 1] || '').trim();
      i += 1;
      continue;
    }
    if (!token.startsWith('--') && !options.baseUrl) {
      options.baseUrl = token;
    }
  }

  if (!options.baseUrl) {
    options.baseUrl = String(process.env.APP_URL || 'http://localhost:3000').trim();
  }

  try {
    options.baseUrl = new URL(options.baseUrl).toString().replace(/\/+$/, '');
  } catch (_) {
    throw new Error(`Invalid base URL: ${options.baseUrl}`);
  }

  return options;
}

function xmlHasDeprecatedTags(xml) {
  return /<(?:priority|changefreq)>/i.test(xml);
}

function xmlLooksValid(xml) {
  if (!xml || typeof xml !== 'string') return false;
  const trimmed = xml.trim();
  if (!trimmed.startsWith('<?xml')) return false;
  if (/<parsererror/i.test(trimmed)) return false;
  return /<(?:urlset|sitemapindex)\b/i.test(trimmed);
}

function extractTagValues(block, tagName) {
  const pattern = new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`, 'gi');
  const values = [];
  let match = pattern.exec(block);
  while (match) {
    values.push(match[1].trim());
    match = pattern.exec(block);
  }
  return values;
}

function parseUrlset(xml) {
  const urlPattern = /<url>([\s\S]*?)<\/url>/gi;
  const entries = [];
  let match = urlPattern.exec(xml);
  while (match) {
    const block = match[1];
    const loc = extractTagValues(block, 'loc')[0] || '';
    const lastmod = extractTagValues(block, 'lastmod')[0] || '';
    if (loc) entries.push({ loc, lastmod });
    match = urlPattern.exec(xml);
  }
  return entries;
}

function parseSitemapIndex(xml) {
  const sitemapPattern = /<sitemap>([\s\S]*?)<\/sitemap>/gi;
  const entries = [];
  let match = sitemapPattern.exec(xml);
  while (match) {
    const block = match[1];
    const loc = extractTagValues(block, 'loc')[0] || '';
    if (loc) entries.push(loc);
    match = sitemapPattern.exec(xml);
  }
  return entries;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

function normalizePathname(url) {
  try {
    const parsed = new URL(url);
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    return pathname;
  } catch (_) {
    return '';
  }
}

function isHtmlLikeResponse(response) {
  const contentType = String(response.headers.get('content-type') || '').toLowerCase();
  return contentType.includes('text/html');
}

function extractInternalLinks(baseOrigin, html) {
  const hrefPattern = /href=(?:"([^"]+)"|'([^']+)')/gi;
  const links = [];
  let match = hrefPattern.exec(html);
  while (match) {
    const raw = match[1] || match[2] || '';
    if (!raw || raw.startsWith('mailto:') || raw.startsWith('tel:') || raw.startsWith('javascript:')) {
      match = hrefPattern.exec(html);
      continue;
    }
    try {
      const parsed = new URL(raw, `${baseOrigin}/`);
      if (parsed.origin !== baseOrigin) {
        match = hrefPattern.exec(html);
        continue;
      }
      if (/\.(?:css|js|png|jpe?g|svg|webp|ico|woff2?|pdf|xml|txt)$/i.test(parsed.pathname)) {
        match = hrefPattern.exec(html);
        continue;
      }
      parsed.hash = '';
      parsed.search = '';
      links.push(parsed.toString().replace(/\/+$/, ''));
    } catch (_) {
      // Skip malformed href values.
    }
    match = hrefPattern.exec(html);
  }
  return links;
}

async function runConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;

  async function runWorker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      // eslint-disable-next-line no-await-in-loop
      results[index] = await worker(items[index], index);
    }
  }

  const workerCount = Math.min(Math.max(concurrency, 1), items.length || 1);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

async function crawlSite(baseUrl, timeoutMs) {
  const origin = new URL(baseUrl).origin;
  const queue = [{ url: `${baseUrl}/`, depth: 0 }];
  const seen = new Set();
  const pages = new Set();

  while (queue.length > 0 && pages.size < CRAWL_MAX_PAGES) {
    const current = queue.shift();
    const normalizedUrl = current.url.replace(/\/+$/, '') || `${baseUrl}/`;
    if (seen.has(normalizedUrl)) continue;
    seen.add(normalizedUrl);

    try {
      // eslint-disable-next-line no-await-in-loop
      const response = await fetchWithTimeout(normalizedUrl, { method: 'GET' }, timeoutMs);
      if (!response.ok || !isHtmlLikeResponse(response)) continue;
      const pathname = normalizePathname(normalizedUrl);
      if (pathname) pages.add(pathname);

      if (current.depth >= CRAWL_MAX_DEPTH) continue;
      // eslint-disable-next-line no-await-in-loop
      const html = await response.text();
      const links = extractInternalLinks(origin, html);
      for (const link of links) {
        if (!seen.has(link)) {
          queue.push({ url: link, depth: current.depth + 1 });
        }
      }
    } catch (_) {
      // Continue crawling even if a single page fails.
    }
  }

  return pages;
}

function summarizeUniqueContent(textByUrl) {
  const urls = Object.keys(textByUrl);
  if (urls.length === 0) return { byUrl: {}, average: 1 };
  if (urls.length === 1) return { byUrl: { [urls[0]]: 1 }, average: 1 };

  const tokenSets = Object.fromEntries(
    urls.map((url) => {
      const tokens = String(textByUrl[url] || '')
        .toLowerCase()
        .replace(/<[^>]*>/g, ' ')
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((token) => token.length > 2);
      return [url, new Set(tokens)];
    })
  );

  const byUrl = {};
  for (const url of urls) {
    const current = tokenSets[url];
    if (!current || current.size === 0) {
      byUrl[url] = 0;
      continue;
    }

    const others = new Set();
    for (const otherUrl of urls) {
      if (otherUrl === url) continue;
      for (const token of tokenSets[otherUrl]) {
        others.add(token);
      }
    }

    let uniqueCount = 0;
    for (const token of current) {
      if (!others.has(token)) uniqueCount += 1;
    }

    byUrl[url] = uniqueCount / current.size;
  }

  const average = Object.values(byUrl).reduce((sum, value) => sum + value, 0) / urls.length;
  return { byUrl, average };
}

async function fetchLocationPageContent(urls, timeoutMs) {
  const pages = {};
  const sampled = urls.slice(0, 60);
  await runConcurrency(sampled, 4, async (url) => {
    try {
      const response = await fetchWithTimeout(url, { method: 'GET' }, timeoutMs);
      if (!response.ok || !isHtmlLikeResponse(response)) {
        pages[url] = '';
        return;
      }
      const html = await response.text();
      pages[url] = html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    } catch (_) {
      pages[url] = '';
    }
  });
  return pages;
}

function formatPercent(value) {
  return `${(value * 100).toFixed(1)}%`;
}

async function audit(baseUrl, timeoutMs, justification) {
  const findings = [];
  const addFinding = (severity, message) => {
    findings.push({ severity, message });
  };

  const rootSitemapUrl = `${baseUrl}/sitemap.xml`;
  const sitemapResponse = await fetchWithTimeout(rootSitemapUrl, { method: 'GET' }, timeoutMs);
  if (sitemapResponse.status !== 200) {
    addFinding('critical', `Failed to fetch sitemap.xml (${sitemapResponse.status}).`);
    return { findings, sitemapUrls: [], crawledPaths: new Set() };
  }

  const rootXml = await sitemapResponse.text();
  if (!xmlLooksValid(rootXml)) {
    addFinding('critical', 'Sitemap XML is invalid or malformed.');
    return { findings, sitemapUrls: [], crawledPaths: new Set() };
  }

  if (xmlHasDeprecatedTags(rootXml)) {
    addFinding('info', 'Detected deprecated <priority> or <changefreq> tags. Google ignores both.');
  }

  const isIndex = /<sitemapindex\b/i.test(rootXml);
  const sitemapUrlsToLoad = isIndex ? parseSitemapIndex(rootXml) : [rootSitemapUrl];
  if (sitemapUrlsToLoad.length === 0) {
    addFinding('critical', 'Sitemap index has no child sitemap files.');
    return { findings, sitemapUrls: [], crawledPaths: new Set() };
  }

  const allEntries = [];
  for (const sitemapUrl of sitemapUrlsToLoad) {
    let parsedSitemapUrl = sitemapUrl;
    try {
      parsedSitemapUrl = new URL(sitemapUrl, `${baseUrl}/`).toString();
    } catch (_) {
      addFinding('critical', `Invalid sitemap URL in index: ${sitemapUrl}`);
      continue;
    }

    // eslint-disable-next-line no-await-in-loop
    const response = await fetchWithTimeout(parsedSitemapUrl, { method: 'GET' }, timeoutMs);
    if (response.status !== 200) {
      addFinding('critical', `Child sitemap is not reachable: ${parsedSitemapUrl} (${response.status}).`);
      continue;
    }

    // eslint-disable-next-line no-await-in-loop
    const xml = await response.text();
    if (!xmlLooksValid(xml) || !/<urlset\b/i.test(xml)) {
      addFinding('critical', `Child sitemap XML is invalid: ${parsedSitemapUrl}`);
      continue;
    }
    if (xmlHasDeprecatedTags(xml)) {
      addFinding('info', `Deprecated tags detected in ${parsedSitemapUrl}.`);
    }

    const entries = parseUrlset(xml);
    if (entries.length > 50000) {
      addFinding('critical', `${parsedSitemapUrl} contains ${entries.length} URLs (limit is 50,000).`);
    }
    allEntries.push(...entries);
  }

  const sitemapUrls = Array.from(new Set(allEntries.map((entry) => entry.loc).filter(Boolean)));
  if (sitemapUrls.length === 0) {
    addFinding('critical', 'No URLs found in sitemap.');
    return { findings, sitemapUrls: [], crawledPaths: new Set() };
  }

  const invalidAbsoluteUrls = sitemapUrls.filter((loc) => {
    try {
      const parsed = new URL(loc);
      return !/^https?:$/.test(parsed.protocol);
    } catch (_) {
      return true;
    }
  });
  if (invalidAbsoluteUrls.length > 0) {
    addFinding('critical', `Found ${invalidAbsoluteUrls.length} invalid or non-absolute URLs in sitemap.`);
  }

  const nonIsoLastmod = allEntries.filter((entry) => entry.lastmod && !/^\d{4}-\d{2}-\d{2}(?:T[\d:.+-]+Z?)?$/.test(entry.lastmod));
  if (nonIsoLastmod.length > 0) {
    addFinding('high', `Found ${nonIsoLastmod.length} URLs with non-ISO lastmod values.`);
  }

  const lastmods = allEntries.map((entry) => entry.lastmod).filter(Boolean);
  if (lastmods.length > 1) {
    const uniqueLastmods = new Set(lastmods);
    if (uniqueLastmods.size === 1) {
      addFinding('low', 'All URLs share the same lastmod date. Prefer real per-page update dates.');
    }
  }

  const statusChecks = await runConcurrency(sitemapUrls, STATUS_CONCURRENCY, async (url) => {
    let response;
    try {
      response = await fetchWithTimeout(url, { method: 'HEAD', redirect: 'manual' }, timeoutMs);
      if (response.status === 405) {
        response = await fetchWithTimeout(url, { method: 'GET', redirect: 'manual' }, timeoutMs);
      }
    } catch (error) {
      return { url, status: 0, error: error.message || 'Request failed', noindex: false };
    }

    const status = response.status;
    const headers = response.headers;
    const xRobotsTag = String(headers.get('x-robots-tag') || '').toLowerCase();
    let noindex = xRobotsTag.includes('noindex');

    if (!noindex && status === 200 && String(headers.get('content-type') || '').toLowerCase().includes('text/html')) {
      try {
        const htmlResponse = await fetchWithTimeout(url, { method: 'GET', redirect: 'manual' }, timeoutMs);
        const html = await htmlResponse.text();
        noindex = /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html);
      } catch (_) {
        // Ignore HTML inspection failures and continue.
      }
    }

    return { url, status, noindex };
  });

  const non200 = statusChecks.filter((result) => !result.error && (result.status < 200 || result.status >= 300));
  const redirects = non200.filter((result) => result.status >= 300 && result.status < 400);
  const errors = statusChecks.filter((result) => result.error || result.status >= 400 || result.status === 0);
  const noindexUrls = statusChecks.filter((result) => result.noindex);

  if (errors.length > 0) {
    addFinding('high', `Found ${errors.length} sitemap URLs returning non-200 errors.`);
  }
  if (redirects.length > 0) {
    addFinding('medium', `Found ${redirects.length} redirected URLs. Update sitemap URLs to final destinations.`);
  }
  if (noindexUrls.length > 0) {
    addFinding('high', `Found ${noindexUrls.length} noindexed URLs in sitemap.`);
  }

  const crawledPaths = await crawlSite(baseUrl, timeoutMs);
  const sitemapPaths = new Set(sitemapUrls.map((loc) => normalizePathname(loc)).filter(Boolean));
  const missingFromSitemap = Array.from(crawledPaths).filter((pathname) => !sitemapPaths.has(pathname));

  if (missingFromSitemap.length > 0) {
    addFinding('medium', `Found ${missingFromSitemap.length} crawled pages not present in sitemap.`);
  }

  const locationUrls = sitemapUrls.filter((loc) => {
    try {
      return LOCATION_PATH_PATTERN.test(new URL(loc).pathname);
    } catch (_) {
      return false;
    }
  });

  if (locationUrls.length >= 30) {
    const contentByUrl = await fetchLocationPageContent(locationUrls, timeoutMs);
    const uniqueness = summarizeUniqueContent(contentByUrl);
    if (uniqueness.average < 0.6) {
      addFinding(
        'high',
        `Location page uniqueness is ${formatPercent(uniqueness.average)} on sampled pages. Minimum required is 60%.`
      );
    } else {
      addFinding('low', `Location page uniqueness sample is ${formatPercent(uniqueness.average)}.`);
    }
  }

  if (locationUrls.length >= 50 && !justification) {
    addFinding(
      'critical',
      'Hard stop: 50+ location pages detected. Provide --location-justification to proceed.'
    );
  }

  return {
    findings,
    sitemapUrls,
    crawledPaths,
    non200,
    redirects,
    errors,
    noindexUrls,
    locationUrls,
  };
}

function printReport(result, baseUrl) {
  console.log(`Sitemap Audit Target: ${baseUrl}`);
  console.log(`Sitemap URLs: ${result.sitemapUrls.length}`);
  console.log(`Crawled paths: ${result.crawledPaths.size}`);
  console.log('');

  if (result.findings.length === 0) {
    console.log('No findings. Sitemap passed all configured checks.');
    return;
  }

  const severityOrder = ['critical', 'high', 'medium', 'low', 'info'];
  const sorted = [...result.findings].sort(
    (a, b) => severityOrder.indexOf(a.severity) - severityOrder.indexOf(b.severity)
  );

  for (const finding of sorted) {
    console.log(`[${finding.severity.toUpperCase()}] ${finding.message}`);
  }
}

function hasBlockingIssues(findings) {
  return findings.some((finding) => finding.severity === 'critical' || finding.severity === 'high');
}

async function main() {
  const options = parseArgs(process.argv);
  const result = await audit(options.baseUrl, options.timeoutMs, options.justification);
  printReport(result, options.baseUrl);
  process.exitCode = hasBlockingIssues(result.findings) ? 1 : 0;
}

main().catch((error) => {
  console.error(`[CRITICAL] Sitemap audit failed: ${error.message}`);
  process.exitCode = 1;
});
