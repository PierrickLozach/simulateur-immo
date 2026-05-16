import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  alpha,
  Box,
  Chip,
  CircularProgress,
  ClickAwayListener,
  Divider,
  IconButton,
  InputBase,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Popover,
  Tooltip,
  Typography,
} from '@mui/material';
import { Search as SearchIcon } from '@mui/icons-material';
import { featureApi, publicApi } from '../../utils/api';
import { localizeFeatureCopy } from '../../utils/localizedLabels';
import {
  DEFAULT_SEARCH_SHORTCUT_KEY,
  getSearchShortcutLabel,
  parseSearchUiConfigValue,
  normalizeSearchShortcutKey,
} from '../../utils/searchConfig';
import { getDocsUrl, isExternalUrl } from '../../utils/docsUrl';

const isBrowser = typeof window !== 'undefined';
const FEATURE_CACHE_TTL_MS = 3 * 60 * 1000;
const MAX_RESULTS_WITH_QUERY = 14;
const MAX_RESULTS_WITHOUT_QUERY = 10;

let cachedFeaturePayload = null;
let cachedFeatureExpiry = 0;

function isEditableElement(target) {
  const tagName = String(target?.tagName || '').toLowerCase();
  if (['input', 'textarea', 'select'].includes(tagName)) return true;
  return Boolean(target?.isContentEditable);
}

function buildWebsiteItems(t, docsUrl) {
  const normalizedDocsUrl = docsUrl || '/docs';
  return [
    { id: 'website-dashboard', title: t('nav.dashboard'), description: t('dashboard.title'), path: '/dashboard', group: 'website', keywords: ['overview', 'account'], priority: 1 },
    { id: 'website-profile', title: t('nav.settings'), description: t('profile.title'), path: '/profile', group: 'website', keywords: ['preferences', 'theme', 'language'], priority: 2 },
    { id: 'website-feedback', title: t('nav.feedback'), description: t('admin.feedback'), path: '/feedback', group: 'website', keywords: ['support', 'comment'], priority: 3 },
    { id: 'website-onboarding', title: t('onboarding.welcome.title', { appName: t('common.appName') }), description: t('onboarding.welcome.subtitle'), path: '/onboarding', group: 'website', keywords: ['setup', 'tour'], priority: 4 },
    { id: 'website-pricing', title: t('nav.pricing'), description: t('landing.pricing.title'), path: '/pricing', group: 'website', keywords: ['plan', 'subscription', 'billing'], priority: 5 },
    { id: 'website-blog', title: t('nav.blog'), description: t('blog.title'), path: '/blog', group: 'website', keywords: ['article', 'content', 'resources'], priority: 6 },
    { id: 'website-docs', title: t('nav.docs'), description: 'OpenAPI and interactive API reference', path: normalizedDocsUrl, external: isExternalUrl(normalizedDocsUrl), group: 'website', keywords: ['api', 'openapi', 'swagger'], priority: 7 },
    { id: 'website-new-feature', title: t('nav.newFeature'), description: t('nav.newFeature'), path: '/new-feature', group: 'website', keywords: ['beta', 'launchpad'], priority: 7 },
    { id: 'website-data-privacy', title: t('gdpr.title'), description: t('gdpr.consentManagement'), path: '/privacy', group: 'website', keywords: ['gdpr', 'export', 'delete'], priority: 8 },
    { id: 'website-offline', title: t('admin.offlinePage'), description: t('admin.offlinePage'), path: '/offline', group: 'website', keywords: ['sync', 'connection'], priority: 9 },
    { id: 'website-contact', title: t('nav.contact'), description: t('nav.contact'), path: '/contact', group: 'website', keywords: ['support', 'email'], priority: 10 },
    { id: 'website-about', title: t('nav.about'), description: t('nav.about'), path: '/about', group: 'website', keywords: ['company', 'team'], priority: 11 },
    { id: 'website-compliance', title: 'Website Compliance', description: 'Website compliance requirements', path: '/website-compliance', group: 'website', keywords: ['compliance', 'accessibility', 'privacy'], priority: 12 },
    { id: 'website-accessibility', title: t('footer.accessibility'), description: t('footer.accessibility'), path: '/accessibility', group: 'website', keywords: ['a11y', 'inclusive'], priority: 13 },
    { id: 'website-privacy-policy', title: t('footer.privacyPolicy'), description: t('footer.privacyPolicy'), path: '/privacy-policy', group: 'website', keywords: ['policy', 'legal'], priority: 14 },
    { id: 'website-terms', title: t('footer.termsOfUse'), description: t('footer.termsOfUse'), path: '/terms-of-use', group: 'website', keywords: ['legal', 'terms'], priority: 15 },
    { id: 'website-landing-features', title: t('nav.features'), description: t('nav.features'), path: '/#features', group: 'website', keywords: ['landing', 'homepage'], priority: 16 },
    { id: 'website-landing-pricing', title: t('nav.pricing'), description: t('landing.pricing.title'), path: '/#pricing', group: 'website', keywords: ['landing', 'homepage'], priority: 17 },
    { id: 'website-landing-contact', title: t('nav.contact'), description: t('nav.contact'), path: '/#contact', group: 'website', keywords: ['landing', 'homepage'], priority: 18 },
  ];
}

