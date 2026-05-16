import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import { Box, Typography, Button } from '@mui/material';
import { CheckCircleOutline } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import MainLayout from '../components/Layout/MainLayout';
import SurfacePanel from '../components/Layout/SurfacePanel';
import { useAuth } from '../contexts/AuthContext';

export default function PaymentSuccessPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { loadUser } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  useEffect(() => {
    // Reload user data to get updated subscription
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('pendingPlanTier');
    }
    loadUser().then(() => {
      enqueueSnackbar(isFr ? 'Abonnement activé avec succès !' : 'Subscription activated successfully!', { variant: 'success' });
    });
  }, [loadUser, enqueueSnackbar, isFr]);

  return (
    <MainLayout maxWidth="sm" contentSx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Helmet><title>{`${isFr ? 'Paiement réussi' : 'Payment Successful'} - ${t('common.appName')}`}</title></Helmet>
      <SurfacePanel sx={{ p: { xs: 3.2, md: 4.4 }, textAlign: 'center', width: '100%' }}>
        <CheckCircleOutline color="success" sx={{ fontSize: 72, mb: 2 }} />
        <Typography variant="h3" fontWeight={700} gutterBottom>{isFr ? 'Paiement réussi !' : 'Payment Successful!'}</Typography>
        <Typography variant="h6" color="text.secondary" sx={{ mb: 4 }}>
          {isFr ? 'Merci pour la mise à niveau de votre offre. Vos nouvelles fonctionnalités sont maintenant disponibles.' : 'Thank you for upgrading your plan. Your new features are now available.'}
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Button component={Link} to="/dashboard" variant="contained" size="large">
            {isFr ? 'Aller au tableau de bord' : 'Go to Dashboard'}
          </Button>
          <Button component={Link} to="/pricing" variant="outlined" size="large">
            {isFr ? 'Voir les détails de l’offre' : 'View Plan Details'}
          </Button>
        </Box>
      </SurfacePanel>
    </MainLayout>
  );
}
