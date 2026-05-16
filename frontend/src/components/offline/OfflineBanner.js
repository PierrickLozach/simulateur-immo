import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Typography, Button, Paper, Chip, Box } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useSnackbar } from 'notistack';
import { WifiOff, Sync } from '@mui/icons-material';
import { useOnlineStatus } from '../../hooks';
import api from '../../utils/api';
import {
  flushQueuedMutations,
  getPendingMutationCount,
  getPendingSyncConflictCount,
  subscribeToQueueUpdates,
  subscribeToSyncConflictUpdates,
} from '../../utils/offlineSync';

/**
 * Offline status indicator banner.
 */
export function OfflineBanner() {
  const { i18n } = useTranslation();
  const { enqueueSnackbar } = useSnackbar();
  const isFr = i18n.language?.startsWith('fr');
  const isOnline = useOnlineStatus();
  const [pendingChanges, setPendingChanges] = useState(() => getPendingMutationCount());
  const [pendingConflicts, setPendingConflicts] = useState(() => getPendingSyncConflictCount());
  const [syncing, setSyncing] = useState(false);
  const [syncIssue, setSyncIssue] = useState('');

  useEffect(() => {
    const unsubscribe = subscribeToQueueUpdates((pending) => setPendingChanges(pending));
    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToSyncConflictUpdates((pending) => setPendingConflicts(pending));
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (pendingChanges === 0) {
      setSyncIssue('');
    }
  }, [pendingChanges]);

  const formatSyncIssue = (error) => {
    if (!error) return '';

    const pathSuffix = error.path ? (isFr ? ` sur ${error.path}` : ` on ${error.path}`) : '';
    if (error.reason === 'network_or_cors') {
      return isFr
        ? `Détail synchro : requête bloquée par le navigateur (CORS/réseau)${pathSuffix}.`
        : `Sync detail: request blocked by browser (CORS/network)${pathSuffix}.`;
    }

    if (error.status) {
      return isFr
        ? `Détail synchro : erreur HTTP ${error.status}${pathSuffix}.`
        : `Sync detail: HTTP ${error.status}${pathSuffix}.`;
    }

    if (error.code) {
      return isFr
        ? `Détail synchro : code ${error.code}${pathSuffix}.`
        : `Sync detail: code ${error.code}${pathSuffix}.`;
    }

    if (error.message) {
      return isFr
        ? `Détail synchro : ${error.message}.`
        : `Sync detail: ${error.message}.`;
    }

    return isFr
      ? 'Détail synchro : nouvelle tentative automatique en attente.'
      : 'Sync detail: waiting for automatic retry.';
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      const result = await flushQueuedMutations(api);
      setPendingChanges(getPendingMutationCount());
      setPendingConflicts(getPendingSyncConflictCount());
      setSyncIssue(result.remaining > 0 ? formatSyncIssue(result.lastError) : '');

      if (result.newConflicts > 0) {
        enqueueSnackbar(
          isFr
            ? 'Certaines modifications sont en conflit. Vérifiez puis enregistrez à nouveau.'
            : 'Some queued changes conflicted with newer data. Review and save again.',
          { variant: 'warning' }
        );
        return;
      }

      if (result.synced > 0 && result.remaining === 0) {
        enqueueSnackbar(
          isFr
            ? `Synchronisation terminée : ${result.synced} modification${result.synced > 1 ? 's' : ''} envoyée${result.synced > 1 ? 's' : ''}.`
            : `Sync complete: ${result.synced} change${result.synced > 1 ? 's' : ''} sent.`,
          { variant: 'success' }
        );
        return;
      }

      if (result.synced > 0 && result.remaining > 0) {
        enqueueSnackbar(
          isFr
            ? `${result.synced} modification${result.synced > 1 ? 's' : ''} synchronisée${result.synced > 1 ? 's' : ''}, ${result.remaining} encore en attente.`
            : `${result.synced} change${result.synced > 1 ? 's' : ''} synced, ${result.remaining} still pending.`,
          { variant: 'info' }
        );
        return;
      }

      if (result.remaining > 0) {
        enqueueSnackbar(
          isFr
            ? 'Aucune synchronisation effectuée. Les modifications restent en attente et seront réessayées automatiquement.'
            : 'No changes were synced yet. Pending changes remain queued and will retry automatically.',
          { variant: 'info' }
        );
        return;
      }

      enqueueSnackbar(
        isFr ? 'Aucune modification en attente.' : 'No pending changes left to sync.',
        { variant: 'default' }
      );
    } catch (_) {
      setSyncIssue(
        isFr
          ? 'Détail synchro : échec de la requête de synchronisation.'
          : 'Sync detail: sync request failed.'
      );
      enqueueSnackbar(
        isFr
          ? 'La synchronisation a échoué. Veuillez réessayer.'
          : 'Sync failed. Please try again.',
        { variant: 'error' }
      );
    } finally {
      setSyncing(false);
    }
  };

  if (isOnline && pendingChanges === 0) return null;

  return (
    <Paper
      elevation={0}
      sx={(theme) => {
        const isDark = theme.palette.mode === 'dark';
        const borderColor = isDark
          ? alpha(theme.palette.common.white, 0.22)
          : alpha(theme.palette.text.primary, 0.2);

        return {
          bgcolor: isOnline
            ? (isDark ? alpha(theme.palette.info.main, 0.28) : alpha(theme.palette.info.main, 0.14))
            : (isDark ? alpha(theme.palette.warning.main, 0.28) : alpha(theme.palette.warning.main, 0.2)),
          color: isDark ? theme.palette.common.white : theme.palette.text.primary,
          borderTop: `1px solid ${borderColor}`,
          backdropFilter: 'blur(8px)',
        py: 1,
        px: 2,
        textAlign: 'center',
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 1400,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1,
        flexWrap: 'wrap',
        };
      }}
      role="alert"
    >
      {isOnline ? <Sync fontSize="small" /> : <WifiOff fontSize="small" />}
      <Box sx={{ minWidth: 220, flex: '1 1 320px', textAlign: 'left' }}>
        <Typography variant="body2" fontWeight={600}>
          {isOnline
            ? (
              isFr
                ? `Reconnecté. ${pendingChanges} modification${pendingChanges > 1 ? 's' : ''} en attente de synchronisation.`
                : `Reconnected. ${pendingChanges} pending change${pendingChanges > 1 ? 's' : ''} queued for sync.`
            )
            : (
              isFr
                ? `Vous êtes hors ligne. ${pendingChanges} modification${pendingChanges > 1 ? 's sont' : ' est'} en attente et sera synchronisée automatiquement.`
                : `You are offline. ${pendingChanges} change${pendingChanges > 1 ? 's are' : ' is'} queued and will sync automatically.`
            )}
        </Typography>
        {syncIssue && (
          <Typography variant="caption" sx={{ display: 'block', opacity: 0.92, mt: 0.25 }}>
            {syncIssue}
          </Typography>
        )}
      </Box>
      {pendingChanges > 0 && (
        <Chip
          size="small"
          label={isFr ? `${pendingChanges} en attente` : `${pendingChanges} pending`}
          sx={(theme) => {
            const isDark = theme.palette.mode === 'dark';
            return {
              bgcolor: isDark
                ? alpha(theme.palette.common.white, 0.12)
                : alpha(theme.palette.text.primary, 0.08),
              color: 'inherit',
              borderColor: isDark
                ? alpha(theme.palette.common.white, 0.4)
                : alpha(theme.palette.text.primary, 0.28),
              '& .MuiChip-label': {
                fontWeight: 600,
              },
            };
          }}
          variant="outlined"
        />
      )}
      {pendingConflicts > 0 && (
        <Chip
          size="small"
          label={isFr ? `${pendingConflicts} conflit${pendingConflicts > 1 ? 's' : ''}` : `${pendingConflicts} conflict${pendingConflicts > 1 ? 's' : ''}`}
          sx={(theme) => {
            const isDark = theme.palette.mode === 'dark';
            return {
              bgcolor: isDark
                ? alpha(theme.palette.common.white, 0.12)
                : alpha(theme.palette.text.primary, 0.08),
              color: 'inherit',
              borderColor: isDark
                ? alpha(theme.palette.common.white, 0.4)
                : alpha(theme.palette.text.primary, 0.28),
              '& .MuiChip-label': {
                fontWeight: 600,
              },
            };
          }}
          variant="outlined"
        />
      )}
      {isOnline && pendingChanges > 0 && (
        <Button
          color="inherit"
          size="small"
          startIcon={<Sync fontSize="small" />}
          onClick={handleSyncNow}
          disabled={syncing}
          sx={(theme) => {
            const isDark = theme.palette.mode === 'dark';
            return {
              textTransform: 'none',
              color: 'inherit',
              border: '1px solid',
              borderColor: isDark
                ? alpha(theme.palette.common.white, 0.35)
                : alpha(theme.palette.text.primary, 0.28),
              bgcolor: isDark
                ? alpha(theme.palette.common.white, 0.06)
                : alpha(theme.palette.text.primary, 0.04),
              '&:hover': {
                bgcolor: isDark
                  ? alpha(theme.palette.common.white, 0.14)
                  : alpha(theme.palette.text.primary, 0.08),
              },
              '&.Mui-disabled': {
                color: alpha(theme.palette.text.primary, isDark ? 0.5 : 0.38),
              },
            };
          }}
        >
          {syncing ? (isFr ? 'Synchronisation...' : 'Syncing...') : (isFr ? 'Synchroniser' : 'Sync now')}
        </Button>
      )}
    </Paper>
  );
}
