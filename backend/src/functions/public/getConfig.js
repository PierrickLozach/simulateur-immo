const { getPrismaClient } = require('../../utils/db');
const { getJsonCache, setJsonCache } = require('../../utils/cache');
const { success, serverError } = require('../../utils/response');
const { isProductionLike } = require('../../utils/security');
const { isValidHttpUrl } = require('../../utils/validators');

const DEFAULT_SEARCH_SHORTCUT_KEY = 'k';
const DEFAULT_THEME_VARIANT = 'NORMAL';
const THEME_VARIANT_KEYS = new Set([
  'COMPACT',
  'MODERN',
  'NORMAL',
  'GRADIENT',
  'GRAY',
  'PROFESSIONAL',
  'ANIMATED',
]);
const TIER_RANK = {
  FREE: 0,
  PRO: 1,
  ENTERPRISE: 2,
};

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

function normalizeSearchShortcutKey(value) {
  const normalized = String(value || '').trim().toLowerCase();
  const match = normalized.match(/[a-z0-9/]/);
  return match ? match[0] : DEFAULT_SEARCH_SHORTCUT_KEY;
}

function normalizeSearchUiConfig(rawValue = {}) {
  const config = typeof rawValue === 'string'
    ? { shortcutKey: rawValue }
    : (rawValue && typeof rawValue === 'object' ? rawValue : {});
  const candidate = config.shortcutKey || config.shortcut || config.key;
  return {
    shortcutKey: normalizeSearchShortcutKey(candidate),
  };
}

function normalizeThemeVariant(value) {
  const normalized = String(value || '').trim().toUpperCase();
  return THEME_VARIANT_KEYS.has(normalized) ? normalized : DEFAULT_THEME_VARIANT;
}

function normalizeThemeConfig(rawValue = {}) {
  const config = rawValue && typeof rawValue === 'object'
    ? rawValue
    : { variant: rawValue };
  const candidate = config.variant || config.themeVariant || config.value;
  return {
    variant: normalizeThemeVariant(candidate),
  };
}

function getSupportProvider({ configuredProvider, zendeskEnabled, chatwootEnabled }) {
  if (configuredProvider === 'chatwoot' && chatwootEnabled) return 'chatwoot';
  if (configuredProvider === 'zendesk' && zendeskEnabled) return 'zendesk';
  if (zendeskEnabled) return 'zendesk';
  if (chatwootEnabled) return 'chatwoot';
  return 'none';
}

const DEFAULT_ONBOARDING_STEPS = [
  {
    key: 'welcome',
    title: 'Welcome',
    titles: { en: 'Welcome', fr: 'Bienvenue' },
    required: true,
    tourTarget: '[data-tour="dashboard-welcome"]',
  },
  {
    key: 'profile',
    title: 'Complete Your Profile',
    titles: { en: 'Complete Your Profile', fr: 'Complétez votre profil' },
    required: true,
    tourTarget: '[data-tour="dashboard-quick-actions"]',
  },
  {
    key: 'preferences',
    title: 'Set Preferences',
    titles: { en: 'Set Preferences', fr: 'Définissez vos préférences' },
    required: false,
    tourTarget: '[data-tour="nav-theme-toggle"]',
  },
  {
    key: 'tour',
    title: 'Product Tour',
    titles: { en: 'Product Tour', fr: 'Visite du produit' },
    required: false,
    tourTarget: '[data-tour="dashboard-features-grid"]',
  },
];

const ALLOWED_ONBOARDING_TOUR_TARGETS = new Set([
  '[data-tour="dashboard-welcome"]',
  '[data-tour="dashboard-quick-actions"]',
  '[data-tour="dashboard-features-grid"]',
  '[data-tour="nav-theme-toggle"]',
  '[data-tour="nav-profile-menu"]',
  '[data-tour="nav-brand"]',
]);

function normalizeOnboardingTourTarget(rawValue, fallbackValue) {
  const normalized = String(rawValue || '').trim();
  if (ALLOWED_ONBOARDING_TOUR_TARGETS.has(normalized)) return normalized;
  return fallbackValue;
}

function normalizeOnboardingSteps(rawSteps = []) {
  const byKey = Object.fromEntries(
    (Array.isArray(rawSteps) ? rawSteps : [])
      .filter((step) => step && step.key)
      .map((step) => [step.key, step])
  );

  return DEFAULT_ONBOARDING_STEPS.map((fallback) => {
    const current = byKey[fallback.key] || {};
    const currentTitles = current?.titles && typeof current.titles === 'object'
      ? current.titles
      : {};
    const legacyTitle = typeof current.title === 'string' ? current.title.trim() : '';
    const titleEn = typeof currentTitles.en === 'string' && currentTitles.en.trim()
      ? currentTitles.en.trim()
      : (legacyTitle || fallback.titles.en);
    const titleFr = typeof currentTitles.fr === 'string' && currentTitles.fr.trim()
      ? currentTitles.fr.trim()
      : fallback.titles.fr;

    return {
      key: fallback.key,
      title: titleEn,
      titles: {
        en: titleEn,
        fr: titleFr,
      },
      required: typeof current.required === 'boolean' ? current.required : fallback.required,
      tourTarget: normalizeOnboardingTourTarget(
        current.tourTarget || current.target || current.targetSelector,
        fallback.tourTarget
      ),
    };
  });
}

