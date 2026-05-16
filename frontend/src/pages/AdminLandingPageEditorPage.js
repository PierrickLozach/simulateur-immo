import { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  Grid,
  Paper,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { Launch, Refresh, Save } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useSnackbar } from 'notistack';
import AdminLayout from '../components/common/AdminLayout';
import AdminWidgetGrid, { AdminWidget } from '../components/admin/AdminWidgetGrid';
import { adminApi } from '../utils/api';
import {
  createDefaultLandingPageConfig,
  getLandingSectionPath,
  LANDING_SECTION_METADATA,
  mergeLandingPageConfigWithDefaultText,
} from '../utils/landingPageConfig';

function cloneConfig(value) {
  return JSON.parse(JSON.stringify(value || createDefaultLandingPageConfig()));
}

function buildLandingSectionDefaultText(tEn, tFr) {
  return {
    hero: {
      title: {
        en: tEn('landing.hero.title'),
        fr: tFr('landing.hero.title'),
      },
      subtitle: {
        en: tEn('landing.hero.subtitle'),
        fr: tFr('landing.hero.subtitle'),
      },
    },
    ux: {
      title: {
        en: 'Make every click feel obvious',
        fr: 'Rendez chaque action évidente',
      },
      subtitle: {
        en: 'Clear flows, sharp hierarchy, and mobile-first screens that reduce hesitation.',
        fr: 'Des parcours clairs, une hiérarchie nette et des écrans mobile-first qui réduisent l’hésitation.',
      },
    },
    analytics: {
      title: {
        en: 'See what drives signups',
        fr: 'Voyez ce qui génère des inscriptions',
      },
      subtitle: {
        en: 'Track the numbers that move activation, conversion, and retention.',
        fr: 'Suivez les chiffres qui font bouger activation, conversion et rétention.',
      },
    },
    email: {
      title: {
        en: 'Turn signups into momentum',
        fr: 'Transformez les inscriptions en élan',
      },
      subtitle: {
        en: 'Capture leads, send sharper campaigns, and automate follow-up.',
        fr: 'Captez des leads, envoyez des campagnes plus nettes et automatisez le suivi.',
      },
    },
    design: {
      title: {
        en: 'Look credible from first glance',
        fr: 'Soyez crédible dès le premier regard',
      },
      subtitle: {
        en: 'A cleaner brand system builds trust before the demo starts.',
        fr: 'Un système de marque plus net crée la confiance avant même la démo.',
      },
    },
    requirements: {
      title: {
        en: 'Built for mobile, speed, and trust',
        fr: 'Pensé pour le mobile, la vitesse et la confiance',
      },
      subtitle: {
        en: 'Performance, accessibility, SEO, and clarity are handled upfront.',
        fr: 'Performance, accessibilité, SEO et clarté sont traités dès le départ.',
      },
    },
    features: {
      title: {
        en: tEn('landing.features.title'),
        fr: tFr('landing.features.title'),
      },
      subtitle: {
        en: tEn('landing.features.subtitle'),
        fr: tFr('landing.features.subtitle'),
      },
    },
    proof: {
      title: {
        en: 'Show proof, not promises',
        fr: 'Montrez des preuves, pas des promesses',
      },
      subtitle: {
        en: 'Use customer wins, trust markers, and a clear next step.',
        fr: 'Utilisez des résultats clients, des marqueurs de confiance et une suite claire.',
      },
    },
    audit: {
      title: {
        en: 'Your homepage should sell in seconds',
        fr: 'Votre homepage doit convaincre en quelques secondes',
      },
      subtitle: {
        en: 'Get a focused audit with the fastest fixes for clarity and conversion.',
        fr: 'Recevez un audit ciblé avec les corrections les plus rapides pour la clarté et la conversion.',
      },
    },
    pricing: {
      title: {
        en: tEn('landing.pricing.title'),
        fr: tFr('landing.pricing.title'),
      },
      subtitle: {
        en: tEn('landing.pricing.subtitle'),
        fr: tFr('landing.pricing.subtitle'),
      },
    },
    resources: {
      title: {
        en: 'Insights for SaaS teams',
        fr: 'Des insights pour les équipes SaaS',
      },
      subtitle: {
        en: 'Short reads on product, growth, and delivery.',
        fr: 'Des formats courts sur le produit, la croissance et l’exécution.',
      },
    },
    cta: {
      title: {
        en: tEn('landing.cta.title'),
        fr: tFr('landing.cta.title'),
      },
      subtitle: {
        en: tEn('landing.cta.subtitle'),
        fr: tFr('landing.cta.subtitle'),
      },
    },
  };
}

const SECTION_LABELS = {
  hero: { en: 'Hero', fr: 'Hero' },
  ux: { en: 'UX', fr: 'UX' },
  analytics: { en: 'Analytics', fr: 'Analytics' },
  email: { en: 'Email Marketing', fr: 'Email Marketing' },
  design: { en: 'Modern Design', fr: 'Design moderne' },
  requirements: { en: '2026 Standards', fr: 'Standards 2026' },
  features: { en: 'Features', fr: 'Fonctionnalités' },
  proof: { en: 'Proof & Trust', fr: 'Preuves et confiance' },
  audit: { en: 'Homepage Audit', fr: 'Audit homepage' },
  pricing: { en: 'Pricing', fr: 'Tarification' },
  resources: { en: 'Resources', fr: 'Ressources' },
  cta: { en: 'Final CTA', fr: 'CTA final' },
};

