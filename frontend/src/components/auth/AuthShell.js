import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  alpha,
  Box,
  Chip,
  Container,
  Grid,
  IconButton,
  Typography,
} from '@mui/material';
import { DarkMode, LightMode } from '@mui/icons-material';
import { useThemeContext } from '../../contexts/ThemeContext';
import LegalMiniFooter from '../common/LegalMiniFooter';

export default function AuthShell({
  title,
  subtitle,
  sideBadge,
  sideTitle,
  sideBody,
  children,
}) {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { isDarkMode, toggleTheme } = useThemeContext();
  const resolvedSideBadge = sideBadge || (isFr ? 'Accès sécurisé' : 'Secure Access');
  const resolvedSideTitle = sideTitle || (isFr ? 'Un espace calme et sécurisé pour les équipes modernes.' : 'Calm, secure workspace for modern teams.');
  const resolvedSideBody = sideBody || (isFr ? 'Connectez-vous pour piloter votre plateforme, la facturation et les opérations depuis un centre de contrôle soigné.' : 'Sign in to manage your platform, billing, and operations from one refined control center.');

  return (
    <Box className="marketing-shell" sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <Box sx={{ px: { xs: 2, md: 3 }, pt: 2 }}>
        <Container maxWidth="lg" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box component={Link} to="/" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, textDecoration: 'none', color: 'text.primary' }}>
            <Box
              aria-hidden
              sx={(theme) => ({
                width: 16,
                height: 16,
                borderRadius: '5px',
                border: `1px solid ${alpha(theme.palette.primary.main, 0.45)}`,
                background: `linear-gradient(150deg, ${alpha(theme.palette.primary.main, 0.95)} 0%, ${alpha(theme.palette.primary.dark, 0.9)} 100%)`,
              })}
            />
            <Typography sx={{ fontFamily: '"Sora", "Manrope", sans-serif', fontWeight: 650 }}>
              {t('common.appName')}
            </Typography>
          </Box>
          <IconButton
            onClick={toggleTheme}
            aria-label={t('accessibility.toggleTheme')}
            sx={{
              border: '1px solid',
              borderColor: (theme) => alpha(theme.palette.text.primary, 0.16),
              width: 36,
              height: 36,
            }}
          >
            {isDarkMode ? <LightMode fontSize="small" /> : <DarkMode fontSize="small" />}
          </IconButton>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 }, flex: 1, display: 'flex', alignItems: 'center' }}>
        <Grid container spacing={3} alignItems="stretch">
          <Grid item xs={12} md={5}>
            <Box
              sx={(theme) => ({
                height: '100%',
                borderRadius: 5,
                border: '1px solid',
                borderColor: alpha(theme.palette.text.primary, 0.12),
                backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.84)} 0%, ${theme.palette.background.paper} 100%)`,
                p: { xs: 3, md: 4 },
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
              })}
            >
              <Chip label={resolvedSideBadge} color="primary" variant="outlined" sx={{ mb: 2, alignSelf: 'flex-start' }} />
              <Typography variant="h3" sx={{ mb: 1.4 }}>
                {resolvedSideTitle}
              </Typography>
              <Typography color="text.secondary">
                {resolvedSideBody}
              </Typography>
            </Box>
          </Grid>

          <Grid item xs={12} md={7}>
            <Box
              sx={(theme) => ({
                borderRadius: 5,
                border: '1px solid',
                borderColor: alpha(theme.palette.text.primary, 0.12),
                backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.92)} 0%, ${theme.palette.background.paper} 100%)`,
                p: { xs: 2.4, sm: 3.2, md: 4 },
              })}
            >
              <Typography variant="h3" sx={{ mb: 1 }}>
                {title}
              </Typography>
              <Typography color="text.secondary" sx={{ mb: 3 }}>
                {subtitle}
              </Typography>
              {children}
            </Box>
          </Grid>
        </Grid>
      </Container>

      <LegalMiniFooter />
    </Box>
  );
}
