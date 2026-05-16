import { Helmet } from 'react-helmet-async';
import {
  alpha,
  Box,
  Chip,
  Grid,
  Link,
  Stack,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import MainLayout from '../components/Layout/MainLayout';
import SurfacePanel from '../components/Layout/SurfacePanel';

function ContactCard({ title, email, note }) {
  return (
    <SurfacePanel sx={{ p: 3, height: '100%' }}>
      <Typography variant="h6" gutterBottom>{title}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.4 }}>
        {note}
      </Typography>
      <Link href={`mailto:${email}`} underline="hover" sx={{ fontWeight: 600 }}>
        {email}
      </Link>
    </SurfacePanel>
  );
}

export default function ContactPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');

  return (
    <MainLayout navbarVariant="landing">
      <Helmet>
        <title>{t('footer.contact')} - {t('common.appName')}</title>
      </Helmet>

      <Box sx={{ textAlign: 'center', mb: { xs: 4, md: 5 } }}>
        <Chip label={isFr ? 'Contact' : 'Contact'} color="primary" variant="outlined" sx={{ mb: 1.6 }} />
        <Typography variant="h2">{t('footer.contact')}</Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mt: 1.6, maxWidth: 700, mx: 'auto' }}>
          {isFr
            ? 'Contactez notre équipe pour le support, les demandes de confidentialité des données, les revues achats ou les questions de partenariat. Nous privilégions des réponses claires et un accompagnement de niveau entreprise.'
            : 'Reach our team for support, data privacy requests, procurement reviews, or partnership questions. We prioritize clear responses and enterprise-grade guidance.'}
        </Typography>
      </Box>

      <Grid container spacing={2.2}>
        <Grid item xs={12} md={4}>
          <ContactCard
            title={isFr ? 'Support général' : 'General Support'}
            email="support@yourdomain.com"
            note={isFr ? 'Aide compte, questions d’onboarding et dépannage plateforme.' : 'Account help, onboarding questions, and platform troubleshooting.'}
          />
        </Grid>
        <Grid item xs={12} md={4}>
          <ContactCard
            title={isFr ? 'Confidentialité / RGPD' : 'Privacy / GDPR'}
            email="privacy@yourdomain.com"
            note={isFr ? 'Accès aux données, portabilité, demandes de suppression et échanges conformité.' : 'Data access, portability, deletion requests, and compliance discussions.'}
          />
        </Grid>
        <Grid item xs={12} md={4}>
          <ContactCard
            title={isFr ? 'Juridique et achats' : 'Legal & Procurement'}
            email="legal@yourdomain.com"
            note={isFr ? 'MSA, DPA, questionnaires sécurité et revue achats.' : 'MSA, DPA, security questionnaires, and procurement review.'}
          />
        </Grid>
      </Grid>

      <SurfacePanel
        sx={(theme) => ({
          mt: 2.4,
          p: 2.3,
          borderRadius: 3,
          backgroundColor: alpha(theme.palette.background.paper, 0.66),
        })}
      >
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.2}
        >
          <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
            {isFr ? <>Délai moyen de première réponse : <strong>sous un jour ouvré</strong>.</> : <>Typical first response time: <strong>within one business day</strong>.</>}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {isFr ? <>Incidents de sécurité : <strong>security@yourdomain.com</strong></> : <>Security incidents: <strong>security@yourdomain.com</strong></>}
          </Typography>
        </Stack>
      </SurfacePanel>
    </MainLayout>
  );
}
