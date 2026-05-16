import { Box, Typography, Divider } from '@mui/material';
import { useTranslation } from 'react-i18next';
import MainLayout from '../Layout/MainLayout';
import SurfacePanel from '../Layout/SurfacePanel';

/**
 * Layout for legal pages (Privacy Policy, Terms of Use).
 */
export default function LegalLayout({ title, lastUpdated, children }) {
  const { i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');

  return (
    <MainLayout maxWidth="md" navbarVariant="landing">
      <SurfacePanel sx={{ p: { xs: 2.2, md: 3.2 } }}>
        <Typography variant="h3" fontWeight={700} gutterBottom>{title}</Typography>
        {lastUpdated && (
          <Typography variant="body2" color="text.secondary" gutterBottom>
            {isFr ? 'Dernière mise à jour :' : 'Last updated:'} {lastUpdated}
          </Typography>
        )}
        <Divider sx={{ my: 3 }} />
        <Box>{children}</Box>
      </SurfacePanel>
    </MainLayout>
  );
}
