const LANDING_SECTION_KEYS = [
  'hero',
  'ux',
  'analytics',
  'email',
  'design',
  'requirements',
  'features',
  'proof',
  'audit',
  'pricing',
  'resources',
  'cta',
];

const SECTION_ID_BY_KEY = {
  hero: 'home',
  ux: 'ux',
  analytics: 'analytics',
  email: 'email-marketing',
  design: 'design',
  requirements: 'requirements',
  features: 'features',
  proof: 'proof',
  audit: 'homepage-audit',
  pricing: 'pricing',
  resources: 'resources',
  cta: 'contact',
};

const LEGACY_LANDING_SECTION_TEXT = {
  hero: {
    title: {
      en: 'Launch Your B2B SaaS Faster With A Production-Ready Frontend',
      fr: 'Lancez Votre SaaS B2B Plus Vite Avec Un Frontend Prêt Pour La Production',
    },
    subtitle: {
      en: 'For founders and product teams who need clear messaging, mobile-first UX, trust signals, and conversion-ready flows from day one.',
      fr: 'Pour les fondateurs et équipes produit qui veulent un message clair, une UX mobile solide, des preuves de confiance et des parcours orientés conversion dès le départ.',
    },
  },
  ux: {
    title: {
      en: 'Keep visitors engaged with clear, intuitive UX',
      fr: 'Gardez les visiteurs engagés avec une UX claire et intuitive',
    },
    subtitle: {
      en: 'With short attention spans, your site must guide users quickly through intuitive navigation, strong visual hierarchy, and mobile-first responsive design.',
      fr: 'Avec des temps d’attention courts, votre site doit guider rapidement les utilisateurs via une navigation intuitive, une hiérarchie visuelle nette et un design responsive mobile-first.',
    },
  },
  analytics: {
    title: {
      en: 'Measure success to improve every decision',
      fr: 'Mesurez le succès pour améliorer chaque décision',
    },
    subtitle: {
      en: 'A complete analytics strategy combines business metrics, user behavior, and predictive insights to drive growth.',
      fr: 'Une stratégie analytics complète combine métriques business, comportement utilisateur et insights prédictifs pour piloter la croissance.',
    },
  },
  email: {
    title: {
      en: 'Stay connected with customers through targeted campaigns',
      fr: 'Restez connecté à vos clients avec des campagnes ciblées',
    },
    subtitle: {
      en: 'In 2026, email marketing combines segmentation, AI personalization, and behavior-based automation to improve activation, conversion, and retention.',
      fr: 'En 2026, l’email marketing combine segmentation, personnalisation IA et automatisations comportementales pour améliorer activation, conversion et fidélisation.',
    },
  },
  design: {
    title: {
      en: 'Create captivating and clear visual experiences',
      fr: 'Créez une présence visuelle captivante et lisible',
    },
    subtitle: {
      en: 'Modern design balances aesthetics, performance, coherent branding, and accessibility to support conversion and trust.',
      fr: 'Le design moderne combine esthétique, performance, branding cohérent et accessibilité pour soutenir conversion et confiance.',
    },
  },
  requirements: {
    title: {
      en: 'A frontend designed to convert on mobile and desktop',
      fr: 'Un frontend pensé pour convertir, sur mobile et desktop',
    },
    subtitle: {
      en: 'Message clarity, intuitive navigation, performance, accessibility, and SEO foundations are handled first.',
      fr: 'Clarté du message, navigation intuitive, performance, accessibilité et fondations SEO sont traitées en premier.',
    },
  },
  features: {
    title: {
      en: 'Everything Needed To Ship With Confidence',
      fr: 'Tout Ce Qu’il Faut Pour Livrer En Confiance',
    },
    subtitle: {
      en: 'A practical stack for authentication, billing, compliance, and operations without reinventing the basics.',
      fr: 'Une base pratique pour l’authentification, les paiements, la conformité et les opérations, sans réinventer les fondations.',
    },
  },
  proof: {
    title: {
      en: 'Proof and Trust Signals',
      fr: 'Preuves et signaux de confiance',
    },
    subtitle: {
      en: 'Design builds trust when it combines concrete proof with clear paths to action.',
      fr: 'Le design inspire confiance quand il montre des preuves concrètes et des chemins clairs vers l’action.',
    },
  },
  audit: {
    title: {
      en: 'Your homepage has seconds to make people care.',
      fr: 'Votre homepage a quelques secondes pour convaincre.',
    },
    subtitle: {
      en: 'Get a strategic audit that identifies what is converting, what is hurting conversion, and what to fix next. Delivered within 5 business days.',
      fr: 'Recevez un audit stratégique qui identifie ce qui convertit, ce qui freine, et les priorités de correction. Livraison sous 5 jours ouvrés.',
    },
  },
  pricing: {
    title: {
      en: 'Simple, Transparent Pricing',
      fr: 'Tarification Simple et Transparente',
    },
    subtitle: {
      en: 'Choose the plan that works for you. No hidden fees.',
      fr: 'Choisissez le plan qui vous convient. Aucun frais caché.',
    },
  },
  resources: {
    title: {
      en: 'Blog',
      fr: 'Blog',
    },
    subtitle: {
      en: 'Product updates, engineering notes, and practical SaaS guides.',
      fr: 'Mises à jour produit, notes d’ingénierie et guides SaaS concrets.',
    },
  },
  cta: {
    title: {
      en: 'Ready To Launch Without Rebuilding Core Infrastructure?',
      fr: 'Prêt à Lancer Sans Refaire Toute l’Infrastructure ?',
    },
    subtitle: {
      en: 'Start with a clear foundation and keep your team focused on product value instead of platform plumbing.',
      fr: 'Démarrez avec une base claire et gardez votre équipe concentrée sur la valeur produit plutôt que la plomberie plateforme.',
    },
  },
};

