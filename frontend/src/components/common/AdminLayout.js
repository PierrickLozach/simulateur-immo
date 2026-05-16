import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Box, Drawer, AppBar, Toolbar, Typography, List, ListItem, ListItemButton,
  ListItemIcon, ListItemText, IconButton, Divider, useMediaQuery, useTheme,
  alpha, Menu, MenuItem, Avatar, Tooltip, FormControl, Select, Stack, Button,
  Chip, Fab,
} from '@mui/material';
import {
  Menu as MenuIcon, Dashboard, People, Flag, Article, Feedback,
  Settings, Receipt, Security, ChevronLeft, DarkMode, LightMode,
  Payments, SupportAgent, VpnKey, CloudOff, FeedbackOutlined,
  Logout, TipsAndUpdates, AdminPanelSettings, Translate, Web, MonitorHeart,
  Checklist, ViewSidebar, ViewWeek, Tune, AutoAwesome,
} from '@mui/icons-material';
import { useThemeContext } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { localizeSubscriptionStatus, localizeTier } from '../../utils/localizedLabels';
import { getThemeVariantLabel } from '../../utils/themeVariants';
import LegalMiniFooter from './LegalMiniFooter';
import GlobalSearch from './GlobalSearch';

const DRAWER_WIDTH = 260;
const isBrowser = typeof window !== 'undefined';

const adminMenuItems = [
  { label: 'admin.dashboard', icon: <Dashboard />, path: '/admin' },
  { label: 'admin.status', icon: <Checklist />, path: '/admin/status' },
  { label: 'admin.general', icon: <Settings />, path: '/admin/settings/platform' },
  { label: 'admin.landingEditor', icon: <Web />, path: '/admin/settings/landing' },
  { label: 'admin.users', icon: <People />, path: '/admin/users' },
  { label: 'admin.features', icon: <Flag />, path: '/admin/features' },
  { label: 'admin.blog', icon: <Article />, path: '/admin/blog' },
  { label: 'admin.feedback', icon: <Feedback />, path: '/admin/feedback' },
  { label: 'admin.mrrStats', icon: <Receipt />, path: '/admin/revenue' },
  { label: 'admin.monitoring', icon: <MonitorHeart />, path: '/admin/monitoring' },
  { label: 'admin.auditLogs', icon: <Security />, path: '/admin/audit' },
  { label: 'admin.payments', icon: <Payments />, path: '/admin/integrations/payments' },
  { label: 'admin.supportChat', icon: <SupportAgent />, path: '/admin/integrations/support' },
  { label: 'admin.cognito', icon: <VpnKey />, path: '/admin/integrations/cognito' },
  { label: 'admin.offlinePage', icon: <CloudOff />, path: '/offline' },
];

