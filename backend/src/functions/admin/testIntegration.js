const { getPrismaClient } = require('../../utils/db');
const { requireAdmin } = require('../../middleware/auth');
const { success, badRequest, serverError } = require('../../utils/response');
const { parseJsonBody } = require('../../utils/security');
const { ensureSafeOutboundUrl } = require('../../utils/networkSecurity');
const { logSecurityEvent } = require('../../utils/securityLogger');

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

function normalizeBaseUrl(url) {
  if (!url) return '';
  try {
    const trimmed = String(url).trim();
    if (!trimmed) return '';
    const prefixed = trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(prefixed);
    parsed.pathname = '';
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString().replace(/\/+$/, '');
  } catch (_) {
    return '';
  }
}

async function pingUrl(url, options = {}) {
  if (!url) {
    return { reachable: false, error: 'Missing URL' };
  }

  const safe = await ensureSafeOutboundUrl(url, options);
  if (!safe.ok) {
    logSecurityEvent('SSRF_ATTEMPT_BLOCKED', {
      url,
      reason: safe.reason,
      integration: options.integration || 'unknown',
    });
    return { reachable: false, error: 'URL blocked by outbound security policy' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const response = await fetch(safe.url, {
      method: 'GET',
      signal: controller.signal,
      redirect: 'manual',
      headers: {
        Accept: 'application/json, text/plain;q=0.9, */*;q=0.8',
        'User-Agent': 'base-saas-portal-integration-check/1.0',
      },
    });
    return {
      reachable: true,
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
    };
  } catch (error) {
    return {
      reachable: false,
      error: error?.message || 'Connection failed',
    };
  } finally {
    clearTimeout(timeout);
  }
}

function parseBody(event) {
  const { value } = parseJsonBody(event, {});
  return value;
}

/**
 * Test an integration connection/configuration (admin only).
 * POST /api/v1/admin/integrations/{integration}/test
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;

    const body = parseBody(event);
    const integration = String(
      event?.pathParameters?.integration || body.integration || ''
    ).toLowerCase();

    const supportedIntegrations = ['payments', 'zendesk', 'chatwoot', 'cognito'];
    if (!supportedIntegrations.includes(integration)) {
      return badRequest(`Unsupported integration: ${integration || 'unknown'}`);
    }

    const prisma = getPrismaClient();
    const configs = await prisma.systemConfig.findMany({
      where: {
        key: {
          in: [
            'payment_provider',
            'paddle_config',
            'stripe_config',
            'zendesk_config',
            'chatwoot_config',
          ],
        },
      },
    });
    const byKey = Object.fromEntries(configs.map((cfg) => [cfg.key, parseConfigValue(cfg.value)]));

    if (integration === 'payments') {
      const paymentProvider = byKey.payment_provider || {
        active: process.env.PAYMENT_PROVIDER || 'paddle',
        fallback: 'stripe',
      };
      const paddleConfig = byKey.paddle_config || { plans: {} };
      const stripeConfig = byKey.stripe_config || { plans: {} };
      const paddleReady = hasConfiguredPriceIds(paddleConfig.plans)
        && hasRealConfigValue(process.env.PADDLE_API_KEY);
      const stripeReady = hasConfiguredPriceIds(stripeConfig.plans)
        && hasRealConfigValue(process.env.STRIPE_SECRET_KEY);
      const activeProvider = String(paymentProvider.active || 'paddle').toLowerCase();
      const activeReady = activeProvider === 'stripe' ? stripeReady : paddleReady;

      return success({
        integration,
        passed: activeReady,
        message: activeReady
          ? `Active provider ${activeProvider.toUpperCase()} is configured.`
          : `Active provider ${activeProvider.toUpperCase()} is not fully configured.`,
        details: {
          activeProvider,
          fallbackProvider: String(paymentProvider.fallback || 'stripe').toLowerCase(),
          paddleReady,
          stripeReady,
        },
        testedAt: new Date().toISOString(),
      });
    }

    if (integration === 'zendesk') {
      const zendesk = byKey.zendesk_config || { enabled: false, chatKey: '', subdomain: '' };
      const hasRequiredConfig = Boolean(zendesk.enabled && zendesk.chatKey && zendesk.subdomain);
      const ping = hasRequiredConfig
        ? await pingUrl(normalizeBaseUrl(`${zendesk.subdomain}.zendesk.com`), {
          allowedHostSuffixes: ['zendesk.com'],
          integration,
        })
        : { reachable: false, error: 'Zendesk config incomplete' };

      return success({
        integration,
        passed: hasRequiredConfig && ping.reachable,
        message: hasRequiredConfig && ping.reachable
          ? 'Zendesk looks reachable and configured.'
          : 'Zendesk config is missing or endpoint is unreachable.',
        details: {
          enabled: Boolean(zendesk.enabled),
          hasChatKey: Boolean(zendesk.chatKey),
          hasSubdomain: Boolean(zendesk.subdomain),
          ping,
        },
        testedAt: new Date().toISOString(),
      });
    }

    if (integration === 'chatwoot') {
      const chatwoot = byKey.chatwoot_config || {
        enabled: false,
        baseUrl: '',
        websiteToken: '',
      };
      const normalizedUrl = normalizeBaseUrl(chatwoot.baseUrl);
      const hasRequiredConfig = Boolean(chatwoot.enabled && normalizedUrl && chatwoot.websiteToken);
      const ping = hasRequiredConfig
        ? await pingUrl(normalizedUrl, {
          integration,
        })
        : { reachable: false, error: 'Chatwoot config incomplete' };

      return success({
        integration,
        passed: hasRequiredConfig && ping.reachable,
        message: hasRequiredConfig && ping.reachable
          ? 'Chatwoot looks reachable and configured.'
          : 'Chatwoot config is missing or endpoint is unreachable.',
        details: {
          enabled: Boolean(chatwoot.enabled),
          baseUrl: normalizedUrl,
          hasWebsiteToken: Boolean(chatwoot.websiteToken),
          ping,
        },
        testedAt: new Date().toISOString(),
      });
    }

    const poolId = process.env.COGNITO_USER_POOL_ID;
    const clientId = process.env.COGNITO_CLIENT_ID;
    const domain = process.env.COGNITO_DOMAIN;
    const hasRequiredEnv = hasRealConfigValue(poolId)
      && hasRealConfigValue(clientId)
      && hasRealConfigValue(domain);
    const issuerUrl = hasRequiredEnv
      ? `${normalizeBaseUrl(domain)}/.well-known/openid-configuration`
      : '';
    const ping = hasRequiredEnv
      ? await pingUrl(issuerUrl, { integration })
      : { reachable: false, error: 'Cognito env incomplete' };

    return success({
      integration,
      passed: hasRequiredEnv && ping.reachable,
      message: hasRequiredEnv && ping.reachable
        ? 'Cognito looks reachable and configured.'
        : 'Cognito env is missing/placeholder or issuer endpoint is unreachable.',
      details: {
        hasUserPoolId: hasRealConfigValue(poolId),
        hasClientId: hasRealConfigValue(clientId),
        hasDomain: hasRealConfigValue(domain),
        issuerUrl,
        ping,
      },
      testedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Integration test error:', error);
    return serverError('Failed to test integration');
  }
};
