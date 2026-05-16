import { getAccessToken } from './tokenStore';

const isBrowser = typeof window !== 'undefined';
const configuredApiBaseUrl = String(process.env.REACT_APP_API_URL || '').trim().replace(/\/+$/, '');
const AUDIT_TRACK_URL = configuredApiBaseUrl
  ? `${configuredApiBaseUrl}/api/v1/audit/track`
  : '/api/v1/audit/track';

const MAX_EVENTS_PER_MINUTE = 30;
const RECENT_EVENT_TTL_MS = 45 * 1000;
const SLOW_API_THRESHOLD_MS = 1500;
const CORE_WEB_VITAL_THRESHOLDS = {
  LCP: { good: 2500, needsImprovement: 4000 },
  INP: { good: 200, needsImprovement: 500 },
  CLS: { good: 0.1, needsImprovement: 0.25 },
};

const recentEventSignatures = new Map();
const eventTimestamps = [];

let listenersAttached = false;
let webVitalsAttached = false;

function hasAnalyticsConsent() {
  if (!isBrowser) return false;
  try {
    const rawConsent = window.localStorage.getItem('cookieConsent');
    if (!rawConsent) return false;
    const parsed = JSON.parse(rawConsent);
    return parsed?.analytics === true;
  } catch (_) {
    return false;
  }
}

function sanitizeString(value, maxLength = 300) {
  return String(value || '').trim().slice(0, maxLength);
}

function sanitizePath(value) {
  const raw = String(value || '').trim();
  if (!raw) return '/unknown';
  if (raw.startsWith('/')) return raw.slice(0, 512);

  try {
    const parsed = new URL(raw, isBrowser ? window.location.origin : 'http://localhost');
    return parsed.pathname.slice(0, 512) || '/unknown';
  } catch (_) {
    return '/unknown';
  }
}

function toNumberOrNull(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function getHeaderValue(headers, key) {
  if (!headers) return '';
  const target = String(key).toLowerCase();
  if (headers[target] !== undefined && headers[target] !== null) return String(headers[target]);

  const matchedKey = Object.keys(headers).find((entry) => String(entry).toLowerCase() === target);
  if (!matchedKey) return '';
  const value = headers[matchedKey];
  return value === undefined || value === null ? '' : String(value);
}

function pruneEventState(now = Date.now()) {
  while (eventTimestamps.length > 0 && (now - eventTimestamps[0]) > 60 * 1000) {
    eventTimestamps.shift();
  }

  Array.from(recentEventSignatures.entries()).forEach(([signature, timestamp]) => {
    if ((now - timestamp) > RECENT_EVENT_TTL_MS) {
      recentEventSignatures.delete(signature);
    }
  });
}

function canReport(signature) {
  const now = Date.now();
  pruneEventState(now);

  if (eventTimestamps.length >= MAX_EVENTS_PER_MINUTE) {
    return false;
  }

  if (recentEventSignatures.has(signature)) {
    return false;
  }

  eventTimestamps.push(now);
  recentEventSignatures.set(signature, now);
  return true;
}

function getCurrentPath() {
  if (!isBrowser) return '/unknown';
  return `${window.location.pathname || '/'}${window.location.search || ''}`;
}

function sanitizeMetricName(value) {
  return sanitizeString(value, 16).toUpperCase();
}

function normalizeMetricRating(value) {
  const normalized = sanitizeString(value, 24).toLowerCase().replace(/\s+/g, '_');
  if (normalized === 'good' || normalized === 'needs_improvement' || normalized === 'poor') {
    return normalized;
  }
  return 'unknown';
}

function inferMetricRating(name, value) {
  const thresholds = CORE_WEB_VITAL_THRESHOLDS[name];
  if (!thresholds || !Number.isFinite(value)) return 'unknown';
  if (value <= thresholds.good) return 'good';
  if (value <= thresholds.needsImprovement) return 'needs_improvement';
  return 'poor';
}

async function sendTelemetry(payload) {
  if (!isBrowser) return;
  if (!hasAnalyticsConsent()) return;
  const accessToken = getAccessToken();
  if (!accessToken) return;

  try {
    await window.fetch(AUDIT_TRACK_URL, {
      method: 'POST',
      credentials: 'include',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
        'Accept-Language': window.localStorage.getItem('i18nextLng') || 'en',
      },
      body: JSON.stringify(payload),
    });
  } catch (_) {
    // Ignore telemetry delivery failures to avoid affecting UX.
  }
}