function normalizeLocalizedValue(rawValue) {
  if (!rawValue || typeof rawValue !== 'object') {
    return { en: '', fr: '' };
  }
  return {
    en: typeof rawValue.en === 'string' ? rawValue.en : '',
    fr: typeof rawValue.fr === 'string' ? rawValue.fr : '',
  };
}

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj || {}, key);
}

function isLegacyLandingText(sectionKey, field, locale, value) {
  if (typeof value !== 'string') return false;
  const legacyValue = LEGACY_LANDING_SECTION_TEXT?.[sectionKey]?.[field]?.[locale];
  if (typeof legacyValue !== 'string' || legacyValue.length === 0) return false;
  return value.trim() === legacyValue.trim();
}

function stripLegacyLandingText(sectionKey, field, localizedValue) {
  return {
    en: isLegacyLandingText(sectionKey, field, 'en', localizedValue?.en) ? '' : localizedValue?.en || '',
    fr: isLegacyLandingText(sectionKey, field, 'fr', localizedValue?.fr) ? '' : localizedValue?.fr || '',
  };
}

function normalizeSection(sectionKey, rawSection, fallbackSection = {}) {
  const fallback = fallbackSection && typeof fallbackSection === 'object' ? fallbackSection : {};
  const raw = rawSection && typeof rawSection === 'object' ? rawSection : {};
  const title = hasOwn(raw, 'title')
    ? normalizeLocalizedValue(raw.title)
    : normalizeLocalizedValue(fallback.title);
  const subtitle = hasOwn(raw, 'subtitle')
    ? normalizeLocalizedValue(raw.subtitle)
    : normalizeLocalizedValue(fallback.subtitle);

  return {
    enabled: hasOwn(raw, 'enabled') ? raw.enabled !== false : fallback.enabled !== false,
    title: stripLegacyLandingText(sectionKey, 'title', title),
    subtitle: stripLegacyLandingText(sectionKey, 'subtitle', subtitle),
  };
}

