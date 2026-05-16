import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Box,
  Typography,
  Card,
  CardContent,
  CardActionArea,
  CircularProgress,
  Chip,
  Stack,
  LinearProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  useTheme,
  alpha,
} from '@mui/material';
import {
  People,
  Star,
  Feedback,
  Article,
  AutoGraph,
  Timeline,
  QueryStats,
  Payments,
  Settings,
  Security,
} from '@mui/icons-material';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
} from 'recharts';
import AdminLayout from '../components/common/AdminLayout';
import AdminWidgetGrid, { AdminWidget } from '../components/admin/AdminWidgetGrid';
import AdminWidgetChartFrame from '../components/admin/AdminWidgetChartFrame';
import { adminApi } from '../utils/api';

const DASHBOARD_DATE_RANGES = [
  {
    key: 'last_hour',
    enLabel: 'Last hour',
    frLabel: 'Dernière heure',
    durationMs: 60 * 60 * 1000,
    points: 12,
    bucketMs: 5 * 60 * 1000,
    labelFormat: { hour: '2-digit', minute: '2-digit' },
  },
  {
    key: 'last_24_hours',
    enLabel: 'Last 24 hours',
    frLabel: '24 dernières heures',
    durationMs: 24 * 60 * 60 * 1000,
    points: 12,
    bucketMs: 2 * 60 * 60 * 1000,
    labelFormat: { hour: '2-digit', minute: '2-digit' },
  },
  {
    key: 'last_week',
    enLabel: 'Last week',
    frLabel: 'Dernière semaine',
    durationMs: 7 * 24 * 60 * 60 * 1000,
    points: 7,
    bucketMs: 24 * 60 * 60 * 1000,
    labelFormat: { weekday: 'short' },
  },
  {
    key: 'last_month',
    enLabel: 'Last month',
    frLabel: 'Dernier mois',
    durationMs: 30 * 24 * 60 * 60 * 1000,
    points: 10,
    bucketMs: 3 * 24 * 60 * 60 * 1000,
    labelFormat: { month: 'short', day: 'numeric' },
  },
  {
    key: 'last_quarter',
    enLabel: 'Last quarter',
    frLabel: 'Dernier trimestre',
    durationMs: 90 * 24 * 60 * 60 * 1000,
    points: 13,
    bucketMs: 7 * 24 * 60 * 60 * 1000,
    labelFormat: { month: 'short', day: 'numeric' },
  },
  {
    key: 'last_year',
    enLabel: 'Last year',
    frLabel: 'Dernière année',
    durationMs: 365 * 24 * 60 * 60 * 1000,
    points: 12,
    bucketMs: 30 * 24 * 60 * 60 * 1000,
    labelFormat: { month: 'short' },
  },
];
const DEFAULT_DASHBOARD_RANGE = 'last_week';
const DASHBOARD_RANGE_BY_KEY = Object.fromEntries(
  DASHBOARD_DATE_RANGES.map((range) => [range.key, range])
);

function getRangeDefinition(rangeKey) {
  return DASHBOARD_RANGE_BY_KEY[rangeKey] || DASHBOARD_RANGE_BY_KEY[DEFAULT_DASHBOARD_RANGE];
}

function getRangeLabel(rangeKey, isFr) {
  const range = getRangeDefinition(rangeKey);
  return isFr ? range.frLabel : range.enLabel;
}

