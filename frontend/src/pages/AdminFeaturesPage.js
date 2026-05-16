import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Box, Typography, Paper, Button, Switch, Slider, Chip, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, FormControl, InputLabel, Select,
  MenuItem, Grid, CircularProgress, Alert,
} from '@mui/material';
import { Add, Save } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import AdminLayout from '../components/common/AdminLayout';
import AdminWidgetGrid, { AdminWidget } from '../components/admin/AdminWidgetGrid';
import AdvancedDataTable from '../components/common/AdvancedDataTable';
import { adminApi } from '../utils/api';
import { localizeFeatureCopy, localizeTier } from '../utils/localizedLabels';

function parseValue(value, fallback = {}) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch (_) {
      return fallback;
    }
  }
  return value;
}

export default function AdminFeaturesPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { enqueueSnackbar } = useSnackbar();
  const [features, setFeatures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingDefaults, setSavingDefaults] = useState(false);
  const [defaultTrialDays, setDefaultTrialDays] = useState(14);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editFeature, setEditFeature] = useState(null);
  const [form, setForm] = useState({
    key: '', name: '', description: '', enabled: false,
    rolloutPercentage: 0, trialDurationDays: 14, requiredTier: 'FREE',
  });

  const fetchFeatures = async () => {
    try {
      const [featuresResponse, configResponse] = await Promise.all([
        adminApi.listFeatures(),
        adminApi.getConfig({ category: 'features' }),
      ]);

      setFeatures(featuresResponse.data.data);
      const configs = configResponse.data?.data || [];
      const defaultTrialConfig = configs.find((config) => config.key === 'default_trial_duration_days');
      const parsedDefaultTrial = parseValue(defaultTrialConfig?.value, { days: 14 });
      setDefaultTrialDays(Number(parsedDefaultTrial.days) || 14);
    } catch (err) {
      console.error('Failed to load features:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchFeatures(); }, []);

  const handleOpen = (feature = null) => {
    if (feature) {
      setEditFeature(feature);
      setForm({
        key: feature.key, name: feature.name, description: feature.description || '',
        enabled: Boolean(feature.enabled),
        rolloutPercentage: feature.rolloutPercentage || 0,
        trialDurationDays: feature.trialDurationDays || 14,
        requiredTier: feature.requiredTier || 'FREE',
      });
    } else {
      setEditFeature(null);
      setForm({
        key: '', name: '', description: '', enabled: false,
        rolloutPercentage: 0, trialDurationDays: 14, requiredTier: 'FREE',
      });
    }
    setDialogOpen(true);
  };

  const handleSave = async () => {
    try {
      if (editFeature) {
        await adminApi.manageFeatures(form, editFeature.id);
      } else {
        await adminApi.manageFeatures(form);
      }
      enqueueSnackbar(isFr ? 'Fonctionnalité enregistrée avec succès.' : 'Feature saved successfully.', { variant: 'success' });
      setDialogOpen(false);
      fetchFeatures();
    } catch (err) {
      enqueueSnackbar(err.response?.data?.error?.message || t('errors.generic'), { variant: 'error' });
    }
  };

  const handleToggle = async (feature) => {
    try {
      await adminApi.manageFeatures({ enabled: !feature.enabled }, feature.id);
      enqueueSnackbar(isFr ? `Fonctionnalité ${!feature.enabled ? 'activée' : 'désactivée'}.` : `Feature ${!feature.enabled ? 'enabled' : 'disabled'}.`, { variant: 'success' });
      fetchFeatures();
    } catch (err) {
      enqueueSnackbar(t('errors.generic'), { variant: 'error' });
    }
  };

  const tierColor = { FREE: 'success', PRO: 'primary', ENTERPRISE: 'secondary' };

  const saveDefaultTrialDuration = async () => {
    const days = Number(defaultTrialDays);
    if (!Number.isFinite(days) || days < 0) {
      enqueueSnackbar(isFr ? 'La durée d’essai par défaut doit être 0 ou un nombre positif.' : 'Default trial duration must be 0 or a positive number.', { variant: 'error' });
      return;
    }

    setSavingDefaults(true);
    try {
      await adminApi.updateConfig({
        key: 'default_trial_duration_days',
        category: 'features',
        value: { days },
      });
      enqueueSnackbar(isFr ? 'Durée d’essai par défaut enregistrée.' : 'Default trial duration saved.', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err.response?.data?.error?.message || t('errors.generic'), { variant: 'error' });
    } finally {
      setSavingDefaults(false);
    }
  };

  const featureColumns = [
    {
      id: 'feature',
      accessorFn: (feature) => {
        const copy = localizeFeatureCopy(feature, isFr);
        return `${copy.name || ''} ${copy.description || ''}`.trim();
      },
      header: isFr ? 'Fonctionnalité' : 'Feature',
      meta: { label: isFr ? 'Fonctionnalité' : 'Feature' },
      cell: ({ row }) => {
        const localizedFeature = localizeFeatureCopy(row.original, isFr);
        return (
          <Box sx={{ maxWidth: 340 }}>
            <Typography variant="body2" fontWeight={600}>{localizedFeature.name}</Typography>
            <Typography variant="caption" color="text.secondary">{localizedFeature.description}</Typography>
          </Box>
        );
      },
    },
    {
      id: 'key',
      accessorFn: (feature) => feature.key || '',
      header: isFr ? 'Clé' : 'Key',
      meta: { label: isFr ? 'Clé' : 'Key' },
      cell: ({ row }) => <Chip label={row.original.key} size="small" variant="outlined" sx={{ fontFamily: 'monospace' }} />,
    },
    {
      id: 'tier',
      accessorFn: (feature) => feature.requiredTier || 'FREE',
      header: isFr ? 'Offre requise' : 'Required Tier',
      meta: { label: isFr ? 'Offre requise' : 'Required Tier' },
      cell: ({ row }) => <Chip label={localizeTier(row.original.requiredTier, isFr)} size="small" color={tierColor[row.original.requiredTier] || 'default'} />,
    },
    {
      id: 'trialDays',
      accessorFn: (feature) => feature.trialDurationDays || 0,
      header: isFr ? 'Jours d’essai' : 'Trial Days',
      meta: { label: isFr ? 'Jours d’essai' : 'Trial Days' },
      cell: ({ row }) => `${row.original.trialDurationDays}${isFr ? 'j' : 'd'}`,
    },
    {
      id: 'rollout',
      accessorFn: (feature) => feature.rolloutPercentage || 0,
      header: isFr ? 'Déploiement %' : 'Rollout %',
      meta: { label: isFr ? 'Déploiement %' : 'Rollout %' },
      cell: ({ row }) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ width: 70, height: 6, bgcolor: 'action.hover', borderRadius: 3, overflow: 'hidden' }}>
            <Box sx={{ width: `${row.original.rolloutPercentage || 0}%`, height: '100%', bgcolor: 'primary.main', borderRadius: 3 }} />
          </Box>
          <Typography variant="caption">{row.original.rolloutPercentage || 0}%</Typography>
        </Box>
      ),
    },
    {
      id: 'enabled',
      accessorFn: (feature) => (feature.enabled ? 1 : 0),
      header: isFr ? 'Activée' : 'Enabled',
      meta: { label: isFr ? 'Activée' : 'Enabled' },
      cell: ({ row }) => (
        <Switch checked={Boolean(row.original.enabled)} onChange={() => handleToggle(row.original)} size="small" />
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
          <Button size="small" onClick={() => handleOpen(row.original)}>{isFr ? 'Modifier' : 'Edit'}</Button>
        </Box>
      ),
    },
  ];

  return (
    <AdminLayout>
      <Helmet><title>{t('admin.features')} - {t('common.appName')}</title></Helmet>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" fontWeight={700}>{t('admin.features')}</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={() => handleOpen()}>
          {isFr ? 'Ajouter une fonctionnalité' : 'Add Feature'}
        </Button>
      </Box>

      <AdminWidgetGrid pageKey="admin-features" gap={3}>
        <AdminWidget id="feature-defaults" colSpan={{ xs: 12 }}>
          <Paper data-admin-widget-card sx={{ borderRadius: 3, p: 3 }} variant="outlined">
            <Typography variant="h6" fontWeight={700} gutterBottom>
              {isFr ? 'Valeurs par défaut des fonctionnalités' : 'Feature Defaults'}
            </Typography>
            <Alert severity="info" sx={{ mb: 2 }}>
              {isFr ? 'Définissez les valeurs par défaut utilisées lors de la création de fonctionnalités avec essai.' : 'Set defaults used when creating new trial-enabled features.'}
            </Alert>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} sm={6} md={4}>
                <TextField
                  fullWidth
                  type="number"
                  label={isFr ? 'Durée d’essai par défaut (jours)' : 'Default Trial Duration (days)'}
                  value={defaultTrialDays}
                  onChange={(e) => setDefaultTrialDays(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm="auto">
                <Button
                  variant="contained"
                  startIcon={savingDefaults ? <CircularProgress size={16} /> : <Save />}
                  disabled={savingDefaults}
                  onClick={saveDefaultTrialDuration}
                >
                  {isFr ? 'Enregistrer les valeurs' : 'Save Defaults'}
                </Button>
              </Grid>
            </Grid>
          </Paper>
        </AdminWidget>

        <AdminWidget id="features-table" colSpan={{ xs: 12 }}>
          <AdvancedDataTable
            columns={featureColumns}
            data={features}
            loading={loading}
            loadingMessage={isFr ? 'Chargement des fonctionnalités...' : 'Loading features...'}
            emptyMessage={isFr ? 'Aucune fonctionnalité trouvée.' : 'No features found.'}
            csvFileName="admin-features.csv"
          />
        </AdminWidget>
      </AdminWidgetGrid>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editFeature ? (isFr ? 'Modifier la fonctionnalité' : 'Edit Feature') : (isFr ? 'Créer une fonctionnalité' : 'Create Feature')}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label={isFr ? 'Clé' : 'Key'} value={form.key} onChange={(e) => setForm((p) => ({ ...p, key: e.target.value }))} disabled={!!editFeature} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label={isFr ? 'Nom' : 'Name'} value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth label={isFr ? 'Description' : 'Description'} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} multiline rows={2} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>{isFr ? 'Offre requise' : 'Required Tier'}</InputLabel>
                <Select value={form.requiredTier} label={isFr ? 'Offre requise' : 'Required Tier'} onChange={(e) => setForm((p) => ({ ...p, requiredTier: e.target.value }))}>
                  <MenuItem value="FREE">{isFr ? 'Gratuit' : 'Free'}</MenuItem>
                  <MenuItem value="PRO">Pro</MenuItem>
                  <MenuItem value="ENTERPRISE">{isFr ? 'Entreprise' : 'Enterprise'}</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label={isFr ? 'Durée d’essai (jours)' : 'Trial Duration (days)'} type="number" value={form.trialDurationDays} onChange={(e) => setForm((p) => ({ ...p, trialDurationDays: parseInt(e.target.value, 10) || 0 }))} />
            </Grid>
            <Grid item xs={12}>
              <Typography gutterBottom>{isFr ? 'Pourcentage de déploiement' : 'Rollout Percentage'}: {form.rolloutPercentage}%</Typography>
              <Slider value={form.rolloutPercentage} onChange={(_, v) => setForm((p) => ({ ...p, rolloutPercentage: v }))} min={0} max={100} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>{t('common.cancel')}</Button>
          <Button variant="contained" onClick={handleSave}>{t('common.save')}</Button>
        </DialogActions>
      </Dialog>
    </AdminLayout>
  );
}
