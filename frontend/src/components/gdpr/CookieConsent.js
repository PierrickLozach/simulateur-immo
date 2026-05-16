import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Paper, Typography, Button, Stack, Collapse } from '@mui/material';

export default function CookieConsent() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem('cookieConsent');
    if (consent) return undefined;

    const reveal = () => {
      setVisible((prev) => (prev ? prev : true));
    };
    const handleInteraction = () => {
      reveal();
      window.removeEventListener('pointerdown', handleInteraction);
      window.removeEventListener('keydown', handleInteraction);
      window.removeEventListener('scroll', handleInteraction);
    };

    // Reveal on first interaction to avoid affecting initial rendering performance.
    window.addEventListener('pointerdown', handleInteraction, { passive: true, once: true });
    window.addEventListener('keydown', handleInteraction, { once: true });
    window.addEventListener('scroll', handleInteraction, { passive: true, once: true });

    return () => {
      window.removeEventListener('pointerdown', handleInteraction);
      window.removeEventListener('keydown', handleInteraction);
      window.removeEventListener('scroll', handleInteraction);
    };
  }, []);

  const acceptAll = () => {
    localStorage.setItem('cookieConsent', JSON.stringify({
      essential: true,
      analytics: true,
      marketing: true,
      timestamp: new Date().toISOString(),
    }));
    window.dispatchEvent(new Event('cookie-consent-updated'));
    setVisible(false);
  };

  const acceptEssential = () => {
    localStorage.setItem('cookieConsent', JSON.stringify({
      essential: true,
      analytics: false,
      marketing: false,
      timestamp: new Date().toISOString(),
    }));
    window.dispatchEvent(new Event('cookie-consent-updated'));
    setVisible(false);
  };

  return (
    <Collapse in={visible}>
      <Box className="cookie-banner" sx={{ p: 2 }}>
        <Paper
          elevation={8}
          sx={{
            p: { xs: 1.4, sm: 1.8 },
            mx: 'auto',
            maxWidth: 760,
            borderRadius: 3,
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: { sm: 'center' },
            gap: 1,
          }}
          role="alertdialog"
          aria-label={isFr ? 'Consentement cookies' : 'Cookie consent'}
        >
          <Box sx={{ flex: 1 }}>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                lineHeight: 1.35,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                maxWidth: { xs: 250, sm: 380 },
              }}
            >
              {isFr
                ? 'Cookies essentiels + cookies d’analyse et marketing (optionnels).'
                : 'Essential cookies + optional analytics and marketing cookies.'}
            </Typography>
          </Box>
          <Stack direction={{ xs: 'row', sm: 'row' }} spacing={0.8} sx={{ flexShrink: 0 }}>
            <Button variant="outlined" size="small" onClick={acceptEssential}>
              {isFr ? 'Essentiels uniquement' : 'Essential Only'}
            </Button>
            <Button variant="contained" size="small" onClick={acceptAll}>
              {isFr ? 'Tout accepter' : 'Accept All'}
            </Button>
          </Stack>
        </Paper>
      </Box>
    </Collapse>
  );
}
