import { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Box, Typography, TextField, InputAdornment,
  Chip, IconButton, Menu, MenuItem, Select, FormControl, InputLabel,
  Avatar, Dialog, DialogTitle, DialogContent, DialogActions,
  Button,
} from '@mui/material';
import { Search, MoreVert } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import AdminLayout from '../components/common/AdminLayout';
import AdminWidgetGrid, { AdminWidget } from '../components/admin/AdminWidgetGrid';
import AdvancedDataTable from '../components/common/AdvancedDataTable';
import { useAuth } from '../contexts/AuthContext';
import { adminApi } from '../utils/api';
import { localizeTier, localizeUserRole, localizeUserStatus } from '../utils/localizedLabels';

const ROLE_COLOR = { USER: 'default', ADMIN: 'primary', SUPER_ADMIN: 'secondary' };
const STATUS_COLOR = {
  ACTIVE: 'success',
  SUSPENDED: 'error',
  PENDING_DELETION: 'warning',
  DELETED: 'default',
};

export default function AdminUsersPage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { enqueueSnackbar } = useSnackbar();
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [anchorEl, setAnchorEl] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [resetPasswordDialogOpen, setResetPasswordDialogOpen] = useState(false);
  const [resetPasswordLoading, setResetPasswordLoading] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [resetPasswordForm, setResetPasswordForm] = useState({
    newPassword: '',
    confirmPassword: '',
  });

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page: page + 1, limit: rowsPerPage };
      if (search) params.search = search;
      if (roleFilter) params.role = roleFilter;
      if (statusFilter) params.status = statusFilter;
      const response = await adminApi.listUsers(params);
      setUsers(response.data.data);
      setTotal(response.data.pagination?.total || 0);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage, search, roleFilter, statusFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const handleMenuOpen = useCallback((event, user) => {
    setAnchorEl(event.currentTarget);
    setSelectedUser(user);
  }, []);

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleUpdateUser = async (field, value) => {
    if (!selectedUser) return;

    try {
      await adminApi.updateUser(selectedUser.id, { [field]: value });
      enqueueSnackbar(isFr ? 'Utilisateur mis à jour avec succès.' : 'User updated successfully.', { variant: 'success' });
      await fetchUsers();
    } catch (err) {
      enqueueSnackbar(err.response?.data?.error?.message || t('errors.generic'), { variant: 'error' });
    }
    setAnchorEl(null);
    setSelectedUser(null);
  };

  const openResetPasswordDialog = () => {
    if (!selectedUser) return;
    setAnchorEl(null);
    setResetPasswordForm({ newPassword: '', confirmPassword: '' });
    setResetPasswordDialogOpen(true);
  };

  const openDeleteUserDialog = () => {
    if (!selectedUser) return;
    setAnchorEl(null);
    setDeleteDialogOpen(true);
  };

  const closeResetPasswordDialog = () => {
    setResetPasswordDialogOpen(false);
    setResetPasswordLoading(false);
    setResetPasswordForm({ newPassword: '', confirmPassword: '' });
    setSelectedUser(null);
  };

  const closeDeleteUserDialog = () => {
    setDeleteDialogOpen(false);
    setDeleteLoading(false);
    setSelectedUser(null);
  };

  const handleResetPasswordSubmit = async () => {
    if (!selectedUser) return;

    if (resetPasswordForm.newPassword !== resetPasswordForm.confirmPassword) {
      enqueueSnackbar(isFr ? 'Les mots de passe ne correspondent pas.' : 'Passwords do not match.', { variant: 'error' });
      return;
    }

    setResetPasswordLoading(true);
    try {
      await adminApi.resetUserPassword(selectedUser.id, resetPasswordForm);
      enqueueSnackbar(isFr ? 'Mot de passe réinitialisé avec succès.' : 'Password reset successfully.', { variant: 'success' });
      closeResetPasswordDialog();
    } catch (err) {
      enqueueSnackbar(err.response?.data?.error?.message || t('errors.generic'), { variant: 'error' });
      setResetPasswordLoading(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!selectedUser) return;

    setDeleteLoading(true);
    try {
      await adminApi.deleteUser(selectedUser.id, {
        reason: 'Admin requested deletion from users panel',
      });
      enqueueSnackbar(
        isFr
          ? 'Utilisateur supprimé et données pseudonymisées.'
          : 'User deleted and data pseudonymized.',
        { variant: 'success' }
      );
      await fetchUsers();
      closeDeleteUserDialog();
    } catch (err) {
      enqueueSnackbar(err.response?.data?.error?.message || t('errors.generic'), { variant: 'error' });
      setDeleteLoading(false);
    }
  };

  const isCurrentUserSelected = Boolean(selectedUser?.id && currentUser?.id && selectedUser.id === currentUser.id);
  const isDeletedUserSelected = selectedUser?.status === 'DELETED';
  const formatDate = useCallback((value) => new Date(value).toLocaleDateString(
    isFr ? 'fr-FR' : 'en-US',
    { year: 'numeric', month: 'short', day: 'numeric' }
  ), [isFr]);

  const userColumns = useMemo(() => [
    {
      id: 'user',
      accessorFn: (user) => `${user.firstName || ''} ${user.lastName || ''} ${user.email || ''}`.trim(),
      header: isFr ? 'Utilisateur' : 'User',
      meta: { label: isFr ? 'Utilisateur' : 'User' },
      cell: ({ row }) => {
        const user = row.original;
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2, minWidth: 0, maxWidth: 280 }}>
            <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: '0.85rem' }}>
              {user.firstName?.[0] || user.email?.[0]?.toUpperCase() || '?'}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" fontWeight={600}>
                {user.firstName} {user.lastName}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user.email}
              </Typography>
            </Box>
          </Box>
        );
      },
    },
    {
      id: 'role',
      accessorFn: (user) => user.role || '',
      header: isFr ? 'Rôle' : 'Role',
      meta: { label: isFr ? 'Rôle' : 'Role' },
      cell: ({ row }) => <Chip label={localizeUserRole(row.original.role, isFr)} size="small" color={ROLE_COLOR[row.original.role] || 'default'} />,
    },
    {
      id: 'status',
      accessorFn: (user) => user.status || '',
      header: isFr ? 'Statut' : 'Status',
      meta: { label: isFr ? 'Statut' : 'Status' },
      cell: ({ row }) => <Chip label={localizeUserStatus(row.original.status, isFr)} size="small" color={STATUS_COLOR[row.original.status] || 'default'} variant="outlined" />,
    },
    {
      id: 'plan',
      accessorFn: (user) => user.subscription?.tier || 'FREE',
      header: isFr ? 'Offre' : 'Plan',
      meta: { label: isFr ? 'Offre' : 'Plan' },
      cell: ({ row }) => <Chip label={localizeTier(row.original.subscription?.tier || 'FREE', isFr)} size="small" variant="outlined" />,
    },
    {
      id: 'mfa',
      accessorFn: (user) => (user.mfaEnabled ? 'yes' : 'no'),
      header: 'MFA',
      meta: { label: 'MFA' },
      cell: ({ row }) => row.original.mfaEnabled ? '✓' : '—',
    },
    {
      id: 'lastLogin',
      accessorFn: (user) => user.lastLoginAt || '',
      header: isFr ? 'Dernière connexion' : 'Last Login',
      meta: { label: isFr ? 'Dernière connexion' : 'Last Login' },
      cell: ({ row }) => (
        <Typography variant="caption">
          {row.original.lastLoginAt ? formatDate(row.original.lastLoginAt) : (isFr ? 'Jamais' : 'Never')}
        </Typography>
      ),
    },
    {
      id: 'joined',
      accessorFn: (user) => user.createdAt || '',
      header: isFr ? 'Inscrit le' : 'Joined',
      meta: { label: isFr ? 'Inscrit le' : 'Joined' },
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
          <IconButton size="small" onClick={(event) => handleMenuOpen(event, row.original)}>
            <MoreVert fontSize="small" />
          </IconButton>
        </Box>
      ),
    },
  ], [formatDate, handleMenuOpen, isFr]);

  return (
    <AdminLayout>
      <Helmet><title>{t('admin.users')} - {t('common.appName')}</title></Helmet>
      <Typography variant="h4" fontWeight={700} gutterBottom>{t('admin.users')}</Typography>

      <AdminWidgetGrid pageKey="admin-users" gap={3}>
        <AdminWidget id="user-filters" colSpan={{ xs: 12 }}>
          <Box data-admin-widget-card sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField
              placeholder={isFr ? 'Rechercher des utilisateurs...' : 'Search users...'}
              size="small"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              InputProps={{ startAdornment: <InputAdornment position="start"><Search /></InputAdornment> }}
              sx={{ flex: '1 1 260px', minWidth: { xs: '100%', sm: 240 } }}
            />
            <FormControl size="small" sx={{ flex: '1 1 160px', minWidth: { xs: '100%', sm: 140 } }}>
              <InputLabel>{isFr ? 'Rôle' : 'Role'}</InputLabel>
              <Select value={roleFilter} label={isFr ? 'Rôle' : 'Role'} onChange={(e) => { setRoleFilter(e.target.value); setPage(0); }}>
                <MenuItem value="">{isFr ? 'Tous' : 'All'}</MenuItem>
                <MenuItem value="USER">{isFr ? 'Utilisateur' : 'User'}</MenuItem>
                <MenuItem value="ADMIN">{isFr ? 'Admin' : 'Admin'}</MenuItem>
                <MenuItem value="SUPER_ADMIN">{isFr ? 'Super admin' : 'Super Admin'}</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ flex: '1 1 160px', minWidth: { xs: '100%', sm: 140 } }}>
              <InputLabel>{isFr ? 'Statut' : 'Status'}</InputLabel>
              <Select value={statusFilter} label={isFr ? 'Statut' : 'Status'} onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}>
                <MenuItem value="">{isFr ? 'Tous' : 'All'}</MenuItem>
                <MenuItem value="ACTIVE">{isFr ? 'Actif' : 'Active'}</MenuItem>
                <MenuItem value="SUSPENDED">{isFr ? 'Suspendu' : 'Suspended'}</MenuItem>
                <MenuItem value="PENDING_DELETION">{isFr ? 'Suppression en attente' : 'Pending deletion'}</MenuItem>
                <MenuItem value="DELETED">{isFr ? 'Supprimé' : 'Deleted'}</MenuItem>
              </Select>
            </FormControl>
          </Box>
        </AdminWidget>

        <AdminWidget id="users-table" colSpan={{ xs: 12 }}>
          <AdvancedDataTable
            columns={userColumns}
            data={users}
            loading={loading}
            loadingMessage={isFr ? 'Chargement des utilisateurs...' : 'Loading users...'}
            emptyMessage={isFr ? 'Aucun utilisateur trouvé.' : 'No users found.'}
            page={page}
            rowsPerPage={rowsPerPage}
            totalCount={total}
            onPageChange={setPage}
            onRowsPerPageChange={(nextRowsPerPage) => {
              setRowsPerPage(nextRowsPerPage);
              setPage(0);
            }}
            rowsPerPageOptions={[10, 20, 50]}
            labelRowsPerPage={isFr ? 'Lignes par page :' : 'Rows per page:'}
            labelDisplayedRows={({ from, to, count }) => (
              isFr ? `${from}-${to} sur ${count !== -1 ? count : `plus de ${to}`}` : `${from}-${to} of ${count !== -1 ? count : `more than ${to}`}`
            )}
            csvFileName="admin-users.csv"
          />
        </AdminWidget>
      </AdminWidgetGrid>

      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleMenuClose}>
        <MenuItem disabled><Typography variant="caption">{selectedUser?.email}</Typography></MenuItem>
        <MenuItem disabled>
          <Typography variant="caption">
            {isFr ? 'Offre actuelle : ' : 'Current plan: '}
            {localizeTier(selectedUser?.subscription?.tier || 'FREE', isFr)}
          </Typography>
        </MenuItem>
        {selectedUser?.role !== 'ADMIN' && !isDeletedUserSelected && (
          <MenuItem onClick={() => handleUpdateUser('role', 'ADMIN')}>{isFr ? 'Définir Admin' : 'Make Admin'}</MenuItem>
        )}
        {selectedUser?.role !== 'USER' && !isCurrentUserSelected && !isDeletedUserSelected && (
          <MenuItem onClick={() => handleUpdateUser('role', 'USER')}>{isFr ? 'Définir Utilisateur' : 'Make User'}</MenuItem>
        )}
        {selectedUser?.status !== 'ACTIVE' && !isCurrentUserSelected && !isDeletedUserSelected && (
          <MenuItem onClick={() => handleUpdateUser('status', 'ACTIVE')}>{isFr ? 'Passer actif' : 'Set Active'}</MenuItem>
        )}
        {selectedUser?.status !== 'SUSPENDED' && !isCurrentUserSelected && !isDeletedUserSelected && (
          <MenuItem onClick={() => handleUpdateUser('status', 'SUSPENDED')}>{isFr ? 'Passer suspendu' : 'Set Suspended'}</MenuItem>
        )}
        {selectedUser?.status !== 'PENDING_DELETION' && !isCurrentUserSelected && !isDeletedUserSelected && (
          <MenuItem onClick={() => handleUpdateUser('status', 'PENDING_DELETION')}>
            {isFr ? 'Mettre en suppression en attente' : 'Set Pending Deletion'}
          </MenuItem>
        )}
        <MenuItem
          onClick={() => handleUpdateUser('subscriptionTier', 'FREE')}
          disabled={(selectedUser?.subscription?.tier || 'FREE') === 'FREE' || isDeletedUserSelected}
        >
          {isFr ? 'Définir offre Gratuit' : 'Set Free Plan'}
        </MenuItem>
        <MenuItem
          onClick={() => handleUpdateUser('subscriptionTier', 'PRO')}
          disabled={selectedUser?.subscription?.tier === 'PRO' || isDeletedUserSelected}
        >
          {isFr ? 'Définir offre Pro' : 'Set Pro Plan'}
        </MenuItem>
        <MenuItem
          onClick={() => handleUpdateUser('subscriptionTier', 'ENTERPRISE')}
          disabled={selectedUser?.subscription?.tier === 'ENTERPRISE' || isDeletedUserSelected}
        >
          {isFr ? 'Définir offre Entreprise' : 'Set Enterprise Plan'}
        </MenuItem>
        {!isDeletedUserSelected && (
          <MenuItem onClick={openResetPasswordDialog}>{isFr ? 'Réinitialiser le mot de passe' : 'Reset Password'}</MenuItem>
        )}
        {!isCurrentUserSelected && selectedUser?.status !== 'DELETED' && (
          <MenuItem onClick={openDeleteUserDialog} sx={{ color: 'error.main' }}>
            {isFr ? 'Supprimer utilisateur (RGPD)' : 'Delete User (GDPR)'}
          </MenuItem>
        )}
      </Menu>

      <Dialog
        open={resetPasswordDialogOpen}
        onClose={closeResetPasswordDialog}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>{isFr ? 'Réinitialiser le mot de passe' : 'Reset Password'}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {selectedUser ? (isFr ? `Définir un nouveau mot de passe pour ${selectedUser.email}` : `Set a new password for ${selectedUser.email}`) : (isFr ? 'Définir un nouveau mot de passe' : 'Set a new password')}
          </Typography>
          <TextField
            fullWidth
            margin="dense"
            label={isFr ? 'Nouveau mot de passe' : 'New Password'}
            type="password"
            value={resetPasswordForm.newPassword}
            onChange={(event) => {
              setResetPasswordForm((prev) => ({ ...prev, newPassword: event.target.value }));
            }}
          />
          <TextField
            fullWidth
            margin="dense"
            label={isFr ? 'Confirmer le nouveau mot de passe' : 'Confirm New Password'}
            type="password"
            value={resetPasswordForm.confirmPassword}
            onChange={(event) => {
              setResetPasswordForm((prev) => ({ ...prev, confirmPassword: event.target.value }));
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeResetPasswordDialog} color="inherit">
            {t('common.cancel')}
          </Button>
          <Button onClick={handleResetPasswordSubmit} variant="contained" disabled={resetPasswordLoading}>
            {resetPasswordLoading ? (isFr ? 'Réinitialisation...' : 'Resetting...') : (isFr ? 'Réinitialiser le mot de passe' : 'Reset Password')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={deleteDialogOpen}
        onClose={closeDeleteUserDialog}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>{isFr ? 'Supprimer utilisateur' : 'Delete User'}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            {selectedUser
              ? (isFr
                ? `Confirmer la suppression de ${selectedUser.email}.`
                : `Confirm deletion for ${selectedUser.email}.`)
              : (isFr ? 'Confirmer la suppression de cet utilisateur.' : 'Confirm deletion for this user.')}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {isFr
              ? 'Cette action applique une suppression RGPD: le compte est révoqué, les données personnelles sont pseudonymisées et les métriques analytiques sont conservées.'
              : 'This action applies GDPR deletion: account access is revoked, personal data is pseudonymized, and analytics metrics are preserved.'}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDeleteUserDialog} color="inherit">
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleDeleteUser}
            color="error"
            variant="contained"
            disabled={deleteLoading}
          >
            {deleteLoading ? (isFr ? 'Suppression...' : 'Deleting...') : (isFr ? 'Supprimer utilisateur' : 'Delete User')}
          </Button>
        </DialogActions>
      </Dialog>
    </AdminLayout>
  );
}
