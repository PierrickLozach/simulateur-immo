import { useCallback, useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { useSnackbar } from 'notistack';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Typography,
  alpha,
} from '@mui/material';
import {
  Refresh,
  ErrorOutline,
  Visibility,
  Api,
  QueryStats,
  WarningAmber,
} from '@mui/icons-material';
import AdminLayout from '../components/common/AdminLayout';
import AdminWidgetGrid, { AdminWidget } from '../components/admin/AdminWidgetGrid';
import AdvancedDataTable from '../components/common/AdvancedDataTable';
import { adminApi } from '../utils/api';

const AUTO_REFRESH_MS = 30 * 1000;

function formatInteger(value, locale) {
  return new Intl.NumberFormat(locale).format(Number(value || 0));
}

function formatDate(value, locale) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString(locale);
  } catch (_) {
    return String(value);
  }
}

function toneForErrorStatus(status) {
  if (status >= 500) return 'error';
  if (status >= 400) return 'warning';
  return 'default';
}

function toneForRating(rating) {
  if (rating === 'good') return 'success';
  if (rating === 'needs_improvement') return 'warning';
  if (rating === 'poor') return 'error';
  return 'default';
}

function formatPercent(value, locale) {
  const numeric = Number(value || 0);
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(numeric * 100)}%`;
}

export default function AdminMonitoringPage() {
  const { t, i18n } = useTranslation();
  const { enqueueSnackbar } = useSnackbar();
  const isFr = i18n.language?.startsWith('fr');
  const locale = isFr ? 'fr-FR' : 'en-US';

  const [windowHours, setWindowHours] = useState(24);
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [clearingById, setClearingById] = useState({});
  const [error, setError] = useState('');
  const [overview, setOverview] = useState(null);

  const loadOverview = useCallback(async ({ showSpinner = false } = {}) => {
    if (showSpinner) setRefreshing(true);
    setError('');
    try {
      const response = await adminApi.getMonitoringOverview({ windowHours });
      setOverview(response.data?.data || null);
    } catch (err) {
      setError(err?.response?.data?.error?.message || (isFr ? 'Impossible de charger le monitoring.' : 'Failed to load monitoring overview.'));
    } finally {
      setLoading(false);
      if (showSpinner) setRefreshing(false);
    }
  }, [isFr, windowHours]);

  useEffect(() => {
    setLoading(true);
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!autoRefreshEnabled) return undefined;
    const timer = window.setInterval(() => {
      loadOverview();
    }, AUTO_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [autoRefreshEnabled, loadOverview]);

  const summaryCards = useMemo(() => {
    const activity = overview?.activity || {};
    const clientHealth = overview?.clientHealth || {};

    return [
      {
        key: 'views',
        label: isFr ? 'Vues de pages' : 'Page Views',
        value: activity.pageViews,
        icon: <Visibility fontSize="small" />,
        tone: 'primary',
      },
      {
        key: 'api',
        label: isFr ? 'Accès API' : 'API Accesses',
        value: activity.apiAccesses,
        icon: <Api fontSize="small" />,
        tone: 'info',
      },
      {
        key: 'errors',
        label: isFr ? 'Erreurs client' : 'Client Errors',
        value: clientHealth.totalErrors,
        icon: <ErrorOutline fontSize="small" />,
        tone: 'error',
      },
      {
        key: 'slow',
        label: isFr ? 'Requêtes lentes' : 'Slow Requests',
        value: clientHealth.slowClientRequests,
        icon: <QueryStats fontSize="small" />,
        tone: 'warning',
      },
    ];
  }, [isFr, overview]);

  const coreWebVitals = overview?.clientHealth?.coreWebVitals || {};

  const handleClearIncident = useCallback(async (incidentId) => {
    if (!incidentId) return;
    setClearingById((prev) => ({ ...prev, [incidentId]: true }));
    try {
      const response = await adminApi.resolveMonitoringIncidents({
        incidentIds: [incidentId],
      });
      const resolvedCount = Number(response?.data?.data?.resolvedCount || 0);
      enqueueSnackbar(
        resolvedCount > 0
          ? (isFr ? 'Incident effacé.' : 'Incident cleared.')
          : (isFr ? 'Incident déjà effacé.' : 'Incident already cleared.'),
        { variant: 'success' }
      );
      await loadOverview({ showSpinner: false });
    } catch (err) {
      enqueueSnackbar(
        err?.response?.data?.error?.message
          || (isFr ? 'Impossible d’effacer l’incident.' : 'Failed to clear incident.'),
        { variant: 'error' }
      );
    } finally {
      setClearingById((prev) => {
        const next = { ...prev };
        delete next[incidentId];
        return next;
      });
    }
  }, [enqueueSnackbar, isFr, loadOverview]);

  const handleClearAllIncidents = useCallback(async () => {
    const incidentIds = (overview?.recentErrors || [])
      .map((entry) => entry?.id)
      .filter(Boolean);
    if (incidentIds.length === 0) return;

    setClearingAll(true);
    try {
      const response = await adminApi.resolveMonitoringIncidents({ incidentIds });
      const resolvedCount = Number(response?.data?.data?.resolvedCount || 0);
      enqueueSnackbar(
        isFr
          ? `${resolvedCount} incident(s) effacé(s).`
          : `${resolvedCount} incident(s) cleared.`,
        { variant: 'success' }
      );
      await loadOverview({ showSpinner: false });
    } catch (err) {
      enqueueSnackbar(
        err?.response?.data?.error?.message
          || (isFr ? 'Impossible d’effacer les incidents.' : 'Failed to clear incidents.'),
        { variant: 'error' }
      );
    } finally {
      setClearingAll(false);
    }
  }, [enqueueSnackbar, isFr, loadOverview, overview?.recentErrors]);

  const incidentColumns = useMemo(() => [
    {
      id: 'time',
      accessorFn: (errorEntry) => errorEntry.createdAt || '',
      header: isFr ? 'Heure' : 'Time',
      meta: { label: isFr ? 'Heure' : 'Time' },
      cell: ({ row }) => formatDate(row.original.createdAt, locale),
    },
    {
      id: 'user',
      accessorFn: (errorEntry) => errorEntry?.user?.email
        || [errorEntry?.user?.firstName, errorEntry?.user?.lastName].filter(Boolean).join(' ')
        || '',
      header: isFr ? 'Utilisateur' : 'User',
      meta: { label: isFr ? 'Utilisateur' : 'User' },
      cell: ({ row }) => (
        row.original?.user?.email
        || [row.original?.user?.firstName, row.original?.user?.lastName].filter(Boolean).join(' ')
        || '—'
      ),
    },
    {
      id: 'ipAddress',
      accessorFn: (errorEntry) => errorEntry.ipAddress || '',
      header: isFr ? 'Adresse IP' : 'IP Address',
      meta: { label: isFr ? 'Adresse IP' : 'IP Address' },
      cell: ({ row }) => (
        <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
          {row.original.ipAddress || '—'}
        </Typography>
      ),
    },
    {
      id: 'source',
      accessorFn: (errorEntry) => errorEntry.source || '',
      header: isFr ? 'Source' : 'Source',
      meta: { label: isFr ? 'Source' : 'Source' },
      cell: ({ row }) => (
        <Chip
          size="small"
          label={row.original.source || 'unknown'}
          variant="outlined"
        />
      ),
    },
    {
      id: 'message',
      accessorFn: (errorEntry) => `${errorEntry.message || ''} ${errorEntry.requestId || ''}`.trim(),
      header: isFr ? 'Message' : 'Message',
      meta: { label: isFr ? 'Message' : 'Message' },
      cell: ({ row }) => (
        <Box sx={{ maxWidth: 520 }}>
          <Typography variant="body2" noWrap title={row.original.message || ''}>
            {row.original.message || '—'}
          </Typography>
          {row.original.requestId && (
            <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
              req: {row.original.requestId}
            </Typography>
          )}
        </Box>
      ),
    },
    {
      id: 'path',
      accessorFn: (errorEntry) => errorEntry.path || '',
      header: isFr ? 'Chemin' : 'Path',
      meta: { label: isFr ? 'Chemin' : 'Path' },
      cell: ({ row }) => (
        <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
          {row.original.path || '—'}
        </Typography>
      ),
    },
    {
      id: 'status',
      accessorFn: (errorEntry) => errorEntry.status || 0,
      header: isFr ? 'Statut' : 'Status',
      meta: { label: isFr ? 'Statut' : 'Status' },
      cell: ({ row }) => (
        Number.isInteger(row.original.status) ? (
          <Chip
            size="small"
            color={toneForErrorStatus(row.original.status)}
            label={row.original.status}
          />
        ) : '—'
      ),
    },
    {
      id: 'actions',
      header: isFr ? 'Actions' : 'Actions',
      meta: { label: isFr ? 'Actions' : 'Actions' },
      enableSorting: false,
      enableColumnFilter: false,
      cell: ({ row }) => (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            size="small"
            variant="outlined"
            onClick={() => handleClearIncident(row.original.id)}
            disabled={
              !row.original.id
              || clearingAll
              || Boolean(clearingById[row.original.id])
            }
          >
            {clearingById[row.original.id]
              ? (isFr ? 'Effacement...' : 'Clearing...')
              : (isFr ? 'Effacer' : 'Clear')}
          </Button>
        </Box>
      ),
    },
  ], [clearingAll, clearingById, handleClearIncident, isFr, locale]);

  return (
    <AdminLayout>
      <Helmet>
        <title>{t('admin.monitoring')} - {t('common.appName')}</title>
      </Helmet>

      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1.2}
        alignItems={{ xs: 'flex-start', md: 'center' }}
        justifyContent="space-between"
        sx={{ mb: 2 }}
      >
        <Box>
          <Typography variant="h4" fontWeight={700}>
            {t('admin.monitoring')}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {isFr
              ? 'Suivi en temps réel des incidents frontend et de l’activité plateforme.'
              : 'Real-time frontend incident and platform activity monitoring.'}
          </Typography>
        </Box>

        <Stack direction="row" spacing={1} alignItems="center">
          <FormControl size="small" sx={{ minWidth: 130 }}>
            <InputLabel id="monitor-window-label">
              {isFr ? 'Fenêtre' : 'Window'}
            </InputLabel>
            <Select
              labelId="monitor-window-label"
              value={windowHours}
              label={isFr ? 'Fenêtre' : 'Window'}
              onChange={(event) => setWindowHours(Number(event.target.value))}
            >
              <MenuItem value={1}>{isFr ? '1 heure' : '1 hour'}</MenuItem>
              <MenuItem value={6}>{isFr ? '6 heures' : '6 hours'}</MenuItem>
              <MenuItem value={24}>{isFr ? '24 heures' : '24 hours'}</MenuItem>
              <MenuItem value={72}>{isFr ? '72 heures' : '72 hours'}</MenuItem>
              <MenuItem value={168}>{isFr ? '7 jours' : '7 days'}</MenuItem>
            </Select>
          </FormControl>
          <Button
            variant={autoRefreshEnabled ? 'contained' : 'outlined'}
            onClick={() => setAutoRefreshEnabled((value) => !value)}
          >
            {autoRefreshEnabled
              ? (isFr ? 'Auto ON' : 'Auto ON')
              : (isFr ? 'Auto OFF' : 'Auto OFF')}
          </Button>
          <Button
            variant="outlined"
            onClick={() => loadOverview({ showSpinner: true })}
            startIcon={refreshing ? <CircularProgress size={16} /> : <Refresh />}
            disabled={refreshing}
          >
            {isFr ? 'Rafraîchir' : 'Refresh'}
          </Button>
        </Stack>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 7 }}>
          <CircularProgress />
        </Box>
      ) : (
        <AdminWidgetGrid pageKey="admin-monitoring" gap={2}>
          <AdminWidget id="monitoring-summary" colSpan={{ xs: 12 }}>
            <Box
              data-admin-widget-card
              sx={{
                display: 'grid',
                gap: 1.2,
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' },
              }}
            >
              {summaryCards.map((card) => {
                const toneColor = `${card.tone}.main`;
                return (
                  <Card key={card.key} sx={{ border: '1px solid', borderColor: 'divider' }}>
                    <CardContent>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Box>
                          <Typography variant="caption" sx={{ color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                            {card.label}
                          </Typography>
                          <Typography variant="h4" fontWeight={700} sx={{ mt: 0.6 }}>
                            {formatInteger(card.value, locale)}
                          </Typography>
                        </Box>
                        <Box
                          sx={(theme) => ({
                            width: 36,
                            height: 36,
                            borderRadius: 1.5,
                            display: 'grid',
                            placeItems: 'center',
                            color: toneColor,
                            border: '1px solid',
                            borderColor: alpha(theme.palette[card.tone]?.main || theme.palette.primary.main, 0.45),
                            bgcolor: alpha(theme.palette[card.tone]?.main || theme.palette.primary.main, 0.14),
                          })}
                        >
                          {card.icon}
                        </Box>
                      </Stack>
                    </CardContent>
                  </Card>
                );
              })}
            </Box>
          </AdminWidget>

          <AdminWidget id="top-pages" colSpan={{ xs: 12, xl: 4 }}>
            <Card data-admin-widget-card sx={{ border: '1px solid', borderColor: 'divider', height: '100%' }}>
              <CardContent>
                <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>
                  {isFr ? 'Top pages' : 'Top pages'}
                </Typography>
                <Stack spacing={0.8}>
                  {(overview?.topPaths || []).map((entry) => (
                    <Stack key={`${entry.path}-${entry.count}`} direction="row" justifyContent="space-between" alignItems="center">
                      <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                        {entry.path}
                      </Typography>
                      <Chip size="small" label={formatInteger(entry.count, locale)} />
                    </Stack>
                  ))}
                  {(overview?.topPaths || []).length === 0 && (
                    <Typography variant="body2" color="text.secondary">
                      {isFr ? 'Aucune donnée disponible sur cette période.' : 'No data available for this window.'}
                    </Typography>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </AdminWidget>

          <AdminWidget id="client-health" colSpan={{ xs: 12, xl: 4 }}>
            <Card data-admin-widget-card sx={{ border: '1px solid', borderColor: 'divider', height: '100%' }}>
              <CardContent>
                <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>
                  {isFr ? 'Santé client' : 'Client health'}
                </Typography>
                <Stack spacing={0.8}>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">{isFr ? 'Erreurs / heure' : 'Errors / hour'}</Typography>
                    <Typography variant="body2" fontWeight={700}>{overview?.clientHealth?.errorsPerHour || 0}</Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">{isFr ? 'Utilisateurs affectés' : 'Users affected'}</Typography>
                    <Typography variant="body2" fontWeight={700}>{formatInteger(overview?.clientHealth?.usersAffected || 0, locale)}</Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">{isFr ? 'P95 latence client' : 'P95 client latency'}</Typography>
                    <Typography variant="body2" fontWeight={700}>
                      {overview?.clientHealth?.p95ClientLatencyMs
                        ? `${formatInteger(overview.clientHealth.p95ClientLatencyMs, locale)} ms`
                        : '—'}
                    </Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">{isFr ? 'Métriques reçues' : 'Metrics received'}</Typography>
                    <Typography variant="body2" fontWeight={700}>{formatInteger(overview?.clientHealth?.totalMetrics || 0, locale)}</Typography>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          </AdminWidget>

          <AdminWidget id="core-web-vitals" colSpan={{ xs: 12, xl: 4 }}>
            <Card data-admin-widget-card sx={{ border: '1px solid', borderColor: 'divider', height: '100%' }}>
              <CardContent>
                <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>
                  {isFr ? 'Core Web Vitals (P75)' : 'Core Web Vitals (P75)'}
                </Typography>
                <Stack spacing={1}>
                  {[
                    { key: 'LCP', unit: 'ms' },
                    { key: 'INP', unit: 'ms' },
                    { key: 'CLS', unit: '' },
                  ].map((metric) => {
                    const details = coreWebVitals?.[metric.key] || {};
                    const p75Value = details?.p75;
                    const valueLabel = Number.isFinite(Number(p75Value))
                      ? (metric.unit
                        ? `${formatInteger(p75Value, locale)} ${metric.unit}`
                        : String(p75Value))
                      : '—';

                    return (
                      <Box key={metric.key}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Typography variant="body2" color="text.secondary">{metric.key}</Typography>
                          <Stack direction="row" spacing={0.7} alignItems="center">
                            <Typography variant="body2" fontWeight={700}>{valueLabel}</Typography>
                            <Chip
                              size="small"
                              variant="outlined"
                              color={toneForRating(details?.p75Rating)}
                              label={details?.p75Rating || 'unknown'}
                            />
                          </Stack>
                        </Stack>
                        <Stack direction="row" spacing={0.8} sx={{ mt: 0.45 }}>
                          <Chip size="small" variant="outlined" label={`${isFr ? 'Bon' : 'Good'} ${formatPercent(details?.goodShare, locale)}`} color="success" />
                          <Chip size="small" variant="outlined" label={`${isFr ? 'Moyen' : 'Needs'} ${formatPercent(details?.needsImprovementShare, locale)}`} color="warning" />
                          <Chip size="small" variant="outlined" label={`${isFr ? 'Faible' : 'Poor'} ${formatPercent(details?.poorShare, locale)}`} color="error" />
                        </Stack>
                        {metric.key !== 'CLS' && <Divider sx={{ mt: 1 }} />}
                      </Box>
                    );
                  })}
                </Stack>
              </CardContent>
            </Card>
          </AdminWidget>

          <AdminWidget id="recent-incidents" colSpan={{ xs: 12 }}>
            <Card data-admin-widget-card sx={{ border: '1px solid', borderColor: 'divider' }}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="h6" fontWeight={700}>
                    {isFr ? 'Incidents récents' : 'Recent incidents'}
                  </Typography>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Chip
                      size="small"
                      icon={<WarningAmber fontSize="small" />}
                      label={`${formatInteger(overview?.recentErrors?.length || 0, locale)} ${isFr ? 'événements' : 'events'}`}
                      color="warning"
                      variant="outlined"
                    />
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={handleClearAllIncidents}
                      disabled={
                        clearingAll
                        || refreshing
                        || (overview?.recentErrors || []).length === 0
                      }
                    >
                      {clearingAll
                        ? (isFr ? 'Effacement...' : 'Clearing...')
                        : (isFr ? 'Tout effacer' : 'Clear all')}
                    </Button>
                  </Stack>
                </Stack>

                <AdvancedDataTable
                  columns={incidentColumns}
                  data={overview?.recentErrors || []}
                  loading={refreshing}
                  loadingMessage={isFr ? 'Chargement des incidents...' : 'Loading incidents...'}
                  emptyMessage={isFr ? 'Aucun incident récent sur cette période.' : 'No recent incidents in this time window.'}
                  csvFileName="admin-monitoring-incidents.csv"
                />
              </CardContent>
            </Card>
          </AdminWidget>
        </AdminWidgetGrid>
      )}
    </AdminLayout>
  );
}