function normalizePricingFeatureCatalog(rawFeatures = []) {
  if (!Array.isArray(rawFeatures)) return [];

  return rawFeatures
    .filter((feature) => feature && typeof feature === 'object')
    .filter((feature) => feature.enabled !== false)
    .map((feature) => {
      const requiredTier = ['FREE', 'PRO', 'ENTERPRISE'].includes(feature.requiredTier)
        ? feature.requiredTier
        : 'FREE';
      const rolloutPercentage = Number.isFinite(Number(feature.rolloutPercentage))
        ? Math.min(100, Math.max(0, Number(feature.rolloutPercentage)))
        : 100;
      const trialDurationDays = Number.isFinite(Number(feature.trialDurationDays))
        ? Math.max(0, Number(feature.trialDurationDays))
        : 0;

      return {
        key: String(feature.key || '').trim(),
        name: String(feature.name || '').trim() || String(feature.key || '').trim(),
        description: String(feature.description || '').trim(),
        requiredTier,
        rolloutPercentage,
        trialDurationDays,
      };
    })
    .sort((left, right) => {
      const tierDiff = (TIER_RANK[left.requiredTier] || 0) - (TIER_RANK[right.requiredTier] || 0);
      if (tierDiff !== 0) return tierDiff;
      return left.name.localeCompare(right.name);
    });
}

/**
 * Return public runtime configuration for frontend widgets/integrations.
 * GET /api/v1/public/config
 */
module.exports.handler = async () => {
  try {
    const cacheKey = 'public:config:v4';
    const useCache = isProductionLike();
    if (useCache) {
      const cachedConfig = await getJsonCache(cacheKey);
      if (cachedConfig) {
        return success(cachedConfig);
      }
    }

    const prisma = getPrismaClient();

    const [configs, enabledFeatures] = await Promise.all([
      prisma.systemConfig.findMany({
        where: {
          key: {
            in: [
              'zendesk_config',
              'chatwoot_config',
              'support_chat_provider',
              'supported_locales',
              'onboarding_steps',
              'landing_page_config',
              'payment_provider',
              'paddle_config',
              'social_login_config',
              'search_ui_config',
              'theme_variant',
            ],
          },
        },
      }),
      prisma.feature.findMany({
        where: { enabled: true },
        select: {
          key: true,
          name: true,
          description: true,
          requiredTier: true,
          rolloutPercentage: true,
          trialDurationDays: true,
          enabled: true,
        },
      }),
    ]);

    const byKey = Object.fromEntries(
      configs.map((config) => [
        config.key,
        parseConfigValue(config.value),
      ])
    );

    const zendesk = byKey.zendesk_config || { enabled: false, chatKey: '', subdomain: '' };
    const chatwoot = byKey.chatwoot_config || {
      enabled: false,
      baseUrl: '',
      websiteToken: '',
      position: 'right',
    };
    const supportProviderConfig = byKey.support_chat_provider || { provider: 'zendesk' };
    const locales = byKey.supported_locales || { default: 'en', available: ['en', 'fr'] };
    const onboarding = byKey.onboarding_steps || {};
    const landingPage = byKey.landing_page_config || {};
    const paymentProvider = byKey.payment_provider
      || {
        active: process.env.PAYMENT_PROVIDER || 'paddle',
        fallback: 'stripe',
      };
    const paddle = byKey.paddle_config || { sandbox: true, vendorId: '' };
    const social = byKey.social_login_config || {};
    const searchUi = normalizeSearchUiConfig(byKey.search_ui_config);
    const theme = normalizeThemeConfig(byKey.theme_variant);
    const github = social.github || {};
    const zendeskEnabled = Boolean(zendesk.enabled && zendesk.chatKey);
    const chatwootEnabled = Boolean(chatwoot.enabled && chatwoot.baseUrl && chatwoot.websiteToken);
    const supportProvider = getSupportProvider({
      configuredProvider: String(supportProviderConfig.provider || '').toLowerCase(),
      zendeskEnabled,
      chatwootEnabled,
    });
    const pricingFeatureCatalog = normalizePricingFeatureCatalog(enabledFeatures);

    const responseData = {
      zendesk: {
        enabled: zendeskEnabled,
        chatKey: zendesk.chatKey || '',
        subdomain: zendesk.subdomain || '',
      },
      chatwoot: {
        enabled: chatwootEnabled,
        baseUrl: isValidHttpUrl(chatwoot.baseUrl || '', { allowHttp: process.env.NODE_ENV !== 'production' })
          ? chatwoot.baseUrl
          : '',
        websiteToken: chatwoot.websiteToken || '',
        position: chatwoot.position || 'right',
      },
      support: {
        provider: supportProvider,
      },
      locales,
      onboarding: {
        steps: normalizeOnboardingSteps(onboarding.steps),
      },
      pricing: {
        features: pricingFeatureCatalog,
      },
      landingPage,
      payment: {
        active: paymentProvider.active || 'paddle',
        fallback: paymentProvider.fallback || 'stripe',
        paddle: {
          sandbox: Boolean(paddle.sandbox),
          vendorId: paddle.vendorId || '',
        },
      },
      socialProviders: {
        google: { enabled: social.google?.enabled !== false },
        facebook: { enabled: social.facebook?.enabled !== false },
        apple: { enabled: social.apple?.enabled !== false },
        github: {
          enabled: social.github?.enabled !== false,
          authUrl: isValidHttpUrl(github.authUrl || '', { allowHttp: process.env.NODE_ENV !== 'production' })
            ? github.authUrl
            : '',
        },
      },
      search: searchUi,
      theme,
    };

    if (useCache) {
      await setJsonCache(cacheKey, responseData, 300);
    }
    return success(responseData);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Public config error:', error);
    return serverError('Failed to fetch public configuration');
  }
};
