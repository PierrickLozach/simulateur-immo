import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Box, IconButton, Tooltip } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { DragIndicator, Height, OpenInFull } from '@mui/icons-material';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { useTranslation } from 'react-i18next';
import useAdminWidgetLayout from '../../hooks/useAdminWidgetLayout';

const BREAKPOINTS = ['xs', 'sm', 'md', 'lg', 'xl'];
const BREAKPOINT_MIN_WIDTH = {
  xs: 0,
  sm: 600,
  md: 900,
  lg: 1200,
  xl: 1536,
};
const MIN_WIDGET_HEIGHT = 200;
const MAX_WIDGET_HEIGHT = 2000;

function clampGridSpan(rawSpan, fallback = null) {
  const parsed = Number(rawSpan);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(12, Math.max(1, Math.round(parsed)));
}

function clampWidgetHeight(rawHeight, fallback = null) {
  const parsed = Number(rawHeight);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(MAX_WIDGET_HEIGHT, Math.max(MIN_WIDGET_HEIGHT, Math.round(parsed)));
}

function normalizeSpanMap(rawSpan) {
  if (typeof rawSpan === 'number' || typeof rawSpan === 'string') {
    const span = clampGridSpan(rawSpan, 12);
    return {
      xs: span,
      sm: span,
      md: span,
      lg: span,
      xl: span,
    };
  }

  const source = rawSpan && typeof rawSpan === 'object' ? rawSpan : {};
  const normalized = {};
  BREAKPOINTS.forEach((breakpoint) => {
    const span = clampGridSpan(source[breakpoint]);
    if (span) normalized[breakpoint] = span;
  });

  if (!normalized.xs) normalized.xs = 12;
  return normalized;
}

function mergeSpanMaps(baseSpan, overrideSpan) {
  const base = normalizeSpanMap(baseSpan);
  if (!overrideSpan || typeof overrideSpan !== 'object' || Array.isArray(overrideSpan)) {
    return base;
  }

  const merged = { ...base };
  BREAKPOINTS.forEach((breakpoint) => {
    const span = clampGridSpan(overrideSpan[breakpoint]);
    if (span) merged[breakpoint] = span;
  });
  return merged;
}

function normalizeHeightMap(rawHeight) {
  if (typeof rawHeight === 'number' || typeof rawHeight === 'string') {
    const height = clampWidgetHeight(rawHeight);
    if (!height) return {};
    return {
      xs: height,
      sm: height,
      md: height,
      lg: height,
      xl: height,
    };
  }

  if (!rawHeight || typeof rawHeight !== 'object' || Array.isArray(rawHeight)) {
    return {};
  }

  const normalized = {};
  BREAKPOINTS.forEach((breakpoint) => {
    const height = clampWidgetHeight(rawHeight[breakpoint]);
    if (height) normalized[breakpoint] = height;
  });
  return normalized;
}

function mergeHeightMaps(baseHeight, overrideHeight) {
  const base = normalizeHeightMap(baseHeight);
  if (!overrideHeight || typeof overrideHeight !== 'object' || Array.isArray(overrideHeight)) {
    return base;
  }

  const merged = { ...base };
  BREAKPOINTS.forEach((breakpoint) => {
    const height = clampWidgetHeight(overrideHeight[breakpoint]);
    if (height) merged[breakpoint] = height;
  });
  return merged;
}

function resolveActiveBreakpoint(viewportWidth) {
  if (viewportWidth >= BREAKPOINT_MIN_WIDTH.xl) return 'xl';
  if (viewportWidth >= BREAKPOINT_MIN_WIDTH.lg) return 'lg';
  if (viewportWidth >= BREAKPOINT_MIN_WIDTH.md) return 'md';
  if (viewportWidth >= BREAKPOINT_MIN_WIDTH.sm) return 'sm';
  return 'xs';
}

