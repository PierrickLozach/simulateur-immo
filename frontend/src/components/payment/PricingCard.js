import { Box, Typography, Chip, Card, CardContent, Button, Divider } from '@mui/material';
import { Check } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';

/**
 * Pricing card component used in both landing and pricing pages.
 */
export function PricingCard({ plan, interval, currentTier, highlighted, onSelect, loading }) {
  const { i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const isCurrent = currentTier === plan.tier;

  return (
    <Card
      sx={{
        height: '100%', display: 'flex', flexDirection: 'column',
        position: 'relative',
        border: highlighted ? '2px solid' : '1px solid',
        borderColor: highlighted ? 'primary.main' : 'divider',
        boxShadow: highlighted ? 6 : 1,
      }}
    >
      {plan.popular && (
        <Chip
          label={plan.popular}
          color="primary"
          size="small"
          sx={{ position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)' }}
        />
      )}
      <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', p: 4 }}>
        <Typography variant="h5" fontWeight={600}>{plan.name}</Typography>
        <Box sx={{ my: 2 }}>
          <Typography variant="h3" fontWeight={700} component="span">
            {plan.price[interval]}
          </Typography>
          {plan.period && (
            <Typography variant="body1" color="text.secondary" component="span">
              {plan.period}
            </Typography>
          )}
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          {plan.description}
        </Typography>
        <Divider sx={{ mb: 2 }} />
        <Box sx={{ flex: 1, mb: 3 }}>
          {plan.features.map((feature, idx) => (
            <Box key={idx} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <Check fontSize="small" color="success" />
              <Typography variant="body2">{feature}</Typography>
            </Box>
          ))}
        </Box>
        <Button
          variant={highlighted ? 'contained' : 'outlined'}
          fullWidth
          disabled={isCurrent || loading}
          onClick={() => onSelect?.(plan.tier)}
        >
          {isCurrent ? (isFr ? 'Offre actuelle' : 'Current Plan') : plan.cta}
        </Button>
      </CardContent>
    </Card>
  );
}
