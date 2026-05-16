import { useState, useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  alpha,
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { Check } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import MainLayout from '../components/Layout/MainLayout';
import SurfacePanel from '../components/Layout/SurfacePanel';
import { useAuth } from '../contexts/AuthContext';
import { paymentApi, publicApi } from '../utils/api';
import { localizeFeatureCopy, localizeTier } from '../utils/localizedLabels';

let paddleScriptPromise = null;
const TIER_RANK = {
  FREE: 0,
  PRO: 1,
  ENTERPRISE: 2,
};

function normalizeFeatureList(value) {
  if (Array.isArray(value)) {
    return value
      .map((entry) => String(entry || '').trim())
      .filter(Boolean);
  }
  const normalized = String(value || '').trim();
  return normalized ? [normalized] : [];
}

function normalizeFeatureCatalog(features) {
  if (!Array.isArray(features)) return [];
  return features
    .filter((feature) => feature && typeof feature === 'object')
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
        name: String(feature.name || '').trim(),
        description: String(feature.description || '').trim(),
        requiredTier,
        rolloutPercentage,
        trialDurationDays,
      };
    })
    .filter((feature) => feature.key)
    .sort((left, right) => {
      const tierDiff = (TIER_RANK[left.requiredTier] || 0) - (TIER_RANK[right.requiredTier] || 0);
      if (tierDiff !== 0) return tierDiff;
      return left.name.localeCompare(right.name);
    });
}

function formatFeatureLabel(feature, isFr) {
  const localized = localizeFeatureCopy(feature, isFr);
  const baseLabel = String(localized.name || feature.name || feature.key || '').trim();
  if (!baseLabel) return '';

  const metadata = [];
  if (feature.trialDurationDays > 0) {
    metadata.push(isFr ? `Essai ${feature.trialDurationDays} j` : `${feature.trialDurationDays}d trial`);
  }
  if (feature.rolloutPercentage < 100) {
    if (feature.rolloutPercentage <= 0) {
      metadata.push(isFr ? 'Bientot disponible' : 'Coming soon');
    } else {
      metadata.push(isFr ? `Deploiement ${feature.rolloutPercentage}%` : `${feature.rolloutPercentage}% rollout`);
    }
  }

  return metadata.length > 0 ? `${baseLabel} (${metadata.join(', ')})` : baseLabel;
}

function isSafeCheckoutUrl(value) {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value, window.location.origin);
    const hostname = parsed.hostname.toLowerCase();
    const allowlisted = [
      'checkout.stripe.com',
      'js.stripe.com',
      'paddle.com',
      'sandbox-checkout.paddle.com',
    ];

    if (parsed.origin === window.location.origin) return true;
    if (parsed.protocol !== 'https:') return false;
    return allowlisted.some((entry) => hostname === entry || hostname.endsWith(`.${entry}`));
  } catch (_) {
    return false;
  }
}

function loadPaddleScript() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Paddle) return Promise.resolve(true);
  if (paddleScriptPromise) return paddleScriptPromise;

  paddleScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[data-paddle="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Paddle)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdn.paddle.com/paddle/v2/paddle.js';
    script.async = true;
    script.dataset.paddle = 'true';
    script.onload = () => resolve(Boolean(window.Paddle));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return paddleScriptPromise;
}

