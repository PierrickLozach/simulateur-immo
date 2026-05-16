import { useEffect, useState, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  IconButton,
  TextField,
  Typography,
} from '@mui/material';
import { Apple, Facebook, GitHub, Google } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { authApi, publicApi, userApi } from '../utils/api';
import { setAuthTokens } from '../utils/tokenStore';
import { localizeTier } from '../utils/localizedLabels';
import AuthShell from '../components/auth/AuthShell';

const OAUTH_STATE_KEY = 'oauth:cognito:state';
const OAUTH_CODE_VERIFIER_KEY = 'oauth:cognito:code_verifier';

function isSafeExternalUrl(value) {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:') return true;
    return parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname);
  } catch (_) {
    return false;
  }
}

function base64UrlEncode(bytes) {
  const base64 = window.btoa(String.fromCharCode(...bytes));
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function randomUrlSafeString(length = 64) {
  const bytes = new Uint8Array(length);
  window.crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

async function sha256ToBase64Url(value) {
  const encoded = new TextEncoder().encode(value);
  const digest = await window.crypto.subtle.digest('SHA-256', encoded);
  return base64UrlEncode(new Uint8Array(digest));
}

function clearOauthParamsFromUrl() {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  params.delete('code');
  params.delete('state');
  params.delete('error');
  params.delete('error_description');
  const queryString = params.toString();
  const nextUrl = queryString ? `/login?${queryString}` : '/login';
  window.history.replaceState({}, document.title, nextUrl);
}

function clearPkceSession() {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(OAUTH_STATE_KEY);
  window.sessionStorage.removeItem(OAUTH_CODE_VERIFIER_KEY);
}

export default function LoginPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { login, loadUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { enqueueSnackbar } = useSnackbar();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaChallenge, setMfaChallenge] = useState(null);
  const [socialLoading, setSocialLoading] = useState(true);
  const [socialOptions, setSocialOptions] = useState({
    google: null,
    facebook: null,
    github: null,
    apple: null,
  });

  const selectedPlan = (() => {
    const queryPlan = new URLSearchParams(location.search).get('plan');
    const storedPlan = typeof window !== 'undefined' ? window.localStorage.getItem('pendingPlanTier') : null;
    const normalized = String(queryPlan || storedPlan || 'FREE').toUpperCase();
    return ['FREE', 'PRO', 'ENTERPRISE'].includes(normalized) ? normalized : 'FREE';
  })();
  const selectedPlanLabel = localizeTier(selectedPlan, isFr);

  const buildCognitoSocialUrl = useCallback(async (provider) => {
    if (typeof window === 'undefined') return null;

    const domain = process.env.REACT_APP_COGNITO_DOMAIN || process.env.COGNITO_DOMAIN;
    const clientId = process.env.REACT_APP_COGNITO_CLIENT_ID;
    if (!domain || !clientId) return null;

    const redirectUri = `${window.location.origin}/login`;
    const state = randomUrlSafeString(24);
    const codeVerifier = randomUrlSafeString(64);
    const codeChallenge = await sha256ToBase64Url(codeVerifier);

    window.sessionStorage.setItem(OAUTH_STATE_KEY, state);
    window.sessionStorage.setItem(OAUTH_CODE_VERIFIER_KEY, codeVerifier);

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'openid email profile',
      identity_provider: provider,
      code_challenge_method: 'S256',
      code_challenge: codeChallenge,
      state,
      nonce: randomUrlSafeString(24),
    });

    return `https://${domain}/oauth2/authorize?${params.toString()}`;
  }, []);

  const handleOAuthCallback = useCallback(async () => {
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get('error');
    if (oauthError) {
      const errorDescription = params.get('error_description');
      setError(errorDescription || t('auth.login.invalidCredentials'));
      clearPkceSession();
      clearOauthParamsFromUrl();
      return;
    }

    const code = params.get('code');
    const state = params.get('state');
    if (!code) return;

    const expectedState = window.sessionStorage.getItem(OAUTH_STATE_KEY);
    const codeVerifier = window.sessionStorage.getItem(OAUTH_CODE_VERIFIER_KEY);

    if (!state || !expectedState || state !== expectedState || !codeVerifier) {
      setError(isFr ? 'Session de connexion sociale invalide. Veuillez réessayer.' : 'Invalid social login session. Please try again.');
      clearPkceSession();
      clearOauthParamsFromUrl();
      return;
    }

    setLoading(true);
    setError('');

    try {
      const redirectUri = `${window.location.origin}/login`;
      const response = await authApi.exchangeOAuthCode({
        code,
        codeVerifier,
        redirectUri,
      });

      const payload = response?.data?.data;
      if (!payload?.accessToken) {
        throw new Error('Missing access token');
      }

      setAuthTokens({
        accessToken: payload.accessToken,
        idToken: payload.idToken || null,
        refreshToken: payload.refreshToken || null,
      });

      clearPkceSession();
      clearOauthParamsFromUrl();

      await loadUser();
      const pendingPlan = localStorage.getItem('pendingPlanTier');
      if (pendingPlan && pendingPlan !== 'FREE') {
        navigate(`/pricing?upgrade=${pendingPlan}`);
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      clearPkceSession();
      clearOauthParamsFromUrl();
      setError(err.response?.data?.error?.message || (isFr ? 'Connexion sociale impossible.' : 'Social login failed.'));
    } finally {
      setLoading(false);
    }
  }, [isFr, loadUser, navigate, t]);

  useEffect(() => {
    handleOAuthCallback();
  }, [handleOAuthCallback]);

  useEffect(() => {
    let mounted = true;

    const hasCognitoConfig = Boolean(
      (process.env.REACT_APP_COGNITO_DOMAIN || process.env.COGNITO_DOMAIN)
      && process.env.REACT_APP_COGNITO_CLIENT_ID
    );

    const cognitoOption = (provider) => (hasCognitoConfig ? { mode: 'cognito', provider } : null);
    const githubOverride = String(process.env.REACT_APP_GITHUB_OAUTH_URL || '').trim();

    const loadSocialConfig = async () => {
      const fallback = {
        google: cognitoOption('Google'),
        facebook: cognitoOption('Facebook'),
        apple: cognitoOption('SignInWithApple'),
        github: isSafeExternalUrl(githubOverride)
          ? { mode: 'external', url: githubOverride }
          : cognitoOption('GitHub'),
      };

      try {
        const response = await publicApi.getConfig();
        const providers = response.data?.data?.socialProviders || {};
        const merged = {
          google: providers.google?.enabled === false ? null : fallback.google,
          facebook: providers.facebook?.enabled === false ? null : fallback.facebook,
          apple: providers.apple?.enabled === false ? null : fallback.apple,
          github: providers.github?.enabled === false
            ? null
            : (
              isSafeExternalUrl(providers.github?.authUrl)
                ? { mode: 'external', url: providers.github.authUrl }
                : fallback.github
            ),
        };
        if (mounted) setSocialOptions(merged);
      } catch {
        if (mounted) setSocialOptions(fallback);
      } finally {
        if (mounted) setSocialLoading(false);
      }
    };

    loadSocialConfig();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSocialLogin = useCallback(async (providerKey) => {
    const option = socialOptions[providerKey];
    if (!option || socialLoading || loading || typeof window === 'undefined') return;

    if (option.mode === 'external') {
      window.location.assign(option.url);
      return;
    }

    setError('');
    setLoading(true);

    try {
      const authUrl = await buildCognitoSocialUrl(option.provider);
      if (!authUrl) {
        throw new Error('Social login is not configured');
      }
      window.location.assign(authUrl);
    } catch (err) {
      setLoading(false);
      setError(err.message || (isFr ? 'Connexion sociale impossible.' : 'Social login failed.'));
    }
  }, [buildCognitoSocialUrl, isFr, loading, socialLoading, socialOptions]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMfaChallenge(null);
    setMfaCode('');
    setLoading(true);
    try {
      const result = await login(email, password);
      if (result.challengeName === 'MFA_REQUIRED') {
        enqueueSnackbar(t('auth.login.mfaRequired'), { variant: 'info' });
        setMfaChallenge({
          session: result.session,
          email: email.trim().toLowerCase(),
        });
        return;
      }
      if (result.mfaEnrollmentRequired) {
        enqueueSnackbar(
          isFr
            ? 'Le MFA est exigé par la politique de sécurité. Configurez-le depuis votre profil.'
            : 'MFA is required by security policy. Please configure it from your profile.',
          { variant: 'warning' }
        );
      }
      if (selectedPlan !== 'FREE' && result.user?.subscription?.tier === 'FREE') {
        localStorage.setItem('pendingPlanTier', selectedPlan);
        navigate(`/pricing?upgrade=${selectedPlan}`);
      } else if (result.user && !result.user.onboardingCompleted) {
        navigate('/onboarding');
      } else {
        localStorage.removeItem('pendingPlanTier');
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.error?.message || t('auth.login.invalidCredentials'));
    } finally {
      setLoading(false);
    }
  };

  const handleMfaVerification = async (event) => {
    event.preventDefault();
    if (!mfaChallenge?.session) return;

    const trimmedCode = String(mfaCode || '').trim();
    if (!trimmedCode) {
      setError(isFr ? 'Veuillez entrer votre code MFA.' : 'Please enter your MFA code.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const response = await authApi.verifyMfa({
        email: mfaChallenge.email,
        session: mfaChallenge.session,
        code: trimmedCode,
      });

      const tokens = response?.data?.data?.tokens;
      if (!tokens?.accessToken) {
        throw new Error('Missing access token');
      }

      setAuthTokens({
        accessToken: tokens.accessToken,
        idToken: tokens.idToken || null,
        refreshToken: tokens.refreshToken || null,
      });

      const profileResponse = await userApi.getProfile().catch(() => null);
      const profileUser = profileResponse?.data?.data;
      await loadUser();

      setMfaChallenge(null);
      setMfaCode('');

      if (selectedPlan !== 'FREE' && (profileUser?.subscription?.tier || 'FREE') === 'FREE') {
        localStorage.setItem('pendingPlanTier', selectedPlan);
        navigate(`/pricing?upgrade=${selectedPlan}`);
      } else if (profileUser && !profileUser.onboardingCompleted) {
        navigate('/onboarding');
      } else {
        localStorage.removeItem('pendingPlanTier');
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.error?.message || (isFr ? 'Code MFA invalide.' : 'Invalid MFA code.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Helmet><title>{t('auth.login.title')} - {t('common.appName')}</title></Helmet>
      <AuthShell
        title={t('auth.login.title')}
        subtitle={t('auth.login.subtitle')}
        sideBadge={isFr ? 'Connexion fiable' : 'Trusted Sign-In'}
        sideTitle={isFr ? 'Bienvenue dans votre console de pilotage.' : 'Welcome back to your operating console.'}
        sideBody={isFr ? 'Accédez à la facturation, aux contrôles produit et aux opérations client avec une authentification sécurisée et traçable.' : 'Access billing, product controls, and customer operations with secure authentication and auditability.'}
      >
        {selectedPlan !== 'FREE' && (
          <Alert severity="info" sx={{ mb: 2 }}>
            {isFr
              ? <>La connexion se poursuit avec le paiement de l’offre <strong>{selectedPlanLabel}</strong>.</>
              : <>Login continues with <strong>{selectedPlanLabel}</strong> checkout.</>}
          </Alert>
        )}
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        {mfaChallenge ? (
          <>
            <Alert severity="info" sx={{ mb: 2 }}>
              {t('auth.login.mfaRequired')}
            </Alert>
            <form onSubmit={handleMfaVerification}>
              <TextField
                fullWidth
                label={t('auth.login.mfaCode')}
                value={mfaCode}
                onChange={(event) => setMfaCode(event.target.value)}
                required
                autoComplete="one-time-code"
                sx={{ mb: 2 }}
                inputProps={{
                  'aria-label': t('auth.login.mfaCode'),
                  inputMode: 'numeric',
                  pattern: '[0-9]*',
                  maxLength: 6,
                }}
              />
              <Button type="submit" fullWidth variant="contained" size="large" disabled={loading} sx={{ py: 1.35, mb: 1.5 }}>
                {loading ? <CircularProgress size={22} /> : (isFr ? 'Vérifier le code' : 'Verify Code')}
              </Button>
              <Button
                type="button"
                fullWidth
                variant="text"
                disabled={loading}
                onClick={() => {
                  setMfaChallenge(null);
                  setMfaCode('');
                  setError('');
                }}
              >
                {isFr ? 'Utiliser un autre compte' : 'Use another account'}
              </Button>
            </form>
          </>
        ) : (
          <>
            <form onSubmit={handleSubmit}>
              <TextField
                fullWidth
                label={t('auth.login.email')}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoComplete="email"
                sx={{ mb: 2 }}
                inputProps={{ 'aria-label': t('auth.login.email') }}
              />
              <TextField
                fullWidth
                label={t('auth.login.password')}
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                autoComplete="current-password"
                sx={{ mb: 1 }}
                inputProps={{ 'aria-label': t('auth.login.password') }}
              />
              <Box sx={{ textAlign: 'right', mb: 2 }}>
                <Typography
                  component={Link}
                  to="/forgot-password"
                  variant="body2"
                  color="primary"
                  sx={{ textDecoration: 'none' }}
                >
                  {t('auth.login.forgotPassword')}
                </Typography>
              </Box>
              <Button type="submit" fullWidth variant="contained" size="large" disabled={loading} sx={{ py: 1.35, mb: 2 }}>
                {loading ? <CircularProgress size={22} /> : t('auth.login.submit')}
              </Button>
            </form>

            <Divider sx={{ my: 2.2 }}>
              <Typography variant="body2" color="text.secondary">
                {t('auth.login.socialLogin')}
              </Typography>
            </Divider>

            <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1, mb: 2.4 }}>
              <IconButton
                aria-label={isFr ? 'Se connecter avec Google' : 'Sign in with Google'}
                onClick={() => handleSocialLogin('google')}
                disabled={socialLoading || loading || !socialOptions.google}
                sx={{ border: '1px solid', borderColor: 'divider' }}
              >
                <Google fontSize="small" />
              </IconButton>
              <IconButton
                aria-label={isFr ? 'Se connecter avec Facebook' : 'Sign in with Facebook'}
                onClick={() => handleSocialLogin('facebook')}
                disabled={socialLoading || loading || !socialOptions.facebook}
                sx={{ border: '1px solid', borderColor: 'divider' }}
              >
                <Facebook fontSize="small" />
              </IconButton>
              <IconButton
                aria-label={isFr ? 'Se connecter avec GitHub' : 'Sign in with GitHub'}
                onClick={() => handleSocialLogin('github')}
                disabled={socialLoading || loading || !socialOptions.github}
                sx={{ border: '1px solid', borderColor: 'divider' }}
              >
                <GitHub fontSize="small" />
              </IconButton>
              <IconButton
                aria-label={isFr ? 'Se connecter avec Apple' : 'Sign in with Apple'}
                onClick={() => handleSocialLogin('apple')}
                disabled={socialLoading || loading || !socialOptions.apple}
                sx={{ border: '1px solid', borderColor: 'divider' }}
              >
                <Apple fontSize="small" />
              </IconButton>
            </Box>
            {!socialLoading && !Object.values(socialOptions).some(Boolean) && (
              <Typography variant="caption" color="text.secondary" display="block" textAlign="center" mb={2}>
                {isFr ? 'La connexion sociale n’est pas encore configurée.' : 'Social sign-in is not configured yet.'}
              </Typography>
            )}
          </>
        )}

        <Typography variant="body2" textAlign="center" color="text.secondary">
          {t('auth.login.noAccount')}{' '}
          <Typography
            component={Link}
            to="/register"
            variant="body2"
            color="primary"
            sx={{ textDecoration: 'none', fontWeight: 600 }}
          >
            {t('auth.login.signUp')}
          </Typography>
        </Typography>
      </AuthShell>
    </>
  );
}
