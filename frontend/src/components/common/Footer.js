import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  alpha,
  Box,
  Container,
  Divider,
  Grid,
  IconButton,
  Typography,
} from '@mui/material';
import { GitHub, LinkedIn, Twitter } from '@mui/icons-material';
import { getDocsUrl, isExternalUrl } from '../../utils/docsUrl';

function FooterLink({ to, children }) {
  const external = isExternalUrl(to);
  return (
    <Typography
      component={external ? 'a' : Link}
      href={external ? to : undefined}
      to={external ? undefined : to}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      variant="body2"
      sx={{
        textDecoration: 'none',
        color: 'text.secondary',
        transition: 'color 160ms ease',
        '&:hover': {
          color: 'primary.main',
        },
      }}
    >
      {children}
    </Typography>
  );
}

export default function Footer() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const year = new Date().getFullYear();
  const docsUrl = getDocsUrl();

  return (
    <Box
      component="footer"
      sx={(theme) => ({
        mt: 'auto',
        pt: { xs: 5, md: 6 },
        pb: { xs: 4, md: 4.5 },
        borderTop: '1px solid',
        borderColor: alpha(theme.palette.text.primary, 0.12),
        background: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.42)} 0%, ${theme.palette.background.paper} 100%)`,
      })}
      role="contentinfo"
    >
      <Container maxWidth="lg">
        <Grid container spacing={{ xs: 3, md: 4 }}>
          <Grid item xs={12} md={5}>
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
              <Box
                aria-hidden
                sx={(theme) => ({
                  width: 18,
                  height: 18,
                  borderRadius: '6px',
                  border: `1px solid ${alpha(theme.palette.primary.main, 0.45)}`,
                  background: `linear-gradient(145deg, ${alpha(theme.palette.primary.main, 0.92)} 0%, ${alpha(theme.palette.primary.dark, 0.9)} 100%)`,
                })}
              />
              <Typography
                variant="subtitle1"
                sx={{
                  fontFamily: '"Sora", "Manrope", sans-serif',
                  fontWeight: 650,
                }}
              >
                {t('common.appName')}
              </Typography>
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420 }}>
              {isFr
                ? 'Une infrastructure élégante pour les équipes qui construisent des logiciels soignés. Authentification, facturation, conformité et outillage opérationnel dans une base réutilisable.'
                : 'Elegant infrastructure for teams building thoughtful software. Auth, billing, compliance, and operational tooling in one reusable foundation.'}
            </Typography>
            <Box sx={{ mt: 1.6, display: 'flex', gap: 0.4 }}>
              <IconButton size="small" aria-label="GitHub" href="https://github.com" target="_blank" rel="noopener">
                <GitHub fontSize="small" />
              </IconButton>
              <IconButton size="small" aria-label="Twitter" href="https://twitter.com" target="_blank" rel="noopener">
                <Twitter fontSize="small" />
              </IconButton>
              <IconButton size="small" aria-label="LinkedIn" href="https://linkedin.com" target="_blank" rel="noopener">
                <LinkedIn fontSize="small" />
              </IconButton>
            </Box>
          </Grid>

          <Grid item xs={6} sm={4} md={2}>
            <Typography variant="subtitle2" fontWeight={650} sx={{ mb: 1.2 }}>
              {isFr ? 'Produit' : 'Product'}
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.85 }}>
              <FooterLink to="/#features">{t('nav.features')}</FooterLink>
              <FooterLink to="/#ux">{t('nav.ux')}</FooterLink>
              <FooterLink to="/#analytics">{t('nav.analytics')}</FooterLink>
              <FooterLink to="/#email-marketing">{t('nav.email')}</FooterLink>
              <FooterLink to="/#design">{t('nav.design')}</FooterLink>
              <FooterLink to="/#proof">{t('nav.proof')}</FooterLink>
              <FooterLink to="/pricing">{t('nav.pricing')}</FooterLink>
              <FooterLink to="/blog">{t('nav.blog')}</FooterLink>
              <FooterLink to={docsUrl}>{t('nav.docs')}</FooterLink>
            </Box>
          </Grid>

          <Grid item xs={6} sm={4} md={2}>
            <Typography variant="subtitle2" fontWeight={650} sx={{ mb: 1.2 }}>
              {isFr ? 'Société' : 'Company'}
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.85 }}>
              <FooterLink to="/about">{t('footer.about')}</FooterLink>
              <FooterLink to="/contact">{t('footer.contact')}</FooterLink>
              <FooterLink to="/blog">{t('footer.blog')}</FooterLink>
            </Box>
          </Grid>

          <Grid item xs={12} sm={4} md={3}>
            <Typography variant="subtitle2" fontWeight={650} sx={{ mb: 1.2 }}>
              {isFr ? 'Juridique' : 'Legal'}
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.85 }}>
              <FooterLink to="/privacy-policy">{t('footer.privacyPolicy')}</FooterLink>
              <FooterLink to="/terms-of-use">{t('footer.termsOfUse')}</FooterLink>
              <FooterLink to="/website-compliance">{isFr ? 'Conformité web (2026)' : 'Website Compliance (2026)'}</FooterLink>
              <FooterLink to="/privacy-policy#cookies">{t('footer.cookiePolicy')}</FooterLink>
              <FooterLink to="/privacy">{t('footer.gdpr')}</FooterLink>
              <FooterLink to="/accessibility">{t('footer.accessibility')}</FooterLink>
            </Box>
          </Grid>
        </Grid>

        <Divider sx={{ my: 3.2 }} />

        <Typography variant="body2" color="text.secondary" align="center">
          {t('footer.copyright', { year, appName: t('common.appName') })}
        </Typography>
      </Container>
    </Box>
  );
}