function getSpanAtBreakpoint(spanMap, breakpoint) {
  const normalized = normalizeSpanMap(spanMap);
  let activeSpan = clampGridSpan(normalized.xs, 12);

  for (const currentBreakpoint of BREAKPOINTS) {
    const span = clampGridSpan(normalized[currentBreakpoint]);
    if (span) activeSpan = span;
    if (currentBreakpoint === breakpoint) break;
  }

  return activeSpan;
}

function getHeightAtBreakpoint(heightMap, breakpoint) {
  const normalized = normalizeHeightMap(heightMap);
  let activeHeight = null;

  for (const currentBreakpoint of BREAKPOINTS) {
    const height = clampWidgetHeight(normalized[currentBreakpoint]);
    if (height) activeHeight = height;
    if (currentBreakpoint === breakpoint) break;
  }

  return activeHeight;
}

function getGridColumnSx(spanMap) {
  const normalized = normalizeSpanMap(spanMap);
  const gridColumn = {};

  BREAKPOINTS.forEach((breakpoint) => {
    const span = clampGridSpan(normalized[breakpoint]);
    if (span) gridColumn[breakpoint] = `span ${span}`;
  });

  if (!gridColumn.xs) gridColumn.xs = 'span 12';
  return gridColumn;
}

function toTranslateOnlyTransform(transform) {
  if (!transform) return undefined;
  const x = Number.isFinite(transform.x) ? transform.x : 0;
  const y = Number.isFinite(transform.y) ? transform.y : 0;
  return `translate3d(${x}px, ${y}px, 0)`;
}

function areOrdersEqual(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right)) return false;
  if (left.length !== right.length) return false;

  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return false;
  }

  return true;
}

export function AdminWidget({ children }) {
  return children;
}