function buildAdminItems(t, isAdmin) {
  if (!isAdmin) return [];

  return [
    { id: 'admin-dashboard', title: t('admin.dashboard'), description: t('admin.title'), path: '/admin', group: 'admin', keywords: ['overview', 'admin'], priority: 1 },
    { id: 'admin-status', title: t('admin.status'), description: t('admin.status'), path: '/admin/status', group: 'admin', keywords: ['readiness', 'setup', 'checklist'], priority: 2 },
    { id: 'admin-platform', title: t('admin.general'), description: t('admin.platformSettings'), path: '/admin/settings/platform', group: 'admin', keywords: ['platform', 'config'], priority: 3 },
    { id: 'admin-landing', title: t('admin.landingEditor'), description: t('admin.landingEditor'), path: '/admin/settings/landing', group: 'admin', keywords: ['homepage', 'landing'], priority: 4 },
    { id: 'admin-users', title: t('admin.users'), description: t('admin.users'), path: '/admin/users', group: 'admin', keywords: ['roles', 'accounts'], priority: 5 },
    { id: 'admin-features', title: t('admin.features'), description: t('admin.features'), path: '/admin/features', group: 'admin', keywords: ['flags', 'rollout'], priority: 6 },
    { id: 'admin-feedback', title: t('admin.feedback'), description: t('admin.feedback'), path: '/admin/feedback', group: 'admin', keywords: ['support', 'comments'], priority: 7 },
    { id: 'admin-blog', title: t('admin.blog'), description: t('admin.blog'), path: '/admin/blog', group: 'admin', keywords: ['posts', 'content'], priority: 8 },
    { id: 'admin-revenue', title: t('admin.mrrStats'), description: t('admin.mrrStats'), path: '/admin/revenue', group: 'admin', keywords: ['billing', 'mrr'], priority: 9 },
    { id: 'admin-monitoring', title: t('admin.monitoring'), description: t('admin.monitoring'), path: '/admin/monitoring', group: 'admin', keywords: ['observability', 'errors', 'latency'], priority: 10 },
    { id: 'admin-audit', title: t('admin.auditLogs'), description: t('admin.auditLogs'), path: '/admin/audit', group: 'admin', keywords: ['security', 'logs'], priority: 11 },
    { id: 'admin-payments', title: t('admin.payments'), description: t('admin.payments'), path: '/admin/integrations/payments', group: 'admin', keywords: ['stripe', 'paddle'], priority: 12 },
    { id: 'admin-support', title: t('admin.supportChat'), description: t('admin.supportChat'), path: '/admin/integrations/support', group: 'admin', keywords: ['zendesk', 'chatwoot'], priority: 13 },
    { id: 'admin-cognito', title: t('admin.cognito'), description: t('admin.cognito'), path: '/admin/integrations/cognito', group: 'admin', keywords: ['mfa', 'auth'], priority: 14 },
  ];
}

