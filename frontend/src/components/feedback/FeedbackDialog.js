import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField,
  FormControl, InputLabel, Select, MenuItem, Rating, Typography,
} from '@mui/material';

/**
 * Reusable feedback dialog component.
 */
export default function FeedbackDialog({ open, onClose, onSubmit }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    type: 'GENERAL', subject: '', message: '', rating: 0,
  });

  const handleSubmit = () => {
    onSubmit(form);
    setForm({ type: 'GENERAL', subject: '', message: '', rating: 0 });
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t('feedback.title')}</DialogTitle>
      <DialogContent>
        <FormControl fullWidth sx={{ mt: 1, mb: 2 }}>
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
        <TextField
          fullWidth label={t('feedback.subject')} value={form.subject}
          onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
          required sx={{ mb: 2 }}
        />
        <TextField
          fullWidth label={t('feedback.message')} value={form.message}
          onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
          required multiline rows={4} sx={{ mb: 2 }}
        />
        <Typography variant="body2" color="text.secondary" gutterBottom>
          {t('feedback.rating')}
        </Typography>
        <Rating
          value={form.rating}
          onChange={(_, v) => setForm((p) => ({ ...p, rating: v }))}
          size="large"
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="contained" onClick={handleSubmit} disabled={!form.subject || !form.message}>
          {t('feedback.submit')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
