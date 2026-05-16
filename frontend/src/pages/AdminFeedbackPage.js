import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Box, Typography, Chip, IconButton, Select, MenuItem,
  FormControl, InputLabel, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, Button, Rating,
} from '@mui/material';
import { Edit } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import AdminLayout from '../components/common/AdminLayout';
import AdminWidgetGrid, { AdminWidget } from '../components/admin/AdminWidgetGrid';
import AdvancedDataTable from '../components/common/AdvancedDataTable';
import { adminApi } from '../utils/api';
import { localizeFeedbackStatus } from '../utils/localizedLabels';

export default function AdminFeedbackPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { enqueueSnackbar } = useSnackbar();
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedFeedback, setSelectedFeedback] = useState(null);
  const [updateForm, setUpdateForm] = useState({ status: '', adminNote: '' });

  const fetchFeedback = async () => {
    setLoading(true);
    try {
      const params = { page: page + 1, limit: rowsPerPage };
      if (statusFilter) params.status = statusFilter;
      if (typeFilter) params.type = typeFilter;
      const response = await adminApi.listFeedback(params);
      setFeedbacks(response.data.data);
      setTotal(response.data.pagination?.total || 0);
    } catch (err) {
      console.error('Failed to load feedback:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchFeedback(); }, [page, rowsPerPage, statusFilter, typeFilter]);

  const handleEdit = (fb) => {
    setSelectedFeedback(fb);
    setUpdateForm({ status: fb.status, adminNote: fb.adminNote || '' });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    try {
      await adminApi.updateFeedback(selectedFeedback.id, updateForm);
      enqueueSnackbar(isFr ? 'Commentaire mis à jour.' : 'Feedback updated.', { variant: 'success' });
      setDialogOpen(false);
      fetchFeedback();
    } catch (err) {
      enqueueSnackbar(t('errors.generic'), { variant: 'error' });
    }
  };

  const statusColor = { NEW: 'info', IN_PROGRESS: 'warning', RESOLVED: 'success', CLOSED: 'default' };
  const typeColor = { BUG: 'error', FEATURE_REQUEST: 'primary', GENERAL: 'default', COMPLAINT: 'warning' };
  const formatDate = (value) => new Date(value).toLocaleDateString(
    isFr ? 'fr-FR' : 'en-US',
    { year: 'numeric', month: 'short', day: 'numeric' }
  );

  const feedbackColumns = [
    {
      id: 'user',
      accessorFn: (feedback) => feedback.user?.email || '',
      header: isFr ? 'Utilisateur' : 'User',
      meta: { label: isFr ? 'Utilisateur' : 'User' },
      cell: ({ row }) => <Typography variant="caption">{row.original.user?.email || '—'}</Typography>,
    },
    {
      id: 'type',
      accessorFn: (feedback) => feedback.type || '',
      header: isFr ? 'Type' : 'Type',
      meta: { label: isFr ? 'Type' : 'Type' },
      cell: ({ row }) => <Chip label={t(`feedback.types.${row.original.type}`)} size="small" color={typeColor[row.original.type] || 'default'} variant="outlined" />,
    },
    {
      id: 'subject',
      accessorFn: (feedback) => `${feedback.subject || ''} ${feedback.message || ''}`.trim(),
      header: isFr ? 'Sujet' : 'Subject',
      meta: { label: isFr ? 'Sujet' : 'Subject' },
      cell: ({ row }) => (
        <Box sx={{ maxWidth: 320 }}>
          <Typography variant="body2" fontWeight={500}>{row.original.subject}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {row.original.message}
          </Typography>
        </Box>
      ),
    },
    {
      id: 'rating',
      accessorFn: (feedback) => feedback.rating || 0,
      header: isFr ? 'Note' : 'Rating',
      meta: { label: isFr ? 'Note' : 'Rating' },
      cell: ({ row }) => row.original.rating ? <Rating value={row.original.rating} readOnly size="small" /> : '—',
    },
    {
      id: 'status',
      accessorFn: (feedback) => feedback.status || '',
      header: isFr ? 'Statut' : 'Status',
      meta: { label: isFr ? 'Statut' : 'Status' },
      cell: ({ row }) => <Chip label={localizeFeedbackStatus(row.original.status, isFr)} size="small" color={statusColor[row.original.status] || 'default'} />,
    },
    {
      id: 'date',
      accessorFn: (feedback) => feedback.createdAt || '',
      header: isFr ? 'Date' : 'Date',
      meta: { label: isFr ? 'Date' : 'Date' },
      cell: ({ row }) => <Typography variant="caption">{formatDate(row.original.createdAt)}</Typography>,
    },
    {
      id: 'actions',
      header: isFr ? 'Actions' : 'Actions',
      meta: { label: isFr ? 'Actions' : 'Actions' },
      enableSorting: false,
      enableColumnFilter: false,
      cell: ({ row }) => (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <IconButton size="small" onClick={() => handleEdit(row.original)}><Edit fontSize="small" /></IconButton>
        </Box>
      ),
    },
  ];

  return (
    <AdminLayout>
      <Helmet><title>{t('admin.feedback')} - {t('common.appName')}</title></Helmet>
      <Typography variant="h4" fontWeight={700} gutterBottom>{t('admin.feedback')}</Typography>

      <AdminWidgetGrid pageKey="admin-feedback" gap={3}>
        <AdminWidget id="feedback-filters" colSpan={{ xs: 12 }}>
          <Box data-admin-widget-card sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <FormControl size="small" sx={{ minWidth: 120 }}>
              <InputLabel>{isFr ? 'Statut' : 'Status'}</InputLabel>
              <Select value={statusFilter} label={isFr ? 'Statut' : 'Status'} onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}>
                <MenuItem value="">{isFr ? 'Tous' : 'All'}</MenuItem>
                {['NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((s) => <MenuItem key={s} value={s}>{localizeFeedbackStatus(s, isFr)}</MenuItem>)}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel>{isFr ? 'Type' : 'Type'}</InputLabel>
              <Select value={typeFilter} label={isFr ? 'Type' : 'Type'} onChange={(e) => { setTypeFilter(e.target.value); setPage(0); }}>
                <MenuItem value="">{isFr ? 'Tous' : 'All'}</MenuItem>
                {['BUG', 'FEATURE_REQUEST', 'GENERAL', 'COMPLAINT'].map((tp) => <MenuItem key={tp} value={tp}>{t(`feedback.types.${tp}`)}</MenuItem>)}
              </Select>
            </FormControl>
          </Box>
        </AdminWidget>

        <AdminWidget id="feedback-table" colSpan={{ xs: 12 }}>
          <AdvancedDataTable
            columns={feedbackColumns}
            data={feedbacks}
            loading={loading}
            loadingMessage={isFr ? 'Chargement des commentaires...' : 'Loading feedback...'}
            emptyMessage={isFr ? 'Aucun commentaire trouvé.' : 'No feedback found.'}
            page={page}
            rowsPerPage={rowsPerPage}
            totalCount={total}
            onPageChange={setPage}
            onRowsPerPageChange={(nextRowsPerPage) => {
              setRowsPerPage(nextRowsPerPage);
              setPage(0);
            }}
            rowsPerPageOptions={[10, 20, 50, 100]}
            labelRowsPerPage={isFr ? 'Lignes par page :' : 'Rows per page:'}
            labelDisplayedRows={({ from, to, count }) => (
              isFr ? `${from}-${to} sur ${count !== -1 ? count : `plus de ${to}`}` : `${from}-${to} of ${count !== -1 ? count : `more than ${to}`}`
            )}
            csvFileName="admin-feedback.csv"
          />
        </AdminWidget>
      </AdminWidgetGrid>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{isFr ? 'Mettre à jour le commentaire' : 'Update Feedback'}</DialogTitle>
        <DialogContent>
          {selectedFeedback && (
            <Box sx={{ mt: 1 }}>
              <Typography variant="subtitle2" gutterBottom>{isFr ? 'De :' : 'From:'} {selectedFeedback.user?.email}</Typography>
              <Typography variant="body2" gutterBottom><strong>{isFr ? 'Sujet :' : 'Subject:'}</strong> {selectedFeedback.subject}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{selectedFeedback.message}</Typography>
              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel>{isFr ? 'Statut' : 'Status'}</InputLabel>
                <Select value={updateForm.status} label={isFr ? 'Statut' : 'Status'} onChange={(e) => setUpdateForm((p) => ({ ...p, status: e.target.value }))}>
                  {['NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((s) => <MenuItem key={s} value={s}>{localizeFeedbackStatus(s, isFr)}</MenuItem>)}
                </Select>
              </FormControl>
              <TextField
                fullWidth label={isFr ? 'Note administrateur' : 'Admin Note'} value={updateForm.adminNote}
                onChange={(e) => setUpdateForm((p) => ({ ...p, adminNote: e.target.value }))}
                multiline rows={3}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>{t('common.cancel')}</Button>
          <Button variant="contained" onClick={handleSave}>{t('common.save')}</Button>
        </DialogActions>
      </Dialog>
    </AdminLayout>
  );
}