function SortableWidget({
  id,
  spanMap,
  heightMap,
  children,
  activeBreakpoint,
  containerWidth,
  onWidthResizePreview,
  onWidthResizeCommit,
  onHeightResizePreview,
  onHeightResizeCommit,
}) {
  const theme = useTheme();
  const { i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');
  const isMobile = activeBreakpoint === 'xs';
  const [isResizing, setIsResizing] = useState(false);
  const widgetRef = useRef(null);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  const setRefs = useCallback((node) => {
    widgetRef.current = node;
    setNodeRef(node);
  }, [setNodeRef]);

  const activeHeight = getHeightAtBreakpoint(heightMap, activeBreakpoint);

  const handleWidthResizeStart = useCallback((event) => {
    if (isMobile) return;

    event.preventDefault();
    event.stopPropagation();

    const startX = Number(event.clientX || 0);
    const availableWidth = containerWidth > 0
      ? containerWidth
      : (typeof window !== 'undefined' ? window.innerWidth : 1200);
    const startSpan = getSpanAtBreakpoint(spanMap, activeBreakpoint);
    let latestSpan = startSpan;
    let stopped = false;
    let previousUserSelect = '';

    const stopResize = () => {
      if (stopped) return;
      stopped = true;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopResize);
      window.removeEventListener('pointercancel', stopResize);

      if (typeof document !== 'undefined') {
        document.body.style.userSelect = previousUserSelect;
      }
      setIsResizing(false);
      onWidthResizeCommit(id, activeBreakpoint, latestSpan);
    };

    const handlePointerMove = (moveEvent) => {
      const deltaX = Number(moveEvent.clientX || 0) - startX;
      const columnsMoved = Math.round(deltaX / Math.max(availableWidth / 12, 1));
      const nextSpan = clampGridSpan(startSpan + columnsMoved, startSpan);
      if (nextSpan === latestSpan) return;

      latestSpan = nextSpan;
      onWidthResizePreview(id, activeBreakpoint, nextSpan);
    };

    if (typeof document !== 'undefined') {
      previousUserSelect = document.body.style.userSelect;
      document.body.style.userSelect = 'none';
    }
    setIsResizing(true);

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', stopResize);
    window.addEventListener('pointercancel', stopResize);
  }, [
    activeBreakpoint,
    containerWidth,
    id,
    isMobile,
    onWidthResizeCommit,
    onWidthResizePreview,
    spanMap,
  ]);

  const handleHeightResizeStart = useCallback((event) => {
    if (isMobile) return;

    event.preventDefault();
    event.stopPropagation();

    const startY = Number(event.clientY || 0);
    const measuredHeight = widgetRef.current?.getBoundingClientRect?.().height;
    const startHeight = clampWidgetHeight(
      measuredHeight || getHeightAtBreakpoint(heightMap, activeBreakpoint) || MIN_WIDGET_HEIGHT,
      MIN_WIDGET_HEIGHT
    );
    let naturalHeight = 0;
    const node = widgetRef.current;
    const cardNode = node?.querySelector?.('[data-admin-widget-card]');
    if (node) {
      // Measure at "auto" height so the minimum resize floor tracks intrinsic
      // content size instead of the currently forced widget height.
      const previousNodeHeight = node.style.height;
      const previousNodeOverflow = node.style.overflow;
      const previousCardHeight = cardNode?.style?.height || '';
      const chartFrames = Array.from(
        node.querySelectorAll('[data-admin-widget-chart-frame="true"]')
      );
      const previousChartFrameStyles = chartFrames.map((frame) => ({
        frame,
        height: frame.style.height,
        minHeight: frame.style.minHeight,
        flex: frame.style.flex,
      }));

      node.style.height = 'auto';
      node.style.overflow = 'visible';
      if (cardNode) cardNode.style.height = 'auto';

      // Recharts may keep an oversized computed chart height from the previous
      // render. Force chart frames down to their configured minimum while
      // measuring so this stale value does not lock resizing.
      previousChartFrameStyles.forEach(({ frame }) => {
        const configuredMin = Math.max(
          0,
          Math.round(Number(frame.getAttribute('data-chart-min-height')) || 0)
        );
        if (configuredMin > 0) {
          frame.style.height = `${configuredMin}px`;
          frame.style.minHeight = `${configuredMin}px`;
          frame.style.flex = '0 0 auto';
        } else {
          frame.style.height = 'auto';
          frame.style.minHeight = '0px';
          frame.style.flex = '0 0 auto';
        }
      });

      const heightCandidates = [
        Number(node.scrollHeight) || 0,
        Number(node.getBoundingClientRect?.().height) || 0,
        Number(cardNode?.scrollHeight) || 0,
        Number(cardNode?.getBoundingClientRect?.().height) || 0,
      ].filter((value) => Number.isFinite(value) && value > 0);
      naturalHeight = heightCandidates.length > 0
        ? Math.max(...heightCandidates)
        : 0;

      previousChartFrameStyles.forEach(({ frame, height, minHeight, flex }) => {
        frame.style.height = height;
        frame.style.minHeight = minHeight;
        frame.style.flex = flex;
      });
      if (cardNode) cardNode.style.height = previousCardHeight;
      node.style.overflow = previousNodeOverflow;
      node.style.height = previousNodeHeight;
    }
    const minimumHeight = Math.max(
      MIN_WIDGET_HEIGHT,
      Math.round(Number(naturalHeight || measuredHeight || startHeight))
    );
    let latestHeight = Math.max(startHeight, minimumHeight);
    let stopped = false;
    let previousUserSelect = '';

    const stopResize = () => {
      if (stopped) return;
      stopped = true;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopResize);
      window.removeEventListener('pointercancel', stopResize);

      if (typeof document !== 'undefined') {
        document.body.style.userSelect = previousUserSelect;
      }
      setIsResizing(false);
      onHeightResizeCommit(id, activeBreakpoint, latestHeight);
    };

    const handlePointerMove = (moveEvent) => {
      const deltaY = Number(moveEvent.clientY || 0) - startY;
      const nextHeight = clampWidgetHeight(startHeight + deltaY, startHeight);
      if (!nextHeight) return;
      const boundedHeight = Math.max(nextHeight, minimumHeight);
      if (boundedHeight === latestHeight) return;

      latestHeight = boundedHeight;
      onHeightResizePreview(id, activeBreakpoint, boundedHeight);
    };

    if (typeof document !== 'undefined') {
      previousUserSelect = document.body.style.userSelect;
      document.body.style.userSelect = 'none';
    }
    setIsResizing(true);

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', stopResize);
    window.addEventListener('pointercancel', stopResize);
  }, [
    activeBreakpoint,
    heightMap,
    id,
    isMobile,
    onHeightResizeCommit,
    onHeightResizePreview,
  ]);

  return (
    <Box
      ref={setRefs}
      style={{
        transform: toTranslateOnlyTransform(transform),
        transition: isResizing ? 'none' : (transition || 'transform 220ms cubic-bezier(0.2, 0, 0, 1)'),
      }}
      sx={{
        position: 'relative',
        minWidth: 0,
        gridColumn: getGridColumnSx(spanMap),
        ...(activeHeight ? { height: `${activeHeight}px`, overflow: 'hidden' } : {}),
        zIndex: isDragging ? 20 : 1,
        opacity: isDragging ? 0.96 : 1,
        filter: isDragging ? `drop-shadow(0 14px 22px ${alpha(theme.palette.common.black, 0.22)})` : 'none',
        ...(activeHeight ? {
          '& [data-admin-widget-card]': {
            height: '100%',
          },
        } : {}),
        '@media (hover: hover)': {
          '& .admin-widget-control': {
            opacity: (isDragging || isResizing) ? 1 : 0,
            pointerEvents: (isDragging || isResizing) ? 'auto' : 'none',
          },
          '&:hover .admin-widget-control, &:focus-within .admin-widget-control': {
            opacity: 1,
            pointerEvents: 'auto',
          },
          '& .admin-widget-control:hover, & .admin-widget-control:focus-visible': {
            opacity: 1,
            pointerEvents: 'auto',
          },
        },
      }}
    >
      <Tooltip title={isFr ? 'Glisser pour déplacer le widget' : 'Drag to move widget'}>
        <IconButton
          className="admin-widget-control"
          size="small"
          {...attributes}
          {...listeners}
          aria-label={isFr ? 'Déplacer le widget' : 'Move widget'}
          sx={{
            position: 'absolute',
            top: -12,
            left: -12,
            zIndex: 9,
            width: 30,
            height: 30,
            cursor: isDragging ? 'grabbing' : 'grab',
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: alpha(theme.palette.background.default, 0.92),
            color: 'text.secondary',
            touchAction: 'none',
            boxShadow: `0 4px 12px ${alpha(theme.palette.common.black, 0.24)}`,
            transition: 'opacity 140ms ease, background-color 140ms ease, color 140ms ease',
            '&:hover': {
              bgcolor: alpha(theme.palette.background.paper, 1),
              color: 'text.primary',
            },
            '&:active': {
              cursor: 'grabbing',
            },
          }}
        >
          <DragIndicator sx={{ fontSize: 18 }} />
        </IconButton>
      </Tooltip>

      <Tooltip title={isMobile ? (isFr ? 'Redimensionnement sur desktop uniquement' : 'Resize is available on desktop') : (isFr ? 'Glisser horizontalement pour redimensionner le widget' : 'Drag horizontally to resize widget')}>
        <span>
          <IconButton
            className="admin-widget-control"
            size="small"
            onPointerDown={handleWidthResizeStart}
            aria-label={isFr ? 'Redimensionner le widget en largeur' : 'Resize widget width'}
            disabled={isMobile}
            sx={{
              position: 'absolute',
              right: -12,
              bottom: -12,
              zIndex: 9,
              width: 30,
              height: 30,
              cursor: isMobile ? 'not-allowed' : 'ew-resize',
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: alpha(theme.palette.background.default, 0.92),
              color: 'text.secondary',
              touchAction: 'none',
              boxShadow: `0 4px 12px ${alpha(theme.palette.common.black, 0.24)}`,
              transition: 'opacity 140ms ease, background-color 140ms ease, color 140ms ease',
              '&:hover': {
                bgcolor: alpha(theme.palette.background.paper, 1),
                color: 'text.primary',
              },
            }}
          >
            <OpenInFull sx={{ fontSize: 16, transform: 'rotate(45deg)' }} />
          </IconButton>
        </span>
      </Tooltip>

      <Tooltip title={isMobile ? (isFr ? 'Redimensionnement sur desktop uniquement' : 'Resize is available on desktop') : (isFr ? 'Glisser verticalement pour redimensionner le widget' : 'Drag vertically to resize widget')}>
        <span>
          <IconButton
            className="admin-widget-control"
            size="small"
            onPointerDown={handleHeightResizeStart}
            aria-label={isFr ? 'Redimensionner le widget en hauteur' : 'Resize widget height'}
            disabled={isMobile}
            sx={{
              position: 'absolute',
              left: '50%',
              bottom: -12,
              transform: 'translateX(-50%)',
              zIndex: 9,
              width: 30,
              height: 30,
              cursor: isMobile ? 'not-allowed' : 'ns-resize',
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: alpha(theme.palette.background.default, 0.92),
              color: 'text.secondary',
              touchAction: 'none',
              boxShadow: `0 4px 12px ${alpha(theme.palette.common.black, 0.24)}`,
              transition: 'opacity 140ms ease, background-color 140ms ease, color 140ms ease',
              '&:hover': {
                bgcolor: alpha(theme.palette.background.paper, 1),
                color: 'text.primary',
              },
            }}
          >
            <Height sx={{ fontSize: 15 }} />
          </IconButton>
        </span>
      </Tooltip>

      {children}
    </Box>
  );
}

