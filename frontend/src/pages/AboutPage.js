import { Helmet } from 'react-helmet-async';
import {
  alpha,
  Box,
  Grid,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import MainLayout from '../components/Layout/MainLayout';
import SurfacePanel from '../components/Layout/SurfacePanel';

const pillars = [
  {
    title: 'Product',
    body: 'React SSR experience with deliberate UX patterns, multilingual support, and accessibility-first defaults.',
  },
  {
    title: 'Platform',
    body: 'Serverless AWS architecture with Lambda, API Gateway, Aurora PostgreSQL, and operational observability.',
  },
  {
    title: 'Trust',
    body: 'GDPR tooling, strong audit coverage, and secure-by-default controls built into the core template.',
  },
];

export default function AboutPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const localizedPillars = isFr
    ? [
        {
          title: 'Produit',
          body: 'Expérience React SSR avec UX soignée, support multilingue et accessibilité par défaut.',
        },
        {
          title: 'Plateforme',
          body: 'Architecture AWS serverless avec Lambda, API Gateway, Aurora PostgreSQL et observabilité opérationnelle.',
        },
        {
          title: 'Confiance',
          body: 'Outillage RGPD, couverture d’audit solide et contrôles sécurisés par défaut dans le socle.',
        },
      ]
    : pillars;

  return (
    <MainLayout navbarVariant="landing">
      <Helmet>
        <title>{t('footer.about')} - {t('common.appName')}</title>
      </Helmet>

      <Box sx={{ textAlign: 'center', mb: { xs: 4, md: 5 } }}>
        <Typography variant="h2">{t('footer.about')}</Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mt: 1.7, maxWidth: 760, mx: 'auto' }}>
          {isFr
            ? 'Base SaaS Portal est une fondation full-stack réutilisable conçue pour les équipes qui veulent aller vite sans sacrifier la qualité, la sécurité ni la clarté opérationnelle.'
            : 'Base SaaS Portal is a reusable full-stack foundation designed for teams that want speed without sacrificing polish, security, or operational clarity.'}
        </Typography>
      </Box>

      <Grid container spacing={2.2}>
        {localizedPillars.map((pillar) => (
          <Grid item xs={12} md={4} key={pillar.title}>
            <SurfacePanel sx={{ p: 3, height: '100%' }}>
              <Typography variant="h5" gutterBottom>{pillar.title}</Typography>
              <Typography variant="body2" color="text.secondary">{pillar.body}</Typography>
            </SurfacePanel>
          </Grid>
        ))}
      </Grid>

      <SurfacePanel
        sx={(theme) => ({
          mt: 2.3,
          p: { xs: 2.3, md: 2.7 },
          backgroundColor: alpha(theme.palette.background.paper, 0.66),
        })}
      >
        <Typography variant="h6" gutterBottom>{isFr ? 'Principe de design' : 'Design Principle'}</Typography>
        <Typography variant="body2" color="text.secondary">
          {isFr
            ? 'Structure claire, langage visuel maîtrisé et valeurs par défaut pertinentes. L’objectif est de proposer un modèle premium et apaisé, tout en restant simple à adapter pour les équipes d’ingénierie.'
            : 'Clear structure, disciplined visual language, and purposeful defaults. The goal is to provide a template that feels calm and premium while remaining straightforward for engineering teams to adapt.'}
        </Typography>
      </SurfacePanel>
    </MainLayout>
  );
}