const SECTION_HINTS = {
  hero: {
    en: 'Top fold message and main conversion action.',
    fr: 'Message principal au-dessus de la ligne de flottaison et action clé.',
  },
  ux: {
    en: 'User experience principles and engagement guidance.',
    fr: 'Principes UX et guidance d’engagement.',
  },
  analytics: {
    en: 'Metrics, tracking strategy, and optimization framework.',
    fr: 'Métriques, tracking et optimisation pilotée par la donnée.',
  },
  email: {
    en: 'Email lead capture, newsletter quality, and automations.',
    fr: 'Capture email, newsletters et automatisations.',
  },
  design: {
    en: 'Visual direction, branding consistency, and design tooling.',
    fr: 'Direction visuelle, cohérence branding et outils design.',
  },
  requirements: {
    en: 'Core website standards summary.',
    fr: 'Synthèse des standards web prioritaires.',
  },
  features: {
    en: 'Core product capabilities section.',
    fr: 'Section des capacités produit principales.',
  },
  proof: {
    en: 'Trust signals and social proof content.',
    fr: 'Signaux de confiance et preuve sociale.',
  },
  audit: {
    en: 'Homepage audit callout block.',
    fr: 'Bloc d’appel à l’audit de homepage.',
  },
  pricing: {
    en: 'Pricing plans block on the landing page.',
    fr: 'Bloc tarifaire sur la landing page.',
  },
  resources: {
    en: 'Blog/resources preview block.',
    fr: 'Bloc de ressources et aperçu blog.',
  },
  cta: {
    en: 'Final conversion section at the bottom.',
    fr: 'Section de conversion finale en bas de page.',
  },
};

