import { Card, CardContent, Typography, Box, Chip, Grid } from '@mui/material';
import { TrendingUp, Star, Bolt } from '@mui/icons-material';

/**
 * Stat card for the user dashboard.
 */
export function StatCard({ icon, label, value, subtitle, color = 'primary.main' }) {
  return (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <Box sx={{ color }}>{icon}</Box>
          <Typography variant="subtitle2" color="text.secondary">{label}</Typography>
        </Box>
        <Typography variant="h5" fontWeight={700}>{value}</Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {subtitle}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Quick actions row for the dashboard.
 */
export function QuickActions({ actions }) {
  return (
    <Grid container spacing={2}>
      {actions.map((action) => (
        <Grid item xs={6} sm={3} key={action.label}>
          <Card
            sx={{
              cursor: 'pointer',
              textAlign: 'center',
              py: 2,
              transition: 'transform 0.2s',
              '&:hover': { transform: 'translateY(-2px)', boxShadow: 3 },
            }}
            onClick={action.onClick}
          >
            <CardContent>
              <Typography variant="h4" sx={{ mb: 1 }}>{action.icon}</Typography>
              <Typography variant="body2" fontWeight={600}>{action.label}</Typography>
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}
