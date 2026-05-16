const { getPrismaClient } = require('../../utils/db');
const { requireAdmin } = require('../../middleware/auth');
const { success, badRequest, serverError } = require('../../utils/response');

const DEFAULT_WINDOW_HOURS = 24;
const MAX_WINDOW_HOURS = 7 * 24;
const SLOW_REQUEST_THRESHOLD_MS = 2000;
const CORE_WEB_VITAL_THRESHOLDS = {
  LCP: { good: 2500, needsImprovement: 4000 },
  INP: { good: 200, needsImprovement: 500 },
  CLS: { good: 0.1, needsImprovement: 0.25 },
};

function parseWindowHours(rawValue) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return DEFAULT_WINDOW_HOURS;
  }

  const parsed = Number.parseInt(rawValue, 10);
  if (!Number.isInteger(parsed)) return null;
  if (parsed < 1 || parsed > MAX_WINDOW_HOURS) return null;
  return parsed;
}

function safeObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function safeString(value, maxLength = 240) {
  return String(value || '').trim().slice(0, maxLength);
}

function toNumberOrNull(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function percentile(values = [], percentileValue = 95) {
  if (!Array.isArray(values) || values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const ratio = Math.min(100, Math.max(0, percentileValue)) / 100;
  const index = Math.ceil(sorted.length * ratio) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, index))];
}

function normalizeRating(value) {
  const normalized = safeString(value || '', 24).toLowerCase().replace(/\s+/g, '_');
  if (normalized === 'good' || normalized === 'needs_improvement' || normalized === 'poor') {
    return normalized;
  }
  return 'unknown';
}

function inferCoreWebVitalRating(metricName, value) {
  const thresholds = CORE_WEB_VITAL_THRESHOLDS[metricName];
  if (!thresholds || !Number.isFinite(value)) return 'unknown';
  if (value <= thresholds.good) return 'good';
  if (value <= thresholds.needsImprovement) return 'needs_improvement';
  return 'poor';
}

function summarizeCoreWebVital(metricName, entries = []) {
  const thresholds = CORE_WEB_VITAL_THRESHOLDS[metricName];
  if (!thresholds) {
    return null;
  }

  const values = entries
    .map((entry) => toNumberOrNull(entry.value))
    .filter((value) => Number.isFinite(value) && value >= 0);
  const sampleCount = values.length;
  if (sampleCount === 0) {
    return {
      sampleCount: 0,
      p75: null,
      goodShare: 0,
      needsImprovementShare: 0,
      poorShare: 0,
      p75Rating: 'unknown',
      goodThreshold: thresholds.good,
      needsImprovementThreshold: thresholds.needsImprovement,
    };
  }

  let good = 0;
  let needsImprovement = 0;
  let poor = 0;

  values.forEach((value, index) => {
    const explicitRating = normalizeRating(entries[index]?.rating);
    const rating = explicitRating === 'unknown'
      ? inferCoreWebVitalRating(metricName, value)
      : explicitRating;

    if (rating === 'good') good += 1;
    else if (rating === 'needs_improvement') needsImprovement += 1;
    else poor += 1;
  });

  const p75 = percentile(values, 75);
  return {
    sampleCount,
    p75,
    p75Rating: inferCoreWebVitalRating(metricName, p75),
    goodShare: Number((good / sampleCount).toFixed(4)),
    needsImprovementShare: Number((needsImprovement / sampleCount).toFixed(4)),
    poorShare: Number((poor / sampleCount).toFixed(4)),
    goodThreshold: thresholds.good,
    needsImprovementThreshold: thresholds.needsImprovement,
  };
}

function createActionCountPromise(prisma, action, sinceDate) {
  return prisma.auditLog.count({
    where: {
      action,
      createdAt: { gte: sinceDate },
    },
  });
}

function readErrorInfo(log) {
  const payload = safeObject(log?.newValues);
  const metadata = safeObject(payload?.metadata);
  const message = safeString(metadata.message || payload.title || '', 300);
  const source = safeString(metadata.source || metadata.type || 'unknown', 80);
  const requestId = safeString(metadata.requestId || metadata.traceId || '', 120);
  const code = safeString(metadata.code || '', 120);
  const status = toNumberOrNull(metadata.status);

  return {
    id: log.id,
    createdAt: log.createdAt,
    action: log.action,
    path: safeString(payload.path || log.entityId || '', 300),
    message,
    source,
    ipAddress: safeString(log?.ipAddress || '', 80) || null,
    code,
    status,
    requestId,
    user: log?.user || null,
  };
}

function summarizeByField(records, selector, maxItems = 8) {
  const counters = new Map();

  records.forEach((record) => {
    const key = safeString(selector(record) || 'unknown', 120) || 'unknown';
    counters.set(key, (counters.get(key) || 0) + 1);
  });

  return Array.from(counters.entries())
    .sort((left, right) => right[1] - left[1])
    .slice(0, maxItems)
    .map(([label, count]) => ({ label, count }));
}

