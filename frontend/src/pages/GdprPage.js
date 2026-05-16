import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Box, Typography, Paper, Button, Grid, Switch,
  FormControlLabel, Alert, CircularProgress, Dialog,
  DialogTitle, DialogContent, DialogContentText, DialogActions, Chip,
} from '@mui/material';
import { Download, DeleteForever, Security } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import MainLayout from '../components/Layout/MainLayout';
import { gdprApi } from '../utils/api';
import { localizeGdprRequestStatus, localizeGdprRequestType } from '../utils/localizedLabels';

export default function GdprPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { enqueueSnackbar } = useSnackbar();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exportLoading, setExportLoading] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [consents, setConsents] = useState({ marketing: false, analytics: false });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await gdprApi.getRequests();
        setRequests(response.data.data?.requests || []);
        const consentState = response.data.data?.consents;
        if (consentState && typeof consentState === 'object') {
          const nextConsents = {
            marketing: Boolean(consentState.marketing),
            analytics: Boolean(consentState.analytics),
          };
          setConsents(nextConsents);
          try {
            localStorage.setItem('cookieConsent', JSON.stringify({
              essential: true,
              analytics: nextConsents.analytics,
              marketing: nextConsents.marketing,
              timestamp: new Date().toISOString(),
            }));
            window.dispatchEvent(new Event('cookie-consent-updated'));
          } catch (_) {
            // Ignore local preference sync errors.
          }
        }
      } catch (err) {
        console.error('Failed to load GDPR data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleExport = async () => {
    setExportLoading(true);
    try {
      const response = await gdprApi.exportData();
      const { downloadUrl } = response.data.data;
      if (downloadUrl) {
        window.open(downloadUrl, '_blank');
      }
      enqueueSnackbar(isFr ? 'Votre export de données est prêt au téléchargement.' : 'Your data export is ready for download.', { variant: 'success' });
      const req = await gdprApi.getRequests();
      setRequests(req.data.data?.requests || []);
    } catch (err) {
      enqueueSnackbar(err.response?.data?.error?.message || t('errors.generic'), { variant: 'error' });
    } finally {
      setExportLoading(false);
    }
  };

  const handleDelete = async () => {
    setDeleteLoading(true);
    try {
      await gdprApi.deleteData();
      enqueueSnackbar(isFr ? 'Demande de suppression envoyée. Vos données seront supprimées sous 30 jours.' : 'Deletion request submitted. Your data will be deleted within 30 days.', { variant: 'info' });
      setDeleteDialogOpen(false);
      const req = await gdprApi.getRequests();
      setRequests(req.data.data?.requests || []);
    } catch (err) {
      enqueueSnackbar(err.response?.data?.error?.message || t('errors.generic'), { variant: 'error' });
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleConsentChange = async (type, granted) => {
    setConsents((prev) => ({ ...prev, [type]: granted }));
    try {
      const consentType = type === 'marketing' ? 'MARKETING_EMAIL' : 'ANALYTICS';
      await gdprApi.manageConsent({ consents: [{ type: consentType, granted }] });
      if (type === 'analytics' || type === 'marketing') {
        try {
          const rawCookieConsent = localStorage.getItem('cookieConsent');
          const parsedCookieConsent = rawCookieConsent ? JSON.parse(rawCookieConsent) : {};
          localStorage.setItem('cookieConsent', JSON.stringify({
            essential: true,
            analytics: type === 'analytics' ? granted : Boolean(parsedCookieConsent.analytics),
            marketing: type === 'marketing' ? granted : Boolean(parsedCookieConsent.marketing),
            timestamp: new Date().toISOString(),
          }));
          window.dispatchEvent(new Event('cookie-consent-updated'));
        } catch (_) {
          // Ignore local preference sync errors.
        }
      }
      enqueueSnackbar(isFr ? 'Consentement mis à jour.' : 'Consent updated.', { variant: 'success' });
    } catch (err) {
      setConsents((prev) => ({ ...prev, [type]: !granted }));
      enqueueSnackbar(t('errors.generic'), { variant: 'error' });
    }
  };

  const statusColor = { PENDING: 'warning', PROCESSING: 'info', COMPLETED: 'success', FAILED: 'error' };
  const formatDateTime = (value) => new Date(value).toLocaleString(
    isFr ? 'fr-FR' : 'en-US',
    {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }
  );

  return (
    <MainLayout maxWidth="md">
      <Helmet><title>{t('gdpr.title')} - {t('common.appName')}</title></Helmet>
      <Box sx={{ py: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
          <Security color="primary" sx={{ fontSize: 40 }} />
          <Typography variant="h4" fontWeight={700}>{t('gdpr.title')}</Typography>
        </Box>

        {/* Data Export */}
        <Paper sx={{ p: 4, borderRadius: 3, mb: 3 }}>
          <Typography variant="h6" fontWeight={600} gutterBottom>{t('gdpr.exportData')}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('gdpr.exportDescription')}</Typography>
          <Button
            variant="outlined" startIcon={exportLoading ? <CircularProgress size={20} /> : <Download />}
            onClick={handleExport} disabled={exportLoading}
          >
            {t('gdpr.exportData')}
          </Button>
        </Paper>

        {/* Consent Management */}
        <Paper sx={{ p: 4, borderRadius: 3, mb: 3 }}>
          <Typography variant="h6" fontWeight={600} gutterBottom>{t('gdpr.consentManagement')}</Typography>
          <FormControlLabel
            control={<Switch checked={consents.marketing} onChange={(e) => handleConsentChange('marketing', e.target.checked)} />}
            label={t('gdpr.marketingConsent')}
          />
          <Typography variant="body2" color="text.secondary" sx={{ ml: 6, mb: 2 }}>
            {isFr ? 'Recevoir les mises à jour produit et les e-mails promotionnels.' : 'Receive product updates and promotional emails.'}
          </Typography>
          <FormControlLabel
            control={<Switch checked={consents.analytics} onChange={(e) => handleConsentChange('analytics', e.target.checked)} />}
            label={t('gdpr.analyticsConsent')}
          />
          <Typography variant="body2" color="text.secondary" sx={{ ml: 6 }}>
            {isFr ? 'Autoriser la collecte d’analyses d’usage pour améliorer le produit.' : 'Allow us to collect usage analytics to improve the product.'}
          </Typography>
        </Paper>

        {/* Delete Account */}
        <Paper sx={{ p: 4, borderRadius: 3, mb: 3, border: '1px solid', borderColor: 'error.main' }}>
          <Typography variant="h6" fontWeight={600} color="error" gutterBottom>{t('gdpr.deleteAccount')}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('gdpr.deleteDescription')}</Typography>
          <Alert severity="warning" sx={{ mb: 2 }}>{t('gdpr.deleteWarning')}</Alert>
          <Button
            variant="outlined" color="error" startIcon={<DeleteForever />}
            onClick={() => setDeleteDialogOpen(true)}
          >
            {t('gdpr.deleteAccount')}
          </Button>
        </Paper>

        {/* Request History */}
        <Typography variant="h6" fontWeight={600} gutterBottom>{isFr ? 'Historique des demandes' : 'Request History'}</Typography>
        {loading ? <CircularProgress /> : requests.length === 0 ? (
          <Typography color="text.secondary">{isFr ? 'Aucune demande RGPD pour le moment.' : 'No GDPR requests yet.'}</Typography>
        ) : (
          <Grid container spacing={2}>
            {requests.map((req) => (
              <Grid item xs={12} key={req.id}>
                <Paper variant="outlined" sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Box>
                    <Typography variant="subtitle2">{localizeGdprRequestType(req.type, isFr)}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatDateTime(req.createdAt)}
                    </Typography>
                  </Box>
                  <Chip label={localizeGdprRequestStatus(req.status, isFr)} size="small" color={statusColor[req.status] || 'default'} />
                </Paper>
              </Grid>
            ))}
          </Grid>
        )}

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
          <DialogTitle>{isFr ? 'Confirmer la suppression du compte' : 'Confirm Account Deletion'}</DialogTitle>
          <DialogContent>
            <DialogContentText>
              {isFr
                ? 'Êtes-vous sûr de vouloir supprimer définitivement votre compte et toutes les données associées ? Cette action est irréversible. Vos données seront supprimées sous 30 jours.'
                : 'Are you sure you want to permanently delete your account and all associated data? This action cannot be undone. Your data will be removed within 30 days.'}
            </DialogContentText>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeleteDialogOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={handleDelete} color="error" disabled={deleteLoading}>
              {deleteLoading ? <CircularProgress size={20} /> : (isFr ? 'Supprimer mon compte' : 'Delete My Account')}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </MainLayout>
  );
}
