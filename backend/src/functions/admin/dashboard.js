const { getPrismaClient } = require('../../utils/db');
const { getJsonCache, setJsonCache } = require('../../utils/cache');
const { requireAdmin } = require('../../middleware/auth');
const { success, serverError } = require('../../utils/response');

const DASHBOARD_RANGE_CONFIG = {
  last_hour: {
    durationMs: 60 * 60 * 1000,
    points: 12,
  },
  last_24_hours: {
    durationMs: 24 * 60 * 60 * 1000,
    points: 12,
  },
  last_week: {
    durationMs: 7 * 24 * 60 * 60 * 1000,
    points: 7,
  },
  last_month: {
    durationMs: 30 * 24 * 60 * 60 * 1000,
    points: 10,
  },
  last_quarter: {
    durationMs: 90 * 24 * 60 * 60 * 1000,
    points: 13,
  },
  last_year: {
    durationMs: 365 * 24 * 60 * 60 * 1000,
    points: 12,
  },
};
const DEFAULT_DASHBOARD_RANGE = 'last_week';

function parseConfigValue(value, fallback = {}) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch (_) {
      return fallback;
    }
  }
  return value;
}

function hasConfiguredPriceIds(plans = {}) {
  return Object.values(plans).some((plan) => Boolean(plan?.priceId));
}

function isLikelyPlaceholder(value) {
  if (!value) return true;
  const normalized = String(value).trim().toLowerCase();
  if (!normalized) return true;

  const placeholderPatterns = [
    'local-',
    'your-',
    'example',
    'changeme',
    'placeholder',
    'test-',
  ];

  return placeholderPatterns.some((pattern) => normalized.includes(pattern));
}

function hasRealConfigValue(value) {
  return Boolean(value) && !isLikelyPlaceholder(value);
}

function getSupportProvider({ supportProviderConfig, zendeskReady, chatwootReady }) {
  const configuredProvider = String(supportProviderConfig?.provider || '').toLowerCase();
  if (configuredProvider === 'chatwoot' && chatwootReady) return 'chatwoot';
  if (configuredProvider === 'zendesk' && zendeskReady) return 'zendesk';
  if (zendeskReady) return 'zendesk';
  if (chatwootReady) return 'chatwoot';
  return 'none';
}

function resolveDashboardRangeKey(rawRange) {
  const normalized = String(rawRange || '').trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(DASHBOARD_RANGE_CONFIG, normalized)) {
    return normalized;
  }
  return DEFAULT_DASHBOARD_RANGE;
}

function getDashboardRangeWindow(rangeKey) {
  const resolvedRange = DASHBOARD_RANGE_CONFIG[rangeKey]
    || DASHBOARD_RANGE_CONFIG[DEFAULT_DASHBOARD_RANGE];
  const endedAt = new Date();
  const startedAt = new Date(endedAt.getTime() - resolvedRange.durationMs);
  const bucketMs = Math.max(1, Math.floor(resolvedRange.durationMs / resolvedRange.points));

  return {
    startedAt,
    endedAt,
    durationMs: resolvedRange.durationMs,
    points: resolvedRange.points,
    bucketMs,
    hours: Math.max(1, Math.round(resolvedRange.durationMs / (60 * 60 * 1000))),
  };
}