export default function AdminLayout({ children }) {
  const { t, i18n } = useTranslation();
  const { user, isAdmin, logout } = useAuth();
  const {
    isDarkMode,
    themePreference,
    themeVariant,
    themeVariantOptions,
    setTheme,
    setThemeVariant,
    adminLayoutMode,
    setAdminLayoutMode,
    toggleTheme,
    direction,
  } = useThemeContext();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileAnchorEl, setProfileAnchorEl] = useState(null);
  const [languageAnchorEl, setLanguageAnchorEl] = useState(null);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const tourStorageKey = user ? `dashboardTourSeen:${user.id || user.email}` : null;
  const isFr = i18n.language?.startsWith('fr');
  const isRtl = direction === 'rtl';
  const menuHorizontalOrigin = isRtl ? 'left' : 'right';
  const isVerticalLayout = adminLayoutMode !== 'horizontal';
  const tier = user?.subscription?.tier || 'FREE';
  const tierLabel = localizeTier(tier, isFr);
  const subscriptionStatusLabel = localizeSubscriptionStatus(user?.subscription?.status || 'ACTIVE', isFr);

  const handleLanguageChange = (event) => {
    i18n.changeLanguage(event.target.value);
  };

  const handleLanguageMenuOpen = (event) => {
    setLanguageAnchorEl(event.currentTarget);
  };

  const handleLanguageMenuClose = () => {
    setLanguageAnchorEl(null);
  };

  const handleLanguageSelect = (value) => {
    i18n.changeLanguage(value);
    handleLanguageMenuClose();
  };

  const handleProfileMenuOpen = (event) => {
    setProfileAnchorEl(event.currentTarget);
  };

  const handleProfileMenuClose = () => {
    setProfileAnchorEl(null);
  };

  const handleLogout = () => {
    handleProfileMenuClose();
    if (isMobile) setMobileOpen(false);
    logout();
    navigate('/');
  };

  const handleRestartQuickTour = () => {
    handleProfileMenuClose();
    if (isMobile) setMobileOpen(false);
    if (isBrowser && tourStorageKey) {
      window.localStorage.removeItem(tourStorageKey);
    }
    navigate(`/dashboard?tour=1&run=${Date.now()}`);
  };

  const isItemSelected = (path) => {
    if (path === '/admin') return location.pathname === '/admin';
    if (path === '/admin/settings/platform') {
      return location.pathname === '/admin/settings/platform' || location.pathname === '/admin/settings';
    }
    if (path === '/admin/settings/landing') {
      return location.pathname.startsWith('/admin/settings/landing');
    }
    if (path === '/admin/features') return location.pathname === '/admin/features';
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  const navigateFromDrawer = (path) => {
    navigate(path);
    if (isMobile) setMobileOpen(false);
  };

  const getLayoutLabel = (value) => {
    if (value === 'horizontal') return isFr ? 'Horizontal' : 'Horizontal';
    return isFr ? 'Vertical' : 'Vertical';
  };

  const adminPresets = [
    {
      key: 'light-vertical',
      label: isFr ? 'Clair Vertical' : 'Light Vertical',
      description: isFr ? 'Mode léger, sidebar classique.' : 'Light mode with classic sidebar.',
      themePreference: 'LIGHT',
      themeVariant: 'NORMAL',
      layout: 'vertical',
    },
    {
      key: 'light-horizontal',
      label: isFr ? 'Clair Horizontal' : 'Light Horizontal',
      description: isFr ? 'Navigation topbar moderne.' : 'Modern horizontal topbar navigation.',
      themePreference: 'LIGHT',
      themeVariant: 'MODERN',
      layout: 'horizontal',
    },
    {
      key: 'dark-vertical',
      label: isFr ? 'Sombre Vertical' : 'Dark Vertical',
      description: isFr ? 'Look enterprise focalisé données.' : 'Data-heavy enterprise dark look.',
      themePreference: 'DARK',
      themeVariant: 'PROFESSIONAL',
      layout: 'vertical',
    },
    {
      key: 'dark-horizontal',
      label: isFr ? 'Sombre Horizontal' : 'Dark Horizontal',
      description: isFr ? 'Dense, animé, style SaaS moderne.' : 'Dense, animated modern SaaS style.',
      themePreference: 'DARK',
      themeVariant: 'ANIMATED',
      layout: 'horizontal',
    },
    {
      key: 'rtl-vertical',
      label: isFr ? 'RTL Vertical' : 'RTL Vertical',
      description: isFr ? 'Arabe + navigation verticale.' : 'Arabic + vertical navigation.',
      themePreference: 'LIGHT',
      themeVariant: 'NORMAL',
      layout: 'vertical',
      locale: 'ar',
    },
    {
      key: 'rtl-horizontal',
      label: isFr ? 'RTL Horizontal' : 'RTL Horizontal',
      description: isFr ? 'Arabe + navigation horizontale.' : 'Arabic + horizontal navigation.',
      themePreference: 'LIGHT',
      themeVariant: 'GRAY',
      layout: 'horizontal',
      locale: 'ar',
    },
  ];

  const applyPreset = (preset) => {
    if (!preset) return;
    setTheme(preset.themePreference);
    setThemeVariant(preset.themeVariant);
    setAdminLayoutMode(preset.layout);
    if (preset.locale) {
      i18n.changeLanguage(preset.locale);
    }
  };

  const resetCustomizer = () => {
    setTheme('SYSTEM');
    setThemeVariant('NORMAL');
    setAdminLayoutMode('vertical');
  };

  const isPresetActive = (preset) => {
    if (!preset) return false;
    const language = i18n.language?.substring(0, 2) || 'en';
    const localeMatch = preset.locale ? language === preset.locale : true;
    return (
      themePreference === preset.themePreference
      && themeVariant === preset.themeVariant
      && adminLayoutMode === preset.layout
      && localeMatch
    );
  };

  const drawer = (
    <Box>
      <Toolbar sx={{ justifyContent: 'space-between' }}>
        <Typography
          variant="h6"
          component={Link}
          to="/dashboard"
          sx={{
            textDecoration: 'none',
            color: 'text.primary',
            fontFamily: '"Sora", "Manrope", sans-serif',
            fontWeight: 650,
            fontSize: '1rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 1,
          }}
        >
          <Box
            aria-hidden
            sx={{
              width: 16,
              height: 16,
              borderRadius: '5px',
              border: '1px solid',
              borderColor: alpha(theme.palette.primary.main, 0.5),
              background: `linear-gradient(145deg, ${alpha(theme.palette.primary.main, 0.96)} 0%, ${alpha(theme.palette.primary.dark, 0.9)} 100%)`,
            }}
          />
          {t('common.appName')}
        </Typography>
        {isMobile && (
          <IconButton onClick={() => setMobileOpen(false)}>
            <ChevronLeft />
          </IconButton>
        )}
      </Toolbar>
      <Divider />
      <List>
        {adminMenuItems.map((item) => (
          <ListItem key={item.path} disablePadding>
                <ListItemButton
                  selected={isItemSelected(item.path)}
                  onClick={() => navigateFromDrawer(item.path)}
                  sx={{
                borderRadius: 1,
                mx: 1,
                my: 0.25,
                color: 'text.secondary',
                '& .MuiListItemIcon-root': { color: 'inherit' },
                '&:hover': {
                  bgcolor: alpha(theme.palette.primary.main, 0.12),
                  color: 'text.primary',
                },
                '&.Mui-selected': {
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  '& .MuiListItemIcon-root': { color: 'inherit' },
                  '&:hover': { bgcolor: 'primary.dark' },
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
              <ListItemText primary={t(item.label)} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
      <Box sx={{ px: 2, pb: 1.5 }}>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.8 }}>
          {isFr ? 'Style visuel' : 'Visual style'}
        </Typography>
        <FormControl fullWidth size="small">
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
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.8, mt: 1.2 }}>
          {isFr ? 'Navigation admin' : 'Admin navigation'}
        </Typography>
        <FormControl fullWidth size="small">
          <Select
            value={adminLayoutMode}
            onChange={(event) => setAdminLayoutMode(event.target.value)}
            aria-label={isFr ? 'Selectionner la disposition de navigation' : 'Select navigation layout'}
          >
            <MenuItem value="vertical">{getLayoutLabel('vertical')}</MenuItem>
            <MenuItem value="horizontal">{getLayoutLabel('horizontal')}</MenuItem>
          </Select>
        </FormControl>
      </Box>
      <Divider />
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar
        position="fixed"
        color="transparent"
        elevation={0}
        sx={{
          zIndex: theme.zIndex.drawer + 1,
          ...(isRtl
            ? { mr: { md: isVerticalLayout ? `${DRAWER_WIDTH}px` : 0 } }
            : { ml: { md: isVerticalLayout ? `${DRAWER_WIDTH}px` : 0 } }),
          width: { md: isVerticalLayout ? `calc(100% - ${DRAWER_WIDTH}px)` : '100%' },
          borderBottom: '1px solid',
          borderColor: alpha(theme.palette.text.primary, 0.12),
          bgcolor: alpha(theme.palette.background.default, 0.72),
          backdropFilter: 'blur(10px)',
        }}
      >
        <Toolbar
          sx={{
            position: 'relative',
            justifyContent: 'space-between',
            minHeight: { xs: 62, md: 68 },
          }}
        >
          {isMobile && (
            <IconButton edge="start" onClick={() => setMobileOpen(true)} sx={{ mr: 2 }}>
              <MenuIcon />
            </IconButton>
          )}
          <Typography variant="h6" noWrap sx={{ flexGrow: 1, minWidth: 0 }}>
            {t('admin.title')}
          </Typography>
          {!isMobile && (
            <Box
              sx={{
                position: 'absolute',
                left: '50%',
                transform: 'translateX(-50%)',
                width: { md: 300, lg: 340, xl: 380 },
                maxWidth: { md: 'calc(100% - 620px)', lg: 'calc(100% - 700px)', xl: 'calc(100% - 760px)' },
              }}
            >
              <GlobalSearch
                isAdmin={Boolean(isAdmin)}
                sx={{ width: '100%' }}
              />
            </Box>
          )}
          {!isMobile && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, ml: 'auto', pl: 1 }}>
              <FormControl
                size="small"
                sx={{
                  minWidth: 128,
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 1.5,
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
              <FormControl
                size="small"
                sx={{
                  minWidth: 124,
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 1.5,
                    height: 34,
                    fontSize: '0.76rem',
                    color: 'text.secondary',
                    '& fieldset': { borderColor: alpha(theme.palette.text.primary, 0.16) },
                  },
                }}
              >
                <Select
                  value={adminLayoutMode}
                  onChange={(event) => setAdminLayoutMode(event.target.value)}
                  aria-label={isFr ? 'Selectionner la disposition de navigation' : 'Select navigation layout'}
                  renderValue={(value) => getLayoutLabel(value)}
                >
                  <MenuItem value="vertical">
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.8 }}>
                      <ViewSidebar fontSize="small" />
                      {getLayoutLabel('vertical')}
                    </Box>
                  </MenuItem>
                  <MenuItem value="horizontal">
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.8 }}>
                      <ViewWeek fontSize="small" />
                      {getLayoutLabel('horizontal')}
                    </Box>
                  </MenuItem>
                </Select>
              </FormControl>
              <FormControl
                size="small"
                sx={{
                  minWidth: 88,
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 1.5,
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
                <IconButton onClick={toggleTheme} aria-label={t('accessibility.toggleTheme')}>
                  {isDarkMode ? <LightMode /> : <DarkMode />}
                </IconButton>
              </Tooltip>
              <IconButton
                onClick={handleProfileMenuOpen}
                sx={{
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
            </Box>
          )}
          {isMobile && (
            <>
              <GlobalSearch isAdmin={Boolean(isAdmin)} compact />
              <Tooltip title={t('accessibility.languageSelector')}>
                <IconButton onClick={handleLanguageMenuOpen} aria-label={t('accessibility.languageSelector')} sx={{ mr: 0.2 }}>
                  <Translate />
                </IconButton>
              </Tooltip>
              <Tooltip title={t('accessibility.toggleTheme')}>
                <IconButton onClick={toggleTheme} aria-label={t('accessibility.toggleTheme')} sx={{ mr: 0.2 }}>
                  {isDarkMode ? <LightMode /> : <DarkMode />}
                </IconButton>
              </Tooltip>
              <IconButton
                onClick={handleProfileMenuOpen}
                sx={{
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
                    width: 32,
                    height: 32,
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                  }}
                  alt={`${user?.firstName || ''} ${user?.lastName || ''}`}
                >
                  {user?.firstName?.[0] || user?.email?.[0]?.toUpperCase()}
                </Avatar>
              </IconButton>
            </>
          )}
        </Toolbar>
        {!isMobile && !isVerticalLayout && (
          <Box
            sx={{
              borderTop: '1px solid',
              borderColor: alpha(theme.palette.text.primary, 0.12),
              px: { md: 1.2, lg: 1.6 },
              py: 0.75,
              overflowX: 'auto',
              scrollbarWidth: 'thin',
            }}
          >
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.65, minWidth: 'max-content' }}>
              {adminMenuItems.map((item) => {
                const selected = isItemSelected(item.path);
                return (
                  <Box
                    key={`horizontal-${item.path}`}
                    component="button"
                    type="button"
                    onClick={() => navigateFromDrawer(item.path)}
                    sx={{
                      border: '1px solid',
                      borderColor: selected
                        ? 'primary.main'
                        : alpha(theme.palette.text.primary, 0.16),
                      bgcolor: selected
                        ? 'primary.main'
                        : alpha(theme.palette.background.paper, 0.7),
                      color: selected ? 'primary.contrastText' : 'text.secondary',
                      borderRadius: 999,
                      px: 1.2,
                      py: 0.72,
                      fontSize: '0.78rem',
                      fontWeight: selected ? 650 : 500,
                      lineHeight: 1,
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      '&:hover': {
                        bgcolor: selected ? 'primary.dark' : alpha(theme.palette.primary.main, 0.12),
                        color: selected ? 'primary.contrastText' : 'text.primary',
                      },
                    }}
                  >
                    {t(item.label)}
                  </Box>
                );
              })}
            </Box>
          </Box>
        )}
      </AppBar>

      <Menu
        anchorEl={languageAnchorEl}
        open={Boolean(languageAnchorEl)}
        onClose={handleLanguageMenuClose}
        transformOrigin={{ horizontal: menuHorizontalOrigin, vertical: 'top' }}
        anchorOrigin={{ horizontal: menuHorizontalOrigin, vertical: 'bottom' }}
      >
        <MenuItem selected={(i18n.language?.substring(0, 2) || 'en') === 'en'} onClick={() => handleLanguageSelect('en')}>
          {t('profile.language.en')}
        </MenuItem>
        <MenuItem selected={(i18n.language?.substring(0, 2) || 'en') === 'fr'} onClick={() => handleLanguageSelect('fr')}>
          {t('profile.language.fr')}
        </MenuItem>
        <MenuItem selected={(i18n.language?.substring(0, 2) || 'en') === 'ar'} onClick={() => handleLanguageSelect('ar')}>
          {t('profile.language.ar')}
        </MenuItem>
      </Menu>

      <Menu
        anchorEl={profileAnchorEl}
        open={Boolean(profileAnchorEl)}
        onClose={handleProfileMenuClose}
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
        <MenuItem onClick={() => { handleProfileMenuClose(); navigate('/dashboard'); }}>
          <Dashboard fontSize="small" sx={{ mr: 1 }} /> {t('nav.dashboard')}
        </MenuItem>
        <MenuItem onClick={() => { handleProfileMenuClose(); navigate('/profile'); }}>
          <Settings fontSize="small" sx={{ mr: 1 }} /> {t('nav.settings')}
        </MenuItem>
        <MenuItem onClick={() => { handleProfileMenuClose(); navigate('/feedback'); }}>
          <FeedbackOutlined fontSize="small" sx={{ mr: 1 }} /> {t('nav.feedback')}
        </MenuItem>
        <MenuItem onClick={handleRestartQuickTour}>
          <TipsAndUpdates fontSize="small" sx={{ mr: 1 }} /> {t('nav.restartQuickTour')}
        </MenuItem>
        {isAdmin && (
          <MenuItem onClick={() => { handleProfileMenuClose(); navigate('/admin'); }}>
            <AdminPanelSettings fontSize="small" sx={{ mr: 1 }} /> {t('nav.openAdminPortal')}
          </MenuItem>
        )}
        <Divider />
        <MenuItem onClick={handleLogout}>
          <Logout fontSize="small" sx={{ mr: 1 }} /> {t('nav.logout')}
        </MenuItem>
      </Menu>

      <Fab
        color="primary"
        size="small"
        onClick={() => setCustomizerOpen(true)}
        aria-label={isFr ? 'Ouvrir le customizer admin' : 'Open admin customizer'}
        sx={{
          position: 'fixed',
          bottom: { xs: 90, md: 20 },
          right: isRtl ? 'auto' : 20,
          left: isRtl ? 20 : 'auto',
          zIndex: theme.zIndex.drawer + 3,
          boxShadow: `0 14px 28px ${alpha(theme.palette.primary.main, 0.36)}`,
        }}
      >
        <Tune fontSize="small" />
      </Fab>

      <Drawer
        anchor={isRtl ? 'left' : 'right'}
        open={customizerOpen}
        onClose={() => setCustomizerOpen(false)}
        PaperProps={{
          sx: {
            width: { xs: 'min(94vw, 360px)', sm: 360 },
            p: 2,
            borderLeft: isRtl ? 'none' : '1px solid',
            borderRight: isRtl ? '1px solid' : 'none',
            borderColor: alpha(theme.palette.text.primary, 0.16),
            backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.96)} 0%, ${theme.palette.background.paper} 100%)`,
          },
        }}
      >
        <Stack spacing={1.6}>
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Box>
              <Typography variant="subtitle1" fontWeight={700}>
                {isFr ? 'Admin Customizer' : 'Admin Customizer'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {isFr ? 'Layouts et styles inspirés des dashboards premium.' : 'Layouts and styles inspired by premium dashboards.'}
              </Typography>
            </Box>
            <IconButton onClick={() => setCustomizerOpen(false)} aria-label={t('common.close')}>
              <ChevronLeft sx={{ transform: isRtl ? 'rotate(180deg)' : 'none' }} />
            </IconButton>
          </Stack>

          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.7 }}>
              {isFr ? 'Presets rapides' : 'Quick presets'}
            </Typography>
            <Stack spacing={0.8}>
              {adminPresets.map((preset) => (
                <Button
                  key={preset.key}
                  variant={isPresetActive(preset) ? 'contained' : 'outlined'}
                  onClick={() => applyPreset(preset)}
                  sx={{
                    justifyContent: 'space-between',
                    py: 0.9,
                    borderRadius: 2,
                    textTransform: 'none',
                  }}
                >
                  <Box sx={{ textAlign: 'left', minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={650} sx={{ lineHeight: 1.2 }}>
                      {preset.label}
                    </Typography>
                    <Typography variant="caption" color={isPresetActive(preset) ? 'primary.contrastText' : 'text.secondary'} sx={{ lineHeight: 1.2 }}>
                      {preset.description}
                    </Typography>
                  </Box>
                  <AutoAwesome fontSize="small" />
                </Button>
              ))}
            </Stack>
          </Box>

          <Divider />

          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.6 }}>
              {isFr ? 'Style visuel' : 'Visual style'}
            </Typography>
            <FormControl fullWidth size="small">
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
          </Box>

          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.6 }}>
              {isFr ? 'Disposition navigation' : 'Navigation layout'}
            </Typography>
            <FormControl fullWidth size="small">
              <Select
                value={adminLayoutMode}
                onChange={(event) => setAdminLayoutMode(event.target.value)}
                aria-label={isFr ? 'Selectionner la disposition de navigation' : 'Select navigation layout'}
              >
                <MenuItem value="vertical">{getLayoutLabel('vertical')}</MenuItem>
                <MenuItem value="horizontal">{getLayoutLabel('horizontal')}</MenuItem>
              </Select>
            </FormControl>
          </Box>

          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.6 }}>
              {isFr ? 'Langue / Direction' : 'Language / Direction'}
            </Typography>
            <Stack direction="row" spacing={0.8}>
              <Button variant={i18n.language?.startsWith('en') ? 'contained' : 'outlined'} onClick={() => i18n.changeLanguage('en')} sx={{ flex: 1 }}>EN</Button>
              <Button variant={i18n.language?.startsWith('fr') ? 'contained' : 'outlined'} onClick={() => i18n.changeLanguage('fr')} sx={{ flex: 1 }}>FR</Button>
              <Button variant={i18n.language?.startsWith('ar') ? 'contained' : 'outlined'} onClick={() => i18n.changeLanguage('ar')} sx={{ flex: 1 }}>AR</Button>
            </Stack>
            <Stack direction="row" spacing={0.8} sx={{ mt: 0.9 }}>
              <Chip size="small" variant="outlined" label={`Dir: ${direction.toUpperCase()}`} />
              <Chip size="small" variant="outlined" label={isDarkMode ? (isFr ? 'Mode sombre' : 'Dark mode') : (isFr ? 'Mode clair' : 'Light mode')} />
            </Stack>
          </Box>

          <Divider />

          <Button variant="text" color="inherit" onClick={resetCustomizer}>
            {isFr ? 'Réinitialiser le customizer' : 'Reset customizer'}
          </Button>
        </Stack>
      </Drawer>

      <Box component="nav" sx={{ width: { md: isVerticalLayout ? DRAWER_WIDTH : 0 }, flexShrink: { md: isVerticalLayout ? 0 : 1 } }}>
        {isMobile ? (
          <Drawer
            variant="temporary"
            anchor={isRtl ? 'right' : 'left'}
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
            sx={{
              '& .MuiDrawer-paper': {
                width: { xs: 'min(88vw, 320px)', sm: DRAWER_WIDTH },
                borderRight: isRtl ? 'none' : '1px solid',
                borderLeft: isRtl ? '1px solid' : 'none',
                borderRightColor: isRtl ? 'transparent' : alpha(theme.palette.text.primary, 0.12),
                borderLeftColor: isRtl ? alpha(theme.palette.text.primary, 0.12) : 'transparent',
                backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.94)} 0%, ${theme.palette.background.paper} 100%)`,
              },
            }}
          >
            {drawer}
          </Drawer>
        ) : isVerticalLayout ? (
          <Drawer
            variant="permanent"
            anchor={isRtl ? 'right' : 'left'}
            sx={{
              '& .MuiDrawer-paper': {
                width: DRAWER_WIDTH,
                boxSizing: 'border-box',
                borderRight: isRtl ? 'none' : '1px solid',
                borderLeft: isRtl ? '1px solid' : 'none',
                borderRightColor: isRtl ? 'transparent' : alpha(theme.palette.text.primary, 0.12),
                borderLeftColor: isRtl ? alpha(theme.palette.text.primary, 0.12) : 'transparent',
                backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.94)} 0%, ${theme.palette.background.paper} 100%)`,
              },
            }}
            open
          >
            {drawer}
          </Drawer>
        ) : null}
      </Box>

      <Box component="main" id="main-content" sx={{ flexGrow: 1, minWidth: 0, p: { xs: 1.4, sm: 2.2, md: 3 }, mt: { xs: 7.4, md: isVerticalLayout ? 8 : 12.8 } }}>
        {children}
        <LegalMiniFooter
          sticky
          leftOffset={!isMobile && isVerticalLayout && !isRtl ? DRAWER_WIDTH : 0}
          rightOffset={!isMobile && isVerticalLayout && isRtl ? DRAWER_WIDTH : 0}
        />
      </Box>
    </Box>
  );
}
