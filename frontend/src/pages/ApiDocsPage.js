import { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import {
  alpha,
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  Link,
  Stack,
  Typography,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import LaunchIcon from '@mui/icons-material/Launch';
import MainLayout from '../components/Layout/MainLayout';
import SurfacePanel from '../components/Layout/SurfacePanel';
import { getAccessToken } from '../utils/tokenStore';
import { useAuth } from '../contexts/AuthContext';

const configuredApiBaseUrl = String(process.env.REACT_APP_API_URL || process.env.API_URL || '')
  .trim()
  .replace(/\/+$/, '');
const OPENAPI_ENDPOINT = configuredApiBaseUrl
  ? `${configuredApiBaseUrl}/api/v1/docs/openapi`
  : '/api/v1/docs/openapi';
const BACKEND_DOCS_ENDPOINT = configuredApiBaseUrl
  ? `${configuredApiBaseUrl}/api/v1/docs`
  : '/api/v1/docs';
const SCALAR_SCRIPT_URL = 'https://cdn.jsdelivr.net/npm/@scalar/api-reference';
const SCALAR_CONTAINER_ID = 'scalar-api-reference-root';

let scalarScriptPromise = null;

function loadScalarScript() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Scalar?.createApiReference) return Promise.resolve(true);
  if (scalarScriptPromise) return scalarScriptPromise;

  scalarScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[data-scalar-api-reference="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Scalar?.createApiReference)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = SCALAR_SCRIPT_URL;
    script.async = true;
    script.dataset.scalarApiReference = 'true';
    script.onload = () => resolve(Boolean(window.Scalar?.createApiReference));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return scalarScriptPromise;
}

function maskToken(token) {
  const raw = String(token || '');
  if (!raw) return '';
  if (raw.length <= 16) return raw;
  return `${raw.slice(0, 12)}...${raw.slice(-8)}`;
}

function injectPreferredServer(specContent) {
  const preferredServerUrl = configuredApiBaseUrl ? `${configuredApiBaseUrl}/api/v1` : '';
  if (!preferredServerUrl) return specContent;

  const normalized = String(specContent || '');
  if (!normalized) return normalized;
  if (normalized.includes(`- url: ${preferredServerUrl}`)) return normalized;

  if (!/^servers:\s*$/m.test(normalized)) return normalized;
  return normalized.replace(
    /^servers:\s*$/m,
    [
      'servers:',
      `  - url: ${preferredServerUrl}`,
      '    description: API origin configured for this docs frontend',
    ].join('\n')
  );
}

export default function ApiDocsPage() {
  const { t, i18n } = useTranslation();
  const { isAuthenticated } = useAuth();
  const isFr = i18n.language?.startsWith('fr');
  const accessToken = getAccessToken();
  const canTestAuthenticatedEndpoints = Boolean(isAuthenticated && accessToken);
  const [docsStatus, setDocsStatus] = useState('loading');
  const [scalarStatus, setScalarStatus] = useState('idle');
  const [copyState, setCopyState] = useState('');
  const [docsError, setDocsError] = useState('');
  const [scalarSpecUrl, setScalarSpecUrl] = useState(OPENAPI_ENDPOINT);
  const generatedSpecUrlRef = useRef('');

  const setupSteps = useMemo(() => ([
    {
      id: 'step-1',
      title: isFr ? '1. Login' : '1. Login',
      body: isFr
        ? 'Connectez-vous pour obtenir un access token via /auth/login.'
        : 'Sign in to obtain an access token through /auth/login.',
    },
    {
      id: 'step-2',
      title: isFr ? '2. Authorize' : '2. Authorize',
      body: isFr
        ? 'Dans Scalar, utilisez les schemas de securite pour definir Bearer <token>.'
        : 'In Scalar, use the security schemes to set Bearer <token>.',
    },
    {
      id: 'step-3',
      title: isFr ? '3. Try Requests' : '3. Try Requests',
      body: isFr
        ? 'Executez les endpoints en direct contre votre environnement.'
        : 'Run live requests directly against your environment.',
    },
  ]), [isFr]);

  useEffect(() => {
    let mounted = true;

    const checkSpec = async () => {
      try {
        const response = await fetch(OPENAPI_ENDPOINT, {
          method: 'GET',
          headers: { Accept: 'application/yaml, text/yaml, text/plain' },
        });

        if (!mounted) return;
        if (response.ok) {
          const specContent = await response.text();
          const adjustedSpec = injectPreferredServer(specContent);
          if (generatedSpecUrlRef.current) {
            URL.revokeObjectURL(generatedSpecUrlRef.current);
            generatedSpecUrlRef.current = '';
          }
          if (adjustedSpec && configuredApiBaseUrl) {
            const blobUrl = URL.createObjectURL(new Blob([adjustedSpec], {
              type: 'application/yaml; charset=utf-8',
            }));
            generatedSpecUrlRef.current = blobUrl;
            setScalarSpecUrl(blobUrl);
          } else {
            setScalarSpecUrl(OPENAPI_ENDPOINT);
          }
          setDocsStatus('ready');
          setDocsError('');
          return;
        }

        setDocsStatus('error');
        setDocsError(`HTTP ${response.status}`);
      } catch (error) {
        if (!mounted) return;
        setDocsStatus('error');
        setDocsError(error?.message || 'Network error');
      }
    };

    checkSpec();
    return () => {
      mounted = false;
      if (generatedSpecUrlRef.current) {
        URL.revokeObjectURL(generatedSpecUrlRef.current);
        generatedSpecUrlRef.current = '';
      }
    };
  }, []);

  useEffect(() => {
    if (docsStatus !== 'ready') return () => {};

    let cancelled = false;
    setScalarStatus('loading');

    const mountScalarReference = async () => {
      const loaded = await loadScalarScript();
      if (cancelled) return;
      if (!loaded || !window.Scalar?.createApiReference) {
        setScalarStatus('error');
        return;
      }

      const root = document.getElementById(SCALAR_CONTAINER_ID);
      if (!root) {
        setScalarStatus('error');
        return;
      }

      root.innerHTML = '';
      window.Scalar.createApiReference(`#${SCALAR_CONTAINER_ID}`, {
        url: scalarSpecUrl,
        theme: 'purple',
        agent: {
          disabled: true,
        },
      });
      setScalarStatus('ready');
    };

    mountScalarReference().catch(() => {
      if (!cancelled) setScalarStatus('error');
    });

    return () => {
      cancelled = true;
    };
  }, [docsStatus, scalarSpecUrl]);

  const handleCopyToken = async () => {
    if (!accessToken || !navigator?.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(accessToken);
      setCopyState(isFr ? 'Token copied.' : 'Token copied.');
      window.setTimeout(() => setCopyState(''), 2400);
    } catch (_) {
      setCopyState(isFr ? 'Copy failed.' : 'Copy failed.');
      window.setTimeout(() => setCopyState(''), 2400);
    }
  };

  return (
    <MainLayout navbarVariant="landing" maxWidth={false}>
      <Helmet>
        <title>{isFr ? 'API Documentation' : 'API Documentation'} - {t('common.appName')}</title>
      </Helmet>

      <Box
        sx={(theme) => ({
          width: '100%',
          maxWidth: 1520,
          mx: 'auto',
          px: { xs: 0.6, sm: 1, md: 1.5 },
          py: { xs: 0.8, md: 1.2 },
          '&::before': {
            content: '""',
            position: 'fixed',
            top: -120,
            right: -120,
            width: { xs: 250, sm: 320, md: 420 },
            height: { xs: 250, sm: 320, md: 420 },
            borderRadius: '50%',
            background: `radial-gradient(circle, ${alpha(theme.palette.primary.main, 0.2)} 0%, transparent 70%)`,
            pointerEvents: 'none',
            zIndex: 0,
          },
        })}
      >
        <SurfacePanel
          sx={(theme) => ({
            position: 'relative',
            p: { xs: 2.2, md: 2.8 },
            mb: 1.8,
            borderRadius: 3,
            overflow: 'hidden',
            background: `linear-gradient(140deg, ${alpha(theme.palette.primary.main, 0.2)} 0%, ${alpha(theme.palette.background.paper, 0.92)} 45%, ${theme.palette.background.paper} 100%)`,
          })}
        >
          <Stack direction="row" spacing={0.8} sx={{ mb: 1.1, flexWrap: 'wrap' }}>
            <Chip label="OpenAPI 3.0.3" size="small" variant="outlined" />
            <Chip label="Interactive Reference" size="small" />
            <Chip label="Powered by Scalar" size="small" variant="outlined" />
          </Stack>

          <Typography variant="h2" sx={{ maxWidth: 980 }}>
            {isFr ? 'Bold API documentation with live testing' : 'Bold API documentation with live testing'}
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mt: 1.1, maxWidth: 980 }}>
            {isFr
              ? 'Use your own account token to test each endpoint directly from the reference. This page combines practical onboarding with a full OpenAPI explorer.'
              : 'Use your own account token to test each endpoint directly from the reference. This page combines practical onboarding with a full OpenAPI explorer.'}
          </Typography>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 1.6 }}>
            <Button
              component={Link}
              href={OPENAPI_ENDPOINT}
              target="_blank"
              rel="noopener noreferrer"
              variant="contained"
              endIcon={<LaunchIcon />}
              underline="none"
              sx={{ justifyContent: { xs: 'flex-start', sm: 'center' } }}
            >
              {isFr ? 'View OpenAPI YAML' : 'View OpenAPI YAML'}
            </Button>
            <Button
              component={Link}
              href={BACKEND_DOCS_ENDPOINT}
              target="_blank"
              rel="noopener noreferrer"
              variant="outlined"
              endIcon={<LaunchIcon />}
              underline="none"
              sx={{ justifyContent: { xs: 'flex-start', sm: 'center' } }}
            >
              {isFr ? 'Open standalone docs' : 'Open standalone docs'}
            </Button>
            <Button
              variant="outlined"
              onClick={handleCopyToken}
              disabled={!canTestAuthenticatedEndpoints}
              startIcon={<ContentCopyIcon />}
              sx={{ justifyContent: { xs: 'flex-start', sm: 'center' } }}
            >
              {isFr ? 'Copy access token' : 'Copy access token'}
            </Button>
            {!isAuthenticated ? (
              <Button
                component={Link}
                href="/login"
                underline="none"
                variant="outlined"
                sx={{ justifyContent: { xs: 'flex-start', sm: 'center' } }}
              >
                {isFr ? 'Sign in to test authenticated endpoints' : 'Sign in to test authenticated endpoints'}
              </Button>
            ) : null}
          </Stack>

          <Typography
            variant="body2"
            sx={{
              mt: 1.2,
              fontFamily: '"JetBrains Mono", "Menlo", "Monaco", monospace',
              color: 'text.secondary',
            }}
          >
            {accessToken ? `Bearer ${maskToken(accessToken)}` : (isFr ? 'No active token in session.' : 'No active token in session.')}
          </Typography>
          {copyState ? <Typography variant="caption" color="text.secondary">{copyState}</Typography> : null}
          <Alert severity={canTestAuthenticatedEndpoints ? 'success' : 'info'} sx={{ mt: 1.2, maxWidth: 980 }}>
            {canTestAuthenticatedEndpoints
              ? (isFr
                ? 'Authenticated testing is enabled with your current account token. Protected endpoints will execute as your user.'
                : 'Authenticated testing is enabled with your current account token. Protected endpoints will execute as your user.')
              : (isFr
                ? 'Public documentation is available to everyone. Sign in first to test protected endpoints with your own account token.'
                : 'Public documentation is available to everyone. Sign in first to test protected endpoints with your own account token.')}
          </Alert>
        </SurfacePanel>

        <Grid container spacing={1.8} sx={{ mb: 1.8 }}>
          {setupSteps.map((step) => (
            <Grid item xs={12} md={4} key={step.id}>
              <SurfacePanel sx={{ p: 2.1, height: '100%' }}>
                <Typography variant="h6">{step.title}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.7 }}>
                  {step.body}
                </Typography>
              </SurfacePanel>
            </Grid>
          ))}
        </Grid>

        <SurfacePanel sx={{ p: { xs: 1, md: 1.3 }, borderRadius: 3 }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', md: 'center' }}
            spacing={1}
            sx={{ px: { xs: 0.5, md: 1 }, pb: 0.9 }}
          >
            <Typography variant="h5">{isFr ? 'Interactive API reference' : 'Interactive API reference'}</Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={0.8}>
              <Chip
                size="small"
                label={docsStatus === 'ready' ? 'OpenAPI reachable' : docsStatus === 'loading' ? 'Checking OpenAPI...' : 'OpenAPI unavailable'}
                color={docsStatus === 'ready' ? 'success' : docsStatus === 'loading' ? 'default' : 'error'}
                variant={docsStatus === 'ready' ? 'filled' : 'outlined'}
              />
              <Chip
                size="small"
                label={scalarStatus === 'ready' ? 'Scalar loaded' : scalarStatus === 'loading' ? 'Loading Scalar...' : 'Scalar pending'}
                color={scalarStatus === 'ready' ? 'success' : scalarStatus === 'loading' ? 'default' : 'warning'}
                variant="outlined"
              />
            </Stack>
          </Stack>

          {docsStatus === 'loading' ? (
            <Alert severity="info" sx={{ mb: 1 }}>
              {isFr ? 'Checking backend OpenAPI endpoint...' : 'Checking backend OpenAPI endpoint...'}
            </Alert>
          ) : null}

          {docsStatus === 'error' ? (
            <Alert severity="error" sx={{ mb: 1 }}>
              {isFr
                ? `OpenAPI endpoint failed (${docsError}).`
                : `OpenAPI endpoint failed (${docsError}).`}
            </Alert>
          ) : null}

          {scalarStatus === 'error' ? (
            <Alert severity="warning" sx={{ mb: 1 }}>
              {isFr
                ? 'Scalar failed to load in-app. Use the standalone docs link as fallback.'
                : 'Scalar failed to load in-app. Use the standalone docs link as fallback.'}
            </Alert>
          ) : null}

          <Box
            id={SCALAR_CONTAINER_ID}
            sx={(theme) => ({
              minHeight: { xs: 680, sm: 860, md: 1120 },
              borderRadius: 2,
              border: `1px solid ${alpha(theme.palette.text.primary, 0.14)}`,
              overflow: 'hidden',
              backgroundColor: theme.palette.background.paper,
            })}
          />
        </SurfacePanel>
      </Box>
    </MainLayout>
  );
}
