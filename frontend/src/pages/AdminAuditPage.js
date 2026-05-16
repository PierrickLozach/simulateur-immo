import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Box, Typography, Paper, TextField,
  Chip, FormControl, InputLabel, Select, MenuItem, CircularProgress,
  Button, Dialog, DialogTitle, DialogContent, DialogActions,
  alpha,
} from '@mui/material';
import {
  Visibility,
  TouchApp,
  Api,
  Login as LoginIcon,
  PersonAddAlt1,
  LockReset,
  Payments,
  WorkspacePremium,
  RateReview,
  Security,
  AdminPanelSettings,
  TipsAndUpdates,
  Article,
  FiberManualRecord,
} from '@mui/icons-material';
import AdminLayout from '../components/common/AdminLayout';
import AdminWidgetGrid, { AdminWidget } from '../components/admin/AdminWidgetGrid';
import AdvancedDataTable from '../components/common/AdvancedDataTable';
import { adminApi } from '../utils/api';

const JOURNEY_SESSION_GAP_MS = 30 * 60 * 1000;

const ACTION_ICON = {
  PAGE_VIEW: Visibility,
  UI_ACTION: TouchApp,
  API_ACCESS: Api,
  LOGIN: LoginIcon,
  REGISTER: PersonAddAlt1,
  PASSWORD_RESET: LockReset,
  CHECKOUT_INITIATED: Payments,
  SUBSCRIPTION_CREATED: WorkspacePremium,
  SUBSCRIPTION_CANCELED: WorkspacePremium,
  FEEDBACK_SUBMITTED: RateReview,
  GDPR_DATA_EXPORT: Security,
  GDPR_DELETION_REQUESTED: Security,
  ADMIN_UPDATE_USER: AdminPanelSettings,
  CREATE_FEATURE: TipsAndUpdates,
  UPDATE_FEATURE: TipsAndUpdates,
  CREATE_BLOG_POST: Article,
};

const ACTION_TONE = {
  PAGE_VIEW: 'primary',
  UI_ACTION: 'info',
  API_ACCESS: 'default',
  LOGIN: 'info',
  REGISTER: 'success',
  PASSWORD_RESET: 'warning',
  CHECKOUT_INITIATED: 'secondary',
  SUBSCRIPTION_CREATED: 'success',
  SUBSCRIPTION_CANCELED: 'warning',
  FEEDBACK_SUBMITTED: 'info',
  GDPR_DATA_EXPORT: 'warning',
  GDPR_DELETION_REQUESTED: 'error',
  ADMIN_UPDATE_USER: 'secondary',
  CREATE_FEATURE: 'primary',
  UPDATE_FEATURE: 'primary',
  CREATE_BLOG_POST: 'secondary',
};

function formatActionLabel(actionValue = '') {
  return String(actionValue || '').replace(/_/g, ' ');
}

