import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import { Typography, Button } from '@mui/material';
import { Home } from '@mui/icons-material';
import MainLayout from '../components/Layout/MainLayout';
import SurfacePanel from '../components/Layout/SurfacePanel';

export default function NotFoundPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');

  return (
    <MainLayout maxWidth="sm" navbarVariant="landing" contentSx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Helmet><title>404 - {t('common.appName')}</title></Helmet>
      <SurfacePanel sx={{ p: { xs: 3.2, md: 5 }, textAlign: 'center', width: '100%' }}>
        <Typography variant="h1" fontWeight={700} color="primary" sx={{ fontSize: '8rem', lineHeight: 1 }}>
          404
        </Typography>
        <Typography variant="h4" fontWeight={600} gutterBottom>
          {t('errors.notFound')}
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
          {isFr ? 'La page que vous recherchez n’existe pas ou a été déplacée.' : 'The page you\'re looking for doesn\'t exist or has been moved.'}
        </Typography>
        <Button component={Link} to="/" variant="contained" size="large" startIcon={<Home />}>
          {isFr ? 'Retour à l’accueil' : 'Go Home'}
        </Button>
      </SurfacePanel>
    </MainLayout>
  );
}
