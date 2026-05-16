import { alpha, Box, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const MINI_FOOTER_HEIGHT = { xs: 90, sm: 64 };

export default function LegalMiniFooter({
  sx = {},
  sticky = false,
  leftOffset = 0,
  rightOffset = 0,
}) {
  const { t } = useTranslation();
  const year = new Date().getFullYear();

  const footerContent = (
    <>
      <Typography
        component={RouterLink}
        to="/privacy-policy"
        variant="caption"
        color="text.secondary"
        sx={{ textDecoration: 'none', '&:hover': { color: 'primary.main' } }}
      >
        {t('footer.privacyPolicy')}
      </Typography>
      <Typography
        component={RouterLink}
        to="/terms-of-use"
        variant="caption"
        color="text.secondary"
        sx={{ textDecoration: 'none', '&:hover': { color: 'primary.main' } }}
      >
        {t('footer.termsOfUse')}
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ width: '100%', textAlign: 'center' }}>
        {t('footer.copyright', { year, appName: t('common.appName') })}
      </Typography>
    </>
  );

  if (sticky) {
    return (
      <>
        <Box aria-hidden sx={{ height: MINI_FOOTER_HEIGHT, width: '100%' }} />
        <Box
          component="footer"
          role="contentinfo"
          sx={{
            position: 'fixed',
            left: leftOffset,
            right: rightOffset,
            bottom: 0,
            zIndex: (theme) => theme.zIndex.appBar - 1,
            width: 'auto',
            py: 1.5,
            px: 2,
            borderTop: '1px solid',
            borderColor: 'divider',
            backgroundColor: (theme) => alpha(theme.palette.background.paper, 0.94),
            backdropFilter: 'blur(10px)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 2,
            flexWrap: 'wrap',
            ...sx,
          }}
        >
          {footerContent}
        </Box>
      </>
    );
  }

  return (
    <Box
      component="footer"
      role="contentinfo"
      sx={{
        width: '100%',
        py: 2,
        px: 2,
        borderTop: '1px solid',
        borderColor: 'divider',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 2,
        flexWrap: 'wrap',
        ...sx,
      }}
    >
      {footerContent}
    </Box>
  );
}
