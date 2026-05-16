import { useState, useEffect, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import {
  Box, Typography, Paper, TextField, Button, Grid,
  FormControl, InputLabel, Select, MenuItem, Divider, Avatar,
  Card, CardContent, Chip, Alert,
  CircularProgress, Tabs, Tab, Dialog, DialogTitle, DialogContent,
  DialogActions, Slider,
} from '@mui/material';
import QRCode from 'qrcode';
import {
  Save,
  Security,
  Palette,
  Person,
  LightMode,
  DarkMode,
  DesktopWindows,
  Upload,
} from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import MainLayout from '../components/Layout/MainLayout';
import { useAuth } from '../contexts/AuthContext';
import { useOnlineStatus } from '../hooks';
import { useThemeContext } from '../contexts/ThemeContext';
import { useExperience } from '../contexts/ExperienceContext';
import { authApi, userApi } from '../utils/api';
import { localizeTier } from '../utils/localizedLabels';

function TabPanel({ children, value, index }) {
  return value === index ? <Box sx={{ py: 3 }}>{children}</Box> : null;
}

export default function ProfilePage() {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const { user, updateUser, loadUser, isOfflineSnapshot, isAuthenticated, loading: authLoading } = useAuth();
  const isOnline = useOnlineStatus();
  const { themePreference, setTheme } = useThemeContext();
  const { preferences, updatePreference, resetPreferences } = useExperience();
  const { enqueueSnackbar } = useSnackbar();
  const dragStateRef = useRef(null);
  const avatarImageRef = useRef(null);
  const avatarFileInputRef = useRef(null);

  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(false);
  const [avatarEditorOpen, setAvatarEditorOpen] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [mfaDialogOpen, setMfaDialogOpen] = useState(false);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaActionLoading, setMfaActionLoading] = useState(false);
  const [mfaSetupInfo, setMfaSetupInfo] = useState(null);
  const [mfaQrDataUrl, setMfaQrDataUrl] = useState('');
  const [avatarSource, setAvatarSource] = useState('');
  const [avatarZoom, setAvatarZoom] = useState(1);
  const [avatarOffset, setAvatarOffset] = useState({ x: 0, y: 0 });
  const [avatarMeta, setAvatarMeta] = useState({ width: 0, height: 0 });
  const isSnapshotReadOnly = isOfflineSnapshot;
  const [profileForm, setProfileForm] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
  });
  const [prefsForm, setPrefsForm] = useState({
    locale: user?.locale || 'en',
    themePreference: themePreference || 'SYSTEM',
  });
  const themeOptions = [
    { key: 'LIGHT', icon: LightMode },
    { key: 'DARK', icon: DarkMode },
    { key: 'SYSTEM', icon: DesktopWindows },
  ];
  const goalLabels = isFr
    ? {
        START: 'Commencer rapidement',
        PRICING: 'Comparer les tarifs',
        COMPLIANCE: 'Vérifier la conformité',
        LEARN: 'Explorer les ressources',
        UX: 'Optimiser l’UX',
        ANALYTICS: 'Piloter avec les données',
        EMAIL: 'Renforcer l’email marketing',
        DESIGN: 'Moderniser le design',
      }
    : {
        START: 'Start quickly',
        PRICING: 'Compare pricing',
        COMPLIANCE: 'Review compliance',
        LEARN: 'Explore resources',
        UX: 'Optimize UX',
        ANALYTICS: 'Track analytics',
        EMAIL: 'Improve email marketing',
        DESIGN: 'Modernize design',
      };

  useEffect(() => {
    setProfileForm({
      firstName: user?.firstName || '',
      lastName: user?.lastName || '',
    });
    setPrefsForm({
      locale: user?.locale || 'en',
      themePreference: themePreference || 'SYSTEM',
    });
  }, [user, themePreference]);

  useEffect(() => () => {
    if (avatarSource && avatarSource.startsWith('blob:')) {
      URL.revokeObjectURL(avatarSource);
    }
  }, [avatarSource]);

  useEffect(() => {
    if (isSnapshotReadOnly) {
      setAvatarEditorOpen(false);
      setMfaDialogOpen(false);
    }
  }, [isSnapshotReadOnly]);

  useEffect(() => {
    let cancelled = false;

    if (!mfaDialogOpen || !mfaSetupInfo?.otpauthUri) {
      setMfaQrDataUrl('');
      return () => {
        cancelled = true;
      };
    }

    QRCode.toDataURL(mfaSetupInfo.otpauthUri, {
      margin: 1,
      width: 220,
      errorCorrectionLevel: 'M',
    }).then((dataUrl) => {
      if (!cancelled) setMfaQrDataUrl(dataUrl);
    }).catch(() => {
      if (!cancelled) setMfaQrDataUrl('');
    });

    return () => {
      cancelled = true;
    };
  }, [mfaDialogOpen, mfaSetupInfo?.otpauthUri]);

  const getAvatarInitial = () => user?.firstName?.[0] || user?.email?.[0]?.toUpperCase();

  const notifySnapshotReadOnly = () => {
    enqueueSnackbar(
      isFr
        ? 'Le mode snapshot hors ligne est en lecture seule. Reconnectez-vous et identifiez-vous pour modifier votre profil.'
        : 'Offline snapshot mode is read-only. Reconnect and sign in to edit your profile.',
      { variant: 'info' }
    );
  };

  const getBaseScale = (previewSize = 220) => {
    if (!avatarMeta.width || !avatarMeta.height) return 1;
    return Math.max(previewSize / avatarMeta.width, previewSize / avatarMeta.height);
  };

  const clampAvatarOffset = (nextOffset, zoomValue = avatarZoom, previewSize = 220) => {
    if (!avatarMeta.width || !avatarMeta.height) return { x: 0, y: 0 };
    const baseScale = getBaseScale(previewSize);
    const renderWidth = avatarMeta.width * baseScale * zoomValue;
    const renderHeight = avatarMeta.height * baseScale * zoomValue;
    const maxX = Math.max(0, (renderWidth - previewSize) / 2);
    const maxY = Math.max(0, (renderHeight - previewSize) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, nextOffset.x)),
      y: Math.min(maxY, Math.max(-maxY, nextOffset.y)),
    };
  };

  const saveProfile = async () => {
    if (isSnapshotReadOnly) {
      notifySnapshotReadOnly();
      return;
    }

    setLoading(true);
    try {
      await userApi.updateProfile(profileForm);
      updateUser(profileForm);
      enqueueSnackbar(t('profile.savedSuccessfully'), { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(t('errors.generic'), { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const savePreferences = async () => {
    if (isSnapshotReadOnly) {
      notifySnapshotReadOnly();
      return;
    }

    setLoading(true);
    try {
      await userApi.updatePreferences(prefsForm);
      updateUser(prefsForm);
      setTheme(prefsForm.themePreference);
      i18n.changeLanguage(prefsForm.locale);
      enqueueSnackbar(t('profile.savedSuccessfully'), { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(t('errors.generic'), { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const startMfaSetup = async () => {
    if (isSnapshotReadOnly) {
      notifySnapshotReadOnly();
      return;
    }
    if (user?.mfaEnabled) {
      enqueueSnackbar(isFr ? 'Le MFA est déjà activé.' : 'MFA is already enabled.', { variant: 'info' });
      return;
    }

    setMfaActionLoading(true);
    try {
      const response = await authApi.setupMfa();
      const setupInfo = response?.data?.data?.setupInfo || null;
      if (!setupInfo) {
        throw new Error(isFr ? 'Réponse MFA invalide.' : 'Invalid MFA setup response.');
      }
      setMfaSetupInfo(setupInfo);
      setMfaCode('');
      setMfaDialogOpen(true);
      enqueueSnackbar(
        isFr
          ? 'Configuration MFA lancée. Entrez le code de votre application d’authentification.'
          : 'MFA setup started. Enter the code from your authenticator app.',
        { variant: 'info' }
      );
    } catch (error) {
      enqueueSnackbar(
        error?.response?.data?.error?.message || (isFr ? 'Impossible d’activer le MFA.' : 'Failed to start MFA setup.'),
        { variant: 'error' }
      );
      setMfaSetupInfo(null);
      setMfaQrDataUrl('');
    } finally {
      setMfaActionLoading(false);
    }
  };

  const confirmMfaSetup = async () => {
    if (isSnapshotReadOnly) {
      notifySnapshotReadOnly();
      return;
    }

    const code = String(mfaCode || '').trim();
    if (!code) {
      enqueueSnackbar(
        isFr ? 'Veuillez entrer votre code MFA.' : 'Please enter your MFA code.',
        { variant: 'warning' }
      );
      return;
    }

    setMfaActionLoading(true);
    try {
      await authApi.verifyMfa({
        code,
        setupSession: mfaSetupInfo?.session || undefined,
        email: user?.email || undefined,
      });
      await loadUser();
      setMfaDialogOpen(false);
      setMfaCode('');
      setMfaSetupInfo(null);
      setMfaQrDataUrl('');
      enqueueSnackbar(
        isFr ? 'Le MFA est maintenant activé.' : 'MFA is now enabled.',
        { variant: 'success' }
      );
    } catch (error) {
      enqueueSnackbar(
        error?.response?.data?.error?.message || (isFr ? 'Code MFA invalide.' : 'Invalid MFA code.'),
        { variant: 'error' }
      );
    } finally {
      setMfaActionLoading(false);
    }
  };

  const onAvatarFileChange = (event) => {
    if (isSnapshotReadOnly) {
      notifySnapshotReadOnly();
      event.target.value = '';
      return;
    }

    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      enqueueSnackbar(isFr ? 'Veuillez sélectionner un fichier image.' : 'Please select an image file.', { variant: 'warning' });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      enqueueSnackbar(isFr ? 'Image trop volumineuse. Maximum 10 Mo.' : 'Image too large. Max 10MB.', { variant: 'warning' });
      return;
    }
    const nextSource = URL.createObjectURL(file);
    if (avatarSource && avatarSource.startsWith('blob:')) {
      URL.revokeObjectURL(avatarSource);
    }
    setAvatarSource(nextSource);
    setAvatarZoom(1);
    setAvatarOffset({ x: 0, y: 0 });
    setAvatarMeta({ width: 0, height: 0 });
    setAvatarEditorOpen(true);
    event.target.value = '';
  };

  const handleAvatarUploadClick = () => {
    if (isSnapshotReadOnly) {
      notifySnapshotReadOnly();
      return;
    }
    avatarFileInputRef.current?.click();
  };

  const handleAvatarPointerDown = (event) => {
    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      baseX: avatarOffset.x,
      baseY: avatarOffset.y,
    };
  };

  const handleAvatarPointerMove = (event) => {
    if (!dragStateRef.current || dragStateRef.current.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - dragStateRef.current.startX;
    const deltaY = event.clientY - dragStateRef.current.startY;
    setAvatarOffset(clampAvatarOffset({
      x: dragStateRef.current.baseX + deltaX,
      y: dragStateRef.current.baseY + deltaY,
    }));
  };

  const handleAvatarPointerUp = (event) => {
    if (!dragStateRef.current || dragStateRef.current.pointerId !== event.pointerId) return;
    dragStateRef.current = null;
  };

  const blobToBase64 = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

  const uploadAvatar = async () => {
    if (isSnapshotReadOnly) {
      notifySnapshotReadOnly();
      return;
    }

    if (!avatarImageRef.current || !avatarSource || !avatarMeta.width || !avatarMeta.height) return;

    setAvatarUploading(true);
    try {
      const editorSize = 220;
      const outputSize = 512;
      const baseScale = getBaseScale(editorSize);
      const renderWidth = avatarMeta.width * baseScale * avatarZoom;
      const renderHeight = avatarMeta.height * baseScale * avatarZoom;
      const offsetX = ((editorSize - renderWidth) / 2) + avatarOffset.x;
      const offsetY = ((editorSize - renderHeight) / 2) + avatarOffset.y;

      const canvas = document.createElement('canvas');
      canvas.width = outputSize;
      canvas.height = outputSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        enqueueSnackbar(isFr ? 'Impossible de préparer l’éditeur d’image.' : 'Failed to prepare image editor.', { variant: 'error' });
        return;
      }

      ctx.clearRect(0, 0, outputSize, outputSize);
      const scaleMultiplier = outputSize / editorSize;
      ctx.drawImage(
        avatarImageRef.current,
        offsetX * scaleMultiplier,
        offsetY * scaleMultiplier,
        renderWidth * scaleMultiplier,
        renderHeight * scaleMultiplier
      );

      const avatarBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 0.95));
      if (!avatarBlob) {
        enqueueSnackbar(isFr ? 'Impossible de générer l’image de profil.' : 'Failed to generate profile image.', { variant: 'error' });
        return;
      }

      const initResponse = await userApi.uploadAvatar({
        contentType: 'image/png',
        fileName: 'avatar.png',
      });
      const initPayload = initResponse.data?.data || {};

      if (initPayload.uploadMode === 'direct') {
        const dataBase64 = await blobToBase64(avatarBlob);
        const directResponse = await userApi.uploadAvatar({
          contentType: 'image/png',
          fileName: 'avatar.png',
          key: initPayload.key,
          directUpload: true,
          dataBase64,
        });
        const avatarUrl = directResponse.data?.data?.avatarUrl;
        if (avatarUrl) {
          updateUser({ avatarUrl });
        } else {
          await loadUser();
        }
      } else {
        await fetch(initPayload.uploadUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': 'image/png',
          },
          body: avatarBlob,
        });
        await loadUser();
      }

      enqueueSnackbar(isFr ? 'Photo de profil mise à jour.' : 'Profile picture updated.', { variant: 'success' });
      setAvatarEditorOpen(false);
    } catch (error) {
      enqueueSnackbar(
        error?.response?.data?.error?.message || (isFr ? 'Échec de l’envoi de la photo de profil.' : 'Failed to upload profile picture.'),
        { variant: 'error' }
      );
    } finally {
      setAvatarUploading(false);
    }
  };

  // Show loading spinner while auth is being verified
  if (authLoading) {
    return (
      <MainLayout>
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
          <CircularProgress />
        </Box>
      </MainLayout>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <MainLayout maxWidth="md">
      <Helmet>
        <title>{t('profile.title')} - {t('common.appName')}</title>
      </Helmet>
      <Box sx={{ py: 0 }}>
        {isSnapshotReadOnly && (
          <Alert severity="info" sx={{ mb: 2 }}>
            {isFr
              ? 'Le mode snapshot hors ligne est actif. Les données du profil sont en lecture seule jusqu’à reconnexion et nouvelle authentification.'
              : 'Offline snapshot mode is active. Profile data is read-only until you reconnect and sign in again.'}
          </Alert>
        )}

        {!isOnline && !isSnapshotReadOnly && (
          <Alert severity="info" sx={{ mb: 2 }}>
            {isFr
              ? 'Vous êtes hors ligne. Les modifications du profil seront mises en attente et synchronisées automatiquement à la reconnexion.'
              : 'You are offline. Profile updates will be queued and synced automatically when you reconnect.'}
          </Alert>
        )}

        <Typography variant="h4" fontWeight={700} gutterBottom>
          {t('profile.title')}
        </Typography>

        <Paper sx={{ borderRadius: 3 }}>
          <Tabs
            value={tab}
            onChange={(_, v) => setTab(v)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab icon={<Person />} label={t('profile.personalInfo')} iconPosition="start" />
            <Tab icon={<Palette />} label={t('profile.preferences')} iconPosition="start" />
            <Tab icon={<Security />} label={t('profile.security')} iconPosition="start" />
          </Tabs>

          {/* Personal Info Tab */}
          <TabPanel value={tab} index={0}>
            <Box sx={{ px: { xs: 2, sm: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, flexDirection: { xs: 'column', sm: 'row' }, gap: 3, mb: 4 }}>
                <Avatar
                  src={user?.avatarUrl || undefined}
                  sx={{ width: 80, height: 80, fontSize: '2rem', bgcolor: 'primary.main' }}
                >
                  {getAvatarInitial()}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="h6" fontWeight={600}>
                    {user?.firstName} {user?.lastName}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                    {user?.email}
                  </Typography>
                  <Chip
                    label={localizeTier(user?.subscription?.tier || 'FREE', isFr)}
                    size="small"
                    color="primary"
                    sx={{ mt: 0.5 }}
                  />
                  <Box sx={{ mt: 1 }}>
                    <input
                      ref={avatarFileInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={onAvatarFileChange}
                    />
                    <Button
                      size="small"
                      startIcon={<Upload />}
                      onClick={handleAvatarUploadClick}
                      disabled={isSnapshotReadOnly}
                    >
                      {isFr ? 'Téléverser une photo' : 'Upload Photo'}
                    </Button>
                  </Box>
                </Box>
              </Box>

              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth label={t('auth.register.firstName')}
                    value={profileForm.firstName}
                    onChange={(e) => setProfileForm((p) => ({ ...p, firstName: e.target.value }))}
                    disabled={isSnapshotReadOnly}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth label={t('auth.register.lastName')}
                    value={profileForm.lastName}
                    onChange={(e) => setProfileForm((p) => ({ ...p, lastName: e.target.value }))}
                    disabled={isSnapshotReadOnly}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth label={t('auth.register.email')} value={user?.email || ''} disabled
                    helperText={isFr ? 'Contactez le support pour modifier votre adresse e-mail.' : 'Contact support to change your email address.'}
                  />
                </Grid>
              </Grid>

              <Box sx={{ mt: 3, textAlign: 'right' }}>
                <Button
                  variant="contained"
                  startIcon={loading ? <CircularProgress size={20} /> : <Save />}
                  onClick={saveProfile}
                  disabled={loading || isSnapshotReadOnly}
                >
                  {t('common.save')}
                </Button>
              </Box>
            </Box>
          </TabPanel>

          {/* Preferences Tab */}
          <TabPanel value={tab} index={1}>
            <Box sx={{ px: { xs: 2, sm: 3 } }}>
              <Typography variant="h6" fontWeight={600} gutterBottom>
                {t('profile.theme.title')}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {isFr ? 'Choisissez l’apparence de l’application.' : 'Choose how the application looks for you.'}
              </Typography>
              <Grid container spacing={2} sx={{ mb: 4 }}>
                {themeOptions.map(({ key, icon: Icon }) => (
                  <Grid item xs={12} sm={4} key={key}>
                    <Card
                      variant="outlined"
                      sx={{
                        cursor: isSnapshotReadOnly ? 'default' : 'pointer',
                        borderColor: prefsForm.themePreference === key ? 'primary.main' : 'divider',
                        borderWidth: prefsForm.themePreference === key ? 2 : 1,
                        transition: 'all 0.2s',
                        '&:hover': { borderColor: 'primary.main' },
                      }}
                      onClick={() => {
                        if (isSnapshotReadOnly) return;
                        setPrefsForm((p) => ({ ...p, themePreference: key }));
                      }}
                    >
                      <CardContent sx={{ textAlign: 'center', py: 3 }}>
                        <Icon sx={{ fontSize: 30, mb: 1 }} color="primary" />
                        <Typography variant="subtitle2" fontWeight={600}>
                          {t(`profile.theme.${key.toLowerCase()}`)}
                        </Typography>
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>

              <Divider sx={{ my: 3 }} />

              <Typography variant="h6" fontWeight={600} gutterBottom>
                {t('profile.language.title')}
              </Typography>
              <FormControl fullWidth sx={{ maxWidth: { xs: '100%', sm: 280 } }}>
                <InputLabel>{t('profile.language.title')}</InputLabel>
                <Select
                  value={prefsForm.locale}
                  label={t('profile.language.title')}
                  onChange={(e) => setPrefsForm((p) => ({ ...p, locale: e.target.value }))}
                  disabled={isSnapshotReadOnly}
                >
                  <MenuItem value="en">{t('profile.language.en')}</MenuItem>
                  <MenuItem value="fr">{t('profile.language.fr')}</MenuItem>
                  <MenuItem value="ar">{t('profile.language.ar')}</MenuItem>
                </Select>
              </FormControl>

              <Divider sx={{ my: 3 }} />

              <Typography variant="h6" fontWeight={600} gutterBottom>
                {isFr ? 'Préférences d’expérience' : 'Experience preferences'}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {isFr
                  ? 'Adaptez le contenu et la navigation selon votre façon de lire.'
                  : 'Adjust content and navigation based on how you prefer to browse.'}
              </Typography>

              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel>{isFr ? 'Style de contenu' : 'Content style'}</InputLabel>
                    <Select
                      label={isFr ? 'Style de contenu' : 'Content style'}
                      value={preferences.clarity}
                      onChange={(event) => updatePreference('clarity', event.target.value)}
                    >
                      <MenuItem value="SIMPLE">{isFr ? 'Simple et direct' : 'Simple and direct'}</MenuItem>
                      <MenuItem value="DETAILED">{isFr ? 'Détaillé' : 'Detailed'}</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel>{isFr ? 'Taille de texte' : 'Text size'}</InputLabel>
                    <Select
                      label={isFr ? 'Taille de texte' : 'Text size'}
                      value={preferences.textSize}
                      onChange={(event) => updatePreference('textSize', event.target.value)}
                    >
                      <MenuItem value="DEFAULT">{isFr ? 'Standard' : 'Default'}</MenuItem>
                      <MenuItem value="LARGE">{isFr ? 'Grande' : 'Large'}</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel>{isFr ? 'Animation' : 'Motion'}</InputLabel>
                    <Select
                      label={isFr ? 'Animation' : 'Motion'}
                      value={preferences.motion}
                      onChange={(event) => updatePreference('motion', event.target.value)}
                    >
                      <MenuItem value="SYSTEM">{isFr ? 'Suivre le système' : 'Use system setting'}</MenuItem>
                      <MenuItem value="STANDARD">{isFr ? 'Normale' : 'Standard'}</MenuItem>
                      <MenuItem value="REDUCED">{isFr ? 'Réduite' : 'Reduced'}</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel>{isFr ? 'Objectif homepage' : 'Homepage goal'}</InputLabel>
                    <Select
                      label={isFr ? 'Objectif homepage' : 'Homepage goal'}
                      value={preferences.homepageGoal}
                      onChange={(event) => updatePreference('homepageGoal', event.target.value)}
                    >
                      <MenuItem value="START">{goalLabels.START}</MenuItem>
                      <MenuItem value="PRICING">{goalLabels.PRICING}</MenuItem>
                      <MenuItem value="COMPLIANCE">{goalLabels.COMPLIANCE}</MenuItem>
                      <MenuItem value="LEARN">{goalLabels.LEARN}</MenuItem>
                      <MenuItem value="UX">{goalLabels.UX}</MenuItem>
                      <MenuItem value="ANALYTICS">{goalLabels.ANALYTICS}</MenuItem>
                      <MenuItem value="EMAIL">{goalLabels.EMAIL}</MenuItem>
                      <MenuItem value="DESIGN">{goalLabels.DESIGN}</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>

              <Box sx={{ mt: 2, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">
                  {isFr ? 'Objectif actif:' : 'Active goal:'} <strong>{goalLabels[preferences.homepageGoal] || goalLabels.START}</strong>
                </Typography>
                <Button variant="text" onClick={resetPreferences}>
                  {isFr ? 'Réinitialiser les préférences d’expérience' : 'Reset experience preferences'}
                </Button>
              </Box>

              <Box sx={{ mt: 3, textAlign: 'right' }}>
                <Button
                  variant="contained"
                  startIcon={loading ? <CircularProgress size={20} /> : <Save />}
                  onClick={savePreferences}
                  disabled={loading || isSnapshotReadOnly}
                >
                  {t('common.save')}
                </Button>
              </Box>
            </Box>
          </TabPanel>

          {/* Security Tab */}
          <TabPanel value={tab} index={2}>
            <Box sx={{ px: { xs: 2, sm: 3 } }}>
              <Typography variant="h6" fontWeight={600} gutterBottom>
                {t('profile.mfa.title')}
              </Typography>
              <Alert
                severity={user?.mfaEnabled ? 'success' : 'warning'}
                sx={{ mb: 2 }}
              >
                {user?.mfaEnabled ? t('profile.mfa.enabled') : t('profile.mfa.disabled')}
              </Alert>
              <Button
                variant="outlined"
                onClick={startMfaSetup}
                disabled={isSnapshotReadOnly || mfaActionLoading || Boolean(user?.mfaEnabled)}
                startIcon={mfaActionLoading ? <CircularProgress size={16} /> : null}
              >
                {user?.mfaEnabled ? (isFr ? 'MFA activé' : 'MFA Enabled') : t('profile.mfa.enable')}
              </Button>

              <Divider sx={{ my: 4 }} />

              <Typography variant="h6" fontWeight={600} gutterBottom>
                {isFr ? 'Mot de passe' : 'Password'}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {isFr ? 'Modifiez votre mot de passe pour sécuriser votre compte.' : 'Change your password to keep your account secure.'}
              </Typography>
              <Button variant="outlined" href="/forgot-password" disabled={isSnapshotReadOnly}>
                {isFr ? 'Changer le mot de passe' : 'Change Password'}
              </Button>

              <Divider sx={{ my: 4 }} />

              <Typography variant="h6" fontWeight={600} gutterBottom color="error">
                {isFr ? 'Zone sensible' : 'Danger Zone'}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {isFr ? 'Gérez vos données et votre compte.' : 'Manage your data and account.'}
              </Typography>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <Button variant="outlined" href="/privacy" disabled={isSnapshotReadOnly}>
                  {t('gdpr.exportData')}
                </Button>
                <Button variant="outlined" color="error" href="/privacy" disabled={isSnapshotReadOnly}>
                  {t('gdpr.deleteAccount')}
                </Button>
              </Box>
            </Box>
          </TabPanel>
        </Paper>
      </Box>

      <Dialog
        open={mfaDialogOpen}
        onClose={() => {
          if (mfaActionLoading) return;
          setMfaDialogOpen(false);
          setMfaCode('');
          setMfaSetupInfo(null);
          setMfaQrDataUrl('');
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>{isFr ? 'Vérification MFA' : 'MFA Verification'}</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {isFr
              ? 'Scannez le QR code avec votre application (Google Authenticator, Microsoft Authenticator, Authy, 1Password), puis entrez le code à 6 chiffres.'
              : 'Scan the QR code with your app (Google Authenticator, Microsoft Authenticator, Authy, 1Password), then enter the 6-digit code.'}
          </Typography>

          {mfaQrDataUrl && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
              <Box
                component="img"
                src={mfaQrDataUrl}
                alt={isFr ? 'QR code MFA' : 'MFA QR code'}
                sx={{
                  width: { xs: 'min(72vw, 220px)', sm: 220 },
                  height: { xs: 'min(72vw, 220px)', sm: 220 },
                  borderRadius: 1.5,
                  border: '1px solid',
                  borderColor: 'divider',
                  bgcolor: '#fff',
                  p: 1,
                }}
              />
            </Box>
          )}

          {mfaSetupInfo?.manualEntryKey && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75 }}>
                {isFr ? 'Clé manuelle (si le scan QR ne fonctionne pas)' : 'Manual key (if QR scan is unavailable)'}
              </Typography>
              <Box
                sx={{
                  px: 1.5,
                  py: 1,
                  borderRadius: 1,
                  border: '1px dashed',
                  borderColor: 'divider',
                  bgcolor: 'action.hover',
                  fontFamily: 'monospace',
                  letterSpacing: 1,
                  wordBreak: 'break-word',
                }}
              >
                {mfaSetupInfo.manualEntryKey}
              </Box>
            </Box>
          )}

          {mfaSetupInfo?.mode === 'LOCAL_BYPASS' && (
            <Alert severity="info" sx={{ mb: 2 }}>
              {isFr
                ? 'Mode local hors ligne: le MFA est simulé pour les tests.'
                : 'Local offline mode: MFA is simulated for testing.'}
            </Alert>
          )}

          <TextField
            fullWidth
            label={t('auth.login.mfaCode')}
            value={mfaCode}
            onChange={(event) => setMfaCode(event.target.value)}
            autoComplete="one-time-code"
            inputProps={{
              inputMode: 'numeric',
              pattern: '[0-9]*',
              maxLength: 6,
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setMfaDialogOpen(false);
              setMfaCode('');
              setMfaSetupInfo(null);
              setMfaQrDataUrl('');
            }}
            disabled={mfaActionLoading}
            color="inherit"
          >
            {isFr ? 'Annuler' : 'Cancel'}
          </Button>
          <Button onClick={confirmMfaSetup} variant="contained" disabled={mfaActionLoading}>
            {mfaActionLoading ? <CircularProgress size={18} /> : (isFr ? 'Vérifier' : 'Verify')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={avatarEditorOpen} onClose={() => setAvatarEditorOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{isFr ? 'Modifier la photo de profil' : 'Edit Profile Picture'}</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            {isFr ? 'Faites glisser pour repositionner, puis utilisez le curseur pour zoomer ou dézoomer.' : 'Drag to reposition and use the slider to zoom in or out.'}
          </Typography>
          <Box
            sx={{
              width: 220,
              height: 220,
              borderRadius: '50%',
              overflow: 'hidden',
              mx: 'auto',
              position: 'relative',
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: 'action.hover',
              cursor: 'grab',
              touchAction: 'none',
            }}
            onPointerDown={handleAvatarPointerDown}
            onPointerMove={handleAvatarPointerMove}
            onPointerUp={handleAvatarPointerUp}
            onPointerCancel={handleAvatarPointerUp}
          >
            {avatarSource && (
              <Box
                ref={avatarImageRef}
                component="img"
                src={avatarSource}
                alt={isFr ? 'Aperçu de l’avatar' : 'Avatar preview'}
                onLoad={(event) => {
                  setAvatarMeta({
                    width: event.currentTarget.naturalWidth,
                    height: event.currentTarget.naturalHeight,
                  });
                }}
                draggable={false}
                sx={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  userSelect: 'none',
                  maxWidth: 'none',
                  maxHeight: 'none',
                  width: avatarMeta.width ? `${avatarMeta.width * getBaseScale() * avatarZoom}px` : 'auto',
                  height: avatarMeta.height ? `${avatarMeta.height * getBaseScale() * avatarZoom}px` : 'auto',
                  transform: `translate(calc(-50% + ${avatarOffset.x}px), calc(-50% + ${avatarOffset.y}px))`,
                }}
              />
            )}
          </Box>

          <Box sx={{ px: 1.2, mt: 2 }}>
            <Typography variant="caption" color="text.secondary">
              {isFr ? 'Zoom' : 'Zoom'}
            </Typography>
            <Slider
              value={avatarZoom}
              min={1}
              max={3}
              step={0.01}
              onChange={(_, value) => {
                const nextZoom = Array.isArray(value) ? value[0] : value;
                setAvatarZoom(nextZoom);
                setAvatarOffset((prev) => clampAvatarOffset(prev, nextZoom));
              }}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAvatarEditorOpen(false)} color="inherit">
            {isFr ? 'Annuler' : 'Cancel'}
          </Button>
          <Button onClick={uploadAvatar} variant="contained" disabled={avatarUploading || isSnapshotReadOnly}>
            {avatarUploading ? <CircularProgress size={18} /> : (isFr ? 'Enregistrer la photo' : 'Save Photo')}
          </Button>
        </DialogActions>
      </Dialog>
    </MainLayout>
  );
}
