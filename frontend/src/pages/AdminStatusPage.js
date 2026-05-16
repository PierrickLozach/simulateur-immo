import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Box,
  Typography,
  Card,
  CardContent,
  CircularProgress,
  Chip,
  Stack,
  Button,
  Alert,
  useTheme,
  alpha,
} from '@mui/material';
import {
  Payments,
  SupportAgent,
  VpnKey,
  Settings,
  CheckCircle,
  RadioButtonUnchecked,
  Analytics,
} from '@mui/icons-material';
import AdminLayout from '../components/common/AdminLayout';
import AdminWidgetGrid, { AdminWidget } from '../components/admin/AdminWidgetGrid';
import { adminApi } from '../utils/api';

const STATUS_RANGE_KEY = 'last_week';

function StatusChip({ label, ok }) {
  return (
    <Chip
      size="small"
      label={label}
      color={ok ? 'success' : 'default'}
      variant={ok ? 'filled' : 'outlined'}
    />
  );
}

function buildQuickStartSteps({ integrations, pageViewsInRange, apiAccessInRange, isFr }) {
  const paddleReady = Boolean(integrations.payment?.paddleReady);
  const stripeReady = Boolean(integrations.payment?.stripeReady);
  const activeProvider = String(integrations.payment?.activeProvider || 'paddle').toLowerCase();
  const activePaymentReady = activeProvider === 'stripe'
    ? stripeReady
    : (activeProvider === 'paddle' ? paddleReady : (paddleReady || stripeReady));
  const supportReady = String(integrations.support?.provider || 'none').toLowerCase() !== 'none';
  const cognitoReady = Boolean(integrations.cognito?.configured);
  const auditReady = Boolean(integrations.audit?.pageTrackingEnabled)
    && (pageViewsInRange > 0 || apiAccessInRange > 0);
  const pwaReady = Boolean(
    integrations.platform?.manifestEnabled && integrations.platform?.offlinePageEnabled
  );
  const setupNotesReviewed = activePaymentReady
    && supportReady
    && cognitoReady
    && auditReady
    && pwaReady;

  return [
    {
      key: 'payments',
      completed: activePaymentReady,
      to: '/admin/integrations/payments',
      label: isFr
        ? 'Configurez le fournisseur de paiement actif et vérifiez ses IDs de prix.'
        : 'Configure active payment provider and verify its price IDs.',
    },
    {
      key: 'support',
      completed: supportReady,
      to: '/admin/integrations/support',
      label: isFr
        ? 'Configurez le widget de support Zendesk (ou Chatwoot).'
        : 'Configure Zendesk (or Chatwoot) support widget.',
    },
    {
      key: 'cognito',
      completed: cognitoReady,
      to: '/admin/integrations/cognito',
      label: isFr
        ? 'Validez le domaine Cognito, les fournisseurs sociaux et les politiques MFA.'
        : 'Validate Cognito domain, social providers, and MFA policies.',
    },
    {
      key: 'audit',
      completed: auditReady,
      to: '/admin/audit',
      label: isFr
        ? 'Vérifiez les journaux d’audit pour suivre les vues de pages et actions API.'
        : 'Review audit logs to monitor user page views and API actions.',
    },
    {
      key: 'notes',
      completed: setupNotesReviewed,
      to: '/admin/settings/platform',
      label: isFr
        ? 'Consultez les notes de configuration sur chaque page admin avant déploiement.'
        : 'Review setup notes on each admin page before deploy.',
    },
    {
      key: 'pwa',
      completed: pwaReady,
      to: '/offline',
      label: isFr
        ? 'Testez l’installation PWA et la page de démonstration hors ligne.'
        : 'Test PWA installability and the offline sample page.',
    },
  ];
}

