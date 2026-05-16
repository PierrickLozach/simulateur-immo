import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  Button,
  Alert,
  Stack,
  Avatar,
  alpha,
  CircularProgress,
} from '@mui/material';
import {
  RocketLaunch,
  FeedbackOutlined,
  AdminPanelSettings,
  SettingsSuggest,
  CheckCircleOutline,
  TipsAndUpdates,
} from '@mui/icons-material';
import MainLayout from '../components/Layout/MainLayout';
import { useAuth } from '../contexts/AuthContext';
import GuidedTour from '../components/onboarding/GuidedTour';
import { publicApi } from '../utils/api';

const isBrowser = typeof window !== 'undefined';
// Tour content always follows this order to keep UX predictable.
const ONBOARDING_TOUR_STEP_ORDER = ['welcome', 'profile', 'preferences', 'tour'];
// Fallback definitions are used when admin-configured onboarding settings
// are missing or partially configured.
const ONBOARDING_TOUR_STEP_DEFINITIONS = {
  welcome: {
    titleKey: 'onboardingTour.steps.welcome.title',
    contentKey: 'onboardingTour.steps.welcome.content',
    defaultTarget: '[data-tour="dashboard-welcome"]',
    defaultPlacement: 'bottom',
  },
  profile: {
    titleKey: 'onboardingTour.steps.quickActions.title',
    contentKey: 'onboardingTour.steps.quickActions.content',
    defaultTarget: '[data-tour="dashboard-quick-actions"]',
    defaultPlacement: 'bottom',
  },
  preferences: {
    titleKey: 'onboardingTour.steps.theme.title',
    contentKey: 'onboardingTour.steps.theme.content',
    defaultTarget: '[data-tour="nav-theme-toggle"]',
    defaultPlacement: 'bottom',
  },
  tour: {
    titleKey: 'onboardingTour.steps.features.title',
    contentKey: 'onboardingTour.steps.features.content',
    defaultTarget: '[data-tour="dashboard-features-grid"]',
    defaultPlacement: 'top',
  },
};
const ONBOARDING_TOUR_TARGET_PLACEMENT = {
  '[data-tour="dashboard-welcome"]': 'bottom',
  '[data-tour="dashboard-quick-actions"]': 'bottom',
  '[data-tour="dashboard-features-grid"]': 'top',
  '[data-tour="nav-theme-toggle"]': 'bottom',
  '[data-tour="nav-profile-menu"]': 'bottom',
  '[data-tour="nav-brand"]': 'bottom',
};
const ALLOWED_ONBOARDING_TOUR_TARGETS = new Set(Object.keys(ONBOARDING_TOUR_TARGET_PLACEMENT));

