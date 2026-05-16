import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  ApiOutlined,
  ArrowForward,
  AutoGraph,
  ExploreOutlined,
  LockOutlined,
  PaidOutlined,
  RocketLaunchOutlined,
  SpeedOutlined,
  TaskAltOutlined,
  TouchAppOutlined,
  TuneOutlined,
  TranslateOutlined,
  VerifiedUserOutlined,
  ViewAgendaOutlined,
} from '@mui/icons-material';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import { useThemeContext } from '../contexts/ThemeContext';
import { blogApi, publicApi } from '../utils/api';
import {
  createDefaultLandingPageConfig,
  getLandingSectionTextOverride,
  isLandingSectionEnabled,
  parseLandingPageConfigValue,
} from '../utils/landingPageConfig';

const isBrowser = typeof window !== 'undefined';

function buildLandingStructuredData(baseUrl, appName, isFr) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${baseUrl}/#organization`,
        name: appName,
        url: `${baseUrl}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${baseUrl}/icons/icon-192.png`,
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${baseUrl}/#website`,
        name: appName,
        url: `${baseUrl}/`,
        inLanguage: isFr ? 'fr' : 'en',
        publisher: {
          '@id': `${baseUrl}/#organization`,
        },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${baseUrl}/blog?search={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${baseUrl}/#softwareapplication`,
        name: appName,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        url: `${baseUrl}/`,
        isAccessibleForFree: true,
        publisher: {
          '@id': `${baseUrl}/#organization`,
        },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'EUR',
          availability: 'https://schema.org/InStock',
          url: `${baseUrl}/register`,
        },
      },
    ],
  };
}

