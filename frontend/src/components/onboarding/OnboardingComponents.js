import { Box, Typography, Card, CardContent, Stepper, Step, StepLabel } from '@mui/material';

/**
 * Onboarding step card.
 */
export function OnboardingStepCard({ icon, title, description, active }) {
  return (
    <Card
      variant={active ? 'elevation' : 'outlined'}
      sx={{
        opacity: active ? 1 : 0.6,
        border: active ? '2px solid' : '1px solid',
        borderColor: active ? 'primary.main' : 'divider',
        transition: 'all 0.3s',
      }}
    >
      <CardContent sx={{ textAlign: 'center', py: 3 }}>
        <Typography variant="h3" sx={{ mb: 1 }}>{icon}</Typography>
        <Typography variant="subtitle1" fontWeight={600}>{title}</Typography>
        <Typography variant="body2" color="text.secondary">{description}</Typography>
      </CardContent>
    </Card>
  );
}

/**
 * Onboarding progress indicator.
 */
export function OnboardingProgress({ steps, activeStep }) {
  return (
    <Stepper activeStep={activeStep} alternativeLabel>
      {steps.map((step) => (
        <Step key={step.key}>
          <StepLabel>{step.title}</StepLabel>
        </Step>
      ))}
    </Stepper>
  );
}
