import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Container, Box, Paper, Typography, TextField, Button, Stepper, Step,
  StepLabel, FormControl, InputLabel, Select, MenuItem, Card, CardContent,
  Grid, IconButton, LinearProgress, CircularProgress,
} from '@mui/material';
import {
  DarkMode,
  LightMode,
  Celebration,
  Person,
  Tune,
  Map,
  Dashboard,
  Bolt,
  Feedback,
  Settings,
} from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { useThemeContext } from '../contexts/ThemeContext';
import { publicApi, userApi } from '../utils/api';
import LegalMiniFooter from '../components/common/LegalMiniFooter';

const steps = ['welcome', 'profile', 'preferences', 'tour'];

export default function OnboardingPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { user, updateUser } = useAuth();
  const { isDarkMode, toggleTheme, setTheme } = useThemeContext();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();

  const [activeStep, setActiveStep] = useState(user?.onboardingStep || 0);
  const [profileForm, setProfileForm] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
  });
  const [preferences, setPreferences] = useState({
    locale: user?.locale || 'en',
    themePreference: user?.themePreference || 'SYSTEM',
  });
  const [configuredSteps, setConfiguredSteps] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user?.onboardingCompleted) {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  useEffect(() => {
    let mounted = true;

    const fetchOnboardingConfig = async () => {
      try {
        const response = await publicApi.getConfig();
        const configured = response.data?.data?.onboarding?.steps;
        if (!Array.isArray(configured)) return;

        const byKey = Object.fromEntries(
          configured
            .filter((step) => step?.key)
            .map((step) => [step.key, step])
        );

        if (mounted) {
          setConfiguredSteps(byKey);
        }
      } catch (_) {
        // Keep translation-file defaults when runtime config is unavailable.
      }
    };

    fetchOnboardingConfig();
    return () => {
      mounted = false;
    };
  }, []);

  const getStepTitle = (stepKey, fallbackTitle) => {
    const configuredStep = configuredSteps[stepKey];
    if (!configuredStep) return fallbackTitle;

    const localeKey = isFr ? 'fr' : 'en';
    const localizedTitle = configuredStep?.titles?.[localeKey];
    if (typeof localizedTitle === 'string' && localizedTitle.trim()) {
      return localizedTitle.trim();
    }

    const legacyTitle = configuredStep?.title;
    if (typeof legacyTitle === 'string' && legacyTitle.trim()) {
      return legacyTitle.trim();
    }

    return fallbackTitle;
  };

  const handleNext = async () => {
    setLoading(true);
    try {
      if (activeStep === 1) {
        await userApi.updateProfile(profileForm);
        updateUser(profileForm);
      }
      if (activeStep === 2) {
        await userApi.updatePreferences(preferences);
        updateUser(preferences);
        setTheme(preferences.themePreference);
      }

      const nextStep = activeStep + 1;
      await userApi.updateOnboarding({ step: nextStep, completed: nextStep >= steps.length });

      if (nextStep >= steps.length) {
        updateUser({ onboardingCompleted: true, onboardingStep: nextStep });
        enqueueSnackbar(t('onboarding.finish'), { variant: 'success' });
        navigate('/dashboard');
      } else {
        setActiveStep(nextStep);
        updateUser({ onboardingStep: nextStep });
      }
    } catch (err) {
      enqueueSnackbar(t('errors.generic'), { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = async () => {
    setLoading(true);
    try {
      await userApi.updateOnboarding({ step: steps.length, completed: true });
      updateUser({ onboardingCompleted: true });
      navigate('/dashboard');
    } catch (err) {
      enqueueSnackbar(t('errors.generic'), { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const stepIcons = [Celebration, Person, Tune, Map];
  const tourCards = [
    { icon: Dashboard, title: isFr ? 'Tableau de bord' : 'Dashboard', desc: isFr ? 'Consultez vos analyses et indicateurs clés en un coup d’œil.' : 'View your analytics and key metrics at a glance.' },
    { icon: Bolt, title: isFr ? 'Fonctionnalités' : 'Features', desc: isFr ? 'Découvrez et essayez les fonctionnalités premium avec des essais gratuits.' : 'Explore and try premium features with free trials.' },
    { icon: Feedback, title: isFr ? 'Commentaires' : 'Feedback', desc: isFr ? 'Partagez vos retours pour nous aider à améliorer le produit.' : 'Share your thoughts and help us improve.' },
    { icon: Settings, title: isFr ? 'Paramètres' : 'Settings', desc: isFr ? 'Personnalisez votre profil et vos préférences.' : 'Customize your profile and preferences.' },
  ];

  const renderStepContent = () => {
    switch (activeStep) {
      case 0:
        return (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <Box
              sx={(theme) => ({
                width: 72,
                height: 72,
                borderRadius: '50%',
                mx: 'auto',
                mb: 2,
                display: 'grid',
                placeItems: 'center',
                color: 'primary.main',
                backgroundColor: theme.palette.action.hover,
              })}
            >
              <Celebration sx={{ fontSize: 36 }} />
            </Box>
            <Typography variant="h4" fontWeight={700} gutterBottom>
              {getStepTitle('welcome', t('onboarding.welcome.title', { appName: t('common.appName') }))}
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 500, mx: 'auto' }}>
              {t('onboarding.welcome.subtitle')}
            </Typography>
          </Box>
        );

      case 1:
        return (
          <Box sx={{ py: 2 }}>
            <Typography variant="h5" fontWeight={600} gutterBottom>
              {getStepTitle('profile', t('onboarding.profile.title'))}
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={3}>
              {t('onboarding.profile.subtitle')}
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth label={t('auth.register.firstName')}
                  value={profileForm.firstName}
                  onChange={(e) => setProfileForm((p) => ({ ...p, firstName: e.target.value }))}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth label={t('auth.register.lastName')}
                  value={profileForm.lastName}
                  onChange={(e) => setProfileForm((p) => ({ ...p, lastName: e.target.value }))}
                />
              </Grid>
            </Grid>
          </Box>
        );

      case 2:
        return (
          <Box sx={{ py: 2 }}>
            <Typography variant="h5" fontWeight={600} gutterBottom>
              {getStepTitle('preferences', t('onboarding.preferences.title'))}
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={3}>
              {t('onboarding.preferences.subtitle')}
            </Typography>
            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>{t('profile.language.title')}</InputLabel>
                  <Select
                    value={preferences.locale}
                    label={t('profile.language.title')}
                    onChange={(e) => setPreferences((p) => ({ ...p, locale: e.target.value }))}
                  >
                    <MenuItem value="en">{t('profile.language.en')}</MenuItem>
                    <MenuItem value="fr">{t('profile.language.fr')}</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>{t('profile.theme.title')}</InputLabel>
                  <Select
                    value={preferences.themePreference}
                    label={t('profile.theme.title')}
                    onChange={(e) => setPreferences((p) => ({ ...p, themePreference: e.target.value }))}
                  >
                    <MenuItem value="LIGHT">{t('profile.theme.light')}</MenuItem>
                    <MenuItem value="DARK">{t('profile.theme.dark')}</MenuItem>
                    <MenuItem value="SYSTEM">{t('profile.theme.system')}</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
          </Box>
        );

      case 3:
        return (
          <Box sx={{ py: 2 }}>
            <Typography variant="h5" fontWeight={600} gutterBottom>
              {getStepTitle('tour', t('onboarding.tour.title'))}
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={3}>
              {t('onboarding.tour.subtitle')}
            </Typography>
            <Grid container spacing={2}>
              {tourCards.map((item) => (
                <Grid item xs={12} sm={6} key={item.title}>
                  <Card variant="outlined" sx={{ height: '100%' }}>
                    <CardContent>
                      <item.icon sx={{ fontSize: 30, mb: 1 }} color="primary" />
                      <Typography variant="subtitle1" fontWeight={600}>{item.title}</Typography>
                      <Typography variant="body2" color="text.secondary">{item.desc}</Typography>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          </Box>
        );

      default:
        return null;
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <Helmet>
        <title>{`${isFr ? 'Premiers pas' : 'Getting Started'} - ${t('common.appName')}`}</title>
      </Helmet>

      <Box sx={{ position: 'absolute', top: 16, right: 16 }}>
        <IconButton onClick={toggleTheme} aria-label={t('accessibility.toggleTheme')}>
          {isDarkMode ? <LightMode /> : <DarkMode />}
        </IconButton>
      </Box>

      <Container maxWidth="md" sx={{ py: 6, flex: 1 }}>
        <Box sx={{ textAlign: 'center', mb: 4 }}>
          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
            <Box
              aria-hidden
              sx={(theme) => ({
                width: 16,
                height: 16,
                borderRadius: '5px',
                border: '1px solid',
                borderColor: 'primary.main',
                background: `linear-gradient(145deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.dark} 100%)`,
              })}
            />
            <Typography variant="h6" color="primary.main" fontWeight={700}>
              {t('common.appName')}
            </Typography>
          </Box>
        </Box>

        <LinearProgress
          variant="determinate"
          value={((activeStep + 1) / steps.length) * 100}
          sx={{ mb: 4, borderRadius: 2, height: 6 }}
        />

        <Stepper activeStep={activeStep} alternativeLabel sx={{ mb: 4 }}>
          {steps.map((step, idx) => {
            const IconComponent = stepIcons[idx];

            return (
              <Step key={step}>
                <StepLabel icon={<IconComponent />}>
                  {getStepTitle(step, t(`onboarding.${step}.title`, { appName: t('common.appName') }))}
                </StepLabel>
              </Step>
            );
          })}
        </Stepper>

        <Paper elevation={2} sx={{ p: { xs: 3, md: 5 }, borderRadius: 3, mb: 3 }}>
          {renderStepContent()}
        </Paper>

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Button onClick={handleSkip} color="inherit" disabled={loading}>
            {t('onboarding.skip')}
          </Button>
          <Button
            variant="contained"
            size="large"
            onClick={handleNext}
            disabled={loading}
            sx={{ px: 4 }}
          >
            {loading ? <CircularProgress size={24} /> : (
              activeStep >= steps.length - 1 ? t('onboarding.finish') : t('common.next')
            )}
          </Button>
        </Box>

      </Container>
      <LegalMiniFooter sticky />
    </Box>
  );
}
