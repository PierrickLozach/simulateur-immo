import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import AuthShell from '../components/auth/AuthShell';
import { PasswordStrength } from '../components/auth/AuthComponents';
import { localizeTier } from '../utils/localizedLabels';

export default function RegisterPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { enqueueSnackbar } = useSnackbar();

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    acceptTerms: false,
    acceptPrivacy: false,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedPlan, setSelectedPlan] = useState(() => {
    const queryPlan = new URLSearchParams(location.search).get('plan');
    const normalized = String(queryPlan || 'FREE').toUpperCase();
    return ['FREE', 'PRO', 'ENTERPRISE'].includes(normalized) ? normalized : 'FREE';
  });
  const selectedPlanLabel = localizeTier(selectedPlan, isFr);

  const handleChange = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!form.acceptTerms || !form.acceptPrivacy) {
      setError(
        isFr
          ? 'Veuillez accepter les conditions d’utilisation et la politique de confidentialité.'
          : 'Please accept the Terms of Service and Privacy Policy.'
      );
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError(isFr ? 'Les mots de passe ne correspondent pas' : 'Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      await register({
        email: form.email,
        password: form.password,
        confirmPassword: form.confirmPassword,
        firstName: form.firstName,
        lastName: form.lastName,
        acceptTerms: form.acceptTerms,
        acceptPrivacy: form.acceptPrivacy,
      });
      if (selectedPlan !== 'FREE') {
        localStorage.setItem('pendingPlanTier', selectedPlan);
      } else {
        localStorage.removeItem('pendingPlanTier');
      }
      enqueueSnackbar(isFr ? 'Compte créé ! Veuillez vous connecter.' : 'Account created! Please log in.', { variant: 'success' });
      navigate(`/login${selectedPlan !== 'FREE' ? `?plan=${selectedPlan}` : ''}`);
    } catch (err) {
      setError(err.response?.data?.error?.message || t('errors.generic'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Helmet><title>{t('auth.register.title')} - {t('common.appName')}</title></Helmet>
      <AuthShell
        title={t('auth.register.title')}
        subtitle={t('auth.register.subtitle')}
        sideBadge={isFr ? 'Créer un espace' : 'Create Workspace'}
        sideTitle={isFr ? 'Lancez en toute confiance dès le premier jour.' : 'Launch with confidence from day one.'}
        sideBody={isFr ? 'Un onboarding structuré, une identité sécurisée et des contrôles prêts pour la production sont disponibles dès la création de votre compte.' : 'Structured onboarding, secure identity, and production-grade controls are ready as soon as your account is created.'}
      >
        {selectedPlan !== 'FREE' && (
          <Alert severity="info" sx={{ mb: 2 }}>
            {isFr
              ? <>Vous avez sélectionné l’offre <strong>{selectedPlanLabel}</strong>. Après connexion, vous serez redirigé vers le paiement.</>
              : <>You selected the <strong>{selectedPlanLabel}</strong> plan. After login, you will be redirected to checkout.</>}
          </Alert>
        )}
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <form onSubmit={handleSubmit} autoComplete="off" noValidate>
          <Box
            aria-hidden="true"
            sx={{
              position: 'absolute',
              width: 1,
              height: 1,
              p: 0,
              m: -1,
              overflow: 'hidden',
              clip: 'rect(0 0 0 0)',
              whiteSpace: 'nowrap',
              border: 0,
              opacity: 0,
              pointerEvents: 'none',
            }}
          >
            <input type="text" name="username" autoComplete="username" tabIndex={-1} aria-hidden="true" />
            <input type="password" name="current-password" autoComplete="current-password" tabIndex={-1} aria-hidden="true" />
          </Box>

          <FormControl fullWidth sx={{ mb: 1.6 }}>
            <InputLabel id="register-plan-label">{isFr ? 'Offre' : 'Plan'}</InputLabel>
            <Select
              labelId="register-plan-label"
              value={selectedPlan}
              label={isFr ? 'Offre' : 'Plan'}
              onChange={(event) => setSelectedPlan(String(event.target.value))}
            >
              <MenuItem value="FREE">{isFr ? 'Gratuit' : 'Free'}</MenuItem>
              <MenuItem value="PRO">Pro</MenuItem>
              <MenuItem value="ENTERPRISE">{isFr ? 'Entreprise' : 'Enterprise'}</MenuItem>
            </Select>
          </FormControl>

          <Grid container spacing={1.5} sx={{ mb: 1 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label={t('auth.register.firstName')}
                autoComplete="given-name"
                value={form.firstName}
                onChange={handleChange('firstName')}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label={t('auth.register.lastName')}
                autoComplete="family-name"
                value={form.lastName}
                onChange={handleChange('lastName')}
              />
            </Grid>
          </Grid>

          <TextField
            fullWidth
            label={t('auth.register.email')}
            type="email"
            name="register-email"
            autoComplete="off"
            value={form.email}
            onChange={handleChange('email')}
            required
            inputProps={{
              autoCapitalize: 'none',
              autoCorrect: 'off',
              spellCheck: 'false',
              'data-lpignore': 'true',
              'data-1p-ignore': 'true',
            }}
            sx={{ mb: 1.6 }}
          />
          <TextField
            fullWidth
            label={t('auth.register.password')}
            type="password"
            name="register-password"
            autoComplete="new-password"
            value={form.password}
            onChange={handleChange('password')}
            required
            inputProps={{
              'data-lpignore': 'true',
              'data-1p-ignore': 'true',
            }}
          />
          <PasswordStrength password={form.password} />
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.6, mb: 1.4 }}>
            {t('auth.register.passwordRequirements')}
          </Typography>
          <TextField
            fullWidth
            label={t('auth.register.confirmPassword')}
            type="password"
            name="register-confirm-password"
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={handleChange('confirmPassword')}
            required
            inputProps={{
              'data-lpignore': 'true',
              'data-1p-ignore': 'true',
            }}
            sx={{ mb: 1.1 }}
          />

          <FormControlLabel
            control={<Checkbox checked={form.acceptTerms} onChange={handleChange('acceptTerms')} />}
            label={(
              <Box component="span" sx={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 0.5, rowGap: 0.2 }}>
                <Typography component="span" variant="body2">
                  {t('auth.register.acceptTerms')}
                </Typography>
                <Typography component={Link} to="/terms-of-use" variant="body2" color="primary" sx={{ textDecoration: 'none' }}>
                  {t('auth.register.termsOfService')}
                </Typography>
                <Typography component="span" variant="body2" color="error.main">
                  *
                </Typography>
              </Box>
            )}
            sx={{ mb: 0.3, alignItems: 'flex-start', '.MuiFormControlLabel-label': { pt: '1px' } }}
          />
          <FormControlLabel
            control={<Checkbox checked={form.acceptPrivacy} onChange={handleChange('acceptPrivacy')} />}
            label={(
              <Box component="span" sx={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 0.5, rowGap: 0.2 }}>
                <Typography component="span" variant="body2">
                  {t('auth.register.acceptTerms')}
                </Typography>
                <Typography component={Link} to="/privacy-policy" variant="body2" color="primary" sx={{ textDecoration: 'none' }}>
                  {t('auth.register.privacyPolicy')}
                </Typography>
                <Typography component="span" variant="body2" color="error.main">
                  *
                </Typography>
              </Box>
            )}
            sx={{ mb: 1.8, alignItems: 'flex-start', '.MuiFormControlLabel-label': { pt: '1px' } }}
          />

          <Button type="submit" fullWidth variant="contained" size="large" disabled={loading} sx={{ py: 1.35, mb: 1.4 }}>
            {loading ? <CircularProgress size={22} /> : t('auth.register.submit')}
          </Button>
        </form>

        <Typography variant="body2" textAlign="center" color="text.secondary">
          {t('auth.register.hasAccount')}{' '}
          <Typography component={Link} to="/login" variant="body2" color="primary" sx={{ textDecoration: 'none', fontWeight: 600 }}>
            {t('auth.register.signIn')}
          </Typography>
        </Typography>
      </AuthShell>
    </>
  );
}