export default function DashboardPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { user, isAdmin, isOfflineSnapshot, isAuthenticated, loading: authLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [isTourOpen, setIsTourOpen] = useState(false);
  const [configuredOnboardingSteps, setConfiguredOnboardingSteps] = useState({});

  // Per-user localStorage key so each user controls their own "tour seen" state.
  const tourStorageKey = user ? `dashboardTourSeen:${user.id || user.email}` : null;
  const displayName = user?.firstName || user?.email || (isFr ? 'utilisateur' : 'user');

  const nextSteps = useMemo(() => ([
    {
      key: 'profile',
      title: isFr ? 'Personnaliser votre espace' : 'Personalize your workspace',
      description: isFr
        ? 'Mettez à jour votre profil, langue et thème pour adapter votre expérience.'
        : 'Update your profile, language, and theme to match how you work.',
      cta: isFr ? 'Ouvrir le profil' : 'Open profile',
      to: '/profile',
      icon: <SettingsSuggest />,
    },
    {
      key: 'feedback',
      title: isFr ? 'Partager votre besoin' : 'Share your feedback',
      description: isFr
        ? 'Envoyez un commentaire produit pour orienter les prochaines améliorations.'
        : 'Send product feedback to shape upcoming improvements.',
      cta: isFr ? 'Envoyer un feedback' : 'Send feedback',
      to: '/feedback',
      icon: <FeedbackOutlined />,
    },
    {
      key: 'feature',
      title: isFr ? 'Explorer les nouveautés' : 'Explore new capabilities',
      description: isFr
        ? 'Découvrez la zone dédiée à votre prochaine fonctionnalité produit.'
        : 'Open the dedicated area for your next product capability.',
      cta: isFr ? 'Voir New Feature' : 'Open New Feature',
      to: '/new-feature',
      icon: <RocketLaunch />,
    },
  ]), [isFr]);

  useEffect(() => {
    let mounted = true;

    const fetchOnboardingConfig = async () => {
      try {
        const response = await publicApi.getConfig();
        const configured = response?.data?.data?.onboarding?.steps;
        if (!Array.isArray(configured)) return;

        const byKey = Object.fromEntries(
          configured
            .filter((step) => step?.key)
            .map((step) => [step.key, step])
        );
        if (mounted) {
          setConfiguredOnboardingSteps(byKey);
        }
      } catch (_) {
        // Keep fallback step targets when config is unavailable.
      }
    };

    // Public config lets admins adjust onboarding targets without redeploying frontend code.
    fetchOnboardingConfig();
    return () => {
      mounted = false;
    };
  }, []);

  const tourSteps = useMemo(() => {
    // Build final step list by merging fallback definitions + optional admin overrides.
    const stepsFromConfig = ONBOARDING_TOUR_STEP_ORDER.map((stepKey) => {
      const definition = ONBOARDING_TOUR_STEP_DEFINITIONS[stepKey];
      const configuredStep = configuredOnboardingSteps[stepKey] || {};
      const configuredTarget = String(
        configuredStep.tourTarget || configuredStep.target || configuredStep.targetSelector || ''
      ).trim();
      const target = ALLOWED_ONBOARDING_TOUR_TARGETS.has(configuredTarget)
        ? configuredTarget
        : definition.defaultTarget;
      const placement = ONBOARDING_TOUR_TARGET_PLACEMENT[target] || definition.defaultPlacement || 'bottom';

      return {
        target,
        placement,
        title: t(definition.titleKey),
        content: t(definition.contentKey),
      };
    });

    if (isAdmin && !stepsFromConfig.some((step) => step.target === '[data-tour="nav-profile-menu"]')) {
      // Admins get one extra step that points to admin capabilities in the nav.
      stepsFromConfig.push({
        target: '[data-tour="nav-profile-menu"]',
        placement: 'bottom',
        title: t('onboardingTour.steps.admin.title'),
        content: t('onboardingTour.steps.admin.content'),
      });
    }

    return stepsFromConfig;
  }, [configuredOnboardingSteps, isAdmin, t]);

  useEffect(() => {
    // Auto-open the tour once after onboarding is complete.
    if (!isBrowser || !tourStorageKey || !user?.onboardingCompleted) return;
    if (window.localStorage.getItem(tourStorageKey) === '1') return;

    const timer = window.setTimeout(() => setIsTourOpen(true), 420);
    return () => window.clearTimeout(timer);
  }, [tourStorageKey, user?.onboardingCompleted]);

  useEffect(() => {
    // `?tour=1` is a support/deep-link escape hatch to reopen the tour on demand.
    if (!isBrowser || !tourStorageKey) return;
    const forceTour = new URLSearchParams(location.search).get('tour') === '1';
    if (!forceTour) return;

    window.localStorage.removeItem(tourStorageKey);
    setIsTourOpen(true);
    navigate('/dashboard', { replace: true });
  }, [location.search, navigate, tourStorageKey]);

  const closeTour = () => {
    // Persist "seen" so the tour does not pop up on every visit.
    if (isBrowser && tourStorageKey) {
      window.localStorage.setItem(tourStorageKey, '1');
    }
    setIsTourOpen(false);
  };

  const restartTour = () => {
    // Manual restart removes the marker and immediately reopens the tour.
    if (isBrowser && tourStorageKey) {
      window.localStorage.removeItem(tourStorageKey);
    }
    setIsTourOpen(true);
  };

  // Show loading spinner while auth is being verified
  if (authLoading) {
    return (
      <MainLayout>
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
          <CircularProgress />
        </Box>
      </MainLayout>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <MainLayout>
      <Helmet>
        <title>{t('dashboard.title')} - {t('common.appName')}</title>
      </Helmet>

      <Box sx={{ py: 0 }}>
        {isOfflineSnapshot && (
          <Alert severity="info" sx={{ mb: 2 }}>
            {isFr
              ? 'Le mode snapshot hors ligne est actif. Certaines actions seront limitées jusqu’à reconnexion.'
              : 'Offline snapshot mode is active. Some actions are limited until you reconnect.'}
          </Alert>
        )}

        <Card
          sx={(theme) => ({
            mb: 3,
            borderRadius: 4,
            border: '1px solid',
            borderColor: alpha(theme.palette.text.primary, 0.12),
            background: `linear-gradient(145deg, ${alpha(theme.palette.primary.main, 0.22)} 0%, ${alpha(theme.palette.background.paper, 0.92)} 62%, ${alpha(theme.palette.background.default, 0.95)} 100%)`,
            boxShadow: `0 18px 36px ${alpha(theme.palette.primary.main, 0.14)}`,
          })}
          data-tour="dashboard-welcome"
        >
          <CardContent sx={{ p: { xs: 2.4, md: 3 } }}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2.2} alignItems={{ xs: 'flex-start', md: 'center' }}>
              <Avatar
                sx={(theme) => ({
                  width: 54,
                  height: 54,
                  bgcolor: alpha(theme.palette.primary.main, 0.2),
                  color: 'text.primary',
                  fontWeight: 700,
                  border: '1px solid',
                  borderColor: alpha(theme.palette.primary.main, 0.32),
                })}
              >
                {String(displayName).charAt(0).toUpperCase()}
              </Avatar>

              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="h4" fontWeight={700} gutterBottom sx={{ mb: 0.7 }}>
                  {t('dashboard.welcome', { name: displayName })}
                </Typography>
                <Typography color="text.secondary" sx={{ maxWidth: 760 }}>
                  {isFr
                    ? 'Votre espace est prêt. Utilisez les actions rapides ci-dessous pour personnaliser votre compte, ouvrir les fonctionnalités clés et reprendre votre visite.'
                    : 'Your workspace is ready. Use the quick actions below to personalize your account, open key areas, and continue your guided tour.'}
                </Typography>
              </Box>
            </Stack>

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              sx={{ mt: 2.4 }}
              flexWrap="wrap"
              useFlexGap
              data-tour="dashboard-quick-actions"
            >
              <Button component={RouterLink} to="/profile" variant="contained" startIcon={<SettingsSuggest />}>
                {isFr ? 'Profil' : 'Profile'}
              </Button>
              <Button component={RouterLink} to="/new-feature" variant="outlined" startIcon={<RocketLaunch />}>
                {t('nav.newFeature')}
              </Button>
              <Button component={RouterLink} to="/feedback" variant="outlined" startIcon={<FeedbackOutlined />}>
                {t('nav.feedback')}
              </Button>
              <Button onClick={restartTour} variant="text" startIcon={<TipsAndUpdates />}>
                {t('nav.restartQuickTour')}
              </Button>
              {isAdmin && (
                <Button component={RouterLink} to="/admin" variant="text" startIcon={<AdminPanelSettings />}>
                  {t('nav.openAdminPortal')}
                </Button>
              )}
            </Stack>
          </CardContent>
        </Card>

        <Typography variant="h5" fontWeight={600} gutterBottom>
          {isFr ? 'Prochaines étapes' : 'Next Steps'}
        </Typography>

        <Grid container spacing={2} data-tour="dashboard-features-grid">
          {nextSteps.map((item) => (
            <Grid item xs={12} md={4} key={item.key}>
              <Card sx={{ height: '100%', borderRadius: 3 }}>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                  <Box sx={{ color: 'primary.main', mb: 1 }}>
                    {item.icon}
                  </Box>
                  <Typography variant="h6" fontWeight={600} sx={{ mb: 0.8 }}>
                    {item.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2, flex: 1 }}>
                    {item.description}
                  </Typography>
                  <Button component={RouterLink} to={item.to} variant="outlined" endIcon={<CheckCircleOutline />}>
                    {item.cta}
                  </Button>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>

      <GuidedTour
        open={isTourOpen}
        steps={tourSteps}
        onFinish={closeTour}
        onSkip={closeTour}
      />
    </MainLayout>
  );
}
