import { useTranslation } from 'react-i18next';
import {
  Box, Typography, Divider, IconButton,
} from '@mui/material';
import { Google, GitHub, Facebook, Apple } from '@mui/icons-material';

/**
 * Reusable social login buttons component.
 */
export function SocialLoginButtons({ onSocialLogin, disabled }) {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');

  const providers = [
    { id: 'google', icon: <Google />, label: 'Google' },
    { id: 'facebook', icon: <Facebook />, label: 'Facebook' },
    { id: 'github', icon: <GitHub />, label: 'GitHub' },
    { id: 'apple', icon: <Apple />, label: 'Apple' },
  ];

  return (
    <>
      <Divider sx={{ my: 2 }}>
        <Typography variant="body2" color="text.secondary">{t('auth.login.socialLogin')}</Typography>
      </Divider>
      <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1 }}>
        {providers.map((provider) => (
          <IconButton
            key={provider.id}
            aria-label={isFr ? `Se connecter avec ${provider.label}` : `Sign in with ${provider.label}`}
            onClick={() => onSocialLogin?.(provider.id)}
            disabled={disabled}
            sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2 }}
          >
            {provider.icon}
          </IconButton>
        ))}
      </Box>
    </>
  );
}

/**
 * Reusable password strength indicator.
 */
export function PasswordStrength({ password }) {
  const { i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  if (!password) return null;

  const checks = [
    { test: password.length >= 8, label: isFr ? '8+ caractères' : '8+ characters' },
    { test: /[A-Z]/.test(password), label: isFr ? 'Lettre majuscule' : 'Uppercase letter' },
    { test: /[a-z]/.test(password), label: isFr ? 'Lettre minuscule' : 'Lowercase letter' },
    { test: /[0-9]/.test(password), label: isFr ? 'Chiffre' : 'Number' },
    { test: /[^A-Za-z0-9]/.test(password), label: isFr ? 'Caractère spécial' : 'Special character' },
  ];

  const passed = checks.filter((c) => c.test).length;
  const strength = passed <= 2 ? 'weak' : passed <= 4 ? 'fair' : 'strong';
  const color = strength === 'weak' ? 'error.main' : strength === 'fair' ? 'warning.main' : 'success.main';

  return (
    <Box sx={{ mt: 0.5 }}>
      <Box sx={{ display: 'flex', gap: 0.5, mb: 0.5 }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Box
            key={i}
            sx={{
              height: 4,
              flex: 1,
              borderRadius: 2,
              bgcolor: i <= passed ? color : 'action.hover',
              transition: 'background-color 0.3s',
            }}
          />
        ))}
      </Box>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        {checks.map((check) => (
          <Typography
            key={check.label}
            variant="caption"
            color={check.test ? 'success.main' : 'text.secondary'}
            sx={{ fontSize: '0.7rem' }}
          >
            {check.test ? '✓' : '○'} {check.label}
          </Typography>
        ))}
      </Box>
    </Box>
  );
}