export function createDefaultLandingPageConfig() {
  const defaultVisibility = {
    hero: true,
    ux: false,
    analytics: false,
    email: false,
    design: false,
    requirements: false,
    features: true,
    proof: false,
    audit: false,
    pricing: true,
    resources: false,
    cta: true,
  };

  const sections = {};
  LANDING_SECTION_KEYS.forEach((key) => {
    sections[key] = normalizeSection(key, { enabled: defaultVisibility[key] !== false });
  });
  return { sections };
}

export function parseLandingPageConfigValue(rawValue) {
  let parsedValue = rawValue;
  if (typeof rawValue === 'string') {
    try {
      parsedValue = JSON.parse(rawValue);
    } catch (_) {
      parsedValue = {};
    }
  }

  const base = createDefaultLandingPageConfig();
  const incomingSections = parsedValue?.sections && typeof parsedValue.sections === 'object'
    ? parsedValue.sections
    : {};

  LANDING_SECTION_KEYS.forEach((key) => {
    base.sections[key] = normalizeSection(key, incomingSections[key], base.sections[key]);
  });

  return base;
}

function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function mergeLandingPageConfigWithDefaultText(configInput, defaultSectionText = {}) {
  const parsedConfig = parseLandingPageConfigValue(configInput);
  const nextSections = {};

  LANDING_SECTION_METADATA.forEach(({ key }) => {
    const section = parsedConfig.sections?.[key] || {};
    const defaults = defaultSectionText?.[key] || {};

    nextSections[key] = {
      ...section,
      title: {
        en: hasText(section.title?.en) ? section.title.en : (defaults.title?.en || ''),
        fr: hasText(section.title?.fr) ? section.title.fr : (defaults.title?.fr || ''),
      },
      subtitle: {
        en: hasText(section.subtitle?.en) ? section.subtitle.en : (defaults.subtitle?.en || ''),
        fr: hasText(section.subtitle?.fr) ? section.subtitle.fr : (defaults.subtitle?.fr || ''),
      },
    };
  });

  return {
    ...parsedConfig,
    sections: nextSections,
  };
}

export function isLandingSectionEnabled(config, key) {
  return config?.sections?.[key]?.enabled !== false;
}

export function getLandingSectionPath(key) {
  const sectionId = SECTION_ID_BY_KEY[key];
  return sectionId ? `/#${sectionId}` : '/';
}

export function getLandingSectionTextOverride(config, key, field, locale) {
  const localeKey = locale === 'fr' ? 'fr' : 'en';
  const value = config?.sections?.[key]?.[field]?.[localeKey];
  if (typeof value !== 'string') return '';
  return value.trim();
}

export const LANDING_SECTION_METADATA = [
  { key: 'hero', id: SECTION_ID_BY_KEY.hero },
  { key: 'ux', id: SECTION_ID_BY_KEY.ux },
  { key: 'analytics', id: SECTION_ID_BY_KEY.analytics },
  { key: 'email', id: SECTION_ID_BY_KEY.email },
  { key: 'design', id: SECTION_ID_BY_KEY.design },
  { key: 'requirements', id: SECTION_ID_BY_KEY.requirements },
  { key: 'features', id: SECTION_ID_BY_KEY.features },
  { key: 'proof', id: SECTION_ID_BY_KEY.proof },
  { key: 'audit', id: SECTION_ID_BY_KEY.audit },
  { key: 'pricing', id: SECTION_ID_BY_KEY.pricing },
  { key: 'resources', id: SECTION_ID_BY_KEY.resources },
  { key: 'cta', id: SECTION_ID_BY_KEY.cta },
];

export const LANDING_NAV_SECTION_ORDER = [
  'features',
  'ux',
  'analytics',
  'email',
  'design',
  'proof',
  'pricing',
  'resources',
  'cta',
];
