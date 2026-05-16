import { alpha, Box } from '@mui/material';

/**
 * Reusable premium surface used across public and app pages.
 */
export default function SurfacePanel({ children, sx, ...props }) {
  return (
    <Box
      sx={
        sx
          ? [
            (theme) => ({
              p: { xs: 2.4, md: 3.2 },
              borderRadius: 4,
              border: '1px solid',
              borderColor: alpha(theme.palette.text.primary, 0.12),
              backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.88)} 0%, ${theme.palette.background.paper} 100%)`,
              boxShadow: `0 16px 34px ${alpha(theme.palette.common.black, theme.palette.mode === 'dark' ? 0.26 : 0.08)}`,
            }),
            ...(Array.isArray(sx) ? sx : [sx]),
          ]
          : (theme) => ({
            p: { xs: 2.4, md: 3.2 },
            borderRadius: 4,
            border: '1px solid',
            borderColor: alpha(theme.palette.text.primary, 0.12),
            backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.88)} 0%, ${theme.palette.background.paper} 100%)`,
            boxShadow: `0 16px 34px ${alpha(theme.palette.common.black, theme.palette.mode === 'dark' ? 0.26 : 0.08)}`,
          })
      }
      {...props}
    >
      {children}
    </Box>
  );
}