function enqueueTelemetry(type, details, signature) {
  if (!canReport(signature)) return;

  const payload = {
    type,
    path: sanitizePath(details.path || getCurrentPath()),
    title: sanitizeString(details.title || (isBrowser ? document.title : ''), 200),
    referrer: sanitizeString(details.referrer || (isBrowser ? document.referrer : ''), 500),
    metadata: details.metadata || {},
  };

  sendTelemetry(payload);
}

export function captureClientError({
  source = 'client',
  path = '',
  message = '',
  stack = '',
  status = null,
  code = '',
  requestId = '',
  method = '',
  url = '',
  durationMs = null,
} = {}) {
  const safePath = sanitizePath(path || getCurrentPath());
  const safeMessage = sanitizeString(message || 'Unknown error', 300);
  const safeSource = sanitizeString(source || 'client', 80);
  const safeCode = sanitizeString(code, 100);
  const safeRequestId = sanitizeString(requestId, 120);
  const safeMethod = sanitizeString(method, 16).toUpperCase();
  const safeUrl = sanitizeString(url, 500);
  const safeStack = sanitizeString(stack, 2000);
  const safeStatus = toNumberOrNull(status);
  const safeDurationMs = toNumberOrNull(durationMs);

  const signature = [
    safeSource,
    safePath,
    safeMessage,
    safeStatus || '',
    safeCode,
  ].join('|');

  enqueueTelemetry('CLIENT_ERROR', {
    path: safePath,
    metadata: {
      source: safeSource,
      message: safeMessage,
      stack: safeStack,
      status: safeStatus,
      code: safeCode || null,
      requestId: safeRequestId || null,
      method: safeMethod || null,
      url: safeUrl || null,
      durationMs: safeDurationMs,
      userAgent: isBrowser ? sanitizeString(window.navigator.userAgent, 500) : null,
    },
  }, signature);
}

export function captureApiError(error) {
  const config = error?.config || {};
  const responseHeaders = error?.response?.headers || {};
  const requestId = getHeaderValue(responseHeaders, 'x-request-id')
    || getHeaderValue(responseHeaders, 'x-amzn-requestid');

  const url = sanitizeString(config?.url || '', 500);
  const method = sanitizeString(config?.method || '', 16);
  const status = toNumberOrNull(error?.response?.status);
  const durationMs = toNumberOrNull(
    config?.__requestStartedAt ? (Date.now() - Number(config.__requestStartedAt)) : null
  );
  const path = sanitizePath(url || getCurrentPath());

  captureClientError({
    source: 'api',
    path,
    message: error?.response?.data?.error?.message || error?.message || 'API request failed',
    stack: error?.stack || '',
    status,
    code: error?.code || '',
    requestId,
    method,
    url,
    durationMs,
  });
}

export function captureApiPerformance({
  url = '',
  method = '',
  status = null,
  durationMs = null,
} = {}) {
  const safeDurationMs = toNumberOrNull(durationMs);
  if (!Number.isFinite(safeDurationMs) || safeDurationMs < SLOW_API_THRESHOLD_MS) {
    return;
  }

  const safePath = sanitizePath(url || getCurrentPath());
  const safeMethod = sanitizeString(method, 16).toUpperCase();
  const safeStatus = toNumberOrNull(status);
  const signature = ['api_latency', safePath, safeMethod, Math.round(safeDurationMs / 250) * 250].join('|');

  enqueueTelemetry('CLIENT_METRIC', {
    path: safePath,
    metadata: {
      metricType: 'api_latency',
      durationMs: safeDurationMs,
      method: safeMethod || null,
      status: safeStatus,
      url: sanitizeString(url, 500),
    },
  }, signature);
}

