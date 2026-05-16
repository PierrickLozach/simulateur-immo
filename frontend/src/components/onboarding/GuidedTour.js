import { useCallback, useEffect, useState } from 'react';
import {
  alpha,
  Backdrop,
  Box,
  Button,
  Paper,
  Popover,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';

const isBrowser = typeof window !== 'undefined';

const placementMap = {
  bottom: {
    anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
    transformOrigin: { vertical: 'top', horizontal: 'center' },
  },
  top: {
    anchorOrigin: { vertical: 'top', horizontal: 'center' },
    transformOrigin: { vertical: 'bottom', horizontal: 'center' },
  },
  right: {
    anchorOrigin: { vertical: 'center', horizontal: 'right' },
    transformOrigin: { vertical: 'center', horizontal: 'left' },
  },
  left: {
    anchorOrigin: { vertical: 'center', horizontal: 'left' },
    transformOrigin: { vertical: 'center', horizontal: 'right' },
  },
};

function getCenterAnchorPosition() {
  if (!isBrowser) {
    return { top: 260, left: 420 };
  }
  return {
    top: Math.max(Math.round(window.innerHeight * 0.5), 140),
    left: Math.max(Math.round(window.innerWidth * 0.5), 220),
  };
}

export default function GuidedTour({
  open,
  steps = [],
  onFinish,
  onSkip,
}) {
  const { t } = useTranslation();
  const [activeStep, setActiveStep] = useState(0);
  const [anchorEl, setAnchorEl] = useState(null);
  const [highlightRect, setHighlightRect] = useState(null);
  const currentStep = steps[activeStep];
  const isLast = activeStep >= steps.length - 1;
  const hasAnchor = Boolean(anchorEl);
  const fallbackPosition = getCenterAnchorPosition();
  const placementConfig = placementMap[currentStep?.placement] || placementMap.bottom;

  const resolveAnchor = useCallback(() => {
    if (!open || !currentStep?.target || !isBrowser) {
      setAnchorEl(null);
      setHighlightRect(null);
      return;
    }

    const node = document.querySelector(currentStep.target);
    if (!node) {
      setAnchorEl(null);
      setHighlightRect(null);
      return;
    }

    setAnchorEl(node);
    const rect = node.getBoundingClientRect();
    setHighlightRect({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
    });
  }, [open, currentStep]);

  useEffect(() => {
    if (!open) {
      setActiveStep(0);
      setAnchorEl(null);
      setHighlightRect(null);
      return;
    }
    resolveAnchor();
  }, [open, resolveAnchor]);

  useEffect(() => {
    if (!open || !isBrowser) return undefined;
    resolveAnchor();
    const handleViewportChange = () => resolveAnchor();
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [open, activeStep, resolveAnchor]);

  useEffect(() => {
    if (!open || !anchorEl) return;
    anchorEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
  }, [open, anchorEl, activeStep]);

  const handleNext = () => {
    if (isLast) {
      onFinish?.();
      return;
    }
    setActiveStep((prev) => Math.min(prev + 1, steps.length - 1));
  };

  const handlePrevious = () => {
    setActiveStep((prev) => Math.max(prev - 1, 0));
  };

  if (!open || !currentStep) return null;

  return (
    <>
      <Backdrop
        open={open}
        sx={(theme) => ({
          zIndex: theme.zIndex.modal - 1,
          backgroundColor: alpha(theme.palette.common.black, 0.5),
        })}
      />

      {highlightRect && (
        <Box
          sx={(theme) => ({
            position: 'fixed',
            top: highlightRect.top - 6,
            left: highlightRect.left - 6,
            width: highlightRect.width + 12,
            height: highlightRect.height + 12,
            borderRadius: '10px',
            border: '2px solid',
            borderColor: alpha(theme.palette.primary.main, 0.8),
            boxShadow: `0 0 0 9999px ${alpha(theme.palette.common.black, 0.48)}`,
            pointerEvents: 'none',
            zIndex: theme.zIndex.modal,
            transition: 'all 180ms ease',
          })}
        />
      )}

      <Popover
        open={open}
        anchorEl={hasAnchor ? anchorEl : null}
        anchorReference={hasAnchor ? 'anchorEl' : 'anchorPosition'}
        anchorPosition={hasAnchor ? undefined : fallbackPosition}
        anchorOrigin={placementConfig.anchorOrigin}
        transformOrigin={placementConfig.transformOrigin}
        onClose={onSkip}
        disableRestoreFocus
        slotProps={{
          paper: {
            sx: (theme) => ({
              mt: 1,
              p: 2,
              maxWidth: 360,
              borderRadius: '12px',
              border: '1px solid',
              borderColor: alpha(theme.palette.text.primary, 0.14),
              boxShadow: `0 18px 40px ${alpha(theme.palette.common.black, 0.28)}`,
              backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.98)} 0%, ${theme.palette.background.paper} 100%)`,
            }),
          },
        }}
      >
        <Paper elevation={0} sx={{ background: 'transparent' }}>
          <Typography variant="caption" color="text.secondary">
            {t('onboardingTour.progress', { current: activeStep + 1, total: steps.length })}
          </Typography>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mt: 0.5 }}>
            {currentStep.title}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.6 }}>
            {currentStep.content}
          </Typography>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2 }}>
            <Button size="small" color="inherit" onClick={onSkip}>
              {t('onboardingTour.skip')}
            </Button>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button size="small" color="inherit" disabled={activeStep === 0} onClick={handlePrevious}>
                {t('common.previous')}
              </Button>
              <Button size="small" variant="contained" onClick={handleNext}>
                {isLast ? t('onboardingTour.finish') : t('common.next')}
              </Button>
            </Box>
          </Box>
        </Paper>
      </Popover>
    </>
  );
}
