import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Container,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Tooltip,
  Typography,
  alpha,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  Dashboard,
  TipsAndUpdates,
  Paid,
  Article,
  MenuBook,
  Calculate,
  HomeWork,
} from '@mui/icons-material';
import Navbar from '../common/Navbar';
import LegalMiniFooter from '../common/LegalMiniFooter';
import { useAuth } from '../../contexts/AuthContext';
import { getDocsUrl, isExternalUrl } from '../../utils/docsUrl';

const SIDEBAR_EXPANDED_WIDTH = 236;
const SIDEBAR_COLLAPSED_WIDTH = 84;
const SIDEBAR_STORAGE_KEY = 'appSidebarCollapsed';
const isBrowser = typeof window !== 'undefined';

/**
 * Main layout wrapper for non-admin pages.
 * Includes Navbar with a consistent content container and an auth-only mini footer.
 */
export default function MainLayout({
  children,
  maxWidth = 'lg',
  noPadding = false,
  navbarVariant = 'default',
  contentSx,
  hideFooter = false,
}) {
  const { t } = useTranslation();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const location = useLocation();
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const isRtl = theme.direction === 'rtl';
  const docsUrl = getDocsUrl();
  const docsIsExternal = isExternalUrl(docsUrl);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => (
    isBrowser && window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1'
  ));

  useEffect(() => {
    if (!isBrowser) return;
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, sidebarCollapsed ? '1' : '0');
  }, [sidebarCollapsed]);

  const appNavItems = useMemo(() => ([
    { key: 'dashboard', label: t('nav.dashboard'), path: '/dashboard', icon: <Dashboard />, iconShiftX: 0 },
    { key: 'new-feature', label: t('nav.newFeature'), path: '/new-feature', icon: <TipsAndUpdates />, iconShiftX: 1.5 },
    { key: 'simulateur', label: t('nav.simulateur'), path: '/simulateur', icon: <Calculate />, iconShiftX: 0 },
    { key: 'pricing', label: t('nav.pricing'), path: '/pricing', icon: <Paid />, iconShiftX: 0 },
    { key: 'blog', label: t('nav.blog'), path: '/blog', icon: <Article />, iconShiftX: 0 },
    { key: 'docs', label: t('nav.docs'), path: docsUrl, external: docsIsExternal, icon: <MenuBook />, iconShiftX: 0 },
  ]), [docsIsExternal, docsUrl, t]);

  // Show sidebar if authenticated, or reserve space during auth check to prevent layout shift
  const showAppSidebar = (isAuthenticated || authLoading) && isDesktop;
  const sidebarWidth = sidebarCollapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH;

  const isItemSelected = (path) => {
    if (isExternalUrl(path)) return false;
    if (path === '/blog') return location.pathname === '/blog' || location.pathname.startsWith('/blog/');
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  const mainContainerSx = contentSx
    ? [
      { py: noPadding ? 0 : { xs: 3.5, md: 5 }, flex: 1, minWidth: 0 },
      ...(Array.isArray(contentSx) ? contentSx : [contentSx]),
    ]
    : { py: noPadding ? 0 : { xs: 3.5, md: 5 }, flex: 1, minWidth: 0 };

  const appSidebar = (
    <Box
      component="aside"
      sx={{
        width: sidebarWidth,
        flexShrink: 0,
        borderRight: isRtl ? 'none' : '1px solid',
        borderLeft: isRtl ? '1px solid' : 'none',
        borderRightColor: isRtl ? 'transparent' : alpha(theme.palette.text.primary, 0.12),
        borderLeftColor: isRtl ? alpha(theme.palette.text.primary, 0.12) : 'transparent',
        backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.95)} 0%, ${theme.palette.background.paper} 100%)`,
        transition: theme.transitions.create(['width', 'opacity'], {
          duration: theme.transitions.duration.shorter,
        }),
        opacity: authLoading ? 0.5 : 1,
        position: 'sticky',
        top: 0,
        height: '100vh',
        overflowY: 'auto',
        px: 1,
        py: 1,
      }}
    >
      <Box
        component={Link}
        to="/dashboard"
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
          gap: 0,
          minHeight: 52,
          px: sidebarCollapsed ? 0 : 1,
          mb: 0.9,
          borderRadius: 1.6,
          textDecoration: 'none',
          color: 'text.primary',
          borderBottom: '1px solid',
          borderColor: alpha(theme.palette.text.primary, 0.12),
          pb: 0.95,
        }}
      >
        <Box
          sx={{
            width: sidebarCollapsed ? 18 : 36,
            minWidth: sidebarCollapsed ? 18 : 36,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Box
            aria-hidden
            sx={{
              width: 18,
              height: 18,
              borderRadius: '6px',
              border: `1px solid ${alpha(theme.palette.primary.main, 0.45)}`,
              background: `linear-gradient(150deg, ${alpha(theme.palette.primary.main, 0.95)} 0%, ${alpha(theme.palette.primary.dark, 0.9)} 100%)`,
              boxShadow: `0 8px 18px ${alpha(theme.palette.primary.main, 0.22)}`,
            }}
          />
        </Box>
        {!sidebarCollapsed && (
          <Typography
            variant="subtitle2"
            sx={{
              fontFamily: '"Sora", "Manrope", sans-serif',
              fontWeight: 650,
              lineHeight: 1.2,
              ml: 0.4,
              letterSpacing: '-0.01em',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {t('common.appName')}
          </Typography>
        )}
      </Box>

      <List sx={{ px: 0, py: 0.2, mt: 0.4 }}>
        {appNavItems.map((item) => {
          const selected = isItemSelected(item.path);
          const itemContent = (
            <ListItemButton
              component={item.external ? 'a' : Link}
              href={item.external ? item.path : undefined}
              to={item.external ? undefined : item.path}
              target={item.external ? '_blank' : undefined}
              rel={item.external ? 'noopener noreferrer' : undefined}
              selected={selected}
              sx={{
                minHeight: 46,
                borderRadius: 2,
                mb: 0.4,
                px: sidebarCollapsed ? 0 : 1.2,
                justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                color: 'text.secondary',
                '& .MuiListItemIcon-root': {
                  color: 'inherit',
                  minWidth: sidebarCollapsed ? 0 : 36,
                  width: sidebarCollapsed ? 30 : 36,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  mr: sidebarCollapsed ? 0 : 0.4,
                },
                '& .MuiListItemIcon-root .MuiSvgIcon-root': {
                  fontSize: '1.7rem',
                },
                '&:hover': {
                  bgcolor: alpha(theme.palette.primary.main, 0.12),
                  color: 'text.primary',
                },
                '&.Mui-selected': {
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  '&:hover': { bgcolor: 'primary.dark' },
                },
              }}
            >
              <ListItemIcon>
                <Box
                  component="span"
                  sx={{
                    display: 'inline-flex',
                    transform: item.iconShiftX ? `translateX(${item.iconShiftX}px)` : 'none',
                  }}
                >
                  {item.icon}
                </Box>
              </ListItemIcon>
              {!sidebarCollapsed && (
                <ListItemText
                  primary={item.label}
                  primaryTypographyProps={{ fontWeight: selected ? 650 : 500 }}
                />
              )}
            </ListItemButton>
          );

          return (
            <ListItem key={item.key} disablePadding>
              {sidebarCollapsed ? (
                <Tooltip title={item.label} placement={isRtl ? 'left' : 'right'}>
                  {itemContent}
                </Tooltip>
              ) : (
                itemContent
              )}
            </ListItem>
          );
        })}
      </List>
    </Box>
  );

  if (showAppSidebar) {
    return (
      <Box className="marketing-shell" sx={{ minHeight: '100vh', display: 'flex', flexDirection: isRtl ? 'row-reverse' : 'row', bgcolor: 'background.default', overflowX: 'clip' }}>
        {appSidebar}
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
          <Navbar
            variant={navbarVariant}
            hidePrimaryNav
            hideBrand
            showSidebarToggle
            onSidebarToggle={() => setSidebarCollapsed((prev) => !prev)}
            sidebarCollapsed={sidebarCollapsed}
          />
          <Container component="main" id="main-content" maxWidth={maxWidth} sx={[{ maxWidth: '100%' }, ...(Array.isArray(mainContainerSx) ? mainContainerSx : [mainContainerSx])]}>
            {children}
          </Container>
          {isAuthenticated && !hideFooter && (
            <LegalMiniFooter />
          )}
        </Box>
      </Box>
    );
  }

  return (
    <Box className="marketing-shell" sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default', overflowX: 'clip' }}>
      <Navbar variant={navbarVariant} />
      <Container component="main" id="main-content" maxWidth={maxWidth} sx={[{ maxWidth: '100%' }, ...(Array.isArray(mainContainerSx) ? mainContainerSx : [mainContainerSx])]}>
        {children}
      </Container>
      {isAuthenticated && !hideFooter && (
        <LegalMiniFooter />
      )}
    </Box>
  );
}
