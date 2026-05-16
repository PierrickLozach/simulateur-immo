import { Box } from '@mui/material';

/**
 * Shared chart container for resizable admin widgets.
 * Keeps charts responsive by letting them grow/shrink with widget height.
 */
export default function AdminWidgetChartFrame({ children, minHeight = 220, sx = {} }) {
  return (
    <Box
      data-admin-widget-chart-frame="true"
      data-chart-min-height={Math.max(0, Number(minHeight) || 0)}
      sx={{
        minHeight,
        flex: 1,
        minWidth: 0,
        width: '100%',
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}