export default function AdminLandingPageEditorPage() {
  const { i18n, t } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [autoSavingSection, setAutoSavingSection] = useState('');
  const [config, setConfig] = useState(() => createDefaultLandingPageConfig());
  const [initialConfig, setInitialConfig] = useState(() => createDefaultLandingPageConfig());

  const defaultSectionText = useMemo(() => {
    const tEn = i18n.getFixedT('en');
    const tFr = i18n.getFixedT('fr');
    return buildLandingSectionDefaultText(tEn, tFr);
  }, [i18n]);

  const sectionMetadata = useMemo(
    () => LANDING_SECTION_METADATA.map((section) => ({
      ...section,
      label: SECTION_LABELS[section.key]?.[isFr ? 'fr' : 'en'] || section.key,
      hint: SECTION_HINTS[section.key]?.[isFr ? 'fr' : 'en'] || '',
    })),
    [isFr]
  );

  useEffect(() => {
    const loadLandingConfig = async () => {
      try {
        const response = await adminApi.getConfig({ category: 'landing' });
        const configs = response.data?.data || [];
        const landingRawValue = configs.find((item) => item.key === 'landing_page_config')?.value;
        const mergedConfig = mergeLandingPageConfigWithDefaultText(landingRawValue, defaultSectionText);
        setConfig(cloneConfig(mergedConfig));
        setInitialConfig(cloneConfig(mergedConfig));
      } catch (error) {
        enqueueSnackbar(
          isFr ? 'Impossible de charger l’éditeur de landing page.' : 'Failed to load landing page editor settings.',
          { variant: 'error' }
        );
        const fallbackConfig = mergeLandingPageConfigWithDefaultText(createDefaultLandingPageConfig(), defaultSectionText);
        setConfig(cloneConfig(fallbackConfig));
        setInitialConfig(cloneConfig(fallbackConfig));
      } finally {
        setLoading(false);
      }
    };

    loadLandingConfig();
  }, [defaultSectionText, enqueueSnackbar, isFr]);

  const persistConfig = async (nextConfig, { manual = false, successMessage = '' } = {}) => {
    if (manual) setSaving(true);
    try {
      await adminApi.updateConfig({
        key: 'landing_page_config',
        category: 'landing',
        value: nextConfig,
      });
      setInitialConfig(cloneConfig(nextConfig));
      if (successMessage) {
        enqueueSnackbar(successMessage, { variant: 'success' });
      }
      return true;
    } catch (error) {
      const status = Number(error?.response?.status);
      if (status === 401 || status === 403) {
        enqueueSnackbar(
          isFr ? 'Votre session a expiré. Veuillez vous reconnecter.' : 'Your session expired. Please sign in again.',
          { variant: 'warning' }
        );
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
        return false;
      }

      enqueueSnackbar(
        error.response?.data?.error?.message
          || (isFr ? 'Impossible d’enregistrer la configuration de la landing page.' : 'Failed to save landing page configuration.'),
        { variant: 'error' }
      );
      return false;
    } finally {
      if (manual) setSaving(false);
    }
  };

  const updateSection = (key, patch, options = {}) => {
    const { persist = false } = options;
    const nextConfig = {
      ...config,
      sections: {
        ...config.sections,
        [key]: {
          ...(config.sections?.[key] || {}),
          ...patch,
        },
      },
    };

    setConfig(nextConfig);

    if (persist) {
      setAutoSavingSection(key);
      void persistConfig(nextConfig).finally(() => {
        setAutoSavingSection((current) => (current === key ? '' : current));
      });
    }
  };

  const updateSectionText = (key, field, locale, value) => {
    setConfig((prev) => ({
      ...prev,
      sections: {
        ...prev.sections,
        [key]: {
          ...prev.sections[key],
          [field]: {
            ...prev.sections[key][field],
            [locale]: value,
          },
        },
      },
    }));
  };

  const saveConfig = async () => {
    await persistConfig(config, {
      manual: true,
      successMessage: isFr ? 'Configuration de la landing page enregistrée.' : 'Landing page configuration saved.',
    });
  };

  const resetEditor = () => {
    setConfig(cloneConfig(initialConfig));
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
        <title>{`${isFr ? 'Éditeur landing page' : 'Landing Page Editor'} - ${t('common.appName')}`}</title>
      </Helmet>

      <Typography variant="h4" fontWeight={700} gutterBottom>
        {isFr ? 'Éditeur landing page' : 'Landing Page Editor'}
      </Typography>

      <Alert severity="info" sx={{ mb: 3 }}>
        {isFr
          ? 'Personnalisez les titres/sous-titres et activez/désactivez chaque section de la landing. Les liens du toolbar public suivent automatiquement les sections actives.'
          : 'Customize titles/subtitles and toggle visibility for each landing section. Public toolbar links automatically follow active sections.'}
      </Alert>

      <Box sx={{ display: 'flex', gap: 1.2, flexWrap: 'wrap', mb: 2.5 }}>
        <Button
          component="a"
          href="/#home"
          target="_blank"
          rel="noreferrer"
          variant="outlined"
          startIcon={<Launch />}
        >
          {isFr ? 'Ouvrir la landing page' : 'Open landing page'}
        </Button>
        <Button
          variant="outlined"
          color="inherit"
          startIcon={<Refresh />}
          onClick={resetEditor}
          disabled={saving}
        >
          {isFr ? 'Réinitialiser les valeurs' : 'Reset values'}
        </Button>
        <Button
          variant="contained"
          startIcon={saving ? <CircularProgress size={16} /> : <Save />}
          onClick={saveConfig}
          disabled={saving}
        >
          {isFr ? 'Enregistrer la configuration' : 'Save configuration'}
        </Button>
      </Box>

      <AdminWidgetGrid pageKey="admin-settings-landing" gap={2.2}>
        {sectionMetadata.map((section) => {
          const sectionState = config.sections?.[section.key] || {};
          return (
            <AdminWidget key={section.key} id={`landing-${section.key}`} colSpan={{ xs: 12 }}>
              <Paper data-admin-widget-card variant="outlined" sx={{ p: 2.2 }}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box>
                    <Typography variant="h6" fontWeight={700}>
                      {section.label}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {section.hint}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
                    <Button
                      size="small"
                      component="a"
                      href={getLandingSectionPath(section.key)}
                      target="_blank"
                      rel="noreferrer"
                      variant="text"
                      startIcon={<Launch fontSize="small" />}
                    >
                      {isFr ? 'Voir la section' : 'View section'}
                    </Button>
                    <FormControlLabel
                      control={(
                        <Switch
                          checked={sectionState.enabled !== false}
                          disabled={saving || autoSavingSection === section.key}
                          onChange={(event) => updateSection(
                            section.key,
                            { enabled: event.target.checked },
                            { persist: true }
                          )}
                        />
                      )}
                      label={(autoSavingSection === section.key)
                        ? (isFr ? 'Enregistrement…' : 'Saving…')
                        : (isFr ? 'Visible' : 'Visible')}
                    />
                  </Box>
                </Box>

                <Grid container spacing={1.3} sx={{ mt: 0.2 }}>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      label={isFr ? 'Titre (anglais)' : 'Title (English)'}
                      value={sectionState.title?.en || ''}
                      onChange={(event) => updateSectionText(section.key, 'title', 'en', event.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      label={isFr ? 'Titre (français)' : 'Title (French)'}
                      value={sectionState.title?.fr || ''}
                      onChange={(event) => updateSectionText(section.key, 'title', 'fr', event.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      multiline
                      minRows={2}
                      label={isFr ? 'Sous-titre (anglais)' : 'Subtitle (English)'}
                      value={sectionState.subtitle?.en || ''}
                      onChange={(event) => updateSectionText(section.key, 'subtitle', 'en', event.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      multiline
                      minRows={2}
                      label={isFr ? 'Sous-titre (français)' : 'Subtitle (French)'}
                      value={sectionState.subtitle?.fr || ''}
                      onChange={(event) => updateSectionText(section.key, 'subtitle', 'fr', event.target.value)}
                    />
                  </Grid>
                </Grid>
              </Paper>
            </AdminWidget>
          );
        })}
      </AdminWidgetGrid>
    </AdminLayout>
  );
}