export function captureCoreWebVital(metric = {}) {
  const metricName = sanitizeMetricName(metric.name);
  if (!['LCP', 'INP', 'CLS'].includes(metricName)) return;

  const valueRaw = toNumberOrNull(metric.value);
  if (!Number.isFinite(valueRaw) || valueRaw < 0) return;
  const value = metricName === 'CLS'
    ? Number(valueRaw.toFixed(4))
    : Math.round(valueRaw);

  const deltaRaw = toNumberOrNull(metric.delta);
  const delta = Number.isFinite(deltaRaw)
    ? (metricName === 'CLS' ? Number(deltaRaw.toFixed(4)) : Math.round(deltaRaw))
    : null;

  const metricId = sanitizeString(metric.id || '', 120);
  const providedRating = normalizeMetricRating(metric.rating);
  const rating = providedRating === 'unknown'
    ? inferMetricRating(metricName, value)
    : providedRating;
  const thresholds = CORE_WEB_VITAL_THRESHOLDS[metricName];

  const signature = [
    'core_web_vital',
    metricName,
    metricId || 'no-id',
    rating,
    metricName === 'CLS' ? value.toFixed(4) : String(value),
  ].join('|');

  enqueueTelemetry('CLIENT_METRIC', {
    path: getCurrentPath(),
    metadata: {
      metricType: 'core_web_vital',
      name: metricName,
      value,
      delta,
      rating,
      metricId: metricId || null,
      navigationType: sanitizeString(metric.navigationType || '', 48) || null,
      goodThreshold: thresholds.good,
      needsImprovementThreshold: thresholds.needsImprovement,
    },
  }, signature);
}

async function attachCoreWebVitalsListeners() {
  if (!isBrowser || webVitalsAttached) return;
  webVitalsAttached = true;

  try {
    const module = await import('web-vitals/attribution');
    const report = (metric) => {
      captureCoreWebVital(metric);
    };

    if (typeof module.onLCP === 'function') {
      module.onLCP(report, { reportAllChanges: false });
    }
    if (typeof module.onINP === 'function') {
      module.onINP(report, { reportAllChanges: false });
    }
    if (typeof module.onCLS === 'function') {
      module.onCLS(report, { reportAllChanges: false });
    }
  } catch (_) {
    webVitalsAttached = false;
  }
}

export function setupClientMonitoring() {
  if (!isBrowser || listenersAttached) return () => {};
  if (!hasAnalyticsConsent()) return () => {};
  listenersAttached = true;

  attachCoreWebVitalsListeners();

  const handleWindowError = (event) => {
    captureClientError({
      source: 'window_error',
      message: event?.message || 'Unhandled window error',
      stack: event?.error?.stack || '',
      path: getCurrentPath(),
      url: sanitizeString(event?.filename || window.location.href, 500),
      code: event?.error?.name || '',
    });
  };

  const handleUnhandledRejection = (event) => {
    const reason = event?.reason;
    const reasonMessage = typeof reason === 'string'
      ? reason
      : (reason?.message || 'Unhandled promise rejection');

    captureClientError({
      source: 'unhandled_rejection',
      message: reasonMessage,
      stack: reason?.stack || '',
      path: getCurrentPath(),
      code: reason?.name || '',
    });
  };

  window.addEventListener('error', handleWindowError);
  window.addEventListener('unhandledrejection', handleUnhandledRejection);

  return () => {
    window.removeEventListener('error', handleWindowError);
    window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    listenersAttached = false;
  };
}

export function isAnalyticsTelemetryAllowed() {
  return hasAnalyticsConsent();
}
