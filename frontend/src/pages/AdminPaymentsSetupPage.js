import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Box,
  Typography,
  Paper,
  Grid,
  TextField,
  Button,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  Chip,
  Stack,
} from '@mui/material';
import { Save, PlayArrow } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import AdminLayout from '../components/common/AdminLayout';
import AdminWidgetGrid, { AdminWidget } from '../components/admin/AdminWidgetGrid';
import { adminApi } from '../utils/api';

function parseValue(value, fallback = {}) {
  if (!value) return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch (_) {
      return fallback;
    }
  }
  return value;
}

function isProviderReady(config) {
  const plans = config?.plans || {};
  return Object.values(plans).some((plan) => Boolean(plan?.priceId));
}

export default function AdminPaymentsSetupPage() {
  const { i18n, t } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [activeProvider, setActiveProvider] = useState('paddle');
  const [fallbackProvider, setFallbackProvider] = useState('stripe');
  const [paddleConfig, setPaddleConfig] = useState({ sandbox: true, vendorId: '', plans: {} });
  const [stripeConfig, setStripeConfig] = useState({ plans: {} });

  const paddleReady = useMemo(() => isProviderReady(paddleConfig), [paddleConfig]);
  const stripeReady = useMemo(() => isProviderReady(stripeConfig), [stripeConfig]);

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const response = await adminApi.getConfig({ category: 'payment' });
        const configs = response.data?.data || [];
        const byKey = Object.fromEntries(configs.map((cfg) => [cfg.key, parseValue(cfg.value)]));
        const provider = byKey.payment_provider || {};

        setActiveProvider(String(provider.active || 'paddle').toLowerCase());
        setFallbackProvider(String(provider.fallback || 'stripe').toLowerCase());
        setPaddleConfig(byKey.paddle_config || { sandbox: true, vendorId: '', plans: {} });
        setStripeConfig(byKey.stripe_config || { plans: {} });
      } catch (error) {
        enqueueSnackbar(isFr ? 'Impossible de charger les paramètres de paiement.' : 'Failed to load payment settings.', { variant: 'error' });
      } finally {
        setLoading(false);
      }
    };

    fetchConfig();
  }, [enqueueSnackbar, isFr]);

  const setPlanPriceId = (provider, key, priceId) => {
    if (provider === 'paddle') {
      setPaddleConfig((prev) => ({
        ...prev,
        plans: {
          ...(prev.plans || {}),
          [key]: {
            ...((prev.plans || {})[key] || {}),
            priceId,
          },
        },
      }));
      return;
    }

    setStripeConfig((prev) => ({
      ...prev,
      plans: {
        ...(prev.plans || {}),
        [key]: {
          ...((prev.plans || {})[key] || {}),
          priceId,
        },
      },
    }));
  };

  const savePaymentProvider = async () => {
    setSaving('provider');
    try {
      await adminApi.updateConfig({
        key: 'payment_provider',
        category: 'payment',
        value: {
          active: activeProvider,
          fallback: fallbackProvider,
        },
      });
      enqueueSnackbar(isFr ? 'Paramètres des fournisseurs de paiement enregistrés.' : 'Payment provider settings saved.', { variant: 'success' });
    } catch (error) {
      enqueueSnackbar(error.response?.data?.error?.message || (isFr ? 'Impossible d’enregistrer les paramètres du fournisseur.' : 'Failed to save provider settings.'), { variant: 'error' });
    } finally {
      setSaving('');
    }
  };

  const saveProviderConfig = async (provider) => {
    const key = provider === 'paddle' ? 'paddle_config' : 'stripe_config';
    const value = provider === 'paddle' ? paddleConfig : stripeConfig;
    setSaving(key);
    try {
      await adminApi.updateConfig({
        key,
        category: 'payment',
        value,
      });
      enqueueSnackbar(isFr ? `Configuration ${provider === 'paddle' ? 'Paddle' : 'Stripe'} enregistrée.` : `${provider === 'paddle' ? 'Paddle' : 'Stripe'} configuration saved.`, { variant: 'success' });
    } catch (error) {
      enqueueSnackbar(error.response?.data?.error?.message || (isFr ? 'Impossible d’enregistrer les paramètres de paiement.' : 'Failed to save payment settings.'), { variant: 'error' });
    } finally {
      setSaving('');
    }
  };

  const runTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const response = await adminApi.testIntegration('payments');
      const result = response.data?.data;
      setTestResult(result);
      enqueueSnackbar(result?.passed ? (isFr ? 'Test d’intégration des paiements réussi.' : 'Payments integration test passed.') : (isFr ? 'Le test d’intégration des paiements a échoué.' : 'Payments integration test failed.'), {
        variant: result?.passed ? 'success' : 'warning',
      });
    } catch (error) {
      enqueueSnackbar(error.response?.data?.error?.message || (isFr ? 'Impossible de tester l’intégration des paiements.' : 'Failed to test payments integration.'), { variant: 'error' });
    } finally {
      setTesting(false);
    }
  };

  const plans = [
    { key: 'pro_monthly', label: isFr ? 'Pro Mensuel' : 'Pro Monthly' },
    { key: 'pro_yearly', label: isFr ? 'Pro Annuel' : 'Pro Yearly' },
    { key: 'enterprise_monthly', label: isFr ? 'Entreprise Mensuel' : 'Enterprise Monthly' },
    { key: 'enterprise_yearly', label: isFr ? 'Entreprise Annuel' : 'Enterprise Yearly' },
  ];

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
        <title>{`${t('admin.payments')} - ${t('common.appName')}`}</title>
      </Helmet>

      <Typography variant="h4" fontWeight={700} gutterBottom>
        {t('admin.payments')}
      </Typography>

      <Alert severity="info" sx={{ mb: 3 }}>
        {isFr
          ? 'Paddle est le fournisseur recommandé pour la gestion fiscale. Configurez Paddle et Stripe, puis choisissez le fournisseur actif et de secours. Toutes les instructions de récupération des clés sont ci-dessous.'
          : 'Paddle is the recommended provider for tax handling. Configure both Paddle and Stripe, then choose your active provider and fallback. All key/secret sourcing guidance is included below.'}
      </Alert>

      <AdminWidgetGrid pageKey="admin-integrations-payments" gap={3}>
        <AdminWidget id="provider-selection" colSpan={{ xs: 12, lg: 5 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              {isFr ? 'Sélection du fournisseur' : 'Provider Selection'}
            </Typography>
            <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
              <Chip label={`Paddle ${paddleReady ? (isFr ? 'Prêt' : 'Ready') : (isFr ? 'Non prêt' : 'Not Ready')}`} color={paddleReady ? 'success' : 'default'} size="small" />
              <Chip label={`Stripe ${stripeReady ? (isFr ? 'Prêt' : 'Ready') : (isFr ? 'Non prêt' : 'Not Ready')}`} color={stripeReady ? 'success' : 'default'} size="small" />
            </Stack>
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>{isFr ? 'Fournisseur actif' : 'Active Provider'}</InputLabel>
              <Select value={activeProvider} label={isFr ? 'Fournisseur actif' : 'Active Provider'} onChange={(e) => setActiveProvider(e.target.value)}>
                <MenuItem value="paddle">Paddle</MenuItem>
                <MenuItem value="stripe">Stripe</MenuItem>
              </Select>
            </FormControl>
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>{isFr ? 'Fournisseur de secours' : 'Fallback Provider'}</InputLabel>
              <Select value={fallbackProvider} label={isFr ? 'Fournisseur de secours' : 'Fallback Provider'} onChange={(e) => setFallbackProvider(e.target.value)}>
                <MenuItem value="paddle">Paddle</MenuItem>
                <MenuItem value="stripe">Stripe</MenuItem>
              </Select>
            </FormControl>
            <Button
              variant="contained"
              startIcon={saving === 'provider' ? <CircularProgress size={16} /> : <Save />}
              disabled={saving === 'provider'}
              onClick={savePaymentProvider}
            >
              {isFr ? 'Enregistrer la sélection' : 'Save Provider Selection'}
            </Button>
            <Button
              sx={{ ml: 1 }}
              variant="outlined"
              startIcon={testing ? <CircularProgress size={16} /> : <PlayArrow />}
              disabled={testing}
              onClick={runTest}
            >
              {isFr ? 'Tester la connexion paiements' : 'Test Payments Connection'}
            </Button>
            {testResult && (
              <Alert severity={testResult.passed ? 'success' : 'warning'} sx={{ mt: 2 }}>
                {testResult.message}
              </Alert>
            )}
          </Paper>
        </AdminWidget>

        <AdminWidget id="payments-notes" colSpan={{ xs: 12, lg: 5 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              {isFr ? 'Notes d’intégration des paiements' : 'Payment Integration Notes'}
            </Typography>
            <Typography variant="body2" color="text.secondary" paragraph>
              {isFr ? 'Où récupérer les clés/secrets :' : 'Where to get keys/secrets:'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {isFr ? '- Tableau de bord Paddle -> Developer Tools -> API Keys (clé API/token client)' : '- Paddle Dashboard to Developer Tools to API Keys (API key/client token)'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {isFr ? '- Tableau de bord Paddle -> Notifications -> Webhooks (secret webhook)' : '- Paddle Dashboard to Notifications to Webhooks (webhook secret)'}
            </Typography>
            <Typography variant="body2" color="text.secondary" paragraph>
              {isFr ? '- Tableau de bord Stripe -> Developers -> API keys + Webhooks' : '- Stripe Dashboard to Developers to API keys + Webhooks'}
            </Typography>

            <Typography variant="body2" sx={{ mb: 1 }}>
              {isFr ? 'Variables d’environnement utilisées :' : 'Environment variables used:'}
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
              {[
                'PAYMENT_PROVIDER',
                'PADDLE_VENDOR_ID',
                'PADDLE_API_KEY',
                'PADDLE_PUBLIC_KEY',
                'PADDLE_CLIENT_TOKEN',
                'PADDLE_WEBHOOK_SECRET',
                'REACT_APP_PADDLE_CLIENT_TOKEN',
                'REACT_APP_PADDLE_ENV',
                'PADDLE_PRO_MONTHLY_PRICE_ID',
                'PADDLE_PRO_YEARLY_PRICE_ID',
                'PADDLE_ENTERPRISE_MONTHLY_PRICE_ID',
                'PADDLE_ENTERPRISE_YEARLY_PRICE_ID',
                'STRIPE_SECRET_KEY',
                'STRIPE_PUBLISHABLE_KEY',
                'STRIPE_WEBHOOK_SECRET',
                'STRIPE_PRO_MONTHLY_PRICE_ID',
                'STRIPE_PRO_YEARLY_PRICE_ID',
                'STRIPE_ENTERPRISE_MONTHLY_PRICE_ID',
                'STRIPE_ENTERPRISE_YEARLY_PRICE_ID',
              ].map((envVar) => (
                <Chip key={envVar} label={envVar} size="small" variant="outlined" />
              ))}
            </Stack>

            <Typography variant="body2" paragraph>
              {isFr
                ? '1. Paddle : créez les produits/prix, définissez `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `REACT_APP_PADDLE_CLIENT_TOKEN`.'
                : '1. Paddle: create products/prices, set `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `REACT_APP_PADDLE_CLIENT_TOKEN`.'}
            </Typography>
            <Typography variant="body2" paragraph>
              {isFr
                ? '2. Stripe : créez les produits/prix, définissez `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY` et laissez Automatic Tax activé.'
                : '2. Stripe: create products/prices, set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY`, and keep Automatic Tax enabled.'}
            </Typography>
            <Typography variant="body2" paragraph>
              {isFr ? '3. Renseignez tous les identifiants de prix sur cette page puis enregistrez.' : '3. Fill all plan price IDs on this page and save.'}
            </Typography>
            <Typography variant="body2">
              {isFr ? '4. Sélectionnez les fournisseurs actif/secours et testez le checkout depuis `/pricing`.' : '4. Select active/fallback providers and test checkout from `/pricing`.'}
            </Typography>
          </Paper>
        </AdminWidget>

        <AdminWidget id="paddle-config" colSpan={{ xs: 12, lg: 7 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              {isFr ? 'Configuration Paddle' : 'Paddle Config'}
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label={isFr ? 'ID vendeur' : 'Vendor ID'}
                  value={paddleConfig.vendorId || ''}
                  onChange={(e) => setPaddleConfig((prev) => ({ ...prev, vendorId: e.target.value }))}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>{isFr ? 'Environnement' : 'Environment'}</InputLabel>
                  <Select
                    value={paddleConfig.sandbox ? 'sandbox' : 'production'}
                    label={isFr ? 'Environnement' : 'Environment'}
                    onChange={(e) => setPaddleConfig((prev) => ({ ...prev, sandbox: e.target.value === 'sandbox' }))}
                  >
                    <MenuItem value="sandbox">{isFr ? 'Bac à sable' : 'Sandbox'}</MenuItem>
                    <MenuItem value="production">{isFr ? 'Production' : 'Production'}</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              {plans.map((plan) => (
                <Grid item xs={12} sm={6} key={`paddle-${plan.key}`}>
                  <TextField
                    fullWidth
                    label={`${plan.label} Price ID`}
                    value={paddleConfig.plans?.[plan.key]?.priceId || ''}
                    onChange={(e) => setPlanPriceId('paddle', plan.key, e.target.value)}
                  />
                </Grid>
              ))}
            </Grid>
            <Button
              sx={{ mt: 2 }}
              variant="contained"
              startIcon={saving === 'paddle_config' ? <CircularProgress size={16} /> : <Save />}
              disabled={saving === 'paddle_config'}
              onClick={() => saveProviderConfig('paddle')}
            >
              {isFr ? 'Enregistrer Paddle' : 'Save Paddle Config'}
            </Button>
          </Paper>
        </AdminWidget>

        <AdminWidget id="stripe-config" colSpan={{ xs: 12, lg: 7 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              {isFr ? 'Configuration Stripe' : 'Stripe Config'}
            </Typography>
            <Grid container spacing={2}>
              {plans.map((plan) => (
                <Grid item xs={12} sm={6} key={`stripe-${plan.key}`}>
                  <TextField
                    fullWidth
                    label={`${plan.label} Price ID`}
                    value={stripeConfig.plans?.[plan.key]?.priceId || ''}
                    onChange={(e) => setPlanPriceId('stripe', plan.key, e.target.value)}
                  />
                </Grid>
              ))}
            </Grid>
            <Button
              sx={{ mt: 2 }}
              variant="contained"
              startIcon={saving === 'stripe_config' ? <CircularProgress size={16} /> : <Save />}
              disabled={saving === 'stripe_config'}
              onClick={() => saveProviderConfig('stripe')}
            >
              {isFr ? 'Enregistrer Stripe' : 'Save Stripe Config'}
            </Button>
          </Paper>
        </AdminWidget>
      </AdminWidgetGrid>
    </AdminLayout>
  );
}
