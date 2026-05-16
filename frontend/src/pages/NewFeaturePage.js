import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Typography,
  Paper,
} from '@mui/material';
import MainLayout from '../components/Layout/MainLayout';
import FeatureGate from '../components/Features/FeatureGate';

const NEW_FEATURE_KEY = 'new_feature';

export default function NewFeaturePage() {
  const { i18n, t } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');

  return (
    <MainLayout>
      <Helmet>
        <title>{`${t('nav.newFeature')} - ${t('common.appName')}`}</title>
      </Helmet>

      <Typography variant="h4" fontWeight={700} gutterBottom>
        {t('nav.newFeature')}
      </Typography>

      <FeatureGate featureKey={NEW_FEATURE_KEY}>
        <Paper variant="outlined" sx={{ p: 3, minHeight: 360 }}>
          <Box sx={{ color: 'text.secondary' }}>
            {isFr
              ? 'Page vierge réservée à votre prochaine intégration de fonctionnalité produit (par exemple, un assistant IA).'
              : 'Blank page reserved for your next product feature integration (for example, an AI assistant).'}
          </Box>
        </Paper>
      </FeatureGate>
    </MainLayout>
  );
}