function scoreSearchItem(item, query) {
  if (!query) return 1000 - Number(item.priority || 0);

  const q = query.toLowerCase();
  const title = String(item.title || '').toLowerCase();
  const description = String(item.description || '').toLowerCase();
  const path = String(item.path || '').toLowerCase();
  const keywords = Array.isArray(item.keywords)
    ? item.keywords.join(' ').toLowerCase()
    : String(item.keywords || '').toLowerCase();

  let score = 0;
  if (title.startsWith(q)) score += 120;
  else if (title.includes(q)) score += 75;
  if (keywords.includes(q)) score += 55;
  if (description.includes(q)) score += 35;
  if (path.includes(q)) score += 15;

  return score;
}

function groupLabel(group, t) {
  if (group === 'features') return t('nav.searchCategoryFeatures');
  if (group === 'admin') return t('nav.searchCategoryAdmin');
  return t('nav.searchCategoryWebsite');
}

export default function GlobalSearch({ isAdmin = false, compact = false, sx }) {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const navigate = useNavigate();
  const location = useLocation();
  const docsUrl = getDocsUrl();

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [loadingFeatures, setLoadingFeatures] = useState(false);
  const [featuresLoaded, setFeaturesLoaded] = useState(false);
  const [featurePayload, setFeaturePayload] = useState(() => (
    cachedFeaturePayload && Date.now() < cachedFeatureExpiry
      ? cachedFeaturePayload
      : []
  ));
  const [shortcutKey, setShortcutKey] = useState(DEFAULT_SEARCH_SHORTCUT_KEY);

  const fullInputRef = useRef(null);
  const compactInputRef = useRef(null);
  const compactTriggerRef = useRef(null);

  useEffect(() => {
    let mounted = true;

    const loadShortcutConfig = async () => {
      try {
        const response = await publicApi.getConfig();
        if (!mounted) return;
        const parsed = parseSearchUiConfigValue(response?.data?.data?.search);
        setShortcutKey(parsed.shortcutKey);
      } catch (_) {
        // Keep default shortcut when runtime config is unavailable.
      }
    };

    loadShortcutConfig();
    return () => {
      mounted = false;
    };
  }, []);

  const ensureFeaturesLoaded = useCallback(async () => {
    if (featuresLoaded || loadingFeatures) return;

    if (cachedFeaturePayload && Date.now() < cachedFeatureExpiry) {
      setFeaturePayload(cachedFeaturePayload);
      setFeaturesLoaded(true);
      return;
    }

    setLoadingFeatures(true);
    try {
      const response = await featureApi.listFeatures();
      const payload = Array.isArray(response?.data?.data) ? response.data.data : [];
      cachedFeaturePayload = payload;
      cachedFeatureExpiry = Date.now() + FEATURE_CACHE_TTL_MS;
      setFeaturePayload(payload);
      setFeaturesLoaded(true);
    } catch (_) {
      setFeaturesLoaded(true);
    } finally {
      setLoadingFeatures(false);
    }
  }, [featuresLoaded, loadingFeatures]);

  const featureItems = useMemo(() => (
    featurePayload.map((feature, index) => {
      const localizedFeature = localizeFeatureCopy(feature, isFr);
      return {
        id: `feature-${feature.key}-${index}`,
        title: localizedFeature.name || feature.name || feature.key,
        description: localizedFeature.description || feature.description || '',
        path: feature.key === 'new_feature' ? '/new-feature' : '/dashboard',
        group: 'features',
        keywords: [
          feature.key,
          feature.requiredTier,
          feature.accessReason,
          feature.trialAvailable ? 'trial' : '',
        ],
        priority: 20 + index,
      };
    })
  ), [featurePayload, isFr]);

  const baseItems = useMemo(() => [
    ...buildWebsiteItems(t, docsUrl),
    ...buildAdminItems(t, isAdmin),
  ], [docsUrl, isAdmin, t]);

  const allItems = useMemo(() => [...featureItems, ...baseItems], [baseItems, featureItems]);

  const normalizedQuery = query.trim().toLowerCase();

  const results = useMemo(() => {
    const scored = allItems
      .map((item) => ({ ...item, score: scoreSearchItem(item, normalizedQuery) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || a.priority - b.priority || a.title.localeCompare(b.title));

    return scored.slice(0, normalizedQuery ? MAX_RESULTS_WITH_QUERY : MAX_RESULTS_WITHOUT_QUERY);
  }, [allItems, normalizedQuery]);

  const groupedResults = useMemo(() => {
    const grouped = { features: [], website: [], admin: [] };
    results.forEach((item) => {
      if (!grouped[item.group]) return;
      grouped[item.group].push(item);
    });

    return ['features', 'website', 'admin']
      .map((group) => ({ group, items: grouped[group] }))
      .filter((entry) => entry.items.length > 0);
  }, [results]);

  const shortcutLabel = getSearchShortcutLabel(shortcutKey, isFr);

  const isPanelOpen = compact ? Boolean(anchorEl) : open;

  const closeSearchPanel = useCallback(() => {
    if (compact) {
      setAnchorEl(null);
    } else {
      setOpen(false);
    }
  }, [compact]);

  const openSearchPanel = useCallback(() => {
    ensureFeaturesLoaded();
    if (compact) {
      setAnchorEl(compactTriggerRef.current);
      window.setTimeout(() => {
        compactInputRef.current?.focus();
      }, 30);
      return;
    }

    setOpen(true);
    window.setTimeout(() => {
      fullInputRef.current?.focus();
      fullInputRef.current?.select();
    }, 0);
  }, [compact, ensureFeaturesLoaded]);

  useEffect(() => {
    if (!isBrowser) return undefined;

    const handleKeydown = (event) => {
      if (event.defaultPrevented) return;
      if (isEditableElement(event.target)) return;
      if (!event.metaKey && !event.ctrlKey) return;
      if (event.altKey || event.shiftKey) return;

      const key = normalizeSearchShortcutKey(event.key);
      if (key !== shortcutKey) return;

      event.preventDefault();
      openSearchPanel();
    };

    window.addEventListener('keydown', handleKeydown);
    return () => {
      window.removeEventListener('keydown', handleKeydown);
    };
  }, [openSearchPanel, shortcutKey]);

  useEffect(() => {
    closeSearchPanel();
  }, [location.pathname, location.hash, closeSearchPanel]);

  const handleNavigate = (item) => {
    if (!item?.path) return;
    setQuery('');
    closeSearchPanel();
    if (item.external || isExternalUrl(item.path)) {
      if (isBrowser) {
        window.open(item.path, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    navigate(item.path);
  };

  const handleInputKeyDown = (event) => {
    if (event.key === 'Enter' && results.length > 0) {
      event.preventDefault();
      handleNavigate(results[0]);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeSearchPanel();
    }
  };

  const handleQueryChange = (event) => {
    const nextValue = event.target.value;
    setQuery(nextValue);
    if (!isPanelOpen) {
      openSearchPanel();
    }
    ensureFeaturesLoaded();
  };

  const renderResultList = (
    <Paper
      elevation={0}
      sx={(theme) => ({
        border: '1px solid',
        borderColor: alpha(theme.palette.text.primary, 0.14),
        borderRadius: 2,
        boxShadow: `0 22px 42px ${alpha(theme.palette.common.black, 0.2)}`,
        maxHeight: 360,
        overflowY: 'auto',
      })}
    >
      {loadingFeatures && (
        <Box sx={{ px: 1.5, py: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
          <CircularProgress size={14} />
          <Typography variant="caption" color="text.secondary">
            {t('nav.searchLoadingFeatures')}
          </Typography>
        </Box>
      )}
      {!loadingFeatures && groupedResults.length === 0 && (
        <Box sx={{ px: 1.5, py: 1.2 }}>
          <Typography variant="body2" color="text.secondary">
            {t('nav.searchNoResults')}
          </Typography>
        </Box>
      )}

      {groupedResults.map((grouped, groupIndex) => (
        <Box key={grouped.group}>
          {groupIndex > 0 && <Divider />}
          <Box sx={{ px: 1.5, py: 0.75 }}>
            <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              {groupLabel(grouped.group, t)}
            </Typography>
          </Box>
          <List disablePadding dense>
            {grouped.items.map((item) => (
              <ListItemButton
                key={item.id}
                onClick={() => handleNavigate(item)}
                sx={{ px: 1.5, py: 0.85, alignItems: 'flex-start' }}
              >
                <ListItemText
                  primary={(
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, minWidth: 0 }}>
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 600,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.title}
                      </Typography>
                      {item.group === 'admin' && (
                        <Chip
                          label={t('nav.searchCategoryAdmin')}
                          size="small"
                          color="primary"
                          variant="outlined"
                          sx={{
                            height: 20,
                            fontWeight: 700,
                            fontSize: '0.66rem',
                            borderRadius: 999,
                            flexShrink: 0,
                          }}
                        />
                      )}
                    </Box>
                  )}
                  secondary={item.description || item.path}
                  secondaryTypographyProps={{
                    sx: {
                      color: 'text.secondary',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    },
                  }}
                />
              </ListItemButton>
            ))}
          </List>
        </Box>
      ))}
    </Paper>
  );

  if (compact) {
    return (
      <>
        <Tooltip title={t('common.search')}>
          <IconButton
            ref={compactTriggerRef}
            onClick={openSearchPanel}
            aria-label={t('common.search')}
            sx={sx}
          >
            <SearchIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Popover
          open={Boolean(anchorEl)}
          anchorEl={anchorEl}
          onClose={closeSearchPanel}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{
            paper: {
              sx: {
                mt: 1,
                width: 'min(94vw, 420px)',
                borderRadius: 2,
                p: 1,
              },
            },
          }}
        >
          <Box sx={{ px: 0.8, py: 0.5 }}>
            <Box
              sx={(theme) => ({
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                px: 1,
                py: 0.8,
                borderRadius: 1.5,
                border: '1px solid',
                borderColor: alpha(theme.palette.text.primary, 0.18),
                bgcolor: alpha(theme.palette.background.default, 0.38),
              })}
            >
              <SearchIcon fontSize="small" color="action" />
              <InputBase
                inputRef={compactInputRef}
                fullWidth
                value={query}
                onChange={handleQueryChange}
                onKeyDown={handleInputKeyDown}
                placeholder={`${t('nav.searchPlaceholder')} (${shortcutLabel})`}
              />
            </Box>
            <Box sx={{ mt: 1 }}>
              {renderResultList}
            </Box>
          </Box>
        </Popover>
      </>
    );
  }

  return (
    <ClickAwayListener onClickAway={closeSearchPanel}>
      <Box sx={[{ position: 'relative', width: 280, maxWidth: '100%' }, ...(Array.isArray(sx) ? sx : [sx])]}>
        <Box
          sx={(theme) => ({
            display: 'flex',
            alignItems: 'center',
            gap: 0.9,
            px: 1.2,
            py: 0.65,
            borderRadius: 1.7,
            border: '1px solid',
            borderColor: alpha(theme.palette.text.primary, 0.18),
            bgcolor: alpha(theme.palette.background.paper, 0.72),
            '&:focus-within': {
              borderColor: alpha(theme.palette.primary.main, 0.55),
              boxShadow: `0 0 0 2px ${alpha(theme.palette.primary.main, 0.16)}`,
            },
          })}
        >
          <SearchIcon fontSize="small" color="action" />
          <InputBase
            inputRef={fullInputRef}
            fullWidth
            value={query}
            onFocus={openSearchPanel}
            onChange={handleQueryChange}
            onKeyDown={handleInputKeyDown}
            placeholder={t('nav.searchPlaceholder')}
            inputProps={{ 'aria-label': t('common.search') }}
          />
          <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
            {shortcutLabel}
          </Typography>
        </Box>

        {isPanelOpen && (
          <Box sx={{ position: 'absolute', top: 'calc(100% + 8px)', left: 0, right: 0, zIndex: 1600 }}>
            {renderResultList}
          </Box>
        )}
      </Box>
    </ClickAwayListener>
  );
}