export default function PricingPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const appName = t('common.appName');
  const { isAuthenticated, user } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const location = useLocation();
  const [interval, setInterval] = useState('monthly');
  const [checkoutLoading, setCheckoutLoading] = useState(null);
  const [paymentProvider, setPaymentProvider] = useState('paddle');
  const [pricingFeatureCatalog, setPricingFeatureCatalog] = useState([]);
  const [hasPricingCatalog, setHasPricingCatalog] = useState(false);
  const upgradePlan = (() => {
    const queryTier = new URLSearchParams(location.search).get('upgrade');
    const normalized = String(queryTier || '').toUpperCase();
    return ['PRO', 'ENTERPRISE'].includes(normalized) ? normalized : '';
  })();

  const currentTier = user?.subscription?.tier || 'FREE';
  const upgradePlanLabel = localizeTier(upgradePlan, isFr);

  const baseUrl = useMemo(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return window.location.origin.replace(/\/+$/, '');
    }
    const configured = String(process.env.APP_URL || 'http://localhost:3000').trim();
    try {
      return new URL(configured).toString().replace(/\/+$/, '');
    } catch (_) {
      return 'http://localhost:3000';
    }
  }, []);
  const canonicalUrl = `${baseUrl}/pricing`;
  const pricingDescription = isFr
    ? 'Tarification minimale et adaptée aux taxes pour les équipes à chaque étape.'
    : 'Minimal, tax-aware pricing for teams at every stage.';

  const pricingSchema = useMemo(() => {
    const offers = [
      {
        '@type': 'Offer',
        name: isFr ? 'Free mensuel' : 'Free Monthly',
        price: '0',
        priceCurrency: 'EUR',
        availability: 'https://schema.org/InStock',
        url: `${baseUrl}/register?plan=FREE`,
      },
      {
        '@type': 'Offer',
        name: isFr ? 'Pro mensuel' : 'Pro Monthly',
        price: '29',
        priceCurrency: 'EUR',
        availability: 'https://schema.org/InStock',
        url: `${baseUrl}/register?plan=PRO`,
      },
      {
        '@type': 'Offer',
        name: isFr ? 'Pro annuel' : 'Pro Yearly',
        price: '290',
        priceCurrency: 'EUR',
        availability: 'https://schema.org/InStock',
        url: `${baseUrl}/register?plan=PRO`,
      },
      {
        '@type': 'Offer',
        name: isFr ? 'Enterprise mensuel' : 'Enterprise Monthly',
        price: '99',
        priceCurrency: 'EUR',
        availability: 'https://schema.org/InStock',
        url: `${baseUrl}/register?plan=ENTERPRISE`,
      },
      {
        '@type': 'Offer',
        name: isFr ? 'Enterprise annuel' : 'Enterprise Yearly',
        price: '990',
        priceCurrency: 'EUR',
        availability: 'https://schema.org/InStock',
        url: `${baseUrl}/register?plan=ENTERPRISE`,
      },
    ];

    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': canonicalUrl,
          url: canonicalUrl,
          name: `${t('nav.pricing')} - ${appName}`,
          description: pricingDescription,
          inLanguage: isFr ? 'fr' : 'en',
        },
        {
          '@type': 'BreadcrumbList',
          '@id': `${canonicalUrl}#breadcrumb`,
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: isFr ? 'Accueil' : 'Home',
              item: `${baseUrl}/`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: t('nav.pricing'),
              item: canonicalUrl,
            },
          ],
        },
        {
          '@type': 'SoftwareApplication',
          '@id': `${baseUrl}/#softwareapplication`,
          name: appName,
          url: `${baseUrl}/`,
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web',
          isAccessibleForFree: true,
          offers,
        },
        {
          '@type': 'OfferCatalog',
          '@id': `${canonicalUrl}#offers`,
          name: `${appName} Pricing`,
          url: canonicalUrl,
          itemListElement: offers,
        },
      ],
    };
  }, [appName, baseUrl, canonicalUrl, isFr, pricingDescription, t]);

  useEffect(() => {
    let mounted = true;
    publicApi.getConfig()
      .then((response) => {
        const config = response.data?.data || {};
        const active = config.payment?.active;
        const rawCatalog = config.pricing?.features;
        if (!mounted) return;
        if (active) setPaymentProvider(active);
        if (Array.isArray(rawCatalog)) {
          setPricingFeatureCatalog(normalizeFeatureCatalog(rawCatalog));
          setHasPricingCatalog(true);
        }
      })
      .catch(() => {
        // Keep default provider when public config is unavailable.
      });

    return () => {
      mounted = false;
    };
  }, []);

  const fallbackPlanFeatures = useMemo(() => ({
    FREE: normalizeFeatureList(t('landing.pricing.free.features', { returnObjects: true })),
    PRO: normalizeFeatureList(t('landing.pricing.pro.features', { returnObjects: true })),
    ENTERPRISE: normalizeFeatureList(t('landing.pricing.enterprise.features', { returnObjects: true })),
  }), [t]);

  const planFeaturesByTier = useMemo(() => {
    if (!hasPricingCatalog) return fallbackPlanFeatures;

    const buildTierFeatures = (tier) => {
      const allowedRank = TIER_RANK[tier] || 0;
      const seen = new Set();

      return pricingFeatureCatalog
        .filter((feature) => (TIER_RANK[feature.requiredTier] || 0) <= allowedRank)
        .filter((feature) => {
          if (seen.has(feature.key)) return false;
          seen.add(feature.key);
          return true;
        })
        .map((feature) => formatFeatureLabel(feature, isFr))
        .filter(Boolean);
    };

    return {
      FREE: buildTierFeatures('FREE'),
      PRO: buildTierFeatures('PRO'),
      ENTERPRISE: buildTierFeatures('ENTERPRISE'),
    };
  }, [fallbackPlanFeatures, hasPricingCatalog, isFr, pricingFeatureCatalog]);

  const handleCheckout = async (tier) => {
    if (!isAuthenticated) {
      window.location.href = `/register?plan=${tier}`;
      return;
    }
    setCheckoutLoading(tier);
    try {
      const response = await paymentApi.createCheckout({ tier, interval });
      const data = response.data.data;
      if (data.provider === 'stripe' && data.url) {
        if (!isSafeCheckoutUrl(data.url)) {
          enqueueSnackbar(isFr ? 'Redirection de paiement non sûre bloquée.' : 'Blocked unsafe checkout redirect.', { variant: 'error' });
          return;
        }
        window.location.assign(data.url);
      } else if (data.provider === 'paddle') {
        const loaded = await loadPaddleScript();
        if (!loaded || !window.Paddle) {
          enqueueSnackbar(isFr ? 'Impossible de charger le checkout Paddle.' : 'Unable to load Paddle checkout.', { variant: 'error' });
          return;
        }

        const paddleEnv = process.env.REACT_APP_PADDLE_ENV || 'sandbox';
        const paddleToken = process.env.REACT_APP_PADDLE_CLIENT_TOKEN || '';
        if (!window.__paddleInitialized) {
          if (paddleEnv === 'sandbox' && window.Paddle.Environment?.set) {
            window.Paddle.Environment.set('sandbox');
          }
          if (paddleToken && window.Paddle.Initialize) {
            window.Paddle.Initialize({ token: paddleToken });
            window.__paddleInitialized = true;
          }
        }

        if (window.Paddle?.Checkout?.open) {
          window.Paddle.Checkout.open({
            items: [{ priceId: data.priceId, quantity: 1 }],
            customer: data.customer,
            customData: data.customData,
            settings: data.settings,
          });
        } else {
          enqueueSnackbar(isFr ? 'Le système de paiement se charge, veuillez réessayer.' : 'Payment system loading, please try again.', { variant: 'info' });
        }
      }
    } catch (err) {
      enqueueSnackbar(err.response?.data?.error?.message || t('errors.generic'), { variant: 'error' });
    } finally {
      setCheckoutLoading(null);
    }
  };

  const plans = [
    {
      tier: 'FREE',
      name: t('landing.pricing.free.name'),
      price: { monthly: 'EUR 0', yearly: 'EUR 0' },
      period: '',
      description: t('landing.pricing.free.description'),
      features: planFeaturesByTier.FREE,
      cta: t('landing.pricing.free.cta'),
      highlighted: false,
    },
    {
      tier: 'PRO',
      name: t('landing.pricing.pro.name'),
      price: { monthly: 'EUR 29', yearly: 'EUR 290' },
      period: interval === 'monthly' ? (isFr ? '/mois' : '/month') : (isFr ? '/an' : '/year'),
      description: t('landing.pricing.pro.description'),
      features: planFeaturesByTier.PRO,
      cta: t('landing.pricing.pro.cta'),
      highlighted: true,
      popular: t('landing.pricing.pro.popular'),
    },
    {
      tier: 'ENTERPRISE',
      name: t('landing.pricing.enterprise.name'),
      price: { monthly: 'EUR 99', yearly: 'EUR 990' },
      period: interval === 'monthly' ? (isFr ? '/mois' : '/month') : (isFr ? '/an' : '/year'),
      description: t('landing.pricing.enterprise.description'),
      features: planFeaturesByTier.ENTERPRISE,
      cta: t('landing.pricing.enterprise.cta'),
      highlighted: false,
    },
  ];

  return (
    <MainLayout navbarVariant="landing">
      <Helmet>
        <title>{t('nav.pricing')} - {t('common.appName')}</title>
        <meta name="description" content={pricingDescription} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={`${t('nav.pricing')} - ${appName}`} />
        <meta property="og:description" content={pricingDescription} />
        <meta property="og:url" content={canonicalUrl} />
        <script type="application/ld+json">
          {JSON.stringify(pricingSchema)}
        </script>
      </Helmet>

      <SurfacePanel
        className="section-reveal"
        sx={(theme) => ({
          p: { xs: 3, md: 4.5 },
          borderRadius: 5,
          mb: 5,
          textAlign: 'center',
          backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.86)} 0%, ${theme.palette.background.paper} 100%)`,
        })}
      >
          <Typography variant="h2" gutterBottom>
            {t('landing.pricing.title')}
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 700, mx: 'auto', mb: 2.6 }}>
            {t('landing.pricing.subtitle')}
          </Typography>
          <Box
            sx={{
              mt: 0.4,
              mb: 2.6,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: 1.2,
            }}
          >
            <Box
              sx={(theme) => ({
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.8,
                px: 1.4,
                py: 0.65,
                borderRadius: '999px',
                border: '1px solid',
                borderColor: alpha(theme.palette.primary.main, 0.34),
                backgroundColor: alpha(theme.palette.primary.main, 0.08),
              })}
            >
              <Typography variant="caption" color="text.secondary" sx={{ letterSpacing: '0.04em' }}>
                {isFr ? 'Fournisseur' : 'Provider'}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700, letterSpacing: '0.02em' }}>
                {String(paymentProvider).toUpperCase()}
              </Typography>
            </Box>

            <ToggleButtonGroup
              value={interval}
              exclusive
              onChange={(_, value) => value && setInterval(value)}
              size="small"
              aria-label={isFr ? 'Intervalle de facturation' : 'Billing interval'}
              sx={(theme) => ({
                p: 0.35,
                borderRadius: 999,
                border: `1px solid ${alpha(theme.palette.text.primary, 0.14)}`,
                backgroundColor: alpha(theme.palette.background.default, 0.48),
                '& .MuiToggleButton-root': {
                  px: { xs: 2, sm: 2.7 },
                  py: 0.6,
                  minWidth: { xs: 116, sm: 132 },
                  border: 0,
                  borderRadius: '999px !important',
                  color: theme.palette.text.secondary,
                  fontWeight: 600,
                  textTransform: 'none',
                },
                '& .MuiToggleButton-root.Mui-selected': {
                  backgroundColor: alpha(theme.palette.primary.main, 0.88),
                  color: theme.palette.primary.contrastText,
                },
                '& .MuiToggleButton-root.Mui-selected:hover': {
                  backgroundColor: theme.palette.primary.main,
                },
              })}
            >
              <ToggleButton value="monthly">{t('landing.pricing.monthly')}</ToggleButton>
              <ToggleButton value="yearly">
                {t('landing.pricing.yearly')}
                <Chip
                  label={t('landing.pricing.savePercent', { percent: 17 })}
                  size="small"
                  sx={(theme) => ({
                    ml: 0.9,
                    height: 20,
                    borderRadius: 999,
                    border: `1px solid ${alpha(theme.palette.common.white, 0.24)}`,
                    backgroundColor: alpha(theme.palette.common.white, 0.14),
                    color: 'inherit',
                    '& .MuiChip-label': {
                      px: 0.95,
                      fontWeight: 700,
                    },
                  })}
                />
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>

          {upgradePlan && (
            <Alert
              severity="info"
              sx={{
                mb: 2.6,
                textAlign: 'left',
                maxWidth: 560,
                mx: 'auto',
                borderRadius: 3,
              }}
            >
              {isFr
                ? <>Continuez votre inscription <strong>{upgradePlanLabel}</strong> en lançant le paiement.</>
                : <>Continue your selected <strong>{upgradePlanLabel}</strong> signup by launching checkout.</>}
              <Box sx={{ mt: 1 }}>
                <Button size="small" variant="contained" onClick={() => handleCheckout(upgradePlan)}>
                  {isFr ? `Continuer vers le checkout ${upgradePlanLabel}` : `Continue to ${upgradePlanLabel} Checkout`}
                </Button>
              </Box>
            </Alert>
          )}

      </SurfacePanel>

      <Grid container spacing={3}>
        {plans.map((plan) => (
          <Grid item xs={12} md={4} key={plan.tier}>
            <Card
              sx={(theme) => ({
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                position: 'relative',
                borderColor: plan.highlighted ? alpha(theme.palette.primary.main, 0.75) : alpha(theme.palette.text.primary, 0.12),
                borderWidth: plan.highlighted ? 1.5 : 1,
                borderStyle: 'solid',
                boxShadow: plan.highlighted
                  ? `0 24px 50px ${alpha(theme.palette.primary.main, 0.24)}`
                  : `0 16px 34px ${alpha(theme.palette.common.black, theme.palette.mode === 'dark' ? 0.26 : 0.08)}`,
                overflow: 'visible',
              })}
            >
              {plan.popular && (
                <Chip
                  label={plan.popular}
                  color="primary"
                  size="small"
                  sx={{ position: 'absolute', top: -12, left: 20 }}
                />
              )}
              <CardContent sx={{ p: 3.3, flex: 1, display: 'flex', flexDirection: 'column' }}>
                <Typography variant="h4" sx={{ mb: 0.8 }}>{plan.name}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {plan.description}
                </Typography>

                <Box sx={{ mt: 3.1 }}>
                  <Typography variant="h3" component="span">
                    {plan.price[interval]}
                  </Typography>
                  {plan.period && (
                    <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 0.7 }}>
                      {plan.period}
                    </Typography>
                  )}
                </Box>

                <Divider sx={{ my: 2.6 }} />

                <Box sx={{ flex: 1, mb: 2.4 }}>
                  {plan.features.length > 0 ? (
                    plan.features.map((feature, idx) => (
                      <Box key={idx} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, mb: 1.15 }}>
                        <Check fontSize="small" color="success" sx={{ mt: '2px' }} />
                        <Typography variant="body2" color="text.secondary">{feature}</Typography>
                      </Box>
                    ))
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      {isFr ? 'Aucune fonctionnalite active configuree.' : 'No active features configured.'}
                    </Typography>
                  )}
                </Box>

                {plan.tier === 'FREE' ? (
                  currentTier === 'FREE' ? (
                    <Button variant="outlined" fullWidth disabled>
                      {isFr ? 'Offre actuelle' : 'Current Plan'}
                    </Button>
                  ) : (
                    <Button
                      component={Link}
                      to={isAuthenticated ? '/dashboard' : '/register'}
                      variant="outlined"
                      fullWidth
                    >
                      {plan.cta}
                    </Button>
                  )
                ) : currentTier === plan.tier ? (
                  <Button variant="contained" fullWidth disabled>
                    {isFr ? 'Offre actuelle' : 'Current Plan'}
                  </Button>
                ) : (
                  <Button
                    variant={plan.highlighted ? 'contained' : 'outlined'}
                    fullWidth
                    onClick={() => handleCheckout(plan.tier)}
                    disabled={checkoutLoading === plan.tier}
                  >
                    {checkoutLoading === plan.tier ? (isFr ? 'Chargement...' : 'Loading...') : plan.cta}
                  </Button>
                )}
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </MainLayout>
  );
}