export default function LandingPage() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const isFr = i18n.language?.startsWith('fr');
  const { isDarkMode, themeVariant } = useThemeContext();
  const [latestPosts, setLatestPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [landingPageConfig, setLandingPageConfig] = useState(() => createDefaultLandingPageConfig());
  const appName = t('common.appName');

  const baseUrl = isBrowser
    ? window.location.origin
    : ((typeof process !== 'undefined' && process.env.APP_URL) || 'http://localhost:3000');
  const canonicalUrl = `${baseUrl}/`;

  const features = useMemo(
    () => [
      { key: 'auth', icon: LockOutlined },
      { key: 'payments', icon: PaidOutlined },
      { key: 'i18n', icon: TranslateOutlined },
      { key: 'security', icon: VerifiedUserOutlined },
      { key: 'api', icon: ApiOutlined },
      { key: 'scalable', icon: AutoGraph },
    ],
    []
  );

  const heroHighlights = useMemo(
    () => [
      {
        icon: RocketLaunchOutlined,
        label: isFr ? 'Pour qui' : 'Built for',
        value: isFr ? 'Fondateurs et équipes produit B2B' : 'B2B founders and product teams',
      },
      {
        icon: PaidOutlined,
        label: isFr ? 'Accélération' : 'Faster launch',
        value: isFr ? 'Connexion, paiements et admin déjà en place' : 'Auth, billing, and admin already in place',
      },
      {
        icon: VerifiedUserOutlined,
        label: isFr ? 'Prêt au go-live' : 'Go-live ready',
        value: isFr ? 'API, docs et conformité incluses' : 'API, docs, and compliance included',
      },
    ],
    [isFr]
  );

  const heroPreviewModules = useMemo(
    () => [
      {
        icon: LockOutlined,
        label: isFr ? 'Auth' : 'Auth',
        value: isFr ? 'MFA + rôles' : 'MFA + roles',
      },
      {
        icon: PaidOutlined,
        label: isFr ? 'Paiements' : 'Billing',
        value: isFr ? 'Stripe ou Paddle' : 'Stripe or Paddle',
      },
      {
        icon: ApiOutlined,
        label: isFr ? 'API' : 'API',
        value: isFr ? 'Prête pour les docs' : 'Docs-ready',
      },
      {
        icon: AutoGraph,
        label: isFr ? 'Analytics' : 'Analytics',
        value: isFr ? 'Suivi branché' : 'Tracking wired',
      },
    ],
    [isFr]
  );

  const heroPreviewChips = useMemo(
    () => [
      {
        icon: RocketLaunchOutlined,
        label: isFr ? 'Go-live' : 'Go-live',
        className: 'hero-preview-chip-a',
      },
      {
        icon: TranslateOutlined,
        label: isFr ? 'i18n' : 'i18n',
        className: 'hero-preview-chip-b',
      },
      {
        icon: VerifiedUserOutlined,
        label: isFr ? 'Conforme' : 'Compliant',
        className: 'hero-preview-chip-c',
      },
    ],
    [isFr]
  );

  const principles = useMemo(
    () => [
      {
        icon: TaskAltOutlined,
        title: isFr ? 'Promesse claire' : 'Clear promise',
        description: isFr ? 'Le message et le CTA doivent tenir sur un seul écran.' : 'The message and CTA should land in a single screen.',
      },
      {
        icon: TuneOutlined,
        title: isFr ? 'Mobile d’abord' : 'Mobile first',
        description: isFr ? 'Espacement, lisibilité et gestes tactiles restent fluides.' : 'Spacing, legibility, and tap targets stay comfortable on mobile.',
      },
      {
        icon: SpeedOutlined,
        title: isFr ? 'Rapide par défaut' : 'Fast by default',
        description: isFr ? 'Une expérience rapide garde l’attention au bon moment.' : 'A fast experience keeps attention when intent is highest.',
      },
      {
        icon: RocketLaunchOutlined,
        title: isFr ? 'Base évolutive' : 'Scalable base',
        description: isFr ? 'Vous pouvez ajouter des pages et des offres sans refaire la structure.' : 'You can add pages and offers without reworking the structure.',
      },
    ],
    [isFr]
  );

  const trustSignals = useMemo(
    () => [
      {
        title: isFr ? 'Confiance technique' : 'Technical trust',
        detail: isFr ? 'Connexion, rôles, journaux et garde-fous de conformité sont déjà là.' : 'Auth, roles, logs, and compliance guardrails are already built in.',
      },
      {
        title: isFr ? 'SEO prêt au départ' : 'SEO from day one',
        detail: isFr ? 'Métadonnées, structure et maillage interne sont posés dès le départ.' : 'Metadata, structure, and internal linking are ready from the start.',
      },
      {
        title: isFr ? 'Navigation nette' : 'Clear navigation',
        detail: isFr ? 'Les visiteurs trouvent vite les fonctionnalités, les tarifs et le contact.' : 'Visitors can reach features, pricing, and contact quickly.',
      },
    ],
    [isFr]
  );

  const uxPrinciples = useMemo(
    () => [
      {
        icon: ExploreOutlined,
        stat: isFr ? '1 écran' : '1 screen',
        title: isFr ? 'Captez vite' : 'Capture attention fast',
        description: isFr ? 'La valeur et la prochaine action doivent être immédiates.' : 'Value and next action should be obvious immediately.',
      },
      {
        icon: TouchAppOutlined,
        stat: 'Mobile',
        title: isFr ? 'Conçu pour le pouce' : 'Built for thumbs',
        description: isFr ? 'Les parcours mobiles doivent rester simples, tactiles et lisibles.' : 'Mobile flows should stay simple, touch-friendly, and easy to scan.',
      },
      {
        icon: ViewAgendaOutlined,
        stat: isFr ? '- friction' : '- friction',
        title: isFr ? 'Réduisez l’hésitation' : 'Reduce hesitation',
        description: isFr ? 'Une hiérarchie claire rend le prochain clic évident.' : 'Clear hierarchy makes the next click feel obvious.',
      },
    ],
    [isFr]
  );

  const analyticsPrinciples = useMemo(
    () => [
      {
        icon: AutoGraph,
        stat: 'CVR',
        title: isFr ? 'Suivez le chemin vers l’inscription' : 'Track the signup path',
        description: isFr ? 'Mesurez ce qui transforme l’attention en compte créé.' : 'Measure what turns attention into account creation.',
      },
      {
        icon: SpeedOutlined,
        stat: isFr ? 'Friction' : 'Friction',
        title: isFr ? 'Repérez les pertes vite' : 'Spot drop-off early',
        description: isFr ? 'Vitesse, rebond et abandon montrent où la page freine.' : 'Speed, bounce, and exits show where the page slows buyers down.',
      },
      {
        icon: TuneOutlined,
        stat: 'A/B',
        title: isFr ? 'Testez ce qui compte' : 'Test what matters',
        description: isFr ? 'Titres, CTA et formulaires donnent les gains les plus rapides.' : 'Headlines, CTAs, and forms usually deliver the fastest wins.',
      },
    ],
    [isFr]
  );

  const emailMarketingPrinciples = useMemo(
    () => [
      {
        icon: AutoGraph,
        stat: 'ROI',
        title: isFr ? 'Captez avec intention' : 'Capture with intent',
        description: isFr ? 'Chaque formulaire doit promettre une valeur claire.' : 'Every signup point should offer a clear reason to opt in.',
      },
      {
        icon: TouchAppOutlined,
        stat: 'Mobile',
        title: isFr ? 'Envoyez plus net' : 'Send clearer campaigns',
        description: isFr ? 'Des emails courts, scannables et centrés sur une action.' : 'Keep emails short, scannable, and focused on one action.',
      },
      {
        icon: TuneOutlined,
        stat: 'Flows',
        title: isFr ? 'Automatisez le suivi' : 'Automate follow-up',
        description: isFr ? 'Les bons déclencheurs gardent la relation active sans bruit.' : 'The right triggers keep momentum without adding noise.',
      },
    ],
    [isFr]
  );

  const designPrinciples = useMemo(
    () => [
      {
        icon: TaskAltOutlined,
        stat: isFr ? '1 regard' : 'First look',
        title: isFr ? 'Soyez crédible tout de suite' : 'Look credible instantly',
        description: isFr ? 'Une interface plus calme inspire confiance avant la lecture.' : 'A calmer interface builds trust before visitors read a word.',
      },
      {
        icon: TuneOutlined,
        stat: isFr ? 'Marque' : 'Brand',
        title: isFr ? 'Restez cohérent' : 'Stay consistent',
        description: isFr ? 'Couleurs, typographie et composants doivent parler d’une seule voix.' : 'Color, type, and components should feel like one system.',
      },
      {
        icon: ViewAgendaOutlined,
        stat: isFr ? 'Clarté' : 'Clarity',
        title: isFr ? 'Gardez l’interface légère' : 'Keep the interface quiet',
        description: isFr ? 'Moins de bruit visuel laisse la promesse produit respirer.' : 'Less visual noise gives the product story room to land.',
      },
    ],
    [isFr]
  );

  const testimonials = useMemo(
    () => [
      {
        quote: isFr
          ? 'Nous avons livré auth + facturation + admin en un sprint au lieu de repartir de zéro.'
          : 'We shipped auth, billing, and admin in a single sprint instead of rebuilding from scratch.',
        role: isFr ? 'Équipe produit SaaS B2B' : 'B2B SaaS product team',
      },
      {
        quote: isFr
          ? 'Les parcours mobile sont fluides: nos démos fonctionnent aussi bien sur téléphone que sur desktop.'
          : 'Mobile flows feel intentional: our demos now work as well on phone as on desktop.',
        role: isFr ? 'Responsable croissance' : 'Growth lead',
      },
      {
        quote: isFr
          ? 'La structure SEO et accessibilité nous a permis de publier vite sans retoucher toute la base.'
          : 'Built-in SEO and accessibility structure let us publish fast without reworking the foundation.',
        role: isFr ? 'Équipe contenu et marketing' : 'Content and marketing team',
      },
    ],
    [isFr]
  );

  const structuredData = useMemo(
    () => buildLandingStructuredData(baseUrl, appName, isFr),
    [appName, baseUrl, isFr]
  );

  const heroSubtitle = t('landing.hero.subtitle');

  const getSectionText = (sectionKey, field, fallbackText) => (
    getLandingSectionTextOverride(landingPageConfig, sectionKey, field, isFr ? 'fr' : 'en')
    || fallbackText
  );

  const sectionVisible = (sectionKey) => isLandingSectionEnabled(landingPageConfig, sectionKey);
  const heroTitle = getSectionText('hero', 'title', t('landing.hero.title'));
  const heroSubtitleText = getSectionText('hero', 'subtitle', heroSubtitle);

  useEffect(() => {
    let mounted = true;

    const loadLandingConfig = async () => {
      try {
        const response = await publicApi.getConfig();
        if (!mounted) return;
        setLandingPageConfig(parseLandingPageConfigValue(response.data?.data?.landingPage));
      } catch (_) {
        // Keep defaults when runtime config is unavailable.
      }
    };

    loadLandingConfig();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timeoutId;
    let idleId;

    const loadPosts = async () => {
      try {
        const response = await blogApi.listPosts({ page: 1, limit: 3 });
        if (!cancelled) {
          setLatestPosts(response.data.data || []);
        }
      } catch (_) {
        if (!cancelled) {
          setLatestPosts([]);
        }
      } finally {
        if (!cancelled) {
          setPostsLoading(false);
        }
      }
    };

    if (isBrowser && 'requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(() => loadPosts(), { timeout: 1400 });
    } else {
      timeoutId = window.setTimeout(() => loadPosts(), 240);
    }

    return () => {
      cancelled = true;
      if (isBrowser && typeof idleId !== 'undefined' && 'cancelIdleCallback' in window) {
        window.cancelIdleCallback(idleId);
      }
      if (typeof timeoutId !== 'undefined') {
        window.clearTimeout(timeoutId);
      }
    };
  }, []);

  useEffect(() => {
    if (!isBrowser || location.pathname !== '/') return;
    if (!location.hash) return;

    const targetId = decodeURIComponent(location.hash.slice(1));
    if (!targetId) return;

    const scrollToTarget = () => {
      const target = document.getElementById(targetId);
      if (!target) return;
      const stickyOffset = 104;
      const targetTop = target.getBoundingClientRect().top + window.scrollY - stickyOffset;
      window.scrollTo({
        top: Math.max(0, targetTop),
        behavior: 'smooth',
      });
    };

    // Run after layout settles (including async-config based conditional sections).
    const rafId = window.requestAnimationFrame(scrollToTarget);
    return () => window.cancelAnimationFrame(rafId);
  }, [location.hash, location.pathname, landingPageConfig]);

  return (
    <div className={`${isDarkMode ? 'marketing-shell dark' : 'marketing-shell'} theme-variant-${themeVariant.toLowerCase()}`}>
      <Helmet>
        <title>{appName} - {heroTitle}</title>
        <meta name="description" content={heroSubtitleText} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={`${appName} - ${heroTitle}`} />
        <meta property="og:description" content={heroSubtitleText} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:site_name" content={appName} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={`${appName} - ${heroTitle}`} />
        <meta name="twitter:description" content={heroSubtitleText} />
        <script type="application/ld+json">{JSON.stringify(structuredData)}</script>
      </Helmet>

      <Navbar variant="landing" />

      <main id="main-content" className="relative" role="main">
        {sectionVisible('hero') && (
        <section id="home" className="marketing-section-anchor px-4 pt-6 pb-14 sm:px-6 md:px-8 md:pt-10 md:pb-20">
          <div className="mx-auto max-w-6xl">
            <div className="premium-panel hero-panel section-reveal relative overflow-hidden px-6 py-10 sm:px-10 md:py-16">
              <div className="hero-motion-layer" aria-hidden="true">
                <span className="hero-orb hero-orb-a" />
                <span className="hero-orb hero-orb-b" />
                <span className="hero-orb hero-orb-c" />
              </div>
              <div className="hero-grid-overlay" aria-hidden="true" />
              <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[var(--shell-accent)] opacity-20 blur-3xl" />
              <div className="absolute -left-10 -bottom-24 h-60 w-60 rounded-full bg-[var(--shell-accent)] opacity-15 blur-3xl" />

              <div className="relative text-center">
                <div className="hero-badge inline-flex items-center gap-2 rounded-full border border-[var(--shell-border)] bg-[var(--shell-surface)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--shell-muted)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--shell-accent)]" />
                  {isFr ? 'Starter SaaS prêt pour la prod' : 'Production-ready SaaS starter'}
                </div>

                <h1 className="hero-title mx-auto mt-5 max-w-4xl text-balance font-['Sora'] text-[2rem] font-semibold leading-[1.08] tracking-[-0.03em] text-[var(--shell-text)] sm:text-5xl md:text-6xl">
                  <span className="hero-title-gradient">{heroTitle}</span>
                </h1>
                <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--shell-muted)] sm:text-lg md:text-[1.1rem]">
                  {heroSubtitleText}
                </p>

                <div className="mt-8 flex justify-center">
                  <Link
                    to="/register"
                    className="inline-flex min-h-[56px] w-full max-w-sm items-center justify-center gap-2 rounded-full bg-[var(--shell-accent)] px-8 py-4 text-base font-semibold text-white shadow-[0_20px_44px_rgba(47,91,255,0.34)] ring-1 ring-white/10 transition duration-200 hover:-translate-y-0.5 hover:opacity-95 no-underline sm:min-w-[280px] sm:w-auto"
                  >
                    {t('landing.hero.cta')}
                    <ArrowForward sx={{ fontSize: 17 }} />
                  </Link>
                </div>

                <div className="hero-preview-stage section-reveal mx-auto mt-10 max-w-5xl text-left" style={{ animationDelay: '120ms' }}>
                  <div className="hero-preview-window">
                    <div className="hero-preview-toolbar">
                      <div className="hero-preview-dots" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </div>
                      <div className="hero-preview-brand">
                        <img src="/icons/icon.svg" alt="" className="hero-preview-logo" aria-hidden="true" />
                        <div>
                          <p className="hero-preview-brand-label">{isFr ? 'Canvas de lancement' : 'Launch canvas'}</p>
                          <p className="hero-preview-brand-name">{appName}</p>
                        </div>
                      </div>
                      <span className="hero-preview-status">
                        {isFr ? 'Prêt à personnaliser' : 'Ready to customize'}
                      </span>
                    </div>

                    <div className="hero-preview-layout">
                      <div className="hero-preview-story">
                        <p className="hero-preview-kicker">{isFr ? 'Premier parcours client' : 'First customer journey'}</p>
                        <h3 className="hero-preview-title">
                          {isFr ? 'Une base visuelle plus vivante pour vendre plus vite.' : 'A livelier visual base to sell faster.'}
                        </h3>
                        <p className="hero-preview-copy">
                          {isFr ? 'Message, CTA, preuve et fondation produit déjà alignés.' : 'Message, CTA, proof, and product foundation already aligned.'}
                        </p>

                        <div className="hero-preview-bars" aria-hidden="true">
                          <span className="hero-preview-bar hero-preview-bar-primary" />
                          <span className="hero-preview-bar hero-preview-bar-secondary" />
                          <span className="hero-preview-bar hero-preview-bar-tertiary" />
                        </div>

                        <div className="hero-preview-tags">
                          <span>{isFr ? 'Message clair' : 'Clear message'}</span>
                          <span>{isFr ? 'CTA visible' : 'Visible CTA'}</span>
                          <span>{isFr ? 'Preuve prête' : 'Proof ready'}</span>
                        </div>
                      </div>

                      <div className="hero-preview-module-grid">
                        {heroPreviewModules.map((item, index) => {
                          const Icon = item.icon;
                          return (
                            <article
                              key={item.label}
                              className="hero-preview-module"
                              style={{ animationDelay: `${index * 120}ms` }}
                            >
                              <div className="hero-preview-module-icon">
                                <Icon sx={{ fontSize: 18 }} />
                              </div>
                              <div>
                                <p className="hero-preview-module-label">{item.label}</p>
                                <p className="hero-preview-module-value">{item.value}</p>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>

                    {heroPreviewChips.map((chip, index) => {
                      const Icon = chip.icon;
                      return (
                        <div
                          key={chip.label}
                          className={`hero-preview-chip ${chip.className}`}
                          style={{ animationDelay: `${index * -1.4}s` }}
                        >
                          <Icon sx={{ fontSize: 16 }} />
                          <span>{chip.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mx-auto mt-8 grid max-w-3xl gap-3 text-left sm:grid-cols-3">
                  {heroHighlights.map((item) => (
                    <div key={item.label} className="rounded-2xl border border-[var(--shell-border)] bg-[var(--shell-surface)] px-4 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--shell-muted)]">{item.label}</p>
                        <span className="hero-highlight-icon">
                          <item.icon sx={{ fontSize: 16 }} />
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[var(--shell-text)]">{item.value}</p>
                    </div>
                  ))}
                </div>

              </div>
            </div>
          </div>
        </section>
        )}

        {sectionVisible('ux') && (
        <section id="ux" aria-labelledby="ux-title" className="marketing-section-anchor defer-render px-4 pb-10 sm:px-6 md:px-8 md:pb-12">
          <div className="mx-auto max-w-6xl">
            <div className="mb-8 text-center md:mb-9">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--shell-muted)]">
                {isFr ? 'Expérience Utilisateur' : 'User Experience'}
              </p>
              <h2 id="ux-title" className="mx-auto mt-3 max-w-3xl font-['Sora'] text-3xl font-semibold tracking-[-0.02em] text-[var(--shell-text)] md:text-4xl">
                {getSectionText('ux', 'title', isFr ? 'Rendez chaque action évidente' : 'Make every click feel obvious')}
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-base text-[var(--shell-muted)]">
                {getSectionText('ux', 'subtitle', isFr
                  ? 'Des parcours clairs, une hiérarchie nette et des écrans mobile-first qui réduisent l’hésitation.'
                  : 'Clear flows, sharp hierarchy, and mobile-first screens that reduce hesitation.')}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {uxPrinciples.map((item, index) => {
                const Icon = item.icon;
                return (
                  <article key={item.title} className="premium-panel section-reveal p-5" style={{ animationDelay: `${index * 65}ms` }}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--shell-border)] bg-[var(--shell-surface)] text-[var(--shell-accent)]">
                        <Icon sx={{ fontSize: 20 }} />
                      </div>
                      <span className="rounded-full bg-[var(--shell-accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--shell-accent)]">
                        {item.stat}
                      </span>
                    </div>
                    <h3 className="mt-4 font-['Sora'] text-lg font-semibold text-[var(--shell-text)]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--shell-muted)]">
                      {item.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
        )}

        {sectionVisible('analytics') && (
        <section id="analytics" aria-labelledby="analytics-title" className="marketing-section-anchor defer-render px-4 pb-10 sm:px-6 md:px-8 md:pb-12">
          <div className="mx-auto max-w-6xl">
            <div className="mb-8 text-center md:mb-9">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--shell-muted)]">
                {isFr ? 'Analytics et Data Tracking' : 'Analytics and Data Tracking'}
              </p>
              <h2 id="analytics-title" className="mx-auto mt-3 max-w-3xl font-['Sora'] text-3xl font-semibold tracking-[-0.02em] text-[var(--shell-text)] md:text-4xl">
                {getSectionText('analytics', 'title', isFr ? 'Voyez ce qui génère des inscriptions' : 'See what drives signups')}
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-base text-[var(--shell-muted)]">
                {getSectionText('analytics', 'subtitle', isFr
                  ? 'Suivez les chiffres qui font bouger activation, conversion et rétention.'
                  : 'Track the numbers that move activation, conversion, and retention.')}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {analyticsPrinciples.map((item, index) => {
                const Icon = item.icon;
                return (
                  <article key={item.title} className="premium-panel section-reveal p-5" style={{ animationDelay: `${index * 65}ms` }}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--shell-border)] bg-[var(--shell-surface)] text-[var(--shell-accent)]">
                        <Icon sx={{ fontSize: 20 }} />
                      </div>
                      <span className="rounded-full bg-[var(--shell-accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--shell-accent)]">
                        {item.stat}
                      </span>
                    </div>
                    <h3 className="mt-4 font-['Sora'] text-lg font-semibold text-[var(--shell-text)]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--shell-muted)]">
                      {item.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
        )}

        {sectionVisible('email') && (
        <section id="email-marketing" aria-labelledby="email-marketing-title" className="marketing-section-anchor defer-render px-4 pb-10 sm:px-6 md:px-8 md:pb-12">
          <div className="mx-auto max-w-6xl">
            <div className="mb-8 text-center md:mb-9">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--shell-muted)]">
                {isFr ? 'Email Marketing' : 'Email Marketing'}
              </p>
              <h2 id="email-marketing-title" className="mx-auto mt-3 max-w-3xl font-['Sora'] text-3xl font-semibold tracking-[-0.02em] text-[var(--shell-text)] md:text-4xl">
                {getSectionText('email', 'title', isFr ? 'Transformez les inscriptions en élan' : 'Turn signups into momentum')}
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-base text-[var(--shell-muted)]">
                {getSectionText('email', 'subtitle', isFr
                  ? 'Captez des leads, envoyez des campagnes plus nettes et automatisez le suivi.'
                  : 'Capture leads, send sharper campaigns, and automate follow-up.')}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {emailMarketingPrinciples.map((item, index) => {
                const Icon = item.icon;
                return (
                  <article key={item.title} className="premium-panel section-reveal p-5" style={{ animationDelay: `${index * 65}ms` }}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--shell-border)] bg-[var(--shell-surface)] text-[var(--shell-accent)]">
                        <Icon sx={{ fontSize: 20 }} />
                      </div>
                      <span className="rounded-full bg-[var(--shell-accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--shell-accent)]">
                        {item.stat}
                      </span>
                    </div>
                    <h3 className="mt-4 font-['Sora'] text-lg font-semibold text-[var(--shell-text)]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--shell-muted)]">
                      {item.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
        )}

        {sectionVisible('design') && (
        <section id="design" aria-labelledby="design-title" className="marketing-section-anchor defer-render px-4 pb-10 sm:px-6 md:px-8 md:pb-12">
          <div className="mx-auto max-w-6xl">
            <div className="mb-8 text-center md:mb-9">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--shell-muted)]">
                {isFr ? 'Principes de design moderne' : 'Modern Design Principles'}
              </p>
              <h2 id="design-title" className="mx-auto mt-3 max-w-3xl font-['Sora'] text-3xl font-semibold tracking-[-0.02em] text-[var(--shell-text)] md:text-4xl">
                {getSectionText('design', 'title', isFr ? 'Soyez crédible dès le premier regard' : 'Look credible from first glance')}
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-base text-[var(--shell-muted)]">
                {getSectionText('design', 'subtitle', isFr
                  ? 'Un système de marque plus net crée la confiance avant même la démo.'
                  : 'A cleaner brand system builds trust before the demo starts.')}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {designPrinciples.map((item, index) => {
                const Icon = item.icon;
                return (
                  <article key={item.title} className="premium-panel section-reveal p-5" style={{ animationDelay: `${index * 65}ms` }}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--shell-border)] bg-[var(--shell-surface)] text-[var(--shell-accent)]">
                        <Icon sx={{ fontSize: 20 }} />
                      </div>
                      <span className="rounded-full bg-[var(--shell-accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--shell-accent)]">
                        {item.stat}
                      </span>
                    </div>
                    <h3 className="mt-4 font-['Sora'] text-lg font-semibold text-[var(--shell-text)]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--shell-muted)]">
                      {item.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
        )}

        {sectionVisible('requirements') && (
        <section id="requirements" aria-labelledby="requirements-title" className="marketing-section-anchor defer-render px-4 pb-12 sm:px-6 md:px-8 md:pb-14">
          <div className="mx-auto max-w-6xl">
            <div className="mb-8 text-center md:mb-10">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--shell-muted)]">
                {isFr ? 'Standards 2026' : '2026 Standards'}
              </p>
              <h2
                id="requirements-title"
                className="mx-auto mt-3 max-w-3xl font-['Sora'] text-3xl font-semibold tracking-[-0.02em] text-[var(--shell-text)] md:text-4xl"
              >
                {getSectionText('requirements', 'title', isFr ? 'Pensé pour le mobile, la vitesse et la confiance' : 'Built for mobile, speed, and trust')}
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-base text-[var(--shell-muted)]">
                {getSectionText('requirements', 'subtitle', isFr ? 'Performance, accessibilité, SEO et clarté sont traités dès le départ.' : 'Performance, accessibility, SEO, and clarity are handled upfront.')}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {principles.map((item, index) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.title}
                    className="premium-panel section-reveal flex gap-3 p-5"
                    style={{ animationDelay: `${index * 70}ms` }}
                  >
                    <div className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-xl border border-[var(--shell-border)] bg-[var(--shell-surface)] text-[var(--shell-accent)]">
                      <Icon sx={{ fontSize: 20 }} />
                    </div>
                    <div>
                      <h3 className="font-['Sora'] text-base font-semibold text-[var(--shell-text)]">{item.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--shell-muted)]">{item.description}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
        )}

        {sectionVisible('features') && (
        <section id="features" aria-labelledby="features-title" className="marketing-section-anchor defer-render px-4 py-16 sm:px-6 md:px-8 md:py-20">
          <div className="mx-auto max-w-6xl">
            <div className="mb-10 text-center">
              <h2 id="features-title" className="font-['Sora'] text-3xl font-semibold tracking-[-0.02em] text-[var(--shell-text)] md:text-4xl">
                {getSectionText('features', 'title', t('landing.features.title'))}
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-base text-[var(--shell-muted)]">
                {getSectionText('features', 'subtitle', t('landing.features.subtitle'))}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {features.map((feature, index) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.key}
                    className="premium-panel section-reveal p-6"
                    style={{ animationDelay: `${index * 60}ms` }}
                  >
                    <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--shell-border)] bg-[var(--shell-surface)] text-[var(--shell-accent)]">
                      <Icon sx={{ fontSize: 20 }} />
                    </div>
                    <h3 className="font-['Sora'] text-lg font-semibold text-[var(--shell-text)]">
                      {t(`landing.features.${feature.key}.title`)}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--shell-muted)]">
                      {t(`landing.features.${feature.key}.description`)}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
        )}

        {sectionVisible('proof') && (
        <section id="proof" aria-labelledby="proof-title" className="marketing-section-anchor defer-render px-4 py-14 sm:px-6 md:px-8 md:py-16">
          <div className="mx-auto max-w-6xl">
            <div className="mb-8 text-center md:mb-10">
              <h2 id="proof-title" className="font-['Sora'] text-3xl font-semibold tracking-[-0.02em] text-[var(--shell-text)] md:text-4xl">
                {getSectionText('proof', 'title', isFr ? 'Montrez des preuves, pas des promesses' : 'Show proof, not promises')}
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-base text-[var(--shell-muted)]">
                {getSectionText('proof', 'subtitle', isFr ? 'Utilisez des résultats clients, des marqueurs de confiance et une suite claire.' : 'Use customer wins, trust markers, and a clear next step.')}
              </p>
              <p className="mx-auto mt-2 max-w-2xl text-xs font-semibold uppercase tracking-[0.14em] text-[var(--shell-muted)]">
                {isFr ? 'Remplacez-les par de vrais témoignages clients.' : 'Replace these samples with real customer quotes.'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {trustSignals.map((signal) => (
                <article key={signal.title} className="premium-panel p-6">
                  <h3 className="font-['Sora'] text-lg font-semibold text-[var(--shell-text)]">
                    {signal.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--shell-muted)]">
                    {signal.detail}
                  </p>
                </article>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              {testimonials.map((item, idx) => (
                <article key={idx} className="premium-panel p-6">
                  <p className="text-sm leading-relaxed text-[var(--shell-muted)]">&ldquo;{item.quote}&rdquo;</p>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--shell-muted)]">{item.role}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        )}

        {sectionVisible('audit') && (
        <section id="homepage-audit" className="marketing-section-anchor defer-render px-4 pb-8 sm:px-6 md:px-8 md:pb-12">
          <div className="mx-auto max-w-6xl">
            <div className="premium-panel section-reveal px-6 py-8 text-center sm:px-10">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--shell-muted)]">
                {isFr ? 'Audit de homepage' : 'Homepage Audit'}
              </p>
              <h2 className="mx-auto mt-3 max-w-2xl font-['Sora'] text-2xl font-semibold tracking-[-0.02em] text-[var(--shell-text)] md:text-3xl">
                {getSectionText('audit', 'title', isFr ? 'Votre homepage doit convaincre en quelques secondes' : 'Your homepage should sell in seconds')}
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[var(--shell-muted)] sm:text-base">
                {getSectionText('audit', 'subtitle', isFr ? 'Recevez un audit ciblé avec les corrections les plus rapides pour la clarté et la conversion.' : 'Get a focused audit with the fastest fixes for clarity and conversion.')}
              </p>
              <Link
                to="/contact"
                className="mt-6 inline-flex min-h-[48px] items-center justify-center rounded-full border border-[var(--shell-border)] bg-[var(--shell-surface)] px-6 py-2.5 text-sm font-semibold text-[var(--shell-text)] transition duration-200 hover:border-[var(--shell-accent)] hover:text-[var(--shell-accent)] no-underline"
              >
                {isFr ? 'En savoir plus' : 'Learn more'}
              </Link>
            </div>
          </div>
        </section>
        )}

        {sectionVisible('pricing') && (
        <section id="pricing" aria-labelledby="pricing-title" className="marketing-section-anchor defer-render px-4 py-16 sm:px-6 md:px-8 md:py-20">
          <div className="mx-auto max-w-6xl">
            <div className="mb-9 flex flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-left">
              <div>
                <h2 id="pricing-title" className="font-['Sora'] text-3xl font-semibold tracking-[-0.02em] text-[var(--shell-text)] md:text-4xl">
                  {getSectionText('pricing', 'title', t('landing.pricing.title'))}
                </h2>
                <p className="mt-2 text-sm text-[var(--shell-muted)]">
                  {getSectionText('pricing', 'subtitle', t('landing.pricing.subtitle'))}
                </p>
              </div>
              <Link
                to="/pricing"
                className="inline-flex items-center justify-center rounded-full border border-[var(--shell-border)] px-5 py-2.5 text-sm font-semibold text-[var(--shell-text)] transition duration-200 hover:border-[var(--shell-accent)] hover:text-[var(--shell-accent)] no-underline"
              >
                {isFr ? 'Voir la tarification détaillée' : 'View detailed pricing'}
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {[
                { key: 'free', highlighted: false },
                { key: 'pro', highlighted: true },
                { key: 'enterprise', highlighted: false },
              ].map((plan) => (
                <article
                  key={plan.key}
                  className={`premium-panel flex h-full flex-col p-6 ${plan.highlighted ? 'ring-1 ring-[var(--shell-accent)]' : ''}`}
                >
                  <h3 className="font-['Sora'] text-xl font-semibold text-[var(--shell-text)]">
                    {t(`landing.pricing.${plan.key}.name`)}
                  </h3>
                  {plan.highlighted && (
                    <span className="mt-3 mb-3 inline-flex w-fit rounded-full bg-[var(--shell-accent)] px-2.5 py-1 text-[11px] font-semibold tracking-[0.14em] text-white">
                      {t('landing.pricing.pro.popular')}
                    </span>
                  )}
                  <p className="mt-2 text-sm text-[var(--shell-muted)]">
                    {t(`landing.pricing.${plan.key}.description`)}
                  </p>
                  <p className="mt-6 text-3xl font-bold text-[var(--shell-text)]">
                    {plan.key === 'pro'
                      ? t('landing.pricing.pro.priceMonthly')
                      : plan.key === 'enterprise'
                        ? t('landing.pricing.enterprise.priceMonthly')
                        : t('landing.pricing.free.price')}
                  </p>
                  <ul className="mt-5 space-y-2 text-sm text-[var(--shell-muted)]">
                    {t(`landing.pricing.${plan.key}.features`, { returnObjects: true }).slice(0, 4).map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-[7px] h-1.5 w-1.5 rounded-full bg-[var(--shell-accent)]" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>
        )}

        {sectionVisible('resources') && (
        <section id="resources" aria-labelledby="resources-title" className="marketing-section-anchor defer-render px-4 py-16 sm:px-6 md:px-8 md:py-20">
          <div className="mx-auto max-w-6xl">
            <div className="mb-8 flex flex-col items-center justify-between gap-4 sm:flex-row">
              <div>
                <h2 id="resources-title" className="font-['Sora'] text-3xl font-semibold tracking-[-0.02em] text-[var(--shell-text)] md:text-4xl">
                  {getSectionText('resources', 'title', isFr ? 'Des insights pour les équipes SaaS' : 'Insights for SaaS teams')}
                </h2>
                <p className="mt-2 text-sm text-[var(--shell-muted)]">
                  {getSectionText('resources', 'subtitle', isFr ? 'Des formats courts sur le produit, la croissance et l’exécution.' : 'Short reads on product, growth, and delivery.')}
                </p>
              </div>
              <Link
                to="/blog"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--shell-border)] px-5 py-2.5 text-sm font-semibold text-[var(--shell-text)] transition duration-200 hover:border-[var(--shell-accent)] hover:text-[var(--shell-accent)] no-underline"
              >
                {t('blog.readMore')} <ArrowForward sx={{ fontSize: 16 }} />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {postsLoading ? (
                [1, 2, 3].map((idx) => (
                  <div key={idx} className="premium-panel h-44 animate-pulse p-6">
                    <div className="mb-3 h-5 rounded bg-[var(--shell-border)]" />
                    <div className="mb-2 h-4 rounded bg-[var(--shell-border)]" />
                    <div className="h-4 w-4/5 rounded bg-[var(--shell-border)]" />
                  </div>
                ))
              ) : latestPosts.length > 0 ? (
                latestPosts.map((post) => (
                  <Link key={post.id} to={`/blog/${post.slug}`} className="premium-panel group block p-6 no-underline">
                    <h3 className="font-['Sora'] text-lg font-semibold text-[var(--shell-text)] transition-colors group-hover:text-[var(--shell-accent)]">
                      {post.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--shell-muted)]">
                      {post.excerpt || (isFr ? 'Lisez l’article complet pour plus de détails.' : 'Read the full article for details.')}
                    </p>
                    <span className="mt-4 inline-flex text-sm font-semibold text-[var(--shell-accent)]">
                      {t('blog.readMore')}
                    </span>
                  </Link>
                ))
              ) : (
                <div className="premium-panel md:col-span-3 p-8 text-center">
                  <p className="text-sm text-[var(--shell-muted)]">{t('blog.noPosts')}</p>
                </div>
              )}
            </div>
          </div>
        </section>
        )}

        {sectionVisible('cta') && (
        <section id="contact" aria-labelledby="final-cta-title" className="marketing-section-anchor defer-render px-4 pb-16 sm:px-6 md:px-8 md:pb-24">
          <div className="mx-auto max-w-4xl premium-panel section-reveal p-8 text-center sm:p-10">
            <h2 id="final-cta-title" className="font-['Sora'] text-3xl font-semibold tracking-[-0.02em] text-[var(--shell-text)] md:text-4xl">
              {getSectionText('cta', 'title', t('landing.cta.title'))}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-[var(--shell-muted)]">
              {getSectionText('cta', 'subtitle', t('landing.cta.subtitle'))}
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/register"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[var(--shell-accent)] px-6 py-3 text-sm font-semibold text-white no-underline sm:w-auto"
              >
                {t('landing.cta.button')}
                <ArrowForward sx={{ fontSize: 17 }} />
              </Link>
              <Link
                to="/contact"
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full border border-[var(--shell-border)] bg-[var(--shell-surface)] px-6 py-3 text-sm font-semibold text-[var(--shell-text)] transition duration-200 hover:border-[var(--shell-accent)] hover:text-[var(--shell-accent)] no-underline sm:w-auto"
              >
                {isFr ? 'Réserver un audit homepage' : 'Book a homepage audit'}
              </Link>
            </div>
          </div>
        </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
