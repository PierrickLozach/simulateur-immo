import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  IconButton,
  Box,
  Menu,
  MenuItem,
  Avatar,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  useMediaQuery,
  useTheme,
  Divider,
  Tooltip,
  Select,
  FormControl,
  alpha,
} from '@mui/material';
import {
  Menu as MenuIcon,
  DarkMode,
  LightMode,
  Dashboard,
  Settings,
  FeedbackOutlined,
  Logout,
  AdminPanelSettings,
  TipsAndUpdates,
} from '@mui/icons-material';
import { useAuth } from '../../contexts/AuthContext';
import { useThemeContext } from '../../contexts/ThemeContext';
import { publicApi } from '../../utils/api';
import { getThemeVariantLabel } from '../../utils/themeVariants';
import {
  createDefaultLandingPageConfig,
  getLandingSectionPath,
  isLandingSectionEnabled,
  parseLandingPageConfigValue,
} from '../../utils/landingPageConfig';
import { localizeSubscriptionStatus, localizeTier } from '../../utils/localizedLabels';
import { getDocsUrl, isExternalUrl } from '../../utils/docsUrl';
import GlobalSearch from './GlobalSearch';

const isBrowser = typeof window !== 'undefined';

function AppBrand({ compact = false, label, to = '/' }) {
  return (
    <Box
      component={Link}
      to={to}
      data-tour="nav-brand"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1.1,
        textDecoration: 'none',
        color: 'text.primary',
        minWidth: 0,
      }}
    >
      <Box
        aria-hidden
        sx={(theme) => ({
          width: compact ? 18 : 22,
          height: compact ? 18 : 22,
          borderRadius: compact ? '5px' : '7px',
          flexShrink: 0,
          border: `1px solid ${alpha(theme.palette.primary.main, 0.45)}`,
          background: `linear-gradient(150deg, ${alpha(theme.palette.primary.main, 0.95)} 0%, ${alpha(theme.palette.primary.dark, 0.9)} 100%)`,
          boxShadow: `0 8px 18px ${alpha(theme.palette.primary.main, 0.22)}`,
        })}
      />
      <Typography
        variant="subtitle1"
        sx={{
          fontFamily: '"Sora", "Manrope", sans-serif',
          fontWeight: 650,
          letterSpacing: '-0.01em',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </Typography>
    </Box>
  );
}