function clampScore(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function calculateDeltaPercent(currentValue, previousValue) {
  const current = Math.max(0, Math.round(Number(currentValue) || 0));
  const previous = Math.max(0, Math.round(Number(previousValue) || 0));

  if (previous <= 0) {
    return current > 0 ? 100 : 0;
  }

  return Math.round(((current - previous) / previous) * 100);
}

function buildKpiTrend(metric, fallbackCurrent) {
  const trend = Array.isArray(metric?.trend)
    ? metric.trend.map((point, idx) => ({
      step: idx + 1,
      value: Math.max(0, Math.round(Number(point?.value) || 0)),
    }))
    : [];

  if (trend.length >= 2) {
    return trend;
  }

  const previous = Math.max(0, Math.round(Number(metric?.previous) || 0));
  const current = Math.max(0, Math.round(Number(fallbackCurrent) || 0));
  return [
    { step: 1, value: previous },
    { step: 2, value: current },
  ];
}

function resolveKpiDelta(metric, currentValue, previousValue) {
  const explicitDelta = Number(metric?.deltaPercent);
  if (Number.isFinite(explicitDelta)) {
    return Math.round(explicitDelta);
  }
  return calculateDeltaPercent(currentValue, previousValue);
}

function buildActivitySeries(stats, rangeKey, isFr) {
  const rawSeries = Array.isArray(stats?.charts?.activityPulse)
    ? stats.charts.activityPulse
    : [];
  if (rawSeries.length === 0) {
    return [];
  }

  const range = getRangeDefinition(rangeKey);
  const locale = isFr ? 'fr-FR' : 'en-US';
  const formatter = new Intl.DateTimeFormat(locale, range.labelFormat);
  return rawSeries.map((point, idx) => {
    const timestamp = point?.timestamp ? new Date(point.timestamp) : new Date();
    return {
      step: idx + 1,
      day: formatter.format(timestamp),
      activity: Math.max(0, Math.round(Number(point?.activity) || 0)),
      api: Math.max(0, Math.round(Number(point?.api) || 0)),
      newUsers: Math.max(0, Math.round(Number(point?.newUsers) || 0)),
    };
  });
}

function buildWorkflowReadiness(integrations, stats, isFr) {
  const pageViews = Number(stats?.integrations?.audit?.pageViewsLast24h ?? 0);
  const apiAccess = Number(stats?.integrations?.audit?.apiAccessLast24h ?? 0);
  const activeUsers = Number(stats?.users?.active ?? 0);
  const newUsers = Number(stats?.users?.newThisMonth ?? 0);
  const proSubscribers = Number(stats?.subscriptions?.pro ?? 0);
  const enterpriseSubscribers = Number(stats?.subscriptions?.enterprise ?? 0);
  const totalFeedback = Number(stats?.feedback?.total ?? 0);

  const paymentBase = integrations.payment?.paddleReady && integrations.payment?.stripeReady
    ? 76
    : (integrations.payment?.paddleReady || integrations.payment?.stripeReady ? 56 : 32);
  const supportBase = integrations.support?.provider !== 'none' ? 62 : 34;
  const cognitoBase = integrations.cognito?.configured ? 66 : 30;
  const auditBase = integrations.audit?.pageTrackingEnabled ? 64 : 34;
  const offlineBase = integrations.platform?.offlinePageEnabled ? 62 : 40;

  const paymentScore = clampScore(paymentBase + Math.min(16, (proSubscribers + enterpriseSubscribers) * 2));
  const supportScore = clampScore(supportBase + Math.min(18, totalFeedback * 2));
  const cognitoScore = clampScore(cognitoBase + Math.min(16, activeUsers * 2) + Math.min(8, newUsers * 2));
  const auditScore = clampScore(auditBase + Math.min(24, Math.round((pageViews + apiAccess) / 8)));
  const offlineScore = clampScore(offlineBase + Math.min(20, Math.round((pageViews + (activeUsers * 3)) / 10)));

  return [
    {
      key: 'payments',
      short: isFr ? 'Paiements' : 'Payments',
      label: isFr ? 'Paiements' : 'Payments',
      score: paymentScore,
    },
    {
      key: 'support',
      short: isFr ? 'Support' : 'Support',
      label: isFr ? 'Support client' : 'Support',
      score: supportScore,
    },
    { key: 'cognito', short: 'Cognito', label: 'Cognito', score: cognitoScore },
    {
      key: 'audit',
      short: 'Audit',
      label: isFr ? 'Suivi audit' : 'Audit Tracking',
      score: auditScore,
    },
    {
      key: 'offline',
      short: isFr ? 'Hors-ligne' : 'Offline',
      label: isFr ? 'Expérience hors-ligne' : 'Offline Experience',
      score: offlineScore,
    },
  ];
}

function getReadinessColor(score) {
  if (score >= 80) return 'success.main';
  if (score >= 60) return 'warning.main';
  return 'error.main';
}

export default function AdminDashboardPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const navigate = useNavigate();
  const theme = useTheme();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedRange, setSelectedRange] = useState(DEFAULT_DASHBOARD_RANGE);

  useEffect(() => {
    let isActive = true;

    const fetchStats = async () => {
      setLoading(true);
      try {
        const response = await adminApi.getDashboard({ range: selectedRange });
        if (!isActive) return;
        setStats(response.data.data);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error('Failed to load dashboard:', err);
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    fetchStats();
    return () => {
      isActive = false;
    };
  }, [selectedRange]);

  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(isFr ? 'fr-FR' : 'en-US'),
    [isFr]
  );

  const rangeOptions = useMemo(() => (
    DASHBOARD_DATE_RANGES.map((range) => ({
      value: range.key,
      label: isFr ? range.frLabel : range.enLabel,
    }))
  ), [isFr]);

  const activeRangeKey = stats?.range?.key || selectedRange;
  const activeRangeLabel = useMemo(
    () => getRangeLabel(activeRangeKey, isFr),
    [activeRangeKey, isFr]
  );

  const integrations = useMemo(() => stats?.integrations || {}, [stats?.integrations]);
  const kpiMetrics = useMemo(() => stats?.kpi || {}, [stats?.kpi]);
  const pageViewsInRange = Number(integrations.audit?.pageViewsInRange
    ?? integrations.audit?.pageViewsLast24h
    ?? 0);
  const apiAccessInRange = Number(integrations.audit?.apiAccessInRange
    ?? integrations.audit?.apiAccessLast24h
    ?? 0);
  const pendingFeedbackInRange = Number(stats?.feedback?.pendingInRange ?? stats?.feedback?.pending ?? 0);

  const statCards = useMemo(() => [
    {
      key: 'usersInRange',
      label: isFr ? 'Utilisateurs (période)' : 'Users (range)',
      value: Number(stats?.users?.inRange ?? stats?.users?.activeInRange ?? stats?.users?.active ?? 0),
      previous: Number(
        kpiMetrics.usersInRange?.previous
        ?? stats?.users?.inPreviousRange
        ?? 0
      ),
      metric: kpiMetrics.usersInRange,
      icon: <People />,
      tone: 'primary',
      to: '/admin/users',
    },
    {
      key: 'activeUsers',
      label: isFr ? 'Utilisateurs actifs' : 'Active Users',
      value: Number(stats?.users?.activeInRange ?? stats?.users?.active ?? 0),
      previous: Number(
        kpiMetrics.activeUsers?.previous
        ?? stats?.users?.activeInPreviousRange
        ?? 0
      ),
      metric: kpiMetrics.activeUsers,
      icon: <People />,
      tone: 'success',
      to: '/admin/users',
    },
    {
      key: 'newUsers',
      label: isFr ? 'Nouveaux utilisateurs' : 'New Users',
      value: Number(stats?.users?.newInRange ?? stats?.users?.newThisMonth ?? 0),
      previous: Number(
        kpiMetrics.newUsers?.previous
        ?? stats?.users?.newInPreviousRange
        ?? 0
      ),
      metric: kpiMetrics.newUsers,
      icon: <AutoGraph />,
      tone: 'info',
      to: '/admin/users',
    },
    {
      key: 'proSubscribers',
      label: isFr ? 'Abonnés Pro' : 'Pro Subscribers',
      value: Number(stats?.subscriptions?.proInRange ?? stats?.subscriptions?.pro ?? 0),
      previous: Number(
        kpiMetrics.proSubscribers?.previous
        ?? stats?.subscriptions?.proInPreviousRange
        ?? 0
      ),
      metric: kpiMetrics.proSubscribers,
      icon: <Star />,
      tone: 'warning',
      to: '/admin/revenue',
    },
    {
      key: 'enterpriseSubscribers',
      label: isFr ? 'Entreprise' : 'Enterprise',
      value: Number(stats?.subscriptions?.enterpriseInRange ?? stats?.subscriptions?.enterprise ?? 0),
      previous: Number(
        kpiMetrics.enterpriseSubscribers?.previous
        ?? stats?.subscriptions?.enterpriseInPreviousRange
        ?? 0
      ),
      metric: kpiMetrics.enterpriseSubscribers,
      icon: <Star />,
      tone: 'secondary',
      to: '/admin/revenue',
    },
    {
      key: 'pendingFeedback',
      label: isFr ? 'Commentaires en attente' : 'Pending Feedback',
      value: pendingFeedbackInRange,
      previous: Number(
        kpiMetrics.pendingFeedback?.previous
        ?? stats?.feedback?.pendingInPreviousRange
        ?? 0
      ),
      metric: kpiMetrics.pendingFeedback,
      icon: <Feedback />,
      tone: 'error',
      to: '/admin/feedback',
    },
    {
      key: 'blogPosts',
      label: isFr ? 'Articles de blog' : 'Blog Posts',
      value: Number(stats?.blog?.publishedInRange ?? stats?.blog?.published ?? 0),
      previous: Number(
        kpiMetrics.blogPosts?.previous
        ?? stats?.blog?.publishedInPreviousRange
        ?? 0
      ),
      metric: kpiMetrics.blogPosts,
      icon: <Article />,
      tone: 'primary',
      to: '/admin/blog',
    },
    {
      key: 'totalFeedback',
      label: isFr ? 'Commentaires totaux' : 'Total Feedback',
      value: Number(stats?.feedback?.totalInRange ?? stats?.feedback?.total ?? 0),
      previous: Number(
        kpiMetrics.totalFeedback?.previous
        ?? stats?.feedback?.totalInPreviousRange
        ?? 0
      ),
      metric: kpiMetrics.totalFeedback,
      icon: <Feedback />,
      tone: 'info',
      to: '/admin/feedback',
    },
  ], [isFr, kpiMetrics, pendingFeedbackInRange, stats]);

  const kpiCards = useMemo(() => (
    statCards.map((card) => {
      const trend = buildKpiTrend(card.metric, card.value);
      const deltaPercent = resolveKpiDelta(card.metric, card.value, card.previous);
      return { ...card, trend, deltaPercent };
    })
  ), [statCards]);

  const activitySeries = useMemo(
    () => buildActivitySeries(stats, activeRangeKey, isFr),
    [stats, activeRangeKey, isFr]
  );
  const workflowSeries = useMemo(
    () => buildWorkflowReadiness(integrations || {}, stats, isFr),
    [integrations, stats, isFr]
  );

  const liveSignals = useMemo(() => ([
    {
      key: 'views',
      icon: <Timeline fontSize="small" />,
      label: `${isFr ? 'Vues de pages' : 'Page views'} (${activeRangeLabel})`,
      value: numberFormatter.format(pageViewsInRange),
    },
    {
      key: 'api',
      icon: <QueryStats fontSize="small" />,
      label: `${isFr ? 'Accès API' : 'API accesses'} (${activeRangeLabel})`,
      value: numberFormatter.format(apiAccessInRange),
    },
    {
      key: 'feedback',
      icon: <Feedback fontSize="small" />,
      label: `${isFr ? 'Feedback en attente' : 'Pending feedback'} (${activeRangeLabel})`,
      value: numberFormatter.format(pendingFeedbackInRange),
    },
  ]), [
    activeRangeLabel,
    apiAccessInRange,
    isFr,
    numberFormatter,
    pageViewsInRange,
    pendingFeedbackInRange,
  ]);

  const quickActions = useMemo(() => ([
    {
      key: 'users',
      label: isFr ? 'Gestion utilisateurs' : 'User management',
      description: isFr ? 'Rôles, statuts et sécurité compte.' : 'Roles, status, and account security.',
      value: numberFormatter.format(Number(stats?.users?.active ?? 0)),
      to: '/admin/users',
      icon: <People fontSize="small" />,
    },
    {
      key: 'billing',
      label: isFr ? 'Revenus & abonnements' : 'Revenue & subscriptions',
      description: isFr ? 'Suivi MRR, plans Pro/Entreprise.' : 'Track MRR and paid plan growth.',
      value: numberFormatter.format(Number((stats?.subscriptions?.pro ?? 0) + (stats?.subscriptions?.enterprise ?? 0))),
      to: '/admin/revenue',
      icon: <Payments fontSize="small" />,
    },
    {
      key: 'operations',
      label: isFr ? 'Monitoring opérationnel' : 'Operational monitoring',
      description: isFr ? 'Santé frontend et incidents récents.' : 'Frontend health and recent incidents.',
      value: numberFormatter.format(Number(stats?.integrations?.audit?.pageViewsInRange ?? 0)),
      to: '/admin/monitoring',
      icon: <Settings fontSize="small" />,
    },
    {
      key: 'compliance',
      label: isFr ? 'Audit & conformité' : 'Audit & compliance',
      description: isFr ? 'Journaux d’actions et traçabilité.' : 'Traceability and audit history.',
      value: numberFormatter.format(Number(stats?.integrations?.audit?.apiAccessInRange ?? 0)),
      to: '/admin/audit',
      icon: <Security fontSize="small" />,
    },
  ]), [isFr, numberFormatter, stats?.integrations?.audit?.apiAccessInRange, stats?.integrations?.audit?.pageViewsInRange, stats?.subscriptions?.enterprise, stats?.subscriptions?.pro, stats?.users?.active]);

  if (loading) {
    return (
      <AdminLayout>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <Helmet><title>{t('admin.dashboard')} - {t('common.appName')}</title></Helmet>
      <Typography variant="h4" fontWeight={700} gutterBottom>{t('admin.dashboard')}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        {isFr
          ? 'Vue synthétique des performances produit, activité utilisateur et préparation opérationnelle.'
          : 'A visual command center for product performance, user activity, and operational readiness.'}
      </Typography>

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'flex-end' }}
        justifyContent={{ xs: 'stretch', sm: 'flex-end' }}
        spacing={1.2}
        sx={{ mb: 2.5 }}
      >
        <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 220 }, maxWidth: { xs: '100%', sm: 260 } }}>
          <InputLabel id="admin-dashboard-range-label">{isFr ? 'Période' : 'Date range'}</InputLabel>
          <Select
            labelId="admin-dashboard-range-label"
            value={selectedRange}
            label={isFr ? 'Période' : 'Date range'}
            onChange={(event) => setSelectedRange(String(event.target.value || DEFAULT_DASHBOARD_RANGE))}
          >
            {rangeOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </Stack>

      <AdminWidgetGrid pageKey="admin-dashboard" gap={2}>
        <AdminWidget id="dashboard-quick-actions" colSpan={{ xs: 12 }}>
          <Box
            data-admin-widget-card
            sx={{
              display: 'grid',
              gap: 1.2,
              gridTemplateColumns: {
                xs: '1fr',
                md: 'repeat(2, minmax(0, 1fr))',
                xl: 'repeat(4, minmax(0, 1fr))',
              },
            }}
          >
            {quickActions.map((action) => (
              <Card
                key={action.key}
                sx={{
                  border: '1px solid',
                  borderColor: alpha(theme.palette.text.primary, 0.12),
                  background: `linear-gradient(145deg, ${alpha(theme.palette.primary.main, 0.14)} 0%, ${alpha(theme.palette.background.paper, 0.92)} 62%, ${alpha(theme.palette.background.default, 0.96)} 100%)`,
                }}
              >
                <CardActionArea onClick={() => navigate(action.to)}>
                  <CardContent sx={{ py: 1.5 }}>
                    <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="subtitle2" fontWeight={700}>
                          {action.label}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {action.description}
                        </Typography>
                      </Box>
                      <Box
                        sx={{
                          width: 30,
                          height: 30,
                          borderRadius: 1.3,
                          display: 'grid',
                          placeItems: 'center',
                          color: 'primary.main',
                          border: '1px solid',
                          borderColor: alpha(theme.palette.primary.main, 0.38),
                          bgcolor: alpha(theme.palette.primary.main, 0.12),
                          flexShrink: 0,
                        }}
                      >
                        {action.icon}
                      </Box>
                    </Stack>
                    <Typography variant="h5" fontWeight={700} sx={{ mt: 1 }}>
                      {action.value}
                    </Typography>
                  </CardContent>
                </CardActionArea>
              </Card>
            ))}
          </Box>
        </AdminWidget>

        <AdminWidget id="dashboard-kpis" colSpan={{ xs: 12 }}>
          <Box
            data-admin-widget-card
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, minmax(0, 1fr))',
                lg: 'repeat(4, minmax(0, 1fr))',
              },
            }}
          >
            {kpiCards.map((card) => {
              const toneColor = theme.palette[card.tone]?.main || theme.palette.primary.main;
              return (
                <Card
                  key={card.key}
                  sx={{
                    height: '100%',
                    border: '1px solid',
                    borderColor: alpha(theme.palette.text.primary, 0.12),
                    background: `linear-gradient(155deg, ${alpha(toneColor, 0.26)} 0%, ${alpha(theme.palette.background.paper, 0.9)} 58%, ${alpha(theme.palette.background.default, 0.96)} 100%)`,
                    boxShadow: `0 14px 30px ${alpha(toneColor, 0.16)}`,
                    overflow: 'hidden',
                  }}
                >
                  <CardActionArea
                    onClick={() => navigate(card.to)}
                    sx={{
                      height: '100%',
                      p: 0.4,
                      '&:hover': { bgcolor: alpha(toneColor, 0.06) },
                    }}
                  >
                    <CardContent sx={{ pb: '14px !important', height: '100%', display: 'flex', flexDirection: 'column' }}>
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            variant="caption"
                            sx={{
                              color: 'text.secondary',
                              textTransform: 'uppercase',
                              letterSpacing: '0.08em',
                            }}
                          >
                            {card.label}
                          </Typography>
                          <Typography variant="h4" fontWeight={700} sx={{ mt: 0.35 }}>
                            {numberFormatter.format(card.value)}
                          </Typography>
                          <Chip
                            size="small"
                            color={card.deltaPercent >= 0 ? 'success' : 'warning'}
                            label={`${card.deltaPercent >= 0 ? '+' : ''}${card.deltaPercent}%`}
                            sx={{ mt: 1, height: 22, fontWeight: 700 }}
                          />
                        </Box>

                        <Box
                          sx={{
                            width: 38,
                            height: 38,
                            borderRadius: 1.5,
                            display: 'grid',
                            placeItems: 'center',
                            color: toneColor,
                            border: '1px solid',
                            borderColor: alpha(toneColor, 0.4),
                            bgcolor: alpha(toneColor, 0.12),
                            flexShrink: 0,
                          }}
                        >
                          {card.icon}
                        </Box>
                      </Box>

                      <AdminWidgetChartFrame minHeight={58} sx={{ mt: 1.2 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={card.trend}>
                            <Line type="monotone" dataKey="value" stroke={toneColor} strokeWidth={2.5} dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                      </AdminWidgetChartFrame>
                    </CardContent>
                  </CardActionArea>
                </Card>
              );
            })}
          </Box>
        </AdminWidget>

        <AdminWidget id="activity-pulse" colSpan={{ xs: 12, xl: 8 }}>
          <Card data-admin-widget-card sx={{ border: '1px solid', borderColor: alpha(theme.palette.text.primary, 0.12), height: '100%' }}>
            <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
                <Box>
                  <Typography variant="h6" fontWeight={700}>
                    {isFr ? 'Pulse d’activité plateforme' : 'Platform Activity Pulse'}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {isFr ? 'Trafic utilisateur, appels API et nouveaux comptes sur la période sélectionnée.' : 'User activity, API traffic, and new user trend over the selected range.'}
                  </Typography>
                </Box>
                <Chip size="small" label={activeRangeLabel} />
              </Stack>

              <AdminWidgetChartFrame minHeight={140} sx={{ mt: 0.8 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={activitySeries} margin={{ top: 12, right: 8, left: -6, bottom: 0 }}>
                    <defs>
                      <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={theme.palette.primary.main} stopOpacity={0.34} />
                        <stop offset="100%" stopColor={theme.palette.primary.main} stopOpacity={0.03} />
                      </linearGradient>
                      <linearGradient id="apiFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={theme.palette.info.main} stopOpacity={0.28} />
                        <stop offset="100%" stopColor={theme.palette.info.main} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 4" vertical={false} stroke={alpha(theme.palette.text.primary, 0.13)} />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: theme.palette.text.secondary, fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: theme.palette.text.secondary, fontSize: 12 }} width={28} />
                    <RechartsTooltip
                      contentStyle={{
                        borderRadius: 10,
                        border: `1px solid ${alpha(theme.palette.text.primary, 0.12)}`,
                        backgroundColor: alpha(theme.palette.background.paper, 0.96),
                        color: theme.palette.text.primary,
                      }}
                      labelStyle={{ color: theme.palette.text.secondary }}
                    />
                    <Area type="monotone" dataKey="activity" stroke={theme.palette.primary.main} fill="url(#activityFill)" strokeWidth={2.4} />
                    <Area type="monotone" dataKey="api" stroke={theme.palette.info.main} fill="url(#apiFill)" strokeWidth={2.1} />
                    <Line type="monotone" dataKey="newUsers" stroke={theme.palette.warning.main} strokeDasharray="4 4" strokeWidth={1.8} dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </AdminWidgetChartFrame>
            </CardContent>
          </Card>
        </AdminWidget>

        <AdminWidget id="operational-readiness" colSpan={{ xs: 12, xl: 4 }}>
          <Card data-admin-widget-card sx={{ border: '1px solid', borderColor: alpha(theme.palette.text.primary, 0.12), height: '100%' }}>
            <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Typography variant="h6" fontWeight={700}>
                {isFr ? 'Readiness opérationnelle' : 'Operational Readiness'}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.2 }}>
                {isFr ? 'Indice de préparation par domaine clé.' : 'Preparation score by operational domain.'}
              </Typography>

              <AdminWidgetChartFrame minHeight={140} sx={{ mb: 1 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={workflowSeries} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeDasharray="3 4" stroke={alpha(theme.palette.text.primary, 0.1)} />
                    <XAxis dataKey="short" axisLine={false} tickLine={false} tick={{ fill: theme.palette.text.secondary, fontSize: 11 }} interval={0} />
                    <YAxis hide domain={[0, 100]} />
                    <RechartsTooltip
                      formatter={(value) => [`${value}%`, isFr ? 'Préparation' : 'Readiness']}
                      contentStyle={{
                        borderRadius: 10,
                        border: `1px solid ${alpha(theme.palette.text.primary, 0.12)}`,
                        backgroundColor: alpha(theme.palette.background.paper, 0.96),
                        color: theme.palette.text.primary,
                      }}
                    />
                    <Bar dataKey="score" fill={theme.palette.primary.main} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </AdminWidgetChartFrame>

              <Stack spacing={1.1} sx={{ flexShrink: 0 }}>
                {workflowSeries.map((item) => (
                  <Box key={item.key}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.45 }}>
                      <Typography variant="caption" color="text.secondary">{item.label}</Typography>
                      <Typography variant="caption" fontWeight={700}>{item.score}%</Typography>
                    </Box>
                    <LinearProgress
                      variant="determinate"
                      value={item.score}
                      sx={{
                        height: 7,
                        borderRadius: 99,
                        '& .MuiLinearProgress-bar': {
                          borderRadius: 99,
                          bgcolor: getReadinessColor(item.score),
                        },
                      }}
                    />
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </AdminWidget>

        <AdminWidget id="live-signals" colSpan={{ xs: 12, xl: 12 }}>
          <Card data-admin-widget-card sx={{ border: '1px solid', borderColor: alpha(theme.palette.text.primary, 0.12), height: '100%' }}>
            <CardContent>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.6 }}>
                <Typography variant="h6" fontWeight={700}>
                  {isFr ? 'Signaux live' : 'Live Signals'}
                </Typography>
                <Chip size="small" label={activeRangeLabel} />
              </Stack>
              <Stack spacing={1.2}>
                {liveSignals.map((signal) => (
                  <Box
                    key={signal.key}
                    sx={{
                      p: 1.1,
                      borderRadius: 1.6,
                      border: '1px solid',
                      borderColor: alpha(theme.palette.text.primary, 0.1),
                      bgcolor: alpha(theme.palette.background.default, 0.5),
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                      <Box sx={{ color: 'text.secondary', display: 'grid', placeItems: 'center' }}>
                        {signal.icon}
                      </Box>
                      <Typography variant="caption" color="text.secondary">{signal.label}</Typography>
                    </Box>
                    <Typography variant="subtitle2" fontWeight={700}>{signal.value}</Typography>
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </AdminWidget>

      </AdminWidgetGrid>
    </AdminLayout>
  );
}
