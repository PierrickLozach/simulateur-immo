import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Box, Typography, Paper, TextField, Button, Grid,
  FormControl, InputLabel, Select, MenuItem, Rating, Chip,
  CircularProgress, Divider, Card, CardContent,
} from '@mui/material';
import { Send } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import MainLayout from '../components/Layout/MainLayout';
import { feedbackApi } from '../utils/api';

export default function FeedbackPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { enqueueSnackbar } = useSnackbar();
  const [form, setForm] = useState({ type: 'GENERAL', subject: '', message: '', rating: 0 });
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const response = await feedbackApi.list({ page: 1, limit: 10 });
        setHistory(response.data.data);
      } catch (err) {
        console.error('Failed to load feedback:', err);
      } finally {
        setHistoryLoading(false);
      }
    };
    fetchHistory();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const createResponse = await feedbackApi.create({
        type: form.type,
        subject: form.subject,
        message: form.message,
        rating: form.rating || undefined,
      });
      const queued = Boolean(createResponse?.data?.data?.queued);
      enqueueSnackbar(
        queued
          ? (isFr ? 'Commentaire enregistré hors ligne et mis en attente de synchronisation.' : 'Feedback saved offline and queued for sync.')
          : t('feedback.thankYou'),
        { variant: 'success' }
      );
      setForm({ type: 'GENERAL', subject: '', message: '', rating: 0 });
      if (!queued) {
        const response = await feedbackApi.list({ page: 1, limit: 10 });
        setHistory(response.data.data);
      }
    } catch (err) {
      enqueueSnackbar(err.response?.data?.error?.message || t('errors.generic'), { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const statusColor = { NEW: 'info', IN_PROGRESS: 'warning', RESOLVED: 'success', CLOSED: 'default' };
  const statusLabel = (value) => {
    if (!isFr) return value;
    const map = {
      NEW: 'NOUVEAU',
      IN_PROGRESS: 'EN COURS',
      RESOLVED: 'RÉSOLU',
      CLOSED: 'FERMÉ',
    };
    return map[value] || value;
  };

  const formatDate = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString(isFr ? 'fr-FR' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <MainLayout maxWidth="md">
      <Helmet><title>{t('feedback.title')} - {t('common.appName')}</title></Helmet>
      <Box sx={{ py: 0 }}>
        <Typography variant="h4" fontWeight={700} gutterBottom>{t('feedback.title')}</Typography>

        <Paper sx={{ p: { xs: 3, md: 4 }, borderRadius: 3, mb: 4 }}>
          <form onSubmit={handleSubmit}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>{t('feedback.type')}</InputLabel>
                  <Select
                    value={form.type}
                    label={t('feedback.type')}
                    onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
                  >
                    {['BUG', 'FEATURE_REQUEST', 'GENERAL', 'COMPLAINT'].map((type) => (
                      <MenuItem key={type} value={type}>{t(`feedback.types.${type}`)}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth label={t('feedback.subject')} value={form.subject}
                  onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))} required
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth label={t('feedback.message')} value={form.message}
                  onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                  required multiline rows={4}
                />
              </Grid>
              <Grid item xs={12}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  {t('feedback.rating')}
                </Typography>
                <Rating
                  value={form.rating}
                  onChange={(_, v) => setForm((p) => ({ ...p, rating: v }))}
                  size="large"
                />
              </Grid>
              <Grid item xs={12}>
                <Button
                  type="submit" variant="contained" size="large"
                  startIcon={loading ? <CircularProgress size={20} /> : <Send />}
                  disabled={loading}
                >
                  {t('feedback.submit')}
                </Button>
              </Grid>
            </Grid>
          </form>
        </Paper>

        <Divider sx={{ my: 3 }} />

        <Typography variant="h5" fontWeight={600} gutterBottom>{t('feedback.history')}</Typography>
        {historyLoading ? <CircularProgress /> : history.length === 0 ? (
          <Typography color="text.secondary">{isFr ? 'Aucun commentaire soumis pour le moment.' : 'No feedback submitted yet.'}</Typography>
        ) : (
          <Grid container spacing={2}>
            {history.map((item) => (
              <Grid item xs={12} key={item.id}>
                <Card variant="outlined">
                  <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Typography variant="subtitle1" fontWeight={600}>{item.subject}</Typography>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Chip label={t(`feedback.types.${item.type}`)} size="small" variant="outlined" />
                        <Chip label={statusLabel(item.status)} size="small" color={statusColor[item.status] || 'default'} />
                      </Box>
                    </Box>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{item.message}</Typography>
                    {item.rating && <Rating value={item.rating} readOnly size="small" />}
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                      {formatDate(item.createdAt)}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
      </Box>
    </MainLayout>
  );
}
