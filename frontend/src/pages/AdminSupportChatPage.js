import { useEffect, useState } from 'react';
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
  FormControlLabel,
  Switch,
  Alert,
  Chip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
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

function normalizeBaseUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed.replace(/\/+$/, '');
  return `https://${trimmed.replace(/\/+$/, '')}`;
}

export default function AdminSupportChatPage() {
  const { i18n, t } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [provider, setProvider] = useState('zendesk');
  const [testingZendesk, setTestingZendesk] = useState(false);
  const [testingChatwoot, setTestingChatwoot] = useState(false);
  const [zendeskTestResult, setZendeskTestResult] = useState(null);
  const [chatwootTestResult, setChatwootTestResult] = useState(null);
  const [zendeskConfig, setZendeskConfig] = useState({
    enabled: false,
    chatKey: '',
    subdomain: '',
  });
  const [chatwootConfig, setChatwootConfig] = useState({
    enabled: false,
    baseUrl: '',
    websiteToken: '',
    position: 'right',
  });

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const response = await adminApi.getConfig({ category: 'integrations' });
        const configs = response.data?.data || [];
        const byKey = Object.fromEntries(configs.map((item) => [item.key, parseValue(item.value)]));

        const zendesk = byKey.zendesk_config || {};
        const chatwoot = byKey.chatwoot_config || {};
        const supportProvider = byKey.support_chat_provider || {};

        setZendeskConfig({
          enabled: Boolean(zendesk.enabled),
          chatKey: zendesk.chatKey || '',
          subdomain: zendesk.subdomain || '',
        });
        setChatwootConfig({
          enabled: Boolean(chatwoot.enabled),
          baseUrl: chatwoot.baseUrl || '',
          websiteToken: chatwoot.websiteToken || '',
          position: chatwoot.position || 'right',
        });
        setProvider(String(supportProvider.provider || 'zendesk').toLowerCase());
      } catch (error) {
        enqueueSnackbar(isFr ? 'Impossible de charger les paramètres de chat d’assistance.' : 'Failed to load support chat settings.', { variant: 'error' });
      } finally {
        setLoading(false);
      }
    };

    fetchConfig();
  }, [enqueueSnackbar, isFr]);

  const zendeskReady = Boolean(zendeskConfig.enabled && zendeskConfig.chatKey && zendeskConfig.subdomain);
  const chatwootReady = Boolean(
    chatwootConfig.enabled && normalizeBaseUrl(chatwootConfig.baseUrl) && chatwootConfig.websiteToken
  );

  const save = async () => {
    setSaving(true);
    try {
      await Promise.all([
        adminApi.updateConfig({
          key: 'zendesk_config',
          category: 'integrations',
          value: zendeskConfig,
        }),
        adminApi.updateConfig({
          key: 'chatwoot_config',
          category: 'integrations',
          value: {
            ...chatwootConfig,
            baseUrl: normalizeBaseUrl(chatwootConfig.baseUrl),
          },
        }),
        adminApi.updateConfig({
          key: 'support_chat_provider',
          category: 'integrations',
          value: { provider },
        }),
      ]);
      enqueueSnackbar(isFr ? 'Configuration du chat d’assistance enregistrée.' : 'Support chat configuration saved.', { variant: 'success' });
    } catch (error) {
      enqueueSnackbar(error.response?.data?.error?.message || (isFr ? 'Impossible d’enregistrer les paramètres de chat d’assistance.' : 'Failed to save support chat settings.'), { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const runZendeskTest = async () => {
    setTestingZendesk(true);
    setZendeskTestResult(null);
    try {
      const response = await adminApi.testIntegration('zendesk');
      const result = response.data?.data;
      setZendeskTestResult(result);
      enqueueSnackbar(result?.passed ? (isFr ? 'Test Zendesk réussi.' : 'Zendesk test passed.') : (isFr ? 'Le test Zendesk a échoué.' : 'Zendesk test failed.'), {
        variant: result?.passed ? 'success' : 'warning',
      });
    } catch (error) {
      enqueueSnackbar(error.response?.data?.error?.message || (isFr ? 'Impossible de tester la connexion Zendesk.' : 'Failed to test Zendesk connection.'), { variant: 'error' });
    } finally {
      setTestingZendesk(false);
    }
  };

  const runChatwootTest = async () => {
    setTestingChatwoot(true);
    setChatwootTestResult(null);
    try {
      const response = await adminApi.testIntegration('chatwoot');
      const result = response.data?.data;
      setChatwootTestResult(result);
      enqueueSnackbar(result?.passed ? (isFr ? 'Test Chatwoot réussi.' : 'Chatwoot test passed.') : (isFr ? 'Le test Chatwoot a échoué.' : 'Chatwoot test failed.'), {
        variant: result?.passed ? 'success' : 'warning',
      });
    } catch (error) {
      enqueueSnackbar(error.response?.data?.error?.message || (isFr ? 'Impossible de tester la connexion Chatwoot.' : 'Failed to test Chatwoot connection.'), { variant: 'error' });
    } finally {
      setTestingChatwoot(false);
    }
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
        <title>{`${t('admin.supportChat')} - ${t('common.appName')}`}</title>
      </Helmet>

      <Typography variant="h4" fontWeight={700} gutterBottom>
        {t('admin.supportChat')}
      </Typography>

      <Alert severity="info" sx={{ mb: 3 }}>
        {isFr
          ? 'Zendesk et Chatwoot sont tous deux pris en charge. Configurez les deux fournisseurs ici, choisissez le fournisseur actif et utilisez les tests pour valider la connectivité.'
          : 'Zendesk and Chatwoot are both supported. Configure both providers here, choose your active provider, and use test actions to validate connectivity.'}
      </Alert>

      <AdminWidgetGrid pageKey="admin-integrations-support" gap={3}>
        <AdminWidget id="support-provider" colSpan={{ xs: 12 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 2.5 }}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} md={6}>
                <FormControl fullWidth>
                  <InputLabel>{isFr ? 'Fournisseur actif' : 'Active Provider'}</InputLabel>
                  <Select
                    value={provider}
                    label={isFr ? 'Fournisseur actif' : 'Active Provider'}
                    onChange={(e) => setProvider(e.target.value)}
                  >
                    <MenuItem value="zendesk">Zendesk</MenuItem>
                    <MenuItem value="chatwoot">Chatwoot</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} md={6}>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Chip size="small" color={zendeskReady ? 'success' : 'default'} label={`Zendesk ${zendeskReady ? (isFr ? 'Prêt' : 'Ready') : (isFr ? 'Non prêt' : 'Not Ready')}`} />
                  <Chip size="small" color={chatwootReady ? 'success' : 'default'} label={`Chatwoot ${chatwootReady ? (isFr ? 'Prêt' : 'Ready') : (isFr ? 'Non prêt' : 'Not Ready')}`} />
                </Box>
              </Grid>
            </Grid>
            <Box sx={{ mt: 2 }}>
              <Button
                variant="contained"
                startIcon={saving ? <CircularProgress size={16} /> : <Save />}
                disabled={saving}
                onClick={save}
              >
                {isFr ? 'Enregistrer le support chat' : 'Save Support Chat'}
              </Button>
            </Box>
          </Paper>
        </AdminWidget>

        <AdminWidget id="zendesk-config" colSpan={{ xs: 12, lg: 6 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
              <Typography variant="h6" fontWeight={700}>
                Zendesk
              </Typography>
              <Chip size="small" color={zendeskReady ? 'success' : 'default'} label={zendeskReady ? (isFr ? 'Prêt' : 'Ready') : (isFr ? 'Non prêt' : 'Not Ready')} />
            </Box>

            <FormControlLabel
              sx={{ mb: 1 }}
              control={(
                <Switch
                  checked={Boolean(zendeskConfig.enabled)}
                  onChange={(e) => setZendeskConfig((prev) => ({ ...prev, enabled: e.target.checked }))}
                />
              )}
              label={isFr ? 'Activer le widget Zendesk' : 'Enable Zendesk Widget'}
            />

            <TextField
              fullWidth
              sx={{ mb: 2 }}
              label={isFr ? 'Clé de chat Zendesk' : 'Zendesk Chat Key'}
              value={zendeskConfig.chatKey}
              onChange={(e) => setZendeskConfig((prev) => ({ ...prev, chatKey: e.target.value }))}
              helperText={isFr ? 'Depuis le snippet Zendesk Web Widget (key=...)' : 'From Zendesk Web Widget snippet (key=...)'}
            />

            <TextField
              fullWidth
              sx={{ mb: 2 }}
              label={isFr ? 'Sous-domaine Zendesk' : 'Zendesk Subdomain'}
              value={zendeskConfig.subdomain}
              onChange={(e) => setZendeskConfig((prev) => ({ ...prev, subdomain: e.target.value }))}
              helperText={isFr ? 'Exemple : votre-entreprise (sans .zendesk.com)' : 'Example: your-company (without .zendesk.com)'}
            />

            <Button
              variant="outlined"
              startIcon={testingZendesk ? <CircularProgress size={16} /> : <PlayArrow />}
              disabled={testingZendesk}
              onClick={runZendeskTest}
            >
              {isFr ? 'Tester Zendesk' : 'Test Zendesk'}
            </Button>

            {zendeskTestResult && (
              <Alert severity={zendeskTestResult.passed ? 'success' : 'warning'} sx={{ mt: 2 }}>
                {zendeskTestResult.message}
              </Alert>
            )}
          </Paper>
        </AdminWidget>

        <AdminWidget id="chatwoot-config" colSpan={{ xs: 12, lg: 6 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
              <Typography variant="h6" fontWeight={700}>
                Chatwoot
              </Typography>
              <Chip size="small" color={chatwootReady ? 'success' : 'default'} label={chatwootReady ? (isFr ? 'Prêt' : 'Ready') : (isFr ? 'Non prêt' : 'Not Ready')} />
            </Box>

            <FormControlLabel
              sx={{ mb: 1 }}
              control={(
                <Switch
                  checked={Boolean(chatwootConfig.enabled)}
                  onChange={(e) => setChatwootConfig((prev) => ({ ...prev, enabled: e.target.checked }))}
                />
              )}
              label={isFr ? 'Activer le widget Chatwoot' : 'Enable Chatwoot Widget'}
            />

            <TextField
              fullWidth
              sx={{ mb: 2 }}
              label={isFr ? 'URL de base Chatwoot' : 'Chatwoot Base URL'}
              value={chatwootConfig.baseUrl}
              onChange={(e) => setChatwootConfig((prev) => ({ ...prev, baseUrl: e.target.value }))}
              helperText={isFr ? 'Exemple : https://chat.votredomaine.com' : 'Example: https://chat.yourdomain.com'}
            />

            <TextField
              fullWidth
              sx={{ mb: 2 }}
              label={isFr ? 'Jeton du site' : 'Website Token'}
              value={chatwootConfig.websiteToken}
              onChange={(e) => setChatwootConfig((prev) => ({ ...prev, websiteToken: e.target.value }))}
              helperText={isFr ? 'Depuis les paramètres de la boîte de réception Chatwoot' : 'From Chatwoot Inbox settings'}
            />

            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>{isFr ? 'Position du widget' : 'Widget Position'}</InputLabel>
              <Select
                value={chatwootConfig.position || 'right'}
                label={isFr ? 'Position du widget' : 'Widget Position'}
                onChange={(e) => setChatwootConfig((prev) => ({ ...prev, position: e.target.value }))}
              >
                <MenuItem value="right">{isFr ? 'Droite' : 'Right'}</MenuItem>
                <MenuItem value="left">{isFr ? 'Gauche' : 'Left'}</MenuItem>
              </Select>
            </FormControl>

            <Button
              variant="outlined"
              startIcon={testingChatwoot ? <CircularProgress size={16} /> : <PlayArrow />}
              disabled={testingChatwoot}
              onClick={runChatwootTest}
            >
              {isFr ? 'Tester Chatwoot' : 'Test Chatwoot'}
            </Button>

            {chatwootTestResult && (
              <Alert severity={chatwootTestResult.passed ? 'success' : 'warning'} sx={{ mt: 2 }}>
                {chatwootTestResult.message}
              </Alert>
            )}
          </Paper>
        </AdminWidget>

        <AdminWidget id="support-notes" colSpan={{ xs: 12 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3 }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              {isFr ? 'Notes de configuration support chat' : 'Support Chat Setup Notes'}
            </Typography>
            <Typography variant="body2" color="text.secondary" paragraph>
              {isFr ? 'Où récupérer les valeurs :' : 'Where to get values:'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {isFr
                ? '- ZENDESK_CHAT_KEY : snippet Web Widget Zendesk (paramètre `key=`).'
                : '- ZENDESK_CHAT_KEY: Zendesk Web Widget snippet (`key=` parameter).'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {isFr
                ? '- ZENDESK_SUBDOMAIN : sous-domaine Zendesk (sans `.zendesk.com`).'
                : '- ZENDESK_SUBDOMAIN: Zendesk subdomain (without `.zendesk.com`).'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {isFr
                ? '- CHATWOOT_BASE_URL : URL de votre instance Chatwoot (cloud ou self-hosted).'
                : '- CHATWOOT_BASE_URL: your Chatwoot instance URL (cloud or self-hosted).'}
            </Typography>
            <Typography variant="body2" color="text.secondary" paragraph>
              {isFr
                ? '- CHATWOOT_WEBSITE_TOKEN : Chatwoot -> Inbox -> Website token.'
                : '- CHATWOOT_WEBSITE_TOKEN: Chatwoot to Inbox to Website token.'}
            </Typography>

            <Typography variant="body2" sx={{ mb: 1 }}>
              {isFr ? 'Variables d’environnement utilisées :' : 'Environment variables used:'}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
              {[
                'ZENDESK_CHAT_KEY',
                'ZENDESK_SUBDOMAIN',
                'ZENDESK_ENABLED',
                'CHATWOOT_BASE_URL',
                'CHATWOOT_WEBSITE_TOKEN',
                'SUPPORT_CHAT_PROVIDER',
              ].map((envVar) => (
                <Chip key={envVar} label={envVar} size="small" variant="outlined" />
              ))}
            </Box>

            <Typography variant="body2" paragraph>
              {isFr
                ? '1. Configurez Zendesk et/ou Chatwoot sur cette page, puis définissez le fournisseur actif.'
                : '1. Configure Zendesk and/or Chatwoot on this page, then set the active provider.'}
            </Typography>
            <Typography variant="body2" paragraph>
              {isFr
                ? '2. Exécutez les tests Zendesk/Chatwoot pour valider la connectivité.'
                : '2. Run Zendesk/Chatwoot test actions to validate connectivity.'}
            </Typography>
            <Typography variant="body2">
              {isFr
                ? '3. Vérifiez ensuite l’affichage du widget depuis les pages publiques.'
                : '3. Then verify widget visibility from public pages.'}
            </Typography>
          </Paper>
        </AdminWidget>
      </AdminWidgetGrid>
    </AdminLayout>
  );
}
