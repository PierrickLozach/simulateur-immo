import { Typography, Grid, Card, CardContent, Avatar, Box, FormControl, InputLabel, Select, MenuItem, TextField, Button } from '@mui/material';
import { useTranslation } from 'react-i18next';

/**
 * Profile avatar section with upload capability.
 */
export function ProfileAvatar({ user, onUpload }) {
  const { i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const initials = user?.firstName?.[0] || user?.email?.[0]?.toUpperCase() || '?';

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
      <Avatar sx={{ width: 80, height: 80, fontSize: '2rem', bgcolor: 'primary.main' }}>
        {initials}
      </Avatar>
      <Box>
        <Typography variant="h6" fontWeight={600}>
          {user?.firstName} {user?.lastName}
        </Typography>
        <Typography variant="body2" color="text.secondary">{user?.email}</Typography>
        {onUpload && (
          <Button size="small" sx={{ mt: 0.5 }} onClick={onUpload}>{isFr ? 'Changer l’avatar' : 'Change Avatar'}</Button>
        )}
      </Box>
    </Box>
  );
}

/**
 * Theme preference selector cards.
 */
export function ThemeSelector({ value, onChange }) {
  const { t } = useTranslation();
  const options = [
    { value: 'LIGHT', emoji: '☀️', label: t('profile.theme.light') },
    { value: 'DARK', emoji: '🌙', label: t('profile.theme.dark') },
    { value: 'SYSTEM', emoji: '💻', label: t('profile.theme.system') },
  ];

  return (
    <Grid container spacing={2}>
      {options.map((opt) => (
        <Grid item xs={12} sm={4} key={opt.value}>
          <Card
            variant="outlined"
            sx={{
              cursor: 'pointer',
              borderColor: value === opt.value ? 'primary.main' : 'divider',
              borderWidth: value === opt.value ? 2 : 1,
              transition: 'all 0.2s',
              '&:hover': { borderColor: 'primary.main' },
            }}
            onClick={() => onChange(opt.value)}
          >
            <CardContent sx={{ textAlign: 'center', py: 3 }}>
              <Typography variant="h4" sx={{ mb: 1 }}>{opt.emoji}</Typography>
              <Typography variant="subtitle2" fontWeight={600}>{opt.label}</Typography>
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}
