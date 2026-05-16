import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Box, Typography, Grid, Card, CardContent, CircularProgress, Paper,
} from '@mui/material';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Legend, PieChart, Pie, Cell,
} from 'recharts';
import AdminLayout from '../components/common/AdminLayout';
import AdminWidgetGrid, { AdminWidget } from '../components/admin/AdminWidgetGrid';
import AdminWidgetChartFrame from '../components/admin/AdminWidgetChartFrame';
import { adminApi } from '../utils/api';

const COLORS = ['#2563eb', '#7c3aed', '#3b82f6', '#f59e0b'];

export default function AdminMrrPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await adminApi.getMrrStats();
        setStats(response.data.data);
      } catch (err) {
        console.error('Failed to load MRR stats:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) {
    return (
      <AdminLayout>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
      </AdminLayout>
    );
  }

  const pieData = [
    { name: isFr ? 'Pro' : 'Pro', value: stats?.subscribers?.pro || 0 },
    { name: isFr ? 'Entreprise' : 'Enterprise', value: stats?.subscribers?.enterprise || 0 },
  ].filter((d) => d.value > 0);

  return (
    <AdminLayout>
      <Helmet><title>{t('admin.mrrStats')} - {t('common.appName')}</title></Helmet>
      <Typography variant="h4" fontWeight={700} gutterBottom>{t('admin.mrrStats')}</Typography>

      <AdminWidgetGrid pageKey="admin-revenue" gap={3}>
        <AdminWidget id="revenue-kpis" colSpan={{ xs: 12 }}>
          <Box data-admin-widget-card>
            <Grid container spacing={3} alignItems="stretch">
              <Grid item xs={12} sm={6} md={3}>
                <Card sx={{ height: '100%' }}>
                  <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">MRR</Typography>
                    <Typography variant="h4" fontWeight={700}>
                      €{(stats?.mrr || 0).toLocaleString()}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">{stats?.currency || 'EUR'}</Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Card sx={{ height: '100%' }}>
                  <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">ARR</Typography>
                    <Typography variant="h4" fontWeight={700}>
                      €{(stats?.arr || 0).toLocaleString()}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Card sx={{ height: '100%' }}>
                  <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">{isFr ? 'Abonnés payants' : 'Paid Subscribers'}</Typography>
                    <Typography variant="h4" fontWeight={700}>{stats?.subscribers?.total || 0}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {stats?.subscribers?.pro || 0} Pro · {stats?.subscribers?.enterprise || 0} {isFr ? 'Entreprise' : 'Enterprise'}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Card sx={{ height: '100%' }}>
                  <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">{isFr ? 'Taux de churn (30j)' : 'Churn Rate (30d)'}</Typography>
                    <Typography variant="h4" fontWeight={700} color={stats?.churn?.rate > 5 ? 'error.main' : 'success.main'}>
                      {stats?.churn?.rate || 0}%
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {stats?.churn?.count || 0} {isFr ? 'résiliations' : 'cancellations'}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          </Box>
        </AdminWidget>

        <AdminWidget id="monthly-revenue-chart" colSpan={{ xs: 12 }}>
          <Paper data-admin-widget-card sx={{ p: 3, borderRadius: 3, height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Typography variant="h6" fontWeight={600} gutterBottom>{isFr ? 'Revenus mensuels (12 mois)' : 'Monthly Revenue (12 months)'}</Typography>
            <AdminWidgetChartFrame minHeight={260}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.monthlyRevenue || []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip formatter={(value) => `€${value.toFixed(2)}`} />
                  <Legend />
                  <Bar dataKey="revenue" fill="#2563eb" name={isFr ? 'Revenus (€)' : 'Revenue (€)'} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </AdminWidgetChartFrame>
          </Paper>
        </AdminWidget>

        {pieData.length > 0 && (
          <AdminWidget id="subscriber-distribution" colSpan={{ xs: 12, md: 6 }}>
            <Paper data-admin-widget-card sx={{ p: 3, borderRadius: 3, height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Typography variant="h6" fontWeight={600} gutterBottom>{isFr ? 'Répartition des abonnés' : 'Subscriber Distribution'}</Typography>
              <AdminWidgetChartFrame minHeight={240}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value" label>
                      {pieData.map((entry, index) => (
                        <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </AdminWidgetChartFrame>
            </Paper>
          </AdminWidget>
        )}

        {pieData.length > 0 && (
          <AdminWidget id="transaction-volume" colSpan={{ xs: 12, md: 6 }}>
            <Paper data-admin-widget-card sx={{ p: 3, borderRadius: 3, height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Typography variant="h6" fontWeight={600} gutterBottom>{isFr ? 'Volume des transactions' : 'Transaction Volume'}</Typography>
              <AdminWidgetChartFrame minHeight={240}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={stats?.monthlyRevenue || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="transactions" stroke="#7c3aed" strokeWidth={2} name={isFr ? 'Transactions' : 'Transactions'} />
                  </LineChart>
                </ResponsiveContainer>
              </AdminWidgetChartFrame>
            </Paper>
          </AdminWidget>
        )}
      </AdminWidgetGrid>
    </AdminLayout>
  );
}