export default function AdminAuditPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [total, setTotal] = useState(0);
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [userEmailFilter, setUserEmailFilter] = useState('');
  const [pathFilter, setPathFilter] = useState('');
  const [selectedLog, setSelectedLog] = useState(null);
  const [journeyOpen, setJourneyOpen] = useState(false);
  const [journeyUser, setJourneyUser] = useState(null);
  const [journeyLogs, setJourneyLogs] = useState([]);
  const [journeyLoading, setJourneyLoading] = useState(false);
  const [journeyError, setJourneyError] = useState('');

  useEffect(() => {
    const fetchLogs = async () => {
      setLoading(true);
      try {
        const params = { page: page + 1, limit: rowsPerPage };
        if (actionFilter) params.action = actionFilter;
        if (entityFilter) params.entity = entityFilter;
        if (userEmailFilter) params.userEmail = userEmailFilter;
        if (pathFilter) params.path = pathFilter;
        const response = await adminApi.getAuditLogs(params);
        setLogs(response.data.data);
        setTotal(response.data.pagination?.total || 0);
      } catch (err) {
        console.error('Failed to load audit logs:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchLogs();
  }, [page, rowsPerPage, actionFilter, entityFilter, userEmailFilter, pathFilter]);

  const actionColor = {
    LOGIN: 'info', REGISTER: 'success', PASSWORD_RESET: 'warning',
    GDPR_DELETION_REQUESTED: 'error', ADMIN_UPDATE_USER: 'secondary',
    PAGE_VIEW: 'primary', UI_ACTION: 'info', API_ACCESS: 'default',
  };

  const renderJson = (value) => {
    if (value === null || value === undefined) return 'null';
    try {
      return JSON.stringify(value, null, 2);
    } catch (_) {
      return String(value);
    }
  };
  const formatDateTime = (value) => new Date(value).toLocaleString(
    isFr ? 'fr-FR' : 'en-US',
    {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }
  );

  const resolveUserDisplay = (log) => {
    const firstName = log?.user?.firstName || '';
    const lastName = log?.user?.lastName || '';
    const fullName = `${firstName} ${lastName}`.trim();
    const email = log?.user?.email || '';
    return fullName || email || '—';
  };

  const extractPathFromLog = (log) => {
    const newValues = log?.newValues && typeof log.newValues === 'object' ? log.newValues : null;
    if (typeof newValues?.path === 'string' && newValues.path.startsWith('/')) {
      return newValues.path;
    }
    if (log?.action === 'API_ACCESS' && typeof log?.entityId === 'string') {
      const apiPath = log.entityId.replace(/^[A-Z]+\s+/, '');
      if (apiPath.startsWith('/')) return apiPath;
    }
    if (typeof log?.entityId === 'string' && log.entityId.startsWith('/')) {
      return log.entityId;
    }
    return '';
  };

  const describeJourneyEvent = (log) => {
    const path = extractPathFromLog(log);
    const newValues = log?.newValues && typeof log.newValues === 'object' ? log.newValues : null;
    const metadata = newValues?.metadata && typeof newValues.metadata === 'object'
      ? newValues.metadata
      : null;
    const metadataAction = metadata?.action ? String(metadata.action) : '';

    switch (log?.action) {
      case 'PAGE_VIEW':
        return isFr
          ? `Page visitée${path ? ` : ${path}` : ''}`
          : `Visited page${path ? `: ${path}` : ''}`;
      case 'UI_ACTION':
        return isFr
          ? `Action interface${metadataAction ? ` : ${metadataAction}` : ''}`
          : `UI action${metadataAction ? `: ${metadataAction}` : ''}`;
      case 'API_ACCESS': {
        const method = typeof newValues?.method === 'string'
          ? newValues.method
          : (typeof log?.entityId === 'string' ? log.entityId.split(' ')[0] : 'API');
        return `${method || 'API'} ${path || ''}`.trim();
      }
      case 'LOGIN':
        return isFr ? 'Connexion réussie' : 'Successful login';
      case 'REGISTER':
        return isFr ? 'Inscription créée' : 'Account registered';
      case 'PASSWORD_RESET':
        return isFr ? 'Réinitialisation du mot de passe' : 'Password reset';
      case 'CHECKOUT_INITIATED':
        return isFr ? 'Paiement initié' : 'Checkout initiated';
      case 'SUBSCRIPTION_CREATED':
        return isFr ? 'Abonnement activé' : 'Subscription created';
      case 'SUBSCRIPTION_CANCELED':
        return isFr ? 'Abonnement annulé' : 'Subscription canceled';
      default:
        return formatActionLabel(log?.action);
    }
  };

  const describeJourneySecondary = (log) => {
    const fragments = [];
    const path = extractPathFromLog(log);
    if (path) {
      fragments.push(path);
    } else if (log?.entity && log?.entityId) {
      fragments.push(`${log.entity} ${log.entityId}`.trim());
    } else if (log?.entity) {
      fragments.push(log.entity);
    }
    if (log?.ipAddress) {
      fragments.push(`IP ${log.ipAddress}`);
    }
    return fragments.join(' • ');
  };

  const journeyTimeline = useMemo(() => {
    let previousTimestamp = null;
    let sessionIndex = 0;

    return journeyLogs.map((log) => {
      const timestamp = new Date(log.createdAt).getTime();
      const startsNewSession = (
        !Number.isFinite(timestamp)
        || previousTimestamp === null
        || (timestamp - previousTimestamp) > JOURNEY_SESSION_GAP_MS
      );
      if (startsNewSession) {
        sessionIndex += 1;
      }
      previousTimestamp = Number.isFinite(timestamp) ? timestamp : previousTimestamp;

      return {
        ...log,
        _sessionIndex: sessionIndex,
        _startsNewSession: startsNewSession,
      };
    });
  }, [journeyLogs]);

  const journeySessionCount = useMemo(() => (
    journeyTimeline.length > 0 ? journeyTimeline[journeyTimeline.length - 1]._sessionIndex : 0
  ), [journeyTimeline]);

  const handleCloseJourney = () => {
    setJourneyOpen(false);
    setJourneyUser(null);
    setJourneyLogs([]);
    setJourneyError('');
  };

  const handleOpenJourney = async (log) => {
    const userId = log?.user?.id || log?.userId || '';
    const userEmail = log?.user?.email || '';

    if (!userId && !userEmail) {
      return;
    }

    setJourneyUser({
      id: userId || null,
      email: userEmail || null,
      displayName: resolveUserDisplay(log),
    });
    setJourneyOpen(true);
    setJourneyLoading(true);
    setJourneyError('');
    setJourneyLogs([]);

    try {
      const params = { page: 1, limit: 120 };
      if (userId) {
        params.userId = userId;
      } else {
        params.userEmail = userEmail;
      }

      const response = await adminApi.getAuditLogs(params);
      const payload = Array.isArray(response?.data?.data) ? response.data.data : [];
      const normalized = payload
        .slice()
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      setJourneyLogs(normalized);
    } catch (err) {
      console.error('Failed to load user journey:', err);
      setJourneyError(isFr
        ? 'Impossible de charger le parcours utilisateur.'
        : 'Failed to load user journey.');
    } finally {
      setJourneyLoading(false);
    }
  };

  const auditColumns = [
    {
      id: 'timestamp',
      accessorFn: (log) => log.createdAt || '',
      header: isFr ? 'Horodatage' : 'Timestamp',
      meta: { label: isFr ? 'Horodatage' : 'Timestamp' },
      cell: ({ row }) => <Typography variant="caption">{formatDateTime(row.original.createdAt)}</Typography>,
    },
    {
      id: 'user',
      accessorFn: (log) => `${resolveUserDisplay(log)} ${log?.user?.email || ''}`.trim(),
      header: isFr ? 'Utilisateur' : 'User',
      meta: { label: isFr ? 'Utilisateur' : 'User' },
      cell: ({ row }) => (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.6 }}>
          <Typography variant="caption">{resolveUserDisplay(row.original)}</Typography>
          <Button
            size="small"
            variant="text"
            onClick={() => handleOpenJourney(row.original)}
            disabled={!row.original?.userId && !row.original?.user?.email}
            sx={{ minWidth: 0, px: 0, textTransform: 'none' }}
          >
            {isFr ? 'Parcours' : 'Journey'}
          </Button>
        </Box>
      ),
    },
    {
      id: 'action',
      accessorFn: (log) => log.action || '',
      header: isFr ? 'Action' : 'Action',
      meta: { label: isFr ? 'Action' : 'Action' },
      cell: ({ row }) => <Chip label={row.original.action} size="small" color={actionColor[row.original.action] || 'default'} variant="outlined" />,
    },
    {
      id: 'entity',
      accessorFn: (log) => log.entity || '',
      header: isFr ? 'Entité' : 'Entity',
      meta: { label: isFr ? 'Entité' : 'Entity' },
      cell: ({ row }) => <Typography variant="caption">{row.original.entity}</Typography>,
    },
    {
      id: 'entityId',
      accessorFn: (log) => log.entityId || '',
      header: isFr ? 'ID entité' : 'Entity ID',
      meta: { label: isFr ? 'ID entité' : 'Entity ID' },
      cell: ({ row }) => (
        <Typography
          variant="caption"
          sx={{
            fontFamily: 'monospace',
            fontSize: '0.7rem',
            maxWidth: 260,
            display: 'block',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {row.original.entityId || '—'}
        </Typography>
      ),
    },
    {
      id: 'ipAddress',
      accessorFn: (log) => log.ipAddress || '',
      header: isFr ? 'Adresse IP' : 'IP Address',
      meta: { label: isFr ? 'Adresse IP' : 'IP Address' },
      cell: ({ row }) => <Typography variant="caption">{row.original.ipAddress || '—'}</Typography>,
    },
    {
      id: 'details',
      accessorFn: (log) => (log.newValues ? JSON.stringify(log.newValues) : ''),
      header: isFr ? 'Détails' : 'Details',
      meta: { label: isFr ? 'Détails' : 'Details' },
      enableSorting: false,
      cell: ({ row }) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {row.original.newValues && (
            <Typography variant="caption" sx={{ fontFamily: 'monospace', fontSize: '0.7rem', maxWidth: 160, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {JSON.stringify(row.original.newValues)}
            </Typography>
          )}
          <Button size="small" variant="outlined" onClick={() => setSelectedLog(row.original)}>
            {isFr ? 'Voir JSON' : 'View JSON'}
          </Button>
        </Box>
      ),
    },
  ];

  return (
    <AdminLayout>
      <Helmet><title>{t('admin.auditLogs')} - {t('common.appName')}</title></Helmet>
      <Typography variant="h4" fontWeight={700} gutterBottom>{t('admin.auditLogs')}</Typography>

      <AdminWidgetGrid pageKey="admin-audit" gap={3}>
        <AdminWidget id="audit-filters" colSpan={{ xs: 12 }}>
          <Box data-admin-widget-card sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField
              size="small"
              label={isFr ? 'E-mail utilisateur' : 'User Email'}
              value={userEmailFilter}
              onChange={(e) => { setUserEmailFilter(e.target.value); setPage(0); }}
              sx={{ flex: '1 1 260px', minWidth: { xs: '100%', sm: 220 } }}
            />
            <TextField
              size="small"
              label={isFr ? 'Chemin contient' : 'Path Contains'}
              value={pathFilter}
              onChange={(e) => { setPathFilter(e.target.value); setPage(0); }}
              sx={{ flex: '1 1 220px', minWidth: { xs: '100%', sm: 200 } }}
            />
            <FormControl size="small" sx={{ flex: '1 1 180px', minWidth: { xs: '100%', sm: 160 } }}>
              <InputLabel>{isFr ? 'Action' : 'Action'}</InputLabel>
              <Select value={actionFilter} label={isFr ? 'Action' : 'Action'} onChange={(e) => { setActionFilter(e.target.value); setPage(0); }}>
                <MenuItem value="">{isFr ? 'Tous' : 'All'}</MenuItem>
                {['LOGIN', 'REGISTER', 'UPDATE_PROFILE', 'PASSWORD_RESET', 'CHECKOUT_INITIATED',
                  'SUBSCRIPTION_CREATED', 'SUBSCRIPTION_CANCELED', 'FEEDBACK_SUBMITTED',
                  'GDPR_DATA_EXPORT', 'GDPR_DELETION_REQUESTED', 'ADMIN_UPDATE_USER',
                  'CREATE_FEATURE', 'UPDATE_FEATURE', 'CREATE_BLOG_POST',
                  'PAGE_VIEW', 'UI_ACTION', 'API_ACCESS'].map((a) => (
                  <MenuItem key={a} value={a}>{a.replace(/_/g, ' ')}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ flex: '1 1 170px', minWidth: { xs: '100%', sm: 140 } }}>
              <InputLabel>{isFr ? 'Entité' : 'Entity'}</InputLabel>
              <Select value={entityFilter} label={isFr ? 'Entité' : 'Entity'} onChange={(e) => { setEntityFilter(e.target.value); setPage(0); }}>
                <MenuItem value="">{isFr ? 'Tous' : 'All'}</MenuItem>
                {['user', 'subscription', 'blog_post', 'feature', 'feedback', 'gdpr_request', 'system_config', 'user_consent', 'page', 'ui_action', 'api_route'].map((e) => (
                  <MenuItem key={e} value={e}>{e.replace(/_/g, ' ')}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
        </AdminWidget>

        <AdminWidget id="audit-table" colSpan={{ xs: 12 }}>
          <AdvancedDataTable
            columns={auditColumns}
            data={logs}
            loading={loading}
            loadingMessage={isFr ? 'Chargement des journaux d’audit...' : 'Loading audit logs...'}
            emptyMessage={isFr ? 'Aucun journal d’audit trouvé.' : 'No audit logs found.'}
            page={page}
            rowsPerPage={rowsPerPage}
            totalCount={total}
            onPageChange={setPage}
            onRowsPerPageChange={(nextRowsPerPage) => {
              setRowsPerPage(nextRowsPerPage);
              setPage(0);
            }}
            rowsPerPageOptions={[20, 50, 100]}
            labelRowsPerPage={isFr ? 'Lignes par page :' : 'Rows per page:'}
            labelDisplayedRows={({ from, to, count }) => (
              isFr ? `${from}-${to} sur ${count !== -1 ? count : `plus de ${to}`}` : `${from}-${to} of ${count !== -1 ? count : `more than ${to}`}`
            )}
            csvFileName="admin-audit-logs.csv"
          />
        </AdminWidget>
      </AdminWidgetGrid>

      <Dialog open={Boolean(selectedLog)} onClose={() => setSelectedLog(null)} maxWidth="md" fullWidth>
        <DialogTitle>{isFr ? 'Détails du journal d’audit' : 'Audit Log Details'}</DialogTitle>
        <DialogContent dividers>
          {selectedLog && (
            <Box sx={{ display: 'grid', gap: 2 }}>
              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                  {isFr ? 'Métadonnées' : 'Metadata'}
                </Typography>
                <Box
                  component="pre"
                  sx={{
                    m: 0,
                    p: 1.5,
                    bgcolor: 'action.hover',
                    borderRadius: 2,
                    overflowX: 'auto',
                    fontFamily: 'monospace',
                    fontSize: '0.78rem',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {renderJson({
                    id: selectedLog.id,
                    action: selectedLog.action,
                    entity: selectedLog.entity,
                    entityId: selectedLog.entityId,
                    ipAddress: selectedLog.ipAddress,
                    userAgent: selectedLog.userAgent,
                    createdAt: selectedLog.createdAt,
                  })}
                </Box>
              </Box>

              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                  {isFr ? 'Nouvelles valeurs' : 'New Values'}
                </Typography>
                <Box
                  component="pre"
                  sx={{
                    m: 0,
                    p: 1.5,
                    bgcolor: 'action.hover',
                    borderRadius: 2,
                    overflowX: 'auto',
                    fontFamily: 'monospace',
                    fontSize: '0.78rem',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {renderJson(selectedLog.newValues)}
                </Box>
              </Box>

              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                  {isFr ? 'Anciennes valeurs' : 'Old Values'}
                </Typography>
                <Box
                  component="pre"
                  sx={{
                    m: 0,
                    p: 1.5,
                    bgcolor: 'action.hover',
                    borderRadius: 2,
                    overflowX: 'auto',
                    fontFamily: 'monospace',
                    fontSize: '0.78rem',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {renderJson(selectedLog.oldValues)}
                </Box>
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedLog(null)} variant="contained">
            {t('common.close')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={journeyOpen} onClose={handleCloseJourney} maxWidth="md" fullWidth>
        <DialogTitle>
          {isFr ? 'Parcours utilisateur' : 'User Journey'}
          {journeyUser?.displayName ? ` - ${journeyUser.displayName}` : ''}
        </DialogTitle>
        <DialogContent dividers>
          {journeyLoading ? (
            <Box sx={{ py: 4, display: 'flex', justifyContent: 'center' }}>
              <CircularProgress />
            </Box>
          ) : journeyError ? (
            <Typography color="error">{journeyError}</Typography>
          ) : journeyTimeline.length === 0 ? (
            <Typography color="text.secondary">
              {isFr ? 'Aucun événement trouvé pour cet utilisateur.' : 'No events found for this user.'}
            </Typography>
          ) : (
            <Box sx={{ display: 'grid', gap: 2 }}>
              <Paper variant="outlined" sx={{ borderRadius: 2, p: 1.5 }}>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Chip size="small" label={isFr ? `Événements : ${journeyTimeline.length}` : `Events: ${journeyTimeline.length}`} />
                  <Chip size="small" label={isFr ? `Sessions : ${journeySessionCount}` : `Sessions: ${journeySessionCount}`} />
                  <Chip size="small" label={isFr ? `Début : ${formatDateTime(journeyTimeline[0].createdAt)}` : `Start: ${formatDateTime(journeyTimeline[0].createdAt)}`} />
                  <Chip size="small" label={isFr ? `Fin : ${formatDateTime(journeyTimeline[journeyTimeline.length - 1].createdAt)}` : `End: ${formatDateTime(journeyTimeline[journeyTimeline.length - 1].createdAt)}`} />
                </Box>
              </Paper>

              <Box sx={{ display: 'grid', gap: 0.2 }}>
                {journeyTimeline.map((log, index) => {
                  const tone = ACTION_TONE[log.action] || 'primary';
                  const Icon = ACTION_ICON[log.action] || FiberManualRecord;
                  const isLast = index === journeyTimeline.length - 1;

                  return (
                    <Box key={`${log.id}-${index}`} sx={{ position: 'relative', pl: 5, pb: isLast ? 0 : 2 }}>
                      {!isLast && (
                        <Box
                          sx={{
                            position: 'absolute',
                            left: 18,
                            top: 30,
                            bottom: -2,
                            width: 2,
                            bgcolor: 'divider',
                          }}
                        />
                      )}

                      <Box
                        sx={(theme) => {
                          const mainColor = theme.palette[tone]?.main || theme.palette.primary.main;
                          return {
                            position: 'absolute',
                            left: 5,
                            top: 2,
                            width: 26,
                            height: 26,
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: mainColor,
                            border: '1px solid',
                            borderColor: alpha(mainColor, 0.45),
                            bgcolor: alpha(mainColor, 0.12),
                          };
                        }}
                      >
                        <Icon fontSize="small" />
                      </Box>

                      {log._startsNewSession && (
                        <Chip
                          size="small"
                          label={isFr ? `Session ${log._sessionIndex}` : `Session ${log._sessionIndex}`}
                          variant="outlined"
                          sx={{ mb: 0.9 }}
                        />
                      )}

                      <Paper variant="outlined" sx={{ borderRadius: 2, p: 1.2 }}>
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                          <Typography variant="body2" fontWeight={700}>
                            {describeJourneyEvent(log)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                            {formatDateTime(log.createdAt)}
                          </Typography>
                        </Box>

                        {!!describeJourneySecondary(log) && (
                          <Typography variant="caption" color="text.secondary" sx={{ mt: 0.45, display: 'block' }}>
                            {describeJourneySecondary(log)}
                          </Typography>
                        )}

                        <Box sx={{ mt: 0.9, display: 'flex', gap: 0.8, flexWrap: 'wrap' }}>
                          <Chip label={log.action} size="small" color={ACTION_TONE[log.action] || 'default'} variant="outlined" />
                          {!!extractPathFromLog(log) && (
                            <Chip
                              label={extractPathFromLog(log)}
                              size="small"
                              variant="outlined"
                              sx={{
                                fontFamily: 'monospace',
                                maxWidth: 320,
                                '& .MuiChip-label': {
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                },
                              }}
                            />
                          )}
                        </Box>
                      </Paper>
                    </Box>
                  );
                })}
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseJourney} variant="contained">
            {t('common.close')}
          </Button>
        </DialogActions>
      </Dialog>
    </AdminLayout>
  );
}