/**
 * Monitoring overview (admin only).
 * GET /api/v1/admin/monitoring
 *
 * Query:
 * - windowHours (optional, default 24, min 1, max 168)
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;

    const params = event.queryStringParameters || {};
    const windowHours = parseWindowHours(params.windowHours);
    if (!windowHours) {
      return badRequest('Invalid windowHours. Expected an integer between 1 and 168.');
    }

    const sinceDate = new Date(Date.now() - (windowHours * 60 * 60 * 1000));
    const prisma = getPrismaClient();

    const [
      pageViews,
      apiAccesses,
      uiActions,
      logins,
      registrations,
      feedbackSubmitted,
      checkouts,
      clientErrorCount,
      clientMetricCount,
      topPathsRaw,
      usersWithClientErrorsRaw,
      recentClientErrorsRaw,
      sampledClientErrorsRaw,
      recentClientMetricsRaw,
    ] = await Promise.all([
      createActionCountPromise(prisma, 'PAGE_VIEW', sinceDate),
      createActionCountPromise(prisma, 'API_ACCESS', sinceDate),
      createActionCountPromise(prisma, 'UI_ACTION', sinceDate),
      createActionCountPromise(prisma, 'LOGIN', sinceDate),
      createActionCountPromise(prisma, 'REGISTER', sinceDate),
      createActionCountPromise(prisma, 'FEEDBACK_SUBMITTED', sinceDate),
      createActionCountPromise(prisma, 'CHECKOUT_INITIATED', sinceDate),
      prisma.auditLog.count({
        where: {
          action: 'CLIENT_ERROR',
          createdAt: { gte: sinceDate },
          resolvedAt: null,
        },
      }),
      createActionCountPromise(prisma, 'CLIENT_METRIC', sinceDate),
      prisma.auditLog.groupBy({
        by: ['entityId'],
        where: {
          action: 'PAGE_VIEW',
          createdAt: { gte: sinceDate },
          entityId: { not: null },
        },
        _count: { entityId: true },
        orderBy: { _count: { entityId: 'desc' } },
        take: 8,
      }),
      prisma.auditLog.groupBy({
        by: ['userId'],
        where: {
          action: 'CLIENT_ERROR',
          createdAt: { gte: sinceDate },
          resolvedAt: null,
          userId: { not: null },
        },
        _count: { _all: true },
      }),
      prisma.auditLog.findMany({
        where: {
          action: 'CLIENT_ERROR',
          createdAt: { gte: sinceDate },
          resolvedAt: null,
        },
        include: {
          user: { select: { id: true, email: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      prisma.auditLog.findMany({
        where: {
          action: 'CLIENT_ERROR',
          createdAt: { gte: sinceDate },
          resolvedAt: null,
        },
        select: {
          id: true,
          action: true,
          entityId: true,
          newValues: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 300,
      }),
      prisma.auditLog.findMany({
        where: {
          action: 'CLIENT_METRIC',
          createdAt: { gte: sinceDate },
        },
        select: {
          id: true,
          action: true,
          entityId: true,
          userId: true,
          newValues: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 300,
      }),
    ]);

    const sampledErrors = sampledClientErrorsRaw.map(readErrorInfo);
    const recentClientErrors = recentClientErrorsRaw.map(readErrorInfo);

    const latencySamples = recentClientMetricsRaw
      .map((entry) => {
        const payload = safeObject(entry.newValues);
        const metadata = safeObject(payload.metadata);
        const metricType = safeString(metadata.metricType || metadata.type || '', 80).toLowerCase();
        if (!metricType.includes('latency')) return null;
        return toNumberOrNull(metadata.durationMs || metadata.valueMs || metadata.value);
      })
      .filter((value) => Number.isFinite(value) && value >= 0);

    const coreWebVitalBuckets = {
      LCP: [],
      INP: [],
      CLS: [],
    };

    recentClientMetricsRaw.forEach((entry) => {
      const payload = safeObject(entry.newValues);
      const metadata = safeObject(payload.metadata);
      const metricType = safeString(metadata.metricType || metadata.type || '', 80).toLowerCase();
      if (!['core_web_vital', 'web_vital', 'cwv'].includes(metricType)) return;

      const name = safeString(metadata.name || metadata.metric || '', 16).toUpperCase();
      if (!Object.prototype.hasOwnProperty.call(coreWebVitalBuckets, name)) return;

      const value = toNumberOrNull(metadata.value);
      if (!Number.isFinite(value) || value < 0) return;

      coreWebVitalBuckets[name].push({
        value,
        rating: safeString(metadata.rating || '', 24),
      });
    });

    const slowClientRequests = latencySamples.filter((value) => value >= SLOW_REQUEST_THRESHOLD_MS).length;

    const topPaths = topPathsRaw.map((entry) => ({
      path: safeString(entry.entityId || '/unknown', 300) || '/unknown',
      count: entry?._count?.entityId ?? entry?._count?._all ?? 0,
    }));

    return success({
      generatedAt: new Date().toISOString(),
      windowHours,
      windowStart: sinceDate.toISOString(),
      activity: {
        pageViews,
        apiAccesses,
        uiActions,
        logins,
        registrations,
        feedbackSubmitted,
        checkouts,
      },
      clientHealth: {
        totalErrors: clientErrorCount,
        errorsPerHour: Number((clientErrorCount / windowHours).toFixed(2)),
        usersAffected: usersWithClientErrorsRaw.length,
        totalMetrics: clientMetricCount,
        slowClientRequests,
        p95ClientLatencyMs: percentile(latencySamples, 95),
        coreWebVitals: {
          LCP: summarizeCoreWebVital('LCP', coreWebVitalBuckets.LCP),
          INP: summarizeCoreWebVital('INP', coreWebVitalBuckets.INP),
          CLS: summarizeCoreWebVital('CLS', coreWebVitalBuckets.CLS),
        },
        topErrorSources: summarizeByField(sampledErrors, (entry) => entry.source),
        topErrorCodes: summarizeByField(sampledErrors, (entry) => entry.code || 'none'),
        topErrorStatuses: summarizeByField(
          sampledErrors,
          (entry) => (Number.isInteger(entry.status) ? String(entry.status) : 'none')
        ),
      },
      topPaths,
      recentErrors: recentClientErrors,
    });
  } catch (error) {
    console.error('Monitoring overview error:', error);
    return serverError('Failed to fetch monitoring overview');
  }
};
