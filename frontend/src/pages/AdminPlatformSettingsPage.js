import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { Save } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import AdminLayout from '../components/common/AdminLayout';
import AdminWidgetGrid, { AdminWidget } from '../components/admin/AdminWidgetGrid';
import { adminApi } from '../utils/api';
import {
  getSearchShortcutLabel,
  normalizeSearchShortcutKey,
  parseSearchUiConfigValue,
} from '../utils/searchConfig';

function parseValue(value, fallback = {}) {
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

const ONBOARDING_STEP_DEFAULTS = [
  {
    key: 'welcome',
    titles: { en: 'Welcome', fr: 'Bienvenue' },
    required: true,
    tourTarget: '[data-tour="dashboard-welcome"]',
  },
  {
    key: 'profile',
    titles: { en: 'Complete Your Profile', fr: 'Complétez votre profil' },
    required: true,
    tourTarget: '[data-tour="dashboard-quick-actions"]',
  },
  {
    key: 'preferences',
    titles: { en: 'Set Preferences', fr: 'Définissez vos préférences' },
    required: false,
    tourTarget: '[data-tour="nav-theme-toggle"]',
  },
  {
    key: 'tour',
    titles: { en: 'Product Tour', fr: 'Visite du produit' },
    required: false,
    tourTarget: '[data-tour="dashboard-features-grid"]',
  },
];

const ONBOARDING_TOUR_TARGET_OPTIONS = [
  {
    value: '[data-tour="dashboard-welcome"]',
    label: { en: 'Welcome panel', fr: 'Bloc de bienvenue' },
  },
  {
    value: '[data-tour="dashboard-quick-actions"]',
    label: { en: 'Quick actions', fr: 'Actions rapides' },
  },
  {
    value: '[data-tour="dashboard-features-grid"]',
    label: { en: 'Features grid', fr: 'Grille des fonctionnalités' },
  },
  {
    value: '[data-tour="nav-theme-toggle"]',
    label: { en: 'Theme toggle', fr: 'Contrôle du thème' },
  },
  {
    value: '[data-tour="nav-profile-menu"]',
    label: { en: 'Profile menu', fr: 'Menu profil' },
  },
  {
    value: '[data-tour="nav-brand"]',
    label: { en: 'Top navigation brand', fr: 'Marque de navigation' },
  },
];

const ONBOARDING_TOUR_TARGET_VALUES = new Set(
  ONBOARDING_TOUR_TARGET_OPTIONS.map((option) => option.value)
);

const PLATFORM_SETUP_SECTIONS = [
  {
    key: 'app-aws',
    title: {
      en: 'Application & AWS Core',
      fr: 'Application et noyau AWS',
    },
    where: {
      en: [
        'APP_NAME / APP_URL / API_URL / NODE_ENV are team-defined per environment.',
        'Generate APP_SECRET with `openssl rand -hex 32` and store it in a secret manager.',
        'AWS_ACCOUNT_ID is available in AWS Console account menu.',
        'AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY come from IAM user security credentials.',
      ],
      fr: [
        'APP_NAME / APP_URL / API_URL / NODE_ENV sont définis selon chaque environnement.',
        'Générez APP_SECRET avec `openssl rand -hex 32` et stockez-le dans un gestionnaire de secrets.',
        'AWS_ACCOUNT_ID est disponible dans le menu compte AWS Console.',
        'AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY proviennent des identifiants IAM.',
      ],
    },
    vars: [
      'APP_NAME',
      'APP_URL',
      'API_URL',
      'NODE_ENV',
      'APP_SECRET',
      'AWS_REGION',
      'AWS_ACCOUNT_ID',
      'AWS_ACCESS_KEY_ID',
      'AWS_SECRET_ACCESS_KEY',
    ],
    steps: {
      en: [
        'Use localhost URLs in dev and real domains in staging/production.',
        'Prefer IAM roles for CI/CD over long-lived static access keys.',
      ],
      fr: [
        'Utilisez des URLs localhost en développement et vos domaines réels en préprod/prod.',
        'Privilégiez les rôles IAM pour le CI/CD plutôt que des clés statiques longue durée.',
      ],
    },
  },
  {
    key: 'database-redis',
    title: {
      en: 'Database & Redis',
      fr: 'Base de données et Redis',
    },
    where: {
      en: [
        'DATABASE_URL comes from your PostgreSQL/Aurora connection string.',
        'DATABASE_POOL_MIN / DATABASE_POOL_MAX are app-level pool tuning values.',
        'REDIS_URL is your local Redis endpoint or ElastiCache endpoint.',
      ],
      fr: [
        'DATABASE_URL provient de votre chaîne de connexion PostgreSQL/Aurora.',
        'DATABASE_POOL_MIN / DATABASE_POOL_MAX sont des valeurs de réglage du pool.',
        'REDIS_URL correspond à votre endpoint Redis local ou ElastiCache.',
      ],
    },
    vars: [
      'DATABASE_URL',
      'DATABASE_POOL_MIN',
      'DATABASE_POOL_MAX',
      'REDIS_URL',
    ],
    steps: {
      en: [
        'Run Prisma migrate/seed after configuring DATABASE_URL.',
        'Use private networking for production databases and Redis clusters.',
      ],
      fr: [
        'Exécutez Prisma migrate/seed après la configuration de DATABASE_URL.',
        'Utilisez un réseau privé pour les bases et clusters Redis en production.',
      ],
    },
  },
  {
    key: 'email-storage',
    title: {
      en: 'Email, S3 & CloudFront',
      fr: 'E-mail, S3 et CloudFront',
    },
    where: {
      en: [
        'SES_FROM_EMAIL / SES_REPLY_TO_EMAIL are configured in AWS SES identities.',
        'S3_BUCKET_NAME / S3_REGION come from your S3 bucket settings.',
        'CLOUDFRONT_DISTRIBUTION_ID / CLOUDFRONT_DOMAIN come from CloudFront distribution details.',
      ],
      fr: [
        'SES_FROM_EMAIL / SES_REPLY_TO_EMAIL sont configurés dans les identités AWS SES.',
        'S3_BUCKET_NAME / S3_REGION proviennent des paramètres de votre bucket S3.',
        'CLOUDFRONT_DISTRIBUTION_ID / CLOUDFRONT_DOMAIN viennent des détails de distribution CloudFront.',
      ],
    },
    vars: [
      'SES_REGION',
      'SES_FROM_EMAIL',
      'SES_REPLY_TO_EMAIL',
      'S3_BUCKET_NAME',
      'S3_REGION',
      'CLOUDFRONT_DISTRIBUTION_ID',
      'CLOUDFRONT_DOMAIN',
    ],
    steps: {
      en: [
        'Verify SES sender identities and request production access when needed.',
        'Set S3 CORS/policies for upload flows and use CloudFront invalidation on deployments.',
      ],
      fr: [
        'Vérifiez les identités expéditeur SES et demandez l’accès production si nécessaire.',
        'Configurez CORS/policies S3 pour les uploads et utilisez l’invalidation CloudFront au déploiement.',
      ],
    },
  },
  {
    key: 'ops-compliance',
    title: {
      en: 'Operations & Compliance Defaults',
      fr: 'Valeurs opérations et conformité',
    },
    where: {
      en: [
        'LOG_LEVEL and rate-limit values are set by your operations policy.',
        'GDPR_DATA_RETENTION_DAYS / GDPR_DELETION_GRACE_PERIOD_DAYS should align with legal policy.',
        'DEFAULT_TRIAL_DURATION_DAYS maps to your feature trial defaults.',
      ],
      fr: [
        'LOG_LEVEL et les valeurs de limitation de débit suivent votre politique opérations.',
        'GDPR_DATA_RETENTION_DAYS / GDPR_DELETION_GRACE_PERIOD_DAYS doivent suivre la politique légale.',
        'DEFAULT_TRIAL_DURATION_DAYS correspond aux durées d’essai des fonctionnalités.',
      ],
    },
    vars: [
      'LOG_LEVEL',
      'GDPR_DATA_RETENTION_DAYS',
      'GDPR_DELETION_GRACE_PERIOD_DAYS',
      'DEFAULT_TRIAL_DURATION_DAYS',
      'RATE_LIMIT_WINDOW_MS',
      'RATE_LIMIT_MAX_REQUESTS',
    ],
    steps: {
      en: [
        'Set GDPR defaults in the form above and keep infra env values aligned.',
        'Review feature trial defaults in Feature Flags.',
      ],
      fr: [
        'Définissez les valeurs RGPD dans le formulaire ci-dessus et alignez les valeurs infra.',
        'Vérifiez les durées d’essai par défaut dans Drapeaux de fonctionnalités.',
      ],
    },
  },
];

function normalizeOnboardingTourTarget(rawValue, fallbackValue) {
  const normalized = String(rawValue || '').trim();
  if (ONBOARDING_TOUR_TARGET_VALUES.has(normalized)) return normalized;
  return fallbackValue;
}

function normalizeOnboardingSteps(rawSteps = []) {
  const defaultByKey = Object.fromEntries(
    ONBOARDING_STEP_DEFAULTS.map((step) => [step.key, step])
  );

  const byKey = Object.fromEntries(
    rawSteps
      .filter((step) => step && step.key)
      .map((step) => [step.key, step])
  );

  return ONBOARDING_STEP_DEFAULTS.map((fallback) => {
    const current = byKey[fallback.key] || {};
    const currentTitles = current?.titles && typeof current.titles === 'object'
      ? current.titles
      : {};
    const legacyTitle = typeof current.title === 'string' ? current.title.trim() : '';
    const titleEn = typeof currentTitles.en === 'string' && currentTitles.en.trim()
      ? currentTitles.en.trim()
      : (legacyTitle || defaultByKey[fallback.key].titles.en);
    const titleFr = typeof currentTitles.fr === 'string' && currentTitles.fr.trim()
      ? currentTitles.fr.trim()
      : defaultByKey[fallback.key].titles.fr;

    return {
      key: fallback.key,
      titleEn,
      titleFr,
      required: typeof current.required === 'boolean' ? current.required : fallback.required,
      tourTarget: normalizeOnboardingTourTarget(
        current.tourTarget || current.target || current.targetSelector,
        fallback.tourTarget
      ),
    };
  });
}

export default function AdminPlatformSettingsPage() {
  const { i18n, t } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');

  const [gdprConfig, setGdprConfig] = useState({
    dataRetentionDays: 730,
    deletionGracePeriodDays: 30,
  });
  const [localeConfig, setLocaleConfig] = useState({
    default: 'en',
    available: ['en', 'fr'],
  });
  const [onboardingSteps, setOnboardingSteps] = useState(
    normalizeOnboardingSteps([])
  );
  const [searchUiConfig, setSearchUiConfig] = useState({
    shortcutKey: normalizeSearchShortcutKey('k'),
  });

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const [gdprRes, onboardingRes, i18nRes, platformRes] = await Promise.all([
          adminApi.getConfig({ category: 'gdpr' }),
          adminApi.getConfig({ category: 'onboarding' }),
          adminApi.getConfig({ category: 'i18n' }),
          adminApi.getConfig({ category: 'platform' }),
        ]);

        const allConfigs = [
          ...(gdprRes.data?.data || []),
          ...(onboardingRes.data?.data || []),
          ...(i18nRes.data?.data || []),
          ...(platformRes.data?.data || []),
        ];
        const byKey = Object.fromEntries(
          allConfigs.map((config) => [config.key, parseValue(config.value)])
        );

        const gdpr = byKey.gdpr_config || {};
        setGdprConfig({
          dataRetentionDays: Number(gdpr.dataRetentionDays) || 730,
          deletionGracePeriodDays: Number(gdpr.deletionGracePeriodDays) || 30,
        });

        const locales = byKey.supported_locales || {};
        const available = Array.isArray(locales.available) ? locales.available : ['en', 'fr'];
        setLocaleConfig({
          default: ['en', 'fr'].includes(locales.default) ? locales.default : 'en',
          available: ['en', 'fr'].filter((locale) => available.includes(locale)),
        });

        const onboarding = byKey.onboarding_steps || {};
        setOnboardingSteps(normalizeOnboardingSteps(onboarding.steps));

        setSearchUiConfig(parseSearchUiConfigValue(byKey.search_ui_config));
      } catch (error) {
        enqueueSnackbar(isFr ? 'Impossible de charger les paramètres généraux.' : 'Failed to load general settings.', { variant: 'error' });
      } finally {
        setLoading(false);
      }
    };

    fetchConfig();
  }, [enqueueSnackbar, isFr]);

  const saveGdprConfig = async () => {
    const dataRetentionDays = Number(gdprConfig.dataRetentionDays);
    const deletionGracePeriodDays = Number(gdprConfig.deletionGracePeriodDays);

    if (!Number.isFinite(dataRetentionDays) || dataRetentionDays <= 0) {
      enqueueSnackbar(isFr ? 'La durée de rétention des données doit être un nombre positif.' : 'Data retention days must be a positive number.', { variant: 'error' });
      return;
    }
    if (!Number.isFinite(deletionGracePeriodDays) || deletionGracePeriodDays <= 0) {
      enqueueSnackbar(isFr ? 'Le délai de grâce pour suppression doit être un nombre positif.' : 'Deletion grace period must be a positive number.', { variant: 'error' });
      return;
    }

    setSaving('gdpr');
    try {
      await adminApi.updateConfig({
        key: 'gdpr_config',
        category: 'gdpr',
        value: {
          dataRetentionDays,
          deletionGracePeriodDays,
        },
      });
      enqueueSnackbar(isFr ? 'Paramètres RGPD enregistrés.' : 'GDPR settings saved.', { variant: 'success' });
    } catch (error) {
      enqueueSnackbar(error.response?.data?.error?.message || (isFr ? 'Impossible d’enregistrer les paramètres RGPD.' : 'Failed to save GDPR settings.'), { variant: 'error' });
    } finally {
      setSaving('');
    }
  };

  const saveLocaleConfig = async () => {
    let available = ['en', 'fr'].filter((code) => localeConfig.available.includes(code));
    if (available.length === 0) {
      enqueueSnackbar(isFr ? 'Au moins une langue doit être activée.' : 'At least one locale must be enabled.', { variant: 'error' });
      return;
    }

    const defaultLocale = ['en', 'fr'].includes(localeConfig.default) ? localeConfig.default : 'en';
    if (!available.includes(defaultLocale)) {
      available = [defaultLocale, ...available];
    }

    setSaving('i18n');
    try {
      await adminApi.updateConfig({
        key: 'supported_locales',
        category: 'i18n',
        value: {
          default: defaultLocale,
          available,
        },
      });
      enqueueSnackbar(isFr ? 'Paramètres de localisation enregistrés.' : 'Localization settings saved.', { variant: 'success' });
      setLocaleConfig((prev) => ({ ...prev, available }));
    } catch (error) {
      enqueueSnackbar(error.response?.data?.error?.message || (isFr ? 'Impossible d’enregistrer les paramètres de localisation.' : 'Failed to save localization settings.'), { variant: 'error' });
    } finally {
      setSaving('');
    }
  };

  const saveOnboardingSteps = async () => {
    const defaultsByKey = Object.fromEntries(
      ONBOARDING_STEP_DEFAULTS.map((step) => [step.key, step])
    );

    const normalized = onboardingSteps.map((step) => ({
      key: step.key,
      title: String(step.titleEn || '').trim() || defaultsByKey[step.key]?.titles.en || step.key,
      titles: {
        en: String(step.titleEn || '').trim() || defaultsByKey[step.key]?.titles.en || step.key,
        fr: String(step.titleFr || '').trim() || defaultsByKey[step.key]?.titles.fr || step.key,
      },
      required: Boolean(step.required),
      tourTarget: normalizeOnboardingTourTarget(
        step.tourTarget,
        defaultsByKey[step.key]?.tourTarget || '[data-tour="dashboard-welcome"]'
      ),
    }));

    setSaving('onboarding');
    try {
      await adminApi.updateConfig({
        key: 'onboarding_steps',
        category: 'onboarding',
        value: { steps: normalized },
      });
      enqueueSnackbar(isFr ? 'Paramètres d’onboarding enregistrés.' : 'Onboarding settings saved.', { variant: 'success' });
      setOnboardingSteps(normalizeOnboardingSteps(normalized));
    } catch (error) {
      enqueueSnackbar(error.response?.data?.error?.message || (isFr ? 'Impossible d’enregistrer les paramètres d’onboarding.' : 'Failed to save onboarding settings.'), { variant: 'error' });
    } finally {
      setSaving('');
    }
  };

  const saveSearchUiConfig = async () => {
    const shortcutKey = normalizeSearchShortcutKey(searchUiConfig.shortcutKey);

    setSaving('search');
    try {
      await adminApi.updateConfig({
        key: 'search_ui_config',
        category: 'platform',
        value: { shortcutKey },
      });
      setSearchUiConfig({ shortcutKey });
      enqueueSnackbar(
        isFr ? 'Raccourci de recherche enregistré.' : 'Search shortcut saved.',
        { variant: 'success' }
      );
    } catch (error) {
      enqueueSnackbar(
        error.response?.data?.error?.message || (isFr ? 'Impossible d’enregistrer le raccourci de recherche.' : 'Failed to save search shortcut.'),
        { variant: 'error' }
      );
    } finally {
      setSaving('');
    }
  };

  const setLocaleEnabled = (locale, enabled) => {
    setLocaleConfig((prev) => {
      const nextAvailable = new Set(prev.available);
      if (enabled) nextAvailable.add(locale);
      else nextAvailable.delete(locale);
      return { ...prev, available: Array.from(nextAvailable) };
    });
  };

  const updateOnboardingStep = (key, patch) => {
    setOnboardingSteps((prev) =>
      prev.map((step) => (step.key === key ? { ...step, ...patch } : step))
    );
  };

  if (loading) {
    return (
      <AdminLayout>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <Helmet>
        <title>{`${t('admin.general')} - ${t('common.appName')}`}</title>
      </Helmet>

      <Typography variant="h4" fontWeight={700} gutterBottom>
        {t('admin.general')}
      </Typography>

      <Alert severity="info" sx={{ mb: 3 }}>
        {isFr
          ? 'La configuration de la plateforme est désormais séparée par domaine. Utilisez Paiements, Support Chat, Cognito, Fonctionnalités et cette page plutôt que l’ancien éditeur de configuration générique.'
          : 'Platform-level configuration has been split by domain. Use Payments, Support Chat, Cognito, Features, and this page instead of the old generic config editor.'}
      </Alert>

      <AdminWidgetGrid pageKey="admin-settings-platform" gap={3}>
        <AdminWidget id="localization" colSpan={{ xs: 12, lg: 7 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              {isFr ? 'Localisation' : 'Localization'}
            </Typography>
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>{isFr ? 'Langue par défaut' : 'Default Locale'}</InputLabel>
              <Select
                value={localeConfig.default}
                label={isFr ? 'Langue par défaut' : 'Default Locale'}
                onChange={(e) => setLocaleConfig((prev) => ({ ...prev, default: e.target.value }))}
              >
                <MenuItem value="en">{isFr ? 'Anglais (en)' : 'English (en)'}</MenuItem>
                <MenuItem value="fr">{isFr ? 'Français (fr)' : 'French (fr)'}</MenuItem>
              </Select>
            </FormControl>

            <FormControlLabel
              control={(
                <Switch
                  checked={localeConfig.available.includes('en')}
                  onChange={(e) => setLocaleEnabled('en', e.target.checked)}
                />
              )}
              label={isFr ? 'Activer l’anglais (en)' : 'Enable English (en)'}
            />
            <FormControlLabel
              control={(
                <Switch
                  checked={localeConfig.available.includes('fr')}
                  onChange={(e) => setLocaleEnabled('fr', e.target.checked)}
                />
              )}
              label={isFr ? 'Activer le français (fr)' : 'Enable French (fr)'}
            />

            <Box sx={{ mt: 2 }}>
              <Button
                variant="contained"
                startIcon={saving === 'i18n' ? <CircularProgress size={16} /> : <Save />}
                disabled={saving === 'i18n'}
                onClick={saveLocaleConfig}
              >
                {isFr ? 'Enregistrer la localisation' : 'Save Localization'}
              </Button>
            </Box>
          </Paper>
        </AdminWidget>

        <AdminWidget id="onboarding-steps" colSpan={{ xs: 12, lg: 7 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              {isFr ? 'Étapes d’onboarding' : 'Onboarding Steps'}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {isFr ? 'Mettez à jour les libellés des étapes et les drapeaux “requis” du parcours d’onboarding.' : 'Update step labels and required flags for the onboarding experience.'}
            </Typography>

            <Grid container spacing={2}>
              {onboardingSteps.map((step) => (
                <Grid item xs={12} key={step.key}>
                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                      {step.key}
                    </Typography>
                    <TextField
                      fullWidth
                      sx={{ mb: 1 }}
                      label={isFr ? 'Titre (anglais)' : 'Title (English)'}
                      value={step.titleEn}
                      onChange={(e) => updateOnboardingStep(step.key, { titleEn: e.target.value })}
                    />
                    <TextField
                      fullWidth
                      sx={{ mb: 1 }}
                      label={isFr ? 'Titre (français)' : 'Title (French)'}
                      value={step.titleFr}
                      onChange={(e) => updateOnboardingStep(step.key, { titleFr: e.target.value })}
                    />
                    <FormControlLabel
                      control={(
                        <Switch
                          checked={Boolean(step.required)}
                          onChange={(e) => updateOnboardingStep(step.key, { required: e.target.checked })}
                        />
                      )}
                      label={isFr ? 'Requis' : 'Required'}
                    />
                    <FormControl fullWidth sx={{ mt: 1 }}>
                      <InputLabel>{isFr ? 'Contrôle ciblé pour la visite' : 'Tour target control'}</InputLabel>
                      <Select
                        value={step.tourTarget}
                        label={isFr ? 'Contrôle ciblé pour la visite' : 'Tour target control'}
                        onChange={(e) => updateOnboardingStep(step.key, { tourTarget: e.target.value })}
                      >
                        {ONBOARDING_TOUR_TARGET_OPTIONS.map((option) => (
                          <MenuItem key={option.value} value={option.value}>
                            {option.label[isFr ? 'fr' : 'en']}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Paper>
                </Grid>
              ))}
            </Grid>

            <Box sx={{ mt: 2 }}>
              <Button
                variant="contained"
                startIcon={saving === 'onboarding' ? <CircularProgress size={16} /> : <Save />}
                disabled={saving === 'onboarding'}
                onClick={saveOnboardingSteps}
              >
                {isFr ? 'Enregistrer les étapes d’onboarding' : 'Save Onboarding Steps'}
              </Button>
            </Box>
          </Paper>
        </AdminWidget>

        <AdminWidget id="global-search" colSpan={{ xs: 12, lg: 5 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              {isFr ? 'Recherche globale' : 'Global Search'}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {isFr
                ? 'Définissez la touche utilisée avec Ctrl/Cmd pour focaliser automatiquement la barre de recherche.'
                : 'Set the key used with Ctrl/Cmd to focus the global search bar.'}
            </Typography>
            <TextField
              fullWidth
              label={isFr ? 'Touche du raccourci' : 'Shortcut key'}
              value={String(searchUiConfig.shortcutKey || '').toUpperCase()}
              inputProps={{ maxLength: 1 }}
              onChange={(e) => {
                const nextRaw = String(e.target.value || '').toLowerCase();
                const match = nextRaw.match(/[a-z0-9/]/);
                setSearchUiConfig({ shortcutKey: match ? match[0] : '' });
              }}
              helperText={isFr
                ? 'Exemple: K active Ctrl/Cmd + K'
                : 'Example: K activates Ctrl/Cmd + K'}
              sx={{ mb: 2 }}
            />
            <Chip
              label={getSearchShortcutLabel(searchUiConfig.shortcutKey, isFr)}
              size="small"
              variant="outlined"
              sx={{ mb: 2 }}
            />
            <Box>
              <Button
                variant="contained"
                startIcon={saving === 'search' ? <CircularProgress size={16} /> : <Save />}
                disabled={saving === 'search'}
                onClick={saveSearchUiConfig}
              >
                {isFr ? 'Enregistrer le raccourci de recherche' : 'Save Search Shortcut'}
              </Button>
            </Box>
          </Paper>
        </AdminWidget>

        <AdminWidget id="gdpr-defaults" colSpan={{ xs: 12, lg: 5 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              {isFr ? 'Valeurs RGPD par défaut' : 'GDPR Defaults'}
            </Typography>
            <TextField
              fullWidth
              type="number"
              label={isFr ? 'Rétention des données (jours)' : 'Data Retention (days)'}
              sx={{ mb: 2 }}
              value={gdprConfig.dataRetentionDays}
              onChange={(e) => setGdprConfig((prev) => ({ ...prev, dataRetentionDays: e.target.value }))}
            />
            <TextField
              fullWidth
              type="number"
              label={isFr ? 'Délai de grâce avant suppression (jours)' : 'Deletion Grace Period (days)'}
              sx={{ mb: 2 }}
              value={gdprConfig.deletionGracePeriodDays}
              onChange={(e) => setGdprConfig((prev) => ({ ...prev, deletionGracePeriodDays: e.target.value }))}
            />
            <Button
              variant="contained"
              startIcon={saving === 'gdpr' ? <CircularProgress size={16} /> : <Save />}
              disabled={saving === 'gdpr'}
              onClick={saveGdprConfig}
            >
              {isFr ? 'Enregistrer les valeurs RGPD' : 'Save GDPR Defaults'}
            </Button>
          </Paper>
        </AdminWidget>

        <AdminWidget id="config-keys-covered" colSpan={{ xs: 12, lg: 5 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              {isFr ? 'Clés de configuration couvertes' : 'Config Keys Covered'}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {[
                'gdpr_config',
                'onboarding_steps',
                'supported_locales',
                'search_ui_config',
                'theme_variant',
              ].map((key) => (
                <Chip key={key} size="small" label={key} variant="outlined" />
              ))}
            </Box>
          </Paper>
        </AdminWidget>

        <AdminWidget id="infrastructure-notes" colSpan={{ xs: 12 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3 }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              {isFr ? 'Notes de configuration infrastructure et secrets' : 'Infrastructure & Secrets Setup Notes'}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {isFr
                ? 'Les sections de l’ancien guide environnement sont réparties ici et dans Paiements, Support Chat et Cognito.'
                : 'Sections from the former environment guide are now distributed here and in Payments, Support Chat, and Cognito pages.'}
            </Typography>

            <Grid container spacing={2}>
              {PLATFORM_SETUP_SECTIONS.map((section) => (
                <Grid item xs={12} md={6} key={section.key}>
                  <Paper variant="outlined" sx={{ p: 2.2, height: '100%' }}>
                    <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                      {section.title[isFr ? 'fr' : 'en']}
                    </Typography>

                    <Typography variant="body2" sx={{ mb: 1 }}>
                      <strong>{isFr ? 'Où récupérer les valeurs :' : 'Where to get values:'}</strong>
                    </Typography>
                    {(section.where[isFr ? 'fr' : 'en']).map((line) => (
                      <Typography key={`${section.key}-${line}`} variant="body2" color="text.secondary">
                        - {line}
                      </Typography>
                    ))}

                    <Typography variant="body2" sx={{ mt: 1.5, mb: 1 }}>
                      <strong>{isFr ? 'Variables :' : 'Variables:'}</strong>
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 0.8, flexWrap: 'wrap', mb: 1.5 }}>
                      {section.vars.map((envVar) => (
                        <Chip key={`${section.key}-${envVar}`} size="small" variant="outlined" label={envVar} />
                      ))}
                    </Box>

                    <Typography variant="body2" sx={{ mb: 1 }}>
                      <strong>{isFr ? 'Étapes :' : 'Steps:'}</strong>
                    </Typography>
                    {(section.steps[isFr ? 'fr' : 'en']).map((line, index) => (
                      <Typography key={`${section.key}-step-${index}`} variant="body2" color="text.secondary">
                        {index + 1}. {line}
                      </Typography>
                    ))}
                  </Paper>
                </Grid>
              ))}
            </Grid>
          </Paper>
        </AdminWidget>
      </AdminWidgetGrid>
    </AdminLayout>
  );
}