export default function Navbar({
  variant = 'default',
  hidePrimaryNav = false,
  hideBrand = false,
  showSidebarToggle = false,
  onSidebarToggle,
  sidebarCollapsed = false,
}) {
  const { t, i18n } = useTranslation();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const {
    isDarkMode,
    themeVariant,
    themeVariantOptions,
    setThemeVariant,
    toggleTheme,
    direction,
  } = useThemeContext();
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const docsUrl = getDocsUrl();
  const docsIsExternal = isExternalUrl(docsUrl);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [landingPageConfig, setLandingPageConfig] = useState(() => createDefaultLandingPageConfig());
  const brandTarget = isAuthenticated ? '/dashboard' : '/';
  const tourStorageKey = user ? `dashboardTourSeen:${user.id || user.email}` : null;
  const restartQuickTourLabel = t('nav.restartQuickTour');
  const openAdminPortalLabel = t('nav.openAdminPortal');
  const isFr = i18n.language?.startsWith('fr');
  const isRtl = direction === 'rtl';
  const menuHorizontalOrigin = isRtl ? 'left' : 'right';
  const tier = user?.subscription?.tier || 'FREE';
  const tierLabel = localizeTier(tier, isFr);
  const subscriptionStatusLabel = localizeSubscriptionStatus(user?.subscription?.status || 'ACTIVE', isFr);

  useEffect(() => {
    if (isAuthenticated) return undefined;
    let mounted = true;

    const loadLandingConfig = async () => {
      try {
        const response = await publicApi.getConfig();
        if (!mounted) return;
        setLandingPageConfig(parseLandingPageConfigValue(response.data?.data?.landingPage));
      } catch (_) {
        // Keep default section visibility if runtime config is unavailable.
      }
    };

    loadLandingConfig();
    return () => {
      mounted = false;
    };
  }, [isAuthenticated]);

  const navLinks = useMemo(
    () => (isAuthenticated
      ? [
          { label: t('nav.dashboard'), path: '/dashboard' },
          { label: t('nav.newFeature'), path: '/new-feature' },
          { label: t('nav.pricing'), path: '/pricing' },
          { label: t('nav.blog'), path: '/blog' },
          { label: t('nav.docs'), path: docsUrl, external: docsIsExternal },
        ]
      : [
          { section: 'features', label: t('nav.features') },
          { section: 'ux', label: t('nav.ux') },
          { section: 'analytics', label: t('nav.analytics') },
          { section: 'email', label: t('nav.email') },
          { section: 'design', label: t('nav.design') },
          { section: 'proof', label: t('nav.proof') },
          { section: 'pricing', label: t('nav.pricing') },
          { section: 'resources', label: t('nav.blog') },
          { section: 'cta', label: t('nav.contact') },
        ]
          .filter((item) => isLandingSectionEnabled(landingPageConfig, item.section))
          .map((item) => ({
            label: item.label,
            path: getLandingSectionPath(item.section),
          }))
          .concat({ label: t('nav.docs'), path: docsUrl, external: docsIsExternal })
      ),
    [docsIsExternal, docsUrl, isAuthenticated, landingPageConfig, t]
  );

  useEffect(() => {
    setMobileOpen(false);
  }, [location.hash, location.pathname]);

  const handleProfileMenuOpen = (event) => setAnchorEl(event.currentTarget);
  const handleMenuClose = () => setAnchorEl(null);

  const handleLogout = () => {
    handleMenuClose();
    logout();
    navigate('/');
  };

  const handleRestartQuickTour = () => {
    handleMenuClose();
    if (isBrowser && tourStorageKey) {
      window.localStorage.removeItem(tourStorageKey);
    }
    navigate(`/dashboard?tour=1&run=${Date.now()}`);
  };

  const handleLanguageChange = (event) => {
    i18n.changeLanguage(event.target.value);
  };

  const handleSidebarToggle = () => {
    if (typeof onSidebarToggle === 'function') {
      onSidebarToggle();
    }
  };

  const isActiveLink = (path) => {
    if (!path || isExternalUrl(path)) {
      return false;
    }
    if (path.startsWith('/#')) {
      const targetHash = path.slice(1);
      return location.pathname === '/' && location.hash === targetHash;
    }
    return location.pathname === path;
  };

  const appBarBaseSx = {
    position: 'sticky',
    top: 0,
    boxShadow: 'none',
    border: 'none',
    backgroundColor: 'transparent',
    width: '100%',
    px: 0,
    pt: 0,
  };

  const toolbarShellSx = {
    position: 'relative',
    justifyContent: 'space-between',
    maxWidth: '100%',
    mx: 0,
    width: '100%',
    px: { xs: 1.2, sm: 1.6, md: 2 },
    py: 0.8,
    minHeight: { xs: 62, md: 68 },
    borderRadius: 0,
    border: '1px solid',
    borderColor: alpha(theme.palette.text.primary, 0.12),
    background: variant === 'landing'
      ? `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.8)} 0%, ${alpha(theme.palette.background.paper, 0.68)} 100%)`
      : `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.9)} 0%, ${alpha(theme.palette.background.paper, 0.74)} 100%)`,
    backdropFilter: 'blur(12px)',
    boxShadow: `0 12px 44px ${alpha(theme.palette.common.black, theme.palette.mode === 'dark' ? 0.4 : 0.08)}`,
  };
  const showCenteredSearch = !isMobile && isAuthenticated && hidePrimaryNav;

  return (
    <AppBar color="transparent" elevation={0} sx={appBarBaseSx}>
      <Toolbar sx={toolbarShellSx}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.9, minWidth: 0 }}>
          {!isMobile && showSidebarToggle && (
            <Tooltip title={sidebarCollapsed ? t('accessibility.openMenu') : t('accessibility.closeMenu')}>
              <IconButton
                onClick={handleSidebarToggle}
                aria-label={sidebarCollapsed ? t('accessibility.openMenu') : t('accessibility.closeMenu')}
                sx={{
                  width: 38,
                  height: 38,
                  borderRadius: 1.6,
                  border: '1px solid',
                  borderColor: alpha(theme.palette.text.primary, 0.16),
                  color: 'text.secondary',
                  '&:hover': {
                    bgcolor: alpha(theme.palette.primary.main, 0.1),
                    color: 'text.primary',
                  },
                }}
              >
                <MenuIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {!hideBrand && (
            <AppBrand label={t('common.appName')} to={brandTarget} />
          )}
        </Box>

        {showCenteredSearch && (
          <Box
            sx={{
              position: 'absolute',
              left: '50%',
              transform: 'translateX(-50%)',
              width: { md: 320, lg: 380 },
              maxWidth: 'calc(100% - 520px)',
            }}
          >
            <GlobalSearch
              isAdmin={Boolean(isAdmin)}
              sx={{ width: '100%' }}
            />
          </Box>
        )}

        {!isMobile && !hidePrimaryNav && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {navLinks.map((link) => {
              const active = isActiveLink(link.path);
              const navigationProps = link.external
                ? {
                  component: 'a',
                  href: link.path,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                }
                : {
                  component: Link,
                  to: link.path,
                };
              return (
                <Button
                  key={`${link.label}-${link.path}`}
                  color="inherit"
                  aria-label={link.label}
                  {...navigationProps}
                  sx={{
                    px: 1.5,
                    py: 0.8,
                    borderRadius: 99,
                    color: active ? 'text.primary' : 'text.secondary',
                    bgcolor: active ? alpha(theme.palette.primary.main, 0.1) : 'transparent',
                    '&:hover': {
                      bgcolor: alpha(theme.palette.primary.main, 0.12),
                      color: 'text.primary',
                    },
                  }}
                >
                  {link.label}
                </Button>
              );
            })}
          </Box>
        )}

        {!isMobile && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
            {isAuthenticated && isAdmin && (
              <FormControl
                size="small"
                sx={{
                  minWidth: 128,
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 1.4,
                    height: 34,
                    fontSize: '0.76rem',
                    color: 'text.secondary',
                    '& fieldset': { borderColor: alpha(theme.palette.text.primary, 0.16) },
                  },
                }}
              >
                <Select
                  value={themeVariant}
                  onChange={(event) => setThemeVariant(event.target.value)}
                  aria-label={isFr ? 'Selectionner le style visuel' : 'Select visual style'}
                  renderValue={(value) => getThemeVariantLabel(value, isFr)}
                >
                  {themeVariantOptions.map((option) => (
                    <MenuItem key={option.key} value={option.key}>
                      {getThemeVariantLabel(option.key, isFr)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            <FormControl
              size="small"
              sx={{
                minWidth: 78,
                '& .MuiOutlinedInput-root': {
                  borderRadius: 0,
                  height: 34,
                  fontSize: '0.79rem',
                  color: 'text.secondary',
                  '& fieldset': { borderColor: alpha(theme.palette.text.primary, 0.16) },
                },
              }}
            >
                <Select
                  value={i18n.language?.substring(0, 2) || 'en'}
                  onChange={handleLanguageChange}
                  aria-label={t('accessibility.languageSelector')}
                >
                  <MenuItem value="en">EN</MenuItem>
                  <MenuItem value="fr">FR</MenuItem>
                  <MenuItem value="ar">AR</MenuItem>
                </Select>
              </FormControl>

            <Tooltip title={t('accessibility.toggleTheme')}>
              <IconButton
                onClick={toggleTheme}
                color="inherit"
                aria-label={t('accessibility.toggleTheme')}
                data-tour="nav-theme-toggle"
                sx={{
                  width: 38,
                  height: 38,
                  borderRadius: 99,
                  border: '1px solid',
                  borderColor: alpha(theme.palette.text.primary, 0.16),
                  color: 'text.secondary',
                  '&:hover': {
                    bgcolor: alpha(theme.palette.primary.main, 0.1),
                    color: 'text.primary',
                  },
                }}
              >
                {isDarkMode ? <LightMode fontSize="small" /> : <DarkMode fontSize="small" />}
              </IconButton>
            </Tooltip>

            {isAuthenticated ? (
              <>
                <IconButton
                  onClick={handleProfileMenuOpen}
                  data-tour="nav-profile-menu"
                  sx={{
                    ml: 0.2,
                    p: 0.2,
                    ...(isAdmin && {
                      border: '2px solid',
                      borderColor: alpha(theme.palette.warning.main, 0.85),
                      boxShadow: `0 0 0 2px ${alpha(theme.palette.warning.main, 0.24)}`,
                    }),
                  }}
                >
                  <Avatar
                    src={user?.avatarUrl || undefined}
                    sx={{
                      width: 34,
                      height: 34,
                      bgcolor: 'primary.main',
                      color: 'primary.contrastText',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                    }}
                    alt={`${user?.firstName || ''} ${user?.lastName || ''}`}
                  >
                    {user?.firstName?.[0] || user?.email?.[0]?.toUpperCase()}
                  </Avatar>
                </IconButton>
                <Menu
                  anchorEl={anchorEl}
                  open={Boolean(anchorEl)}
                  onClose={handleMenuClose}
                  transformOrigin={{ horizontal: menuHorizontalOrigin, vertical: 'top' }}
                  anchorOrigin={{ horizontal: menuHorizontalOrigin, vertical: 'bottom' }}
                  PaperProps={{
                    sx: {
                      mt: 1,
                      borderRadius: 2.5,
                      minWidth: 220,
                      border: '1px solid',
                      borderColor: alpha(theme.palette.text.primary, 0.12),
                      boxShadow: `0 20px 40px ${alpha(theme.palette.common.black, 0.18)}`,
                    },
                  }}
                >
                  <MenuItem disabled>
                    <Typography variant="body2" color="text.secondary">
                      {user?.email}
                    </Typography>
                  </MenuItem>
                  <MenuItem disabled sx={{ opacity: 1, py: 0.75 }}>
                    <Box sx={{ lineHeight: 1.3 }}>
                      <Typography variant="caption" color="text.secondary">
                        {isFr ? 'Plan actuel' : 'Current plan'}
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                        {tierLabel} <Box component="span" sx={{ color: 'text.secondary', fontWeight: 500 }}>({subscriptionStatusLabel})</Box>
                      </Typography>
                    </Box>
                  </MenuItem>
                  <Divider />
                  <MenuItem onClick={() => { handleMenuClose(); navigate('/dashboard'); }}>
                    <Dashboard fontSize="small" sx={{ mr: 1 }} /> {t('nav.dashboard')}
                  </MenuItem>
                  <MenuItem onClick={() => { handleMenuClose(); navigate('/profile'); }}>
                    <Settings fontSize="small" sx={{ mr: 1 }} /> {t('nav.settings')}
                  </MenuItem>
                  <MenuItem onClick={() => { handleMenuClose(); navigate('/feedback'); }}>
                    <FeedbackOutlined fontSize="small" sx={{ mr: 1 }} /> {t('nav.feedback')}
                  </MenuItem>
                  <MenuItem onClick={handleRestartQuickTour}>
                    <TipsAndUpdates fontSize="small" sx={{ mr: 1 }} /> {restartQuickTourLabel}
                  </MenuItem>
                  {isAdmin && (
                    <MenuItem onClick={() => { handleMenuClose(); navigate('/admin'); }}>
                      <AdminPanelSettings fontSize="small" sx={{ mr: 1 }} /> {openAdminPortalLabel}
                    </MenuItem>
                  )}
                  <Divider />
                  <MenuItem onClick={handleLogout}>
                    <Logout fontSize="small" sx={{ mr: 1 }} /> {t('nav.logout')}
                  </MenuItem>
                </Menu>
              </>
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, ml: 0.6 }}>
                <Button
                  component={Link}
                  to="/login"
                  color="inherit"
                  sx={{ color: 'text.secondary', borderRadius: 0 }}
                >
                  {t('nav.login')}
                </Button>
                <Button
                  component={Link}
                  to="/register"
                  variant="contained"
                  color="primary"
                  sx={{ borderRadius: 0 }}
                >
                  {t('nav.signup')}
                </Button>
              </Box>
            )}
          </Box>
        )}

        {isMobile && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
            {isAuthenticated && (
              <GlobalSearch isAdmin={Boolean(isAdmin)} compact />
            )}
            <IconButton
              onClick={toggleTheme}
              aria-label={t('accessibility.toggleTheme')}
              data-tour="nav-theme-toggle"
              sx={{
                width: 44,
                height: 44,
                borderRadius: 2.2,
                border: '1px solid',
                borderColor: alpha(theme.palette.text.primary, 0.18),
              }}
            >
              {isDarkMode ? <LightMode fontSize="medium" /> : <DarkMode fontSize="medium" />}
            </IconButton>
            <IconButton
              onClick={() => setMobileOpen(true)}
              aria-label={t('accessibility.openMenu')}
              sx={{
                width: 44,
                height: 44,
                borderRadius: 2.2,
                border: '1px solid',
                borderColor: alpha(theme.palette.text.primary, 0.18),
              }}
            >
              <MenuIcon fontSize="medium" />
            </IconButton>
          </Box>
        )}
      </Toolbar>

      <Drawer
        anchor={isRtl ? 'left' : 'right'}
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        PaperProps={{
          sx: {
            width: { xs: 'min(88vw, 360px)', sm: 320 },
            p: 2,
            borderLeft: isRtl ? 'none' : '1px solid',
            borderRight: isRtl ? '1px solid' : 'none',
            borderLeftColor: isRtl ? 'transparent' : alpha(theme.palette.text.primary, 0.14),
            borderRightColor: isRtl ? alpha(theme.palette.text.primary, 0.14) : 'transparent',
            backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.94)} 0%, ${theme.palette.background.paper} 100%)`,
          },
        }}
      >
        <Box role="navigation" sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <Box sx={{ px: 0.5, mb: 1.2 }}>
            <AppBrand compact label={t('common.appName')} to={brandTarget} />
          </Box>

          <Divider sx={{ mb: 1.3 }} />

          <List sx={{ p: 0 }}>
            {navLinks.map((link) => (
              <ListItem key={`${link.label}-${link.path}`} disablePadding>
                <ListItemButton
                  component={link.external ? 'a' : Link}
                  href={link.external ? link.path : undefined}
                  to={link.external ? undefined : link.path}
                  target={link.external ? '_blank' : undefined}
                  rel={link.external ? 'noopener noreferrer' : undefined}
                  onClick={() => setMobileOpen(false)}
                  selected={isActiveLink(link.path)}
                  sx={{ borderRadius: 2, mb: 0.4, minHeight: 46 }}
                >
                  <ListItemText primary={link.label} />
                </ListItemButton>
              </ListItem>
            ))}
          </List>

          <Divider sx={{ my: 1.2 }} />

          <FormControl fullWidth size="small" sx={{ mb: 1 }}>
            <Select
              value={i18n.language?.substring(0, 2) || 'en'}
              onChange={handleLanguageChange}
            >
              <MenuItem value="en">{t('profile.language.en')}</MenuItem>
              <MenuItem value="fr">{t('profile.language.fr')}</MenuItem>
              <MenuItem value="ar">{t('profile.language.ar')}</MenuItem>
            </Select>
          </FormControl>

          {isAuthenticated && isAdmin && (
            <FormControl fullWidth size="small" sx={{ mb: 1 }}>
              <Select
                value={themeVariant}
                onChange={(event) => setThemeVariant(event.target.value)}
                aria-label={isFr ? 'Selectionner le style visuel' : 'Select visual style'}
              >
                {themeVariantOptions.map((option) => (
                  <MenuItem key={option.key} value={option.key}>
                    {getThemeVariantLabel(option.key, isFr)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          <Box sx={{ mt: 'auto', pt: 1 }}>
            {isAuthenticated ? (
              <List sx={{ p: 0 }}>
                <ListItem disablePadding>
                  <ListItemButton component={Link} to="/dashboard" onClick={() => setMobileOpen(false)} sx={{ borderRadius: 2 }}>
                    <ListItemText primary={t('nav.dashboard')} />
                  </ListItemButton>
                </ListItem>
                <ListItem disablePadding>
                  <ListItemButton component={Link} to="/simulateur" onClick={() => setMobileOpen(false)} sx={{ borderRadius: 2 }}>
                    <ListItemText primary="Simulateur" />
                  </ListItemButton>
                </ListItem>
                <ListItem disablePadding>
                  <ListItemButton component={Link} to="/visites/projets" onClick={() => setMobileOpen(false)} sx={{ borderRadius: 2 }}>
                    <ListItemText primary="Visites" />
                  </ListItemButton>
                </ListItem>
                <ListItem disablePadding>
                  <ListItemButton component={Link} to="/profile" onClick={() => setMobileOpen(false)} sx={{ borderRadius: 2 }}>
                    <ListItemText primary={t('nav.settings')} />
                  </ListItemButton>
                </ListItem>
                <ListItem disablePadding>
                  <ListItemButton component={Link} to="/feedback" onClick={() => setMobileOpen(false)} sx={{ borderRadius: 2 }}>
                    <ListItemText primary={t('nav.feedback')} />
                  </ListItemButton>
                </ListItem>
                <ListItem disablePadding>
                  <ListItemButton
                    onClick={() => { setMobileOpen(false); handleRestartQuickTour(); }}
                    sx={{ borderRadius: 2 }}
                  >
                    <ListItemText primary={restartQuickTourLabel} />
                  </ListItemButton>
                </ListItem>
                {isAdmin && (
                  <ListItem disablePadding>
                    <ListItemButton component={Link} to="/admin" onClick={() => setMobileOpen(false)} sx={{ borderRadius: 2 }}>
                      <ListItemText primary={openAdminPortalLabel} />
                    </ListItemButton>
                  </ListItem>
                )}
                <ListItem disablePadding>
                  <ListItemButton onClick={() => { setMobileOpen(false); handleLogout(); }} sx={{ borderRadius: 2 }}>
                    <ListItemText primary={t('nav.logout')} />
                  </ListItemButton>
                </ListItem>
              </List>
            ) : (
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button component={Link} to="/login" variant="outlined" fullWidth onClick={() => setMobileOpen(false)} sx={{ minHeight: 44 }}>
                  {t('nav.login')}
                </Button>
                <Button component={Link} to="/register" variant="contained" fullWidth onClick={() => setMobileOpen(false)} sx={{ minHeight: 44 }}>
                  {t('nav.signup')}
                </Button>
              </Box>
            )}
          </Box>
        </Box>
      </Drawer>
    </AppBar>
  );
}