export default function AdminStatusPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const theme = useTheme();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isActive = true;

    const fetchStatus = async () => {
      setLoading(true);
      setErrorMessage('');
      try {
        const response = await adminApi.getDashboard({ range: STATUS_RANGE_KEY });
        if (!isActive) return;
        setStats(response?.data?.data || null);
      } catch (error) {
        if (!isActive) return;
        setErrorMessage(
          error?.response?.data?.error?.message
            || (isFr ? 'Impossible de charger le statut admin.' : 'Failed to load admin status.')
        );
      } finally {
        if (isActive) setLoading(false);
      }
    };

    fetchStatus();
    return () => {
      isActive = false;
    };
  }, [isFr]);

  const integrations = useMemo(() => stats?.integrations || {}, [stats?.integrations]);
  const pageViewsInRange = Number(integrations.audit?.pageViewsInRange ?? 0);
  const apiAccessInRange = Number(integrations.audit?.apiAccessInRange ?? 0);
  const activeRangeLabel = isFr ? 'Dernière semaine' : 'Last week';

  const quickStartSteps = useMemo(() => buildQuickStartSteps({
    integrations,
    pageViewsInRange,
    apiAccessInRange,
    isFr,
  }), [integrations, pageViewsInRange, apiAccessInRange, isFr]);

  const completedSteps = useMemo(
    () => quickStartSteps.filter((step) => step.completed).length,
    [quickStartSteps]
  );

  if (loading) {
    return (
      <AdminLayout>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <Helmet><title>{t('admin.status')} - {t('common.appName')}</title></Helmet>
      <Typography variant="h4" fontWeight={700} gutterBottom>{t('admin.status')}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {isFr
          ? 'Centralisez l’état des intégrations et suivez les étapes de mise en service.'
          : 'Track integration readiness and rollout completion in one place.'}
      </Typography>

      {errorMessage ? (
        <Alert severity="error" sx={{ mb: 2.2 }}>{errorMessage}</Alert>
      ) : null}

      <AdminWidgetGrid pageKey="admin-status" gap={2.2}>
        <AdminWidget id="integration-readiness" colSpan={{ xs: 12, xl: 7 }}>
          <Card data-admin-widget-card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} gutterBottom>
                {isFr ? 'État des intégrations' : 'Integration Readiness'}
              </Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
                <StatusChip label={`Paddle ${integrations.payment?.paddleReady ? (isFr ? 'Prêt' : 'Ready') : (isFr ? 'Non prêt' : 'Not Ready')}`} ok={integrations.payment?.paddleReady} />
                <StatusChip label={`Stripe ${integrations.payment?.stripeReady ? (isFr ? 'Prêt' : 'Ready') : (isFr ? 'Non prêt' : 'Not Ready')}`} ok={integrations.payment?.stripeReady} />
                <StatusChip label={`Zendesk ${integrations.zendesk?.ready ? (isFr ? 'Prêt' : 'Ready') : (isFr ? 'Non prêt' : 'Not Ready')}`} ok={integrations.zendesk?.ready} />
                <StatusChip label={`Chatwoot ${integrations.chatwoot?.ready ? (isFr ? 'Prêt' : 'Ready') : (isFr ? 'Non prêt' : 'Not Ready')}`} ok={integrations.chatwoot?.ready} />
                <StatusChip label={`Cognito ${integrations.cognito?.configured ? (isFr ? 'Configuré' : 'Configured') : (isFr ? 'Non configuré' : 'Not Configured')}`} ok={integrations.cognito?.configured} />
                <StatusChip label={`${isFr ? 'Fournisseur support' : 'Support Provider'} ${String(integrations.support?.provider || 'none').toUpperCase()}`} ok={integrations.support?.provider !== 'none'} />
                <StatusChip label={`${isFr ? 'Suivi audit pages' : 'Audit Page Tracking'} ${integrations.audit?.pageTrackingEnabled ? (isFr ? 'Actif' : 'On') : (isFr ? 'Inactif' : 'Off')}`} ok={integrations.audit?.pageTrackingEnabled} />
                <StatusChip label={`PWA Manifest ${integrations.platform?.manifestEnabled ? (isFr ? 'Actif' : 'On') : (isFr ? 'Inactif' : 'Off')}`} ok={integrations.platform?.manifestEnabled} />
                <StatusChip label={`${isFr ? 'Page hors ligne' : 'Offline Page'} ${integrations.platform?.offlinePageEnabled ? (isFr ? 'Active' : 'On') : (isFr ? 'Inactive' : 'Off')}`} ok={integrations.platform?.offlinePageEnabled} />
              </Stack>

              <Alert severity="info" sx={{ mb: 2 }}>
                {isFr ? 'Fournisseur de paiement actif :' : 'Active payment provider:'} <strong>{String(integrations.payment?.activeProvider || 'paddle').toUpperCase()}</strong>
                {' '} ({isFr ? 'secours' : 'fallback'}: <strong>{String(integrations.payment?.fallbackProvider || 'stripe').toUpperCase()}</strong>)
              </Alert>
              <Alert severity="success" sx={{ mb: 2 }}>
                {isFr ? `Volume d'audit (${activeRangeLabel}) :` : `Audit volume (${activeRangeLabel}):`} <strong>{pageViewsInRange}</strong> {isFr ? 'vues de pages' : 'page views'},
                {' '}<strong>{apiAccessInRange}</strong> {isFr ? 'accès API authentifiés' : 'authenticated API accesses'}.
              </Alert>

              <Box
                sx={{
                  display: 'grid',
                  gap: 1.5,
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' },
                }}
              >
                <Box>
                  <Button component={RouterLink} to="/admin/integrations/payments" fullWidth variant="outlined" startIcon={<Payments />}>
                    {t('admin.payments')}
                  </Button>
                </Box>
                <Box>
                  <Button component={RouterLink} to="/admin/integrations/support" fullWidth variant="outlined" startIcon={<SupportAgent />}>
                    {t('admin.supportChat')}
                  </Button>
                </Box>
                <Box>
                  <Button component={RouterLink} to="/admin/integrations/cognito" fullWidth variant="outlined" startIcon={<VpnKey />}>
                    {t('admin.cognito')}
                  </Button>
                </Box>
                <Box>
                  <Button component={RouterLink} to="/admin/audit" fullWidth variant="outlined" startIcon={<Analytics />}>
                    {t('admin.auditLogs')}
                  </Button>
                </Box>
                <Box>
                  <Button component={RouterLink} to="/admin/settings/platform" fullWidth variant="outlined" startIcon={<Settings />}>
                    {t('admin.general')}
                  </Button>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </AdminWidget>

        <AdminWidget id="admin-quick-start" colSpan={{ xs: 12, xl: 5 }}>
          <Card data-admin-widget-card sx={{ height: '100%' }}>
            <CardContent>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.8 }}>
                <Typography variant="h6" fontWeight={700}>
                  {isFr ? 'Démarrage rapide admin' : 'Admin Quick Start'}
                </Typography>
                <Chip
                  size="small"
                  color={completedSteps === quickStartSteps.length ? 'success' : 'default'}
                  label={`${completedSteps}/${quickStartSteps.length} ${isFr ? 'terminées' : 'completed'}`}
                />
              </Stack>

              <Stack spacing={1}>
                {quickStartSteps.map((step, index) => (
                  <Button
                    key={step.key}
                    component={RouterLink}
                    to={step.to}
                    variant="text"
                    sx={{
                      justifyContent: 'flex-start',
                      textTransform: 'none',
                      px: 1,
                      py: 0.95,
                      borderRadius: 1.5,
                      border: '1px solid',
                      borderColor: alpha(theme.palette.text.primary, step.completed ? 0.16 : 0.1),
                      backgroundColor: step.completed
                        ? alpha(theme.palette.success.main, 0.12)
                        : alpha(theme.palette.background.default, 0.45),
                      '&:hover': {
                        backgroundColor: step.completed
                          ? alpha(theme.palette.success.main, 0.2)
                          : alpha(theme.palette.action.hover, 0.28),
                      },
                    }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center">
                      {step.completed ? (
                        <CheckCircle sx={{ color: 'success.main', fontSize: 19 }} />
                      ) : (
                        <RadioButtonUnchecked sx={{ color: 'text.disabled', fontSize: 18 }} />
                      )}
                      <Typography variant="body2" color="text.primary" textAlign="left">
                        {`${index + 1}. ${step.label}`}
                      </Typography>
                    </Stack>
                  </Button>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </AdminWidget>
      </AdminWidgetGrid>
    </AdminLayout>
  );
}
