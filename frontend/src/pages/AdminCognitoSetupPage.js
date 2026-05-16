import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Box,
  Typography,
  Paper,
  Button,
  CircularProgress,
  FormControlLabel,
  Switch,
  TextField,
  Alert,
  Chip,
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

export default function AdminCognitoSetupPage() {
  const { i18n, t } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [securityConfig, setSecurityConfig] = useState({
    requireMfaForAdmins: false,
    requireMfaForAllUsers: false,
    allowForgotPassword: true,
    mfaMethod: 'SOFTWARE_TOKEN_MFA',
  });
  const [socialConfig, setSocialConfig] = useState({
    google: { enabled: true },
    facebook: { enabled: true },
    apple: { enabled: true },
    github: { enabled: true, authUrl: '' },
  });

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const response = await adminApi.getConfig({ category: 'integrations' });
        const configs = response.data?.data || [];
        const byKey = Object.fromEntries(configs.map((cfg) => [cfg.key, parseValue(cfg.value)]));
        setSecurityConfig((prev) => ({ ...prev, ...(byKey.cognito_security_config || {}) }));
        setSocialConfig((prev) => ({ ...prev, ...(byKey.social_login_config || {}) }));
      } catch (error) {
        enqueueSnackbar(isFr ? 'Impossible de charger les paramètres Cognito.' : 'Failed to load Cognito settings.', { variant: 'error' });
      } finally {
        setLoading(false);
      }
    };

    fetchConfig();
  }, [enqueueSnackbar, isFr]);

  const save = async () => {
    setSaving(true);
    try {
      await Promise.all([
        adminApi.updateConfig({
          key: 'cognito_security_config',
          category: 'integrations',
          value: securityConfig,
        }),
        adminApi.updateConfig({
          key: 'social_login_config',
          category: 'integrations',
          value: socialConfig,
        }),
      ]);
      enqueueSnackbar(isFr ? 'Paramètres Cognito et connexion sociale enregistrés.' : 'Cognito and social login settings saved.', { variant: 'success' });
    } catch (error) {
      enqueueSnackbar(error.response?.data?.error?.message || (isFr ? 'Impossible d’enregistrer les paramètres Cognito.' : 'Failed to save Cognito settings.'), { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const runTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const response = await adminApi.testIntegration('cognito');
      const result = response.data?.data;
      setTestResult(result);
      enqueueSnackbar(result?.passed ? (isFr ? 'Test Cognito réussi.' : 'Cognito test passed.') : (isFr ? 'Le test Cognito a échoué.' : 'Cognito test failed.'), {
        variant: result?.passed ? 'success' : 'warning',
      });
    } catch (error) {
      enqueueSnackbar(error.response?.data?.error?.message || (isFr ? 'Impossible de tester la connexion Cognito.' : 'Failed to test Cognito connection.'), { variant: 'error' });
    } finally {
      setTesting(false);
    }
  };

  const socialEnabledCount = ['google', 'facebook', 'apple', 'github'].filter(
    (provider) => socialConfig[provider]?.enabled !== false
  ).length;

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
        <title>{`${t('admin.cognito')} - ${t('common.appName')}`}</title>
      </Helmet>

      <Typography variant="h4" fontWeight={700} gutterBottom>
        {isFr ? 'Amazon Cognito et MFA' : 'Amazon Cognito & MFA'}
      </Typography>

      <Alert severity="info" sx={{ mb: 3 }}>
        {isFr
          ? 'Cette page stocke la politique de sécurité et les options de connexion sociale dans la configuration applicative. Assurez-vous que les variables d’environnement AWS Cognito sont bien définies avant le déploiement. Les instructions de récupération des valeurs sont incluses ci-dessous.'
          : 'This page stores security policy and social login toggles in app config. Ensure matching AWS Cognito environment variables are set before deployment. Value sourcing guidance is included below.'}
      </Alert>

      <AdminWidgetGrid pageKey="admin-integrations-cognito" gap={3}>
        <AdminWidget id="mfa-security-policy" colSpan={{ xs: 12, lg: 7 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              {isFr ? 'MFA et politique de sécurité' : 'MFA & Security Policy'}
            </Typography>
            <FormControlLabel
              control={(
                <Switch
                  checked={Boolean(securityConfig.requireMfaForAdmins)}
                  onChange={(e) => setSecurityConfig((prev) => ({ ...prev, requireMfaForAdmins: e.target.checked }))}
                />
              )}
              label={isFr ? 'Exiger le MFA pour les administrateurs' : 'Require MFA for Admins'}
            />
            <FormControlLabel
              control={(
                <Switch
                  checked={Boolean(securityConfig.requireMfaForAllUsers)}
                  onChange={(e) => setSecurityConfig((prev) => ({ ...prev, requireMfaForAllUsers: e.target.checked }))}
                />
              )}
              label={isFr ? 'Exiger le MFA pour tous les utilisateurs' : 'Require MFA for All Users'}
            />
            <FormControlLabel
              control={(
                <Switch
                  checked={Boolean(securityConfig.allowForgotPassword)}
                  onChange={(e) => setSecurityConfig((prev) => ({ ...prev, allowForgotPassword: e.target.checked }))}
                />
              )}
              label={isFr ? 'Autoriser le flux “mot de passe oublié”' : 'Allow Forgot Password Flow'}
            />
          </Paper>
        </AdminWidget>

        <AdminWidget id="social-login-toggles" colSpan={{ xs: 12, lg: 7 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="h6" fontWeight={700}>
                {isFr ? 'Options de connexion sociale' : 'Social Login Toggles'}
              </Typography>
              <Chip size="small" label={isFr ? `${socialEnabledCount} activés` : `${socialEnabledCount} enabled`} color="primary" />
            </Box>
            <FormControlLabel
              control={(
                <Switch
                  checked={socialConfig.google?.enabled !== false}
                  onChange={(e) => setSocialConfig((prev) => ({ ...prev, google: { enabled: e.target.checked } }))}
                />
              )}
              label="Google"
            />
            <FormControlLabel
              control={(
                <Switch
                  checked={socialConfig.facebook?.enabled !== false}
                  onChange={(e) => setSocialConfig((prev) => ({ ...prev, facebook: { enabled: e.target.checked } }))}
                />
              )}
              label="Facebook"
            />
            <FormControlLabel
              control={(
                <Switch
                  checked={socialConfig.apple?.enabled !== false}
                  onChange={(e) => setSocialConfig((prev) => ({ ...prev, apple: { enabled: e.target.checked } }))}
                />
              )}
              label="Apple"
            />
            <FormControlLabel
              control={(
                <Switch
                  checked={socialConfig.github?.enabled !== false}
                  onChange={(e) => setSocialConfig((prev) => ({
                    ...prev,
                    github: { ...(prev.github || {}), enabled: e.target.checked },
                  }))}
                />
              )}
              label="GitHub"
            />
            <TextField
              fullWidth
              sx={{ mt: 1 }}
              label={isFr ? 'URL OAuth GitHub (optionnelle)' : 'GitHub OAuth URL (optional override)'}
              value={socialConfig.github?.authUrl || ''}
              onChange={(e) => setSocialConfig((prev) => ({
                ...prev,
                github: { ...(prev.github || {}), authUrl: e.target.value },
              }))}
            />
          </Paper>
        </AdminWidget>

        <AdminWidget id="cognito-config-notes" colSpan={{ xs: 12, lg: 5 }}>
          <Paper data-admin-widget-card variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              {isFr ? 'Notes de configuration' : 'Configuration Notes'}
            </Typography>
            <Typography variant="body2" color="text.secondary" paragraph>
              {isFr ? 'Où récupérer les clés/secrets :' : 'Where to get keys/secrets:'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {isFr ? '- COGNITO_USER_POOL_ID : AWS Console -> Cognito -> User pools -> Pool overview' : '- COGNITO_USER_POOL_ID: AWS Console to Cognito to User pools to Pool overview'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {isFr ? '- COGNITO_CLIENT_ID / COGNITO_CLIENT_SECRET : Cognito -> App clients' : '- COGNITO_CLIENT_ID / COGNITO_CLIENT_SECRET: Cognito to App clients'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {isFr ? '- COGNITO_DOMAIN : Cognito -> App integration -> Domain' : '- COGNITO_DOMAIN: Cognito to App integration to Domain'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {isFr ? '- Secrets Google/Facebook/Apple/GitHub : consoles développeur des fournisseurs (identifiants OAuth)' : '- Google/Facebook/Apple/GitHub secrets: provider developer consoles (OAuth app credentials)'}
            </Typography>
            <Typography variant="body2" sx={{ mt: 1, mb: 1 }}>
              {isFr ? 'Variables d’environnement utilisées :' : 'Environment variables used:'}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
              {[
                'COGNITO_USER_POOL_ID',
                'COGNITO_CLIENT_ID',
                'COGNITO_CLIENT_SECRET',
                'COGNITO_DOMAIN',
                'REACT_APP_COGNITO_CLIENT_ID',
                'REACT_APP_COGNITO_DOMAIN',
                'REACT_APP_GITHUB_OAUTH_URL',
                'GOOGLE_CLIENT_ID',
                'GOOGLE_CLIENT_SECRET',
                'FACEBOOK_APP_ID',
                'FACEBOOK_APP_SECRET',
                'APPLE_CLIENT_ID',
                'APPLE_TEAM_ID',
                'APPLE_KEY_ID',
                'APPLE_PRIVATE_KEY',
                'GITHUB_CLIENT_ID',
                'GITHUB_CLIENT_SECRET',
              ].map((envVar) => (
                <Chip key={envVar} label={envVar} size="small" variant="outlined" />
              ))}
            </Box>
            <Typography variant="body2" paragraph>
              {isFr ? '1. Dans AWS Cognito User Pool, activez le MFA logiciel et configurez la récupération de compte par e-mail vérifié.' : '1. In AWS Cognito User Pool, enable software token MFA and set account recovery by verified email.'}
            </Typography>
            <Typography variant="body2" paragraph>
              {isFr
                ? '2. Configurez les URL de callback OAuth du client applicatif : `https://your-app/login` et les URL de déconnexion de vos domaines.'
                : '2. Configure app client OAuth callback URLs: `https://your-app/login` and logout URLs for your domains.'}
            </Typography>
            <Typography variant="body2" paragraph>
              {isFr ? '3. Définissez les variables d’environnement : `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID`, `COGNITO_DOMAIN`.' : '3. Set environment variables: `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID`, `COGNITO_DOMAIN`.'}
            </Typography>
            <Typography variant="body2" paragraph>
              {isFr ? '4. Pour les fournisseurs sociaux, renseignez les secrets (`GOOGLE_*`, `FACEBOOK_*`, `APPLE_*`, `GITHUB_*`).' : '4. For social providers, set provider secrets (`GOOGLE_*`, `FACEBOOK_*`, `APPLE_*`, `GITHUB_*`).'}
            </Typography>
            <Typography variant="body2">
              {isFr ? '5. Enregistrez les options sur cette page puis testez les parcours de connexion, mot de passe oublié et activation MFA.' : '5. Save toggles on this page and test login, forgot password, and MFA enrollment flows.'}
            </Typography>
          </Paper>
        </AdminWidget>
      </AdminWidgetGrid>

      <Box sx={{ mt: 3 }}>
        <Box sx={{ display: 'flex', gap: 1.2, flexWrap: 'wrap' }}>
          <Button
            variant="contained"
            startIcon={saving ? <CircularProgress size={16} /> : <Save />}
            disabled={saving}
            onClick={save}
          >
            {isFr ? 'Enregistrer les paramètres Cognito' : 'Save Cognito Settings'}
          </Button>
          <Button
            variant="outlined"
            startIcon={testing ? <CircularProgress size={16} /> : <PlayArrow />}
            disabled={testing}
            onClick={runTest}
          >
            {isFr ? 'Tester la connexion Cognito' : 'Test Cognito Connection'}
          </Button>
        </Box>
        {testResult && (
          <Alert severity={testResult.passed ? 'success' : 'warning'} sx={{ mt: 2 }}>
            {testResult.message}
          </Alert>
        )}
      </Box>
    </AdminLayout>
  );
}
