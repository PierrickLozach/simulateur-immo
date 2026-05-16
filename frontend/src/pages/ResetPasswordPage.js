import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Alert,
  Button,
  CircularProgress,
  TextField,
} from '@mui/material';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import AuthShell from '../components/auth/AuthShell';
import { PasswordStrength } from '../components/auth/AuthComponents';

export default function ResetPasswordPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [searchParams] = useSearchParams();
  const requiresCode = searchParams.get('requiresCode') !== 'false';

  const [form, setForm] = useState({
    email: searchParams.get('email') || '',
    code: searchParams.get('code') || '',
    newPassword: '',
    confirmPassword: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (form.newPassword !== form.confirmPassword) {
      setError(isFr ? 'Les mots de passe ne correspondent pas' : 'Passwords do not match');
      return;
    }
    if (requiresCode && !form.code.trim()) {
      setError(isFr ? 'Le code de vérification est requis' : 'Verification code is required');
      return;
    }

    setLoading(true);
    try {
      await resetPassword({
        email: form.email,
        code: form.code,
        newPassword: form.newPassword,
        confirmPassword: form.confirmPassword,
      });
      enqueueSnackbar(isFr ? 'Mot de passe réinitialisé avec succès !' : 'Password reset successfully!', { variant: 'success' });
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.error?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>{t('auth.resetPassword.title')} - {t('common.appName')}</title>
      </Helmet>
      <AuthShell
        title={t('auth.resetPassword.title')}
        subtitle={requiresCode
          ? (isFr ? 'Entrez le code de vérification reçu puis choisissez un nouveau mot de passe sécurisé.' : 'Enter the verification code you received and choose a new secure password.')
          : (isFr ? 'Choisissez un nouveau mot de passe sécurisé pour votre compte.' : 'Choose a new secure password for your account.')}
        sideBadge={isFr ? 'Vérification' : 'Verification'}
        sideTitle={isFr ? 'Terminez la réinitialisation de vos accès.' : 'Complete your credential reset.'}
        sideBody={requiresCode
          ? (isFr ? 'Confirmez la propriété du compte avec votre code à usage unique puis définissez un mot de passe robuste.' : 'Confirm ownership with your one-time code and set a strong new password.')
          : (isFr ? 'Définissez un mot de passe robuste pour récupérer l’accès à votre compte.' : 'Set a strong new password to recover access to your account.')}
      >
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <form onSubmit={handleSubmit}>
          <TextField
            fullWidth
            label={t('auth.forgotPassword.email')}
            type="email"
            value={form.email}
            onChange={handleChange('email')}
            required
            autoComplete="email"
            sx={{ mb: 1.5 }}
          />
          {requiresCode && (
            <TextField
              fullWidth
              label={t('auth.resetPassword.code')}
              value={form.code}
              onChange={handleChange('code')}
              required
              sx={{ mb: 1.5 }}
            />
          )}
          <TextField
            fullWidth
            label={t('auth.resetPassword.newPassword')}
            type="password"
            value={form.newPassword}
            onChange={handleChange('newPassword')}
            required
          />
          <PasswordStrength password={form.newPassword} />
          <TextField
            fullWidth
            label={t('auth.resetPassword.confirmPassword')}
            type="password"
            value={form.confirmPassword}
            onChange={handleChange('confirmPassword')}
            required
            sx={{ mt: 1.1, mb: 2.2 }}
          />
          <Button type="submit" fullWidth variant="contained" size="large" disabled={loading} sx={{ py: 1.35 }}>
            {loading ? <CircularProgress size={22} /> : t('auth.resetPassword.submit')}
          </Button>
        </form>
      </AuthShell>
    </>
  );
}
