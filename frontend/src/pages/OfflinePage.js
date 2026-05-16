import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import { useEffect, useState } from 'react';
import { Box, Typography, Button, Chip } from '@mui/material';
import { useSnackbar } from 'notistack';
import { WifiOff, Refresh, Sync } from '@mui/icons-material';
import { useOnlineStatus } from '../hooks';
import MainLayout from '../components/Layout/MainLayout';
import SurfacePanel from '../components/Layout/SurfacePanel';
import api from '../utils/api';
import {
  flushQueuedMutations,
  getPendingMutationCount,
  getPendingSyncConflictCount,
  subscribeToQueueUpdates,
  subscribeToSyncConflictUpdates,
} from '../utils/offlineSync';

export default function OfflinePage() {
  const { t, i18n } = useTranslation();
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

  return (
    <MainLayout maxWidth="sm" navbarVariant="landing" contentSx={{ display: 'flex', alignItems: 'center' }}>
      <Helmet><title>{`${t('admin.offlinePage')} - ${t('common.appName')}`}</title></Helmet>
      <SurfacePanel sx={{ p: { xs: 3.2, md: 5.2 }, textAlign: 'center', width: '100%' }}>
        <WifiOff sx={{ fontSize: 80, color: 'text.secondary', mb: 2 }} />
        <Typography variant="h4" fontWeight={700} gutterBottom>
          {isOnline ? (isFr ? 'Vous êtes à nouveau en ligne !' : 'You\'re Back Online!') : (isFr ? 'Vous êtes hors ligne' : 'You\'re Offline')}
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
          {isOnline
            ? (isFr ? 'Votre connexion internet a été rétablie. Vous pouvez continuer à utiliser l’application.' : 'Your internet connection has been restored. You can continue using the app.')
            : (isFr ? 'Vous pouvez continuer à utiliser les pages clés hors ligne. Les modifications prises en charge sont enregistrées localement et synchronisées automatiquement une fois la connexion rétablie.' : 'You can continue using key pages while offline. Your supported changes are saved locally and synced automatically once connectivity is restored.')
          }
        </Typography>
        <Chip
          label={isOnline ? (isFr ? 'En ligne' : 'Online') : (isFr ? 'Hors ligne' : 'Offline')}
          color={isOnline ? 'success' : 'error'}
          variant="outlined"
          sx={{ mb: 3 }}
        />
        <Chip
          label={isFr ? `${pendingChanges} modification${pendingChanges > 1 ? 's' : ''} en attente` : `${pendingChanges} pending change${pendingChanges > 1 ? 's' : ''}`}
          color={pendingChanges > 0 ? 'warning' : 'default'}
          variant="outlined"
          sx={{ mb: 3, ml: 1 }}
        />
        <Chip
          label={isFr ? `${pendingConflicts} conflit${pendingConflicts > 1 ? 's' : ''} de synchro` : `${pendingConflicts} sync conflict${pendingConflicts > 1 ? 's' : ''}`}
          color={pendingConflicts > 0 ? 'error' : 'default'}
          variant="outlined"
          sx={{ mb: 3, ml: 1 }}
        />
        <Box>
          <Button
            variant="contained"
            startIcon={<Refresh />}
            onClick={() => window.location.reload()}
            size="large"
            sx={{ mr: 1 }}
          >
            {isFr ? 'Rafraîchir la page' : 'Refresh Page'}
          </Button>
          {isOnline && pendingChanges > 0 && (
            <Button
              variant="outlined"
              startIcon={<Sync />}
              onClick={handleSyncNow}
              disabled={syncing}
              size="large"
            >
              {syncing ? (isFr ? 'Synchronisation...' : 'Syncing...') : (isFr ? 'Synchroniser les modifications en attente' : 'Sync Pending Changes')}
            </Button>
          )}
        </Box>
        {syncIssue && (
          <Typography variant="body2" color="warning.main" sx={{ mt: 1.5 }}>
            {syncIssue}
          </Typography>
        )}
        <Typography variant="body2" color="text.secondary" sx={{ mt: 4 }}>
          {isFr
            ? 'Le mode hors ligne prend en charge l’accès aux pages en cache et la mise en file d’attente des opérations d’écriture pour certaines actions utilisateur. Ces opérations sont rejouées automatiquement dès le retour en ligne.'
            : 'Offline mode now supports cached page access and queued write operations for selected user actions. Those operations are replayed automatically when the app comes back online.'}
        </Typography>
        {pendingConflicts > 0 && (
          <Typography variant="body2" color="error.main" sx={{ mt: 1.5 }}>
            {isFr
              ? 'Certaines modifications en attente sont en conflit avec des données serveur plus récentes. Ouvrez la page concernée, vérifiez les valeurs puis enregistrez à nouveau pour résoudre les conflits.'
              : 'Some queued changes conflicted with newer server data. Open the related page, review values, then save again to resolve conflicts.'}
          </Typography>
        )}
      </SurfacePanel>
    </MainLayout>
  );
}
