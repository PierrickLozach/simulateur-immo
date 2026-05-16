import { Box, Typography, Button, Card, CardContent, Chip } from '@mui/material';
import { Lock, Bolt } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useFeatureAccess } from '../../hooks';

/**
 * Feature gate component. Wraps children and shows upgrade prompt
 * if the user doesn't have access to the feature.
 */
export default function FeatureGate({ featureKey, children, fallback }) {
  const { i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { hasAccess, loading, reason, trial } = useFeatureAccess(featureKey);

  if (loading) return null;

  if (hasAccess) return children;

  if (fallback) return fallback;

  return (
    <Card variant="outlined" sx={{ textAlign: 'center', py: 4, px: 3, borderStyle: 'dashed' }}>
      <CardContent>
        <Lock sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
        <Typography variant="h6" fontWeight={600} gutterBottom>
          {isFr ? 'Fonctionnalité verrouillée' : 'Feature Locked'}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {reason === 'upgrade_required'
            ? (isFr ? 'Passez à une offre supérieure pour accéder à cette fonctionnalité.' : 'Upgrade your plan to access this feature.')
            : (isFr ? 'Cette fonctionnalité est actuellement indisponible.' : 'This feature is currently unavailable.')}
        </Typography>
        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
          <Button variant="contained" size="small" href="/pricing">
            {isFr ? 'Mettre à niveau l’offre' : 'Upgrade Plan'}
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}

/**
 * Inline feature badge showing access status.
 */
export function FeatureBadge({ featureKey }) {
  const { i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { hasAccess, reason, trial } = useFeatureAccess(featureKey);

  if (hasAccess && reason === 'trial' && trial) {
    return (
      <Chip
        icon={<Bolt />}
        label={isFr ? `Essai · Expire le ${new Date(trial.expiresAt).toLocaleDateString()}` : `Trial · Expires ${new Date(trial.expiresAt).toLocaleDateString()}`}
        size="small"
        color="warning"
        variant="outlined"
      />
    );
  }

  if (hasAccess) {
    return <Chip label={isFr ? 'Actif' : 'Active'} size="small" color="success" variant="outlined" />;
  }

  return <Chip icon={<Lock />} label={isFr ? 'Verrouillé' : 'Locked'} size="small" variant="outlined" />;
}
