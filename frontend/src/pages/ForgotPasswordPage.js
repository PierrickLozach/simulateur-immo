import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  TextField,
} from '@mui/material';
import { ArrowBack } from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';
import AuthShell from '../components/auth/AuthShell';

export default function ForgotPasswordPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { forgotPassword } = useAuth();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState(t('auth.forgotPassword.codeSent'));
  const [resetRequirements, setResetRequirements] = useState({
    email: '',
    requiresCode: true,
  });

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await forgotPassword(email);
      const requiresCode = response?.data?.requiresCode !== false;
      setSuccessMessage(response?.data?.message || t('auth.forgotPassword.codeSent'));
      setResetRequirements({
        email,
        requiresCode,
      });
      setSent(true);
    } catch (err) {
      setError(err.response?.data?.error?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>{t('auth.forgotPassword.title')} - {t('common.appName')}</title>
      </Helmet>
      <AuthShell
        title={t('auth.forgotPassword.title')}
        subtitle={t('auth.forgotPassword.subtitle')}
        sideBadge={isFr ? 'Récupération' : 'Recovery'}
        sideTitle={isFr ? 'Réinitialisez vos accès en toute sécurité.' : 'Reset credentials safely.'}
        sideBody={isFr ? 'Utilisez l’e-mail de votre compte pour demander un code de réinitialisation. Ce flux reste privé et traçable.' : 'Use your account email to request a reset code. We keep this flow private and auditable.'}
      >
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {sent && <Alert severity="success" sx={{ mb: 2 }}>{successMessage}</Alert>}

        {!sent ? (
          <form onSubmit={handleSubmit}>
            <TextField
              fullWidth
              label={t('auth.forgotPassword.email')}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoComplete="email"
              sx={{ mb: 2.4 }}
              inputProps={{ 'aria-label': t('auth.forgotPassword.email') }}
            />
            <Button type="submit" fullWidth variant="contained" size="large" disabled={loading} sx={{ py: 1.35, mb: 1.4 }}>
              {loading ? <CircularProgress size={22} /> : t('auth.forgotPassword.submit')}
            </Button>
          </form>
        ) : (
          <Box sx={{ textAlign: 'center', mb: 1.5 }}>
            <Button
              component={Link}
              to={`/reset-password?email=${encodeURIComponent(resetRequirements.email)}&requiresCode=${resetRequirements.requiresCode}`}
              variant="contained"
              size="large"
              sx={{ py: 1.35 }}
            >
              {t('auth.resetPassword.title')}
            </Button>
          </Box>
        )}

        <Box sx={{ textAlign: 'center' }}>
          <Button component={Link} to="/login" startIcon={<ArrowBack />} color="inherit">
            {t('auth.forgotPassword.backToLogin')}
          </Button>
        </Box>
      </AuthShell>
    </>
  );
}