export default function AdminWidgetGrid({
  pageKey,
  children,
  gap = 2.2,
  sx = {},
}) {
  const childItems = useMemo(() => (
    Children.toArray(children)
      .filter((child) => isValidElement(child) && child.props?.id)
      .map((child) => ({
        id: String(child.props.id),
        defaultColSpan: normalizeSpanMap(child.props.colSpan || { xs: 12 }),
        content: child.props.children,
      }))
  ), [children]);

  const widgetIds = useMemo(() => childItems.map((item) => item.id), [childItems]);
  const widgetById = useMemo(
    () => Object.fromEntries(childItems.map((item) => [item.id, item])),
    [childItems]
  );
  const defaultSpanById = useMemo(
    () => Object.fromEntries(childItems.map((item) => [item.id, item.defaultColSpan])),
    [childItems]
  );

  const {
    order,
    setOrder,
    widgetSpans,
    setWidgetSpan,
    widgetHeights,
    setWidgetHeight,
  } = useAdminWidgetLayout(pageKey, widgetIds);
  const [draftOrder, setDraftOrder] = useState(null);
  const activeOrder = draftOrder || order;
  const orderedItems = useMemo(
    () => activeOrder.map((id) => widgetById[id]).filter(Boolean),
    [activeOrder, widgetById]
  );

  const [draggingId, setDraggingId] = useState('');
  const [previewSpans, setPreviewSpans] = useState({});
  const [previewHeights, setPreviewHeights] = useState({});
  const [viewportWidth, setViewportWidth] = useState(() => (
    typeof window !== 'undefined' ? window.innerWidth : BREAKPOINT_MIN_WIDTH.xl
  ));
  const [containerWidth, setContainerWidth] = useState(0);
  const gridRef = useRef(null);

  const activeBreakpoint = useMemo(
    () => resolveActiveBreakpoint(viewportWidth),
    [viewportWidth]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const node = gridRef.current;
    if (!node) return undefined;

    const syncWidth = () => {
      const nextWidth = node.getBoundingClientRect().width;
      setContainerWidth((current) => (Math.abs(current - nextWidth) < 1 ? current : nextWidth));
    };
    syncWidth();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', syncWidth);
      return () => window.removeEventListener('resize', syncWidth);
    }

    const observer = new ResizeObserver(syncWidth);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setPreviewSpans({});
    setPreviewHeights({});
  }, [pageKey]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const collisionDetection = useCallback((args) => {
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length > 0) return pointerCollisions;

    const cornerCollisions = closestCorners(args);
    if (cornerCollisions.length > 0) return cornerCollisions;

    return closestCenter(args);
  }, []);

  const moveWidgetInOrder = useCallback((sourceOrder, activeId, overId) => {
    if (!Array.isArray(sourceOrder)) return sourceOrder;
    if (!activeId || !overId || activeId === overId) return sourceOrder;

    const oldIndex = sourceOrder.indexOf(String(activeId));
    const newIndex = sourceOrder.indexOf(String(overId));
    if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return sourceOrder;

    return arrayMove(sourceOrder, oldIndex, newIndex);
  }, []);

  const handleDragEnd = (event) => {
    const { active, over } = event;
    const sourceOrder = draftOrder || order;
    const nextOrder = moveWidgetInOrder(sourceOrder, active?.id, over?.id);

    setDraggingId('');
    setDraftOrder(null);
    if (!areOrdersEqual(order, nextOrder)) {
      setOrder(nextOrder);
    }
  };

  const handleDragOver = (event) => {
    const { active, over } = event;
    if (!active?.id || !over?.id || active.id === over.id) return;

    setDraftOrder((currentDraft) => {
      const sourceOrder = currentDraft || order;
      const nextOrder = moveWidgetInOrder(sourceOrder, active.id, over.id);
      return areOrdersEqual(sourceOrder, nextOrder) ? sourceOrder : nextOrder;
    });
  };

  const handleResizePreview = useCallback((widgetId, breakpoint, nextSpan) => {
    const normalizedWidgetId = String(widgetId || '');
    const normalizedBreakpoint = String(breakpoint || '');
    const normalizedSpan = clampGridSpan(nextSpan);
    if (!normalizedWidgetId || !BREAKPOINTS.includes(normalizedBreakpoint) || !normalizedSpan) return;

    setPreviewSpans((current) => ({
      ...current,
      [normalizedWidgetId]: {
        ...(current[normalizedWidgetId] || {}),
        [normalizedBreakpoint]: normalizedSpan,
      },
    }));
  }, []);

  const handleResizeCommit = useCallback((widgetId, breakpoint, nextSpan) => {
    const normalizedWidgetId = String(widgetId || '');
    const normalizedBreakpoint = String(breakpoint || '');
    const normalizedSpan = clampGridSpan(nextSpan);
    if (!normalizedWidgetId || !BREAKPOINTS.includes(normalizedBreakpoint) || !normalizedSpan) return;

    const defaultSpan = defaultSpanById[normalizedWidgetId] || { xs: 12 };
    const currentOverride = widgetSpans[normalizedWidgetId] || {};
    const nextOverride = {
      ...currentOverride,
      [normalizedBreakpoint]: normalizedSpan,
    };

    const cleanedOverride = {};
    BREAKPOINTS.forEach((currentBreakpoint) => {
      const candidate = clampGridSpan(nextOverride[currentBreakpoint]);
      if (!candidate) return;
      const defaultValue = getSpanAtBreakpoint(defaultSpan, currentBreakpoint);
      if (candidate !== defaultValue) {
        cleanedOverride[currentBreakpoint] = candidate;
      }
    });

    setWidgetSpan(normalizedWidgetId, cleanedOverride);
    setPreviewSpans((current) => {
      const nextPreview = { ...current };
      delete nextPreview[normalizedWidgetId];
      return nextPreview;
    });
  }, [defaultSpanById, setWidgetSpan, widgetSpans]);

  const handleHeightResizePreview = useCallback((widgetId, breakpoint, nextHeight) => {
    const normalizedWidgetId = String(widgetId || '');
    const normalizedBreakpoint = String(breakpoint || '');
    const normalizedHeight = clampWidgetHeight(nextHeight);
    if (!normalizedWidgetId || !BREAKPOINTS.includes(normalizedBreakpoint) || !normalizedHeight) return;

    setPreviewHeights((current) => ({
      ...current,
      [normalizedWidgetId]: {
        ...(current[normalizedWidgetId] || {}),
        [normalizedBreakpoint]: normalizedHeight,
      },
    }));
  }, []);

  const handleHeightResizeCommit = useCallback((widgetId, breakpoint, nextHeight) => {
    const normalizedWidgetId = String(widgetId || '');
    const normalizedBreakpoint = String(breakpoint || '');
    const normalizedHeight = clampWidgetHeight(nextHeight);
    if (!normalizedWidgetId || !BREAKPOINTS.includes(normalizedBreakpoint) || !normalizedHeight) return;

    const currentOverride = widgetHeights[normalizedWidgetId] || {};
    const nextOverride = {
      ...currentOverride,
      [normalizedBreakpoint]: normalizedHeight,
    };

    const cleanedOverride = {};
    BREAKPOINTS.forEach((currentBreakpoint) => {
      const candidate = clampWidgetHeight(nextOverride[currentBreakpoint]);
      if (candidate) cleanedOverride[currentBreakpoint] = candidate;
    });

    setWidgetHeight(normalizedWidgetId, cleanedOverride);
    setPreviewHeights((current) => {
      const nextPreview = { ...current };
      delete nextPreview[normalizedWidgetId];
      return nextPreview;
    });
  }, [setWidgetHeight, widgetHeights]);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={(event) => {
        setDraggingId(String(event?.active?.id || ''));
        setDraftOrder(order);
      }}
      onDragOver={handleDragOver}
      onDragCancel={() => {
        setDraggingId('');
        setDraftOrder(null);
      }}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={activeOrder} strategy={rectSortingStrategy}>
        <Box
          ref={gridRef}
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
            gridAutoFlow: 'row dense',
            gap,
            alignItems: 'start',
            '& [data-admin-widget-card]': {
              width: '100%',
              maxWidth: '100%',
              boxSizing: 'border-box',
              overflow: 'hidden',
              borderRadius: '4px !important',
              transition: draggingId ? 'box-shadow 180ms ease' : 'none',
            },
            '& .MuiTableContainer-root': {
              width: '100%',
              overflowX: 'auto',
            },
            ...sx,
          }}
        >
          {orderedItems.map((item) => {
            const baseSpan = mergeSpanMaps(item.defaultColSpan, widgetSpans[item.id]);
            const activeSpan = mergeSpanMaps(baseSpan, previewSpans[item.id]);
            const baseHeight = mergeHeightMaps({}, widgetHeights[item.id]);
            const activeHeight = mergeHeightMaps(baseHeight, previewHeights[item.id]);

            return (
              <SortableWidget
                key={item.id}
                id={item.id}
                spanMap={activeSpan}
                heightMap={activeHeight}
                activeBreakpoint={activeBreakpoint}
                containerWidth={containerWidth}
                onWidthResizePreview={handleResizePreview}
                onWidthResizeCommit={handleResizeCommit}
                onHeightResizePreview={handleHeightResizePreview}
                onHeightResizeCommit={handleHeightResizeCommit}
              >
                {item.content}
              </SortableWidget>
            );
          })}
        </Box>
      </SortableContext>
    </DndContext>
  );
}