function toCount(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function between(start, end) {
  return {
    gte: start,
    lt: end,
  };
}

function getBucketWindows({ startedAt, endedAt, points, bucketMs }) {
  return Array.from({ length: points }, (_, idx) => {
    const bucketStart = new Date(startedAt.getTime() + (idx * bucketMs));
    const nextBoundary = new Date(bucketStart.getTime() + bucketMs);

    return {
      bucketStart,
      bucketEnd: idx === points - 1 ? endedAt : nextBoundary,
    };
  });
}

async function countBuckets({ bucketWindows, countFn }) {
  const counts = await Promise.all(
    bucketWindows.map(({ bucketStart, bucketEnd }) => countFn(bucketStart, bucketEnd))
  );
  return counts.map(toCount);
}

function calculateDeltaPercent(currentValue, previousValue) {
  const current = toCount(currentValue);
  const previous = toCount(previousValue);

  if (previous <= 0) {
    return current > 0 ? 100 : 0;
  }

  return Math.round(((current - previous) / previous) * 100);
}

function buildKpiMetric(currentValue, previousValue) {
  const current = toCount(currentValue);
  const previous = toCount(previousValue);

  return {
    current,
    previous,
    deltaPercent: calculateDeltaPercent(current, previous),
    trend: [
      { step: 1, value: previous },
      { step: 2, value: current },
    ],
  };
}

/**
 * Get admin dashboard stats.
 * GET /api/v1/admin/dashboard?range={last_hour|last_24_hours|last_week|last_month|last_quarter|last_year}
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;

    const rangeKey = resolveDashboardRangeKey(event?.queryStringParameters?.range);
    const {
      startedAt,
      endedAt,
      durationMs,
      points: rangePoints,
      bucketMs,
      hours: rangeHours,
    } = getDashboardRangeWindow(rangeKey);

    const previousEndedAt = startedAt;
    const previousStartedAt = new Date(startedAt.getTime() - durationMs);
    const thirtyDaysAgo = new Date(Date.now() - (30 * 24 * 60 * 60 * 1000));
    const twentyFourHoursAgo = new Date(Date.now() - (24 * 60 * 60 * 1000));

    const cacheKey = `admin:dashboard:v3:${rangeKey}`;
    const cachedDashboard = await getJsonCache(cacheKey);
    if (cachedDashboard) {
      return success(cachedDashboard);
    }

    const prisma = getPrismaClient();

    const [
      totalUsers,
      usersInRange,
      usersInPreviousRange,
      activeUsersInRange,
      activeUsersInPreviousRange,
      newUsersInRange,
      newUsersInPreviousRange,
      activeUsersLast30d,
      newUsersLast30d,
      totalSubscriptions,
      totalSubscriptionsInRange,
      proSubscriptions,
      proSubscriptionsInRange,
      proSubscriptionsInPreviousRange,
      enterpriseSubscriptions,
      enterpriseSubscriptionsInRange,
      enterpriseSubscriptionsInPreviousRange,
      totalFeedback,
      totalFeedbackInRange,
      totalFeedbackInPreviousRange,
      pendingFeedback,
      pendingFeedbackInRange,
      pendingFeedbackInPreviousRange,
      totalBlogPosts,
      totalBlogPostsInRange,
      publishedBlogPosts,
      publishedBlogPostsInRange,
      publishedBlogPostsInPreviousRange,
      configs,
      pageViewsInRange,
      apiAccessInRange,
      pageViewsLast24h,
      apiAccessLast24h,
    ] = await Promise.all([
      prisma.user.count({ where: { status: { not: 'DELETED' } } }),
      prisma.user.count({
        where: {
          status: { not: 'DELETED' },
          OR: [
            { createdAt: between(startedAt, endedAt) },
            { lastLoginAt: between(startedAt, endedAt) },
          ],
        },
      }),
      prisma.user.count({
        where: {
          status: { not: 'DELETED' },
          OR: [
            { createdAt: between(previousStartedAt, previousEndedAt) },
            { lastLoginAt: between(previousStartedAt, previousEndedAt) },
          ],
        },
      }),
      prisma.user.count({
        where: {
          status: 'ACTIVE',
          lastLoginAt: between(startedAt, endedAt),
        },
      }),
      prisma.user.count({
        where: {
          status: 'ACTIVE',
          lastLoginAt: between(previousStartedAt, previousEndedAt),
        },
      }),
      prisma.user.count({
        where: {
          status: { not: 'DELETED' },
          createdAt: between(startedAt, endedAt),
        },
      }),
      prisma.user.count({
        where: {
          status: { not: 'DELETED' },
          createdAt: between(previousStartedAt, previousEndedAt),
        },
      }),
      prisma.user.count({
        where: {
          status: 'ACTIVE',
          lastLoginAt: { gte: thirtyDaysAgo },
        },
      }),
      prisma.user.count({
        where: {
          status: { not: 'DELETED' },
          createdAt: { gte: thirtyDaysAgo },
        },
      }),
      prisma.subscription.count(),
      prisma.subscription.count({
        where: { createdAt: between(startedAt, endedAt) },
      }),
      prisma.subscription.count({ where: { tier: 'PRO', status: 'ACTIVE' } }),
      prisma.subscription.count({
        where: {
          tier: 'PRO',
          status: 'ACTIVE',
          createdAt: between(startedAt, endedAt),
        },
      }),
      prisma.subscription.count({
        where: {
          tier: 'PRO',
          status: 'ACTIVE',
          createdAt: between(previousStartedAt, previousEndedAt),
        },
      }),
      prisma.subscription.count({ where: { tier: 'ENTERPRISE', status: 'ACTIVE' } }),
      prisma.subscription.count({
        where: {
          tier: 'ENTERPRISE',
          status: 'ACTIVE',
          createdAt: between(startedAt, endedAt),
        },
      }),
      prisma.subscription.count({
        where: {
          tier: 'ENTERPRISE',
          status: 'ACTIVE',
          createdAt: between(previousStartedAt, previousEndedAt),
        },
      }),
      prisma.feedback.count(),
      prisma.feedback.count({
        where: {
          createdAt: between(startedAt, endedAt),
        },
      }),
      prisma.feedback.count({
        where: {
          createdAt: between(previousStartedAt, previousEndedAt),
        },
      }),
      prisma.feedback.count({ where: { status: 'NEW' } }),
      prisma.feedback.count({
        where: {
          status: 'NEW',
          createdAt: between(startedAt, endedAt),
        },
      }),
      prisma.feedback.count({
        where: {
          status: 'NEW',
          createdAt: between(previousStartedAt, previousEndedAt),
        },
      }),
      prisma.blogPost.count(),
      prisma.blogPost.count({
        where: {
          createdAt: between(startedAt, endedAt),
        },
      }),
      prisma.blogPost.count({ where: { status: 'PUBLISHED' } }),
      prisma.blogPost.count({
        where: {
          status: 'PUBLISHED',
          OR: [
            { publishedAt: between(startedAt, endedAt) },
            {
              publishedAt: null,
              createdAt: between(startedAt, endedAt),
            },
          ],
        },
      }),
      prisma.blogPost.count({
        where: {
          status: 'PUBLISHED',
          OR: [
            { publishedAt: between(previousStartedAt, previousEndedAt) },
            {
              publishedAt: null,
              createdAt: between(previousStartedAt, previousEndedAt),
            },
          ],
        },
      }),
      prisma.systemConfig.findMany({
        where: {
          key: {
            in: [
              'payment_provider',
              'paddle_config',
              'stripe_config',
              'zendesk_config',
              'chatwoot_config',
              'support_chat_provider',
              'social_login_config',
              'cognito_security_config',
            ],
          },
        },
      }),
      prisma.auditLog.count({
        where: {
          action: 'PAGE_VIEW',
          createdAt: {
            gte: startedAt,
            lt: endedAt,
          },
        },
      }),
      prisma.auditLog.count({
        where: {
          action: 'API_ACCESS',
          createdAt: {
            gte: startedAt,
            lt: endedAt,
          },
        },
      }),
      prisma.auditLog.count({
        where: {
          action: 'PAGE_VIEW',
          createdAt: {
            gte: twentyFourHoursAgo,
          },
        },
      }),
      prisma.auditLog.count({
        where: {
          action: 'API_ACCESS',
          createdAt: {
            gte: twentyFourHoursAgo,
          },
        },
      }),
    ]);

    const bucketWindows = getBucketWindows({
      startedAt,
      endedAt,
      points: rangePoints,
      bucketMs,
    });

    const [activityByBucket, apiByBucket, newUsersByBucket] = await Promise.all([
      countBuckets({
        bucketWindows,
        countFn: (bucketStart, bucketEnd) => prisma.auditLog.count({
          where: {
            action: 'PAGE_VIEW',
            createdAt: between(bucketStart, bucketEnd),
          },
        }),
      }),
      countBuckets({
        bucketWindows,
        countFn: (bucketStart, bucketEnd) => prisma.auditLog.count({
          where: {
            action: 'API_ACCESS',
            createdAt: between(bucketStart, bucketEnd),
          },
        }),
      }),
      countBuckets({
        bucketWindows,
        countFn: (bucketStart, bucketEnd) => prisma.user.count({
          where: {
            status: { not: 'DELETED' },
            createdAt: between(bucketStart, bucketEnd),
          },
        }),
      }),
    ]);

    const activityPulse = bucketWindows.map(({ bucketStart }, idx) => ({
      timestamp: bucketStart.toISOString(),
      activity: activityByBucket[idx] || 0,
      api: apiByBucket[idx] || 0,
      newUsers: newUsersByBucket[idx] || 0,
    }));

    const byKey = Object.fromEntries((configs || []).map((cfg) => [cfg.key, parseConfigValue(cfg.value)]));
    const paymentProvider = byKey.payment_provider || {
      active: process.env.PAYMENT_PROVIDER || 'paddle',
      fallback: 'stripe',
    };
    const paddleConfig = byKey.paddle_config || { plans: {} };
    const stripeConfig = byKey.stripe_config || { plans: {} };
    const zendeskConfig = byKey.zendesk_config || {};
    const chatwootConfig = byKey.chatwoot_config || {};
    const supportProviderConfig = byKey.support_chat_provider || { provider: 'zendesk' };
    const socialLoginConfig = byKey.social_login_config || {};
    const cognitoSecurityConfig = byKey.cognito_security_config || {
      requireMfaForAdmins: false,
      requireMfaForAllUsers: false,
      allowForgotPassword: true,
    };

    const cognitoConfigured = hasRealConfigValue(process.env.COGNITO_USER_POOL_ID)
      && hasRealConfigValue(process.env.COGNITO_CLIENT_ID)
      && hasRealConfigValue(process.env.COGNITO_DOMAIN);
    const zendeskReady = Boolean(
      zendeskConfig.enabled && zendeskConfig.chatKey && zendeskConfig.subdomain
    );
    const chatwootReady = Boolean(
      chatwootConfig.enabled && chatwootConfig.baseUrl && chatwootConfig.websiteToken
    );
    const supportProvider = getSupportProvider({ supportProviderConfig, zendeskReady, chatwootReady });
    const socialProviders = ['google', 'facebook', 'apple', 'github'];
    const socialEnabledCount = socialProviders.filter(
      (provider) => socialLoginConfig[provider]?.enabled !== false
    ).length;

    const totalUsersCount = toCount(totalUsers);
    const totalSubscriptionsCount = toCount(totalSubscriptions);
    const proSubscriptionsCount = toCount(proSubscriptions);
    const enterpriseSubscriptionsCount = toCount(enterpriseSubscriptions);
    const totalFeedbackCount = toCount(totalFeedback);
    const pendingFeedbackCount = toCount(pendingFeedback);
    const totalBlogPostsCount = toCount(totalBlogPosts);
    const publishedBlogPostsCount = toCount(publishedBlogPosts);

    const usersInRangeCount = toCount(usersInRange);
    const usersInPreviousRangeCount = toCount(usersInPreviousRange);
    const activeUsersInRangeCount = toCount(activeUsersInRange);
    const activeUsersInPreviousRangeCount = toCount(activeUsersInPreviousRange);
    const newUsersInRangeCount = toCount(newUsersInRange);
    const newUsersInPreviousRangeCount = toCount(newUsersInPreviousRange);
    const activeUsersLast30dCount = toCount(activeUsersLast30d);
    const newUsersLast30dCount = toCount(newUsersLast30d);
    const totalSubscriptionsInRangeCount = toCount(totalSubscriptionsInRange);
    const proSubscriptionsInRangeCount = toCount(proSubscriptionsInRange);
    const proSubscriptionsInPreviousRangeCount = toCount(proSubscriptionsInPreviousRange);
    const enterpriseSubscriptionsInRangeCount = toCount(enterpriseSubscriptionsInRange);
    const enterpriseSubscriptionsInPreviousRangeCount = toCount(enterpriseSubscriptionsInPreviousRange);
    const totalFeedbackInRangeCount = toCount(totalFeedbackInRange);
    const totalFeedbackInPreviousRangeCount = toCount(totalFeedbackInPreviousRange);
    const pendingFeedbackInRangeCount = toCount(pendingFeedbackInRange);
    const pendingFeedbackInPreviousRangeCount = toCount(pendingFeedbackInPreviousRange);
    const totalBlogPostsInRangeCount = toCount(totalBlogPostsInRange);
    const publishedBlogPostsInRangeCount = toCount(publishedBlogPostsInRange);
    const publishedBlogPostsInPreviousRangeCount = toCount(publishedBlogPostsInPreviousRange);
    const pageViewsInRangeCount = toCount(pageViewsInRange);
    const apiAccessInRangeCount = toCount(apiAccessInRange);
    const pageViewsLast24hCount = toCount(pageViewsLast24h);
    const apiAccessLast24hCount = toCount(apiAccessLast24h);

    const responseData = {
      range: {
        key: rangeKey,
        startedAt: startedAt.toISOString(),
        endedAt: endedAt.toISOString(),
        hours: rangeHours,
        points: rangePoints,
      },
      users: {
        total: totalUsersCount,
        active: activeUsersLast30dCount,
        newThisMonth: newUsersLast30dCount,
        inRange: usersInRangeCount,
        inPreviousRange: usersInPreviousRangeCount,
        activeInRange: activeUsersInRangeCount,
        activeInPreviousRange: activeUsersInPreviousRangeCount,
        newInRange: newUsersInRangeCount,
        newInPreviousRange: newUsersInPreviousRangeCount,
      },
      subscriptions: {
        total: totalSubscriptionsCount,
        pro: proSubscriptionsCount,
        enterprise: enterpriseSubscriptionsCount,
        free: Math.max(0, totalSubscriptionsCount - proSubscriptionsCount - enterpriseSubscriptionsCount),
        totalInRange: totalSubscriptionsInRangeCount,
        proInRange: proSubscriptionsInRangeCount,
        proInPreviousRange: proSubscriptionsInPreviousRangeCount,
        enterpriseInRange: enterpriseSubscriptionsInRangeCount,
        enterpriseInPreviousRange: enterpriseSubscriptionsInPreviousRangeCount,
        freeInRange: Math.max(
          0,
          totalSubscriptionsInRangeCount - proSubscriptionsInRangeCount - enterpriseSubscriptionsInRangeCount
        ),
      },
      feedback: {
        total: totalFeedbackCount,
        pending: pendingFeedbackCount,
        totalInRange: totalFeedbackInRangeCount,
        totalInPreviousRange: totalFeedbackInPreviousRangeCount,
        pendingInRange: pendingFeedbackInRangeCount,
        pendingInPreviousRange: pendingFeedbackInPreviousRangeCount,
      },
      blog: {
        total: totalBlogPostsCount,
        totalInRange: totalBlogPostsInRangeCount,
        published: publishedBlogPostsCount,
        publishedInRange: publishedBlogPostsInRangeCount,
        publishedInPreviousRange: publishedBlogPostsInPreviousRangeCount,
      },
      kpi: {
        usersInRange: buildKpiMetric(usersInRangeCount, usersInPreviousRangeCount),
        activeUsers: buildKpiMetric(activeUsersInRangeCount, activeUsersInPreviousRangeCount),
        newUsers: buildKpiMetric(newUsersInRangeCount, newUsersInPreviousRangeCount),
        proSubscribers: buildKpiMetric(proSubscriptionsInRangeCount, proSubscriptionsInPreviousRangeCount),
        enterpriseSubscribers: buildKpiMetric(
          enterpriseSubscriptionsInRangeCount,
          enterpriseSubscriptionsInPreviousRangeCount
        ),
        pendingFeedback: buildKpiMetric(pendingFeedbackInRangeCount, pendingFeedbackInPreviousRangeCount),
        blogPosts: buildKpiMetric(publishedBlogPostsInRangeCount, publishedBlogPostsInPreviousRangeCount),
        totalFeedback: buildKpiMetric(totalFeedbackInRangeCount, totalFeedbackInPreviousRangeCount),
      },
      charts: {
        activityPulse,
      },
      integrations: {
        payment: {
          activeProvider: String(paymentProvider.active || 'paddle').toLowerCase(),
          fallbackProvider: String(paymentProvider.fallback || 'stripe').toLowerCase(),
          paddleReady: hasConfiguredPriceIds(paddleConfig.plans),
          stripeReady: hasConfiguredPriceIds(stripeConfig.plans),
        },
        zendesk: {
          enabled: Boolean(zendeskConfig.enabled),
          ready: zendeskReady,
        },
        chatwoot: {
          enabled: Boolean(chatwootConfig.enabled),
          ready: chatwootReady,
          baseUrl: chatwootConfig.baseUrl || '',
        },
        support: {
          provider: supportProvider,
        },
        cognito: {
          configured: cognitoConfigured,
          requireMfaForAdmins: Boolean(cognitoSecurityConfig.requireMfaForAdmins),
          requireMfaForAllUsers: Boolean(cognitoSecurityConfig.requireMfaForAllUsers),
          socialProvidersEnabled: socialEnabledCount,
        },
        audit: {
          pageTrackingEnabled: true,
          apiTrackingEnabled: true,
          pageViewsLast24h: pageViewsLast24hCount,
          apiAccessLast24h: apiAccessLast24hCount,
          pageViewsInRange: pageViewsInRangeCount,
          apiAccessInRange: apiAccessInRangeCount,
          rangeHours,
        },
        platform: {
          serviceWorkerEnabled: true,
          manifestEnabled: true,
          offlinePageEnabled: true,
        },
      },
    };

    await setJsonCache(cacheKey, responseData, 30);
    return success(responseData);
  } catch (error) {
    console.error('Admin dashboard error:', error);
    return serverError('Failed to fetch dashboard data');
  }
};
