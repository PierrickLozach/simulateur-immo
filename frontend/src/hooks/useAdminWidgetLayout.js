import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSnackbar } from 'notistack';
import { useAuth } from '../contexts/AuthContext';
import { userApi } from '../utils/api';

const MAX_LAYOUT_PAGES = 40;
const MAX_WIDGETS_PER_PAGE = 80;
const MAX_KEY_LENGTH = 96;
const BREAKPOINTS = ['xs', 'sm', 'md', 'lg', 'xl'];
const MIN_WIDGET_HEIGHT = 200;
const MAX_WIDGET_HEIGHT = 2000;

function clampGridSpan(rawSpan) {
  const parsed = Number(rawSpan);
  if (!Number.isFinite(parsed)) return null;
  return Math.min(12, Math.max(1, Math.round(parsed)));
}

function clampWidgetHeight(rawHeight) {
  const parsed = Number(rawHeight);
  if (!Number.isFinite(parsed)) return null;
  return Math.min(MAX_WIDGET_HEIGHT, Math.max(MIN_WIDGET_HEIGHT, Math.round(parsed)));
}

function normalizeLayoutsMap(rawLayouts) {
  if (!rawLayouts || typeof rawLayouts !== 'object' || Array.isArray(rawLayouts)) {
    return {};
  }

  const entries = Object.entries(rawLayouts).slice(0, MAX_LAYOUT_PAGES);
  const normalized = {};

  entries.forEach(([pageKey, pageLayout]) => {
    const normalizedPageKey = String(pageKey || '').trim().slice(0, MAX_KEY_LENGTH);
    if (!normalizedPageKey) return;

    let pageOrder = [];
    let rawSpans = {};
    let rawHeights = {};

    if (Array.isArray(pageLayout)) {
      pageOrder = pageLayout;
    } else if (pageLayout && typeof pageLayout === 'object' && !Array.isArray(pageLayout)) {
      pageOrder = Array.isArray(pageLayout.order) ? pageLayout.order : [];
      rawSpans = pageLayout.spans && typeof pageLayout.spans === 'object' ? pageLayout.spans : {};
      rawHeights = pageLayout.heights && typeof pageLayout.heights === 'object'
        ? pageLayout.heights
        : {};
    } else {
      return;
    }

    const dedupedOrder = [];
    pageOrder.slice(0, MAX_WIDGETS_PER_PAGE).forEach((widgetId) => {
      const normalizedWidgetId = String(widgetId || '').trim().slice(0, MAX_KEY_LENGTH);
      if (!normalizedWidgetId || dedupedOrder.includes(normalizedWidgetId)) return;
      dedupedOrder.push(normalizedWidgetId);
    });

    if (dedupedOrder.length === 0) return;

    const allowedWidgetIds = new Set(dedupedOrder);
    const spans = {};
    Object.entries(rawSpans || {})
      .slice(0, MAX_WIDGETS_PER_PAGE)
      .forEach(([widgetId, rawSpanConfig]) => {
        const normalizedWidgetId = String(widgetId || '').trim().slice(0, MAX_KEY_LENGTH);
        if (!normalizedWidgetId || !allowedWidgetIds.has(normalizedWidgetId)) return;
        if (!rawSpanConfig || typeof rawSpanConfig !== 'object' || Array.isArray(rawSpanConfig)) return;

        const nextSpanConfig = {};
        BREAKPOINTS.forEach((breakpoint) => {
          const span = clampGridSpan(rawSpanConfig[breakpoint]);
          if (span) nextSpanConfig[breakpoint] = span;
        });

        if (Object.keys(nextSpanConfig).length > 0) {
          spans[normalizedWidgetId] = nextSpanConfig;
        }
      });

    normalized[normalizedPageKey] = {
      order: dedupedOrder,
      spans,
      heights: normalizeWidgetHeights(rawHeights, dedupedOrder),
    };
  });

  return normalized;
}

function normalizeWidgetOrder(rawOrder, allowedWidgetIds) {
  const allowed = Array.isArray(allowedWidgetIds)
    ? allowedWidgetIds.map((id) => String(id || '').trim()).filter(Boolean)
    : [];

  if (allowed.length === 0) return [];

  const selected = Array.isArray(rawOrder)
    ? rawOrder.map((id) => String(id || '').trim()).filter(Boolean)
    : [];

  const normalized = [];
  selected.forEach((id) => {
    if (!allowed.includes(id) || normalized.includes(id)) return;
    normalized.push(id);
  });
  allowed.forEach((id) => {
    if (!normalized.includes(id)) normalized.push(id);
  });
  return normalized;
}

function normalizeWidgetSpans(rawSpans, allowedWidgetIds) {
  if (!rawSpans || typeof rawSpans !== 'object' || Array.isArray(rawSpans)) {
    return {};
  }

  const allowed = new Set(
    Array.isArray(allowedWidgetIds)
      ? allowedWidgetIds.map((id) => String(id || '').trim()).filter(Boolean)
      : []
  );
  if (allowed.size === 0) return {};

  const normalized = {};
  Object.entries(rawSpans)
    .slice(0, MAX_WIDGETS_PER_PAGE)
    .forEach(([widgetId, rawSpanConfig]) => {
      const normalizedWidgetId = String(widgetId || '').trim().slice(0, MAX_KEY_LENGTH);
      if (!normalizedWidgetId || !allowed.has(normalizedWidgetId)) return;

      const nextSpanConfig = {};
      if (typeof rawSpanConfig === 'number' || typeof rawSpanConfig === 'string') {
        const span = clampGridSpan(rawSpanConfig);
        if (span) nextSpanConfig.lg = span;
      } else if (rawSpanConfig && typeof rawSpanConfig === 'object' && !Array.isArray(rawSpanConfig)) {
        BREAKPOINTS.forEach((breakpoint) => {
          const span = clampGridSpan(rawSpanConfig[breakpoint]);
          if (span) nextSpanConfig[breakpoint] = span;
        });
      }

      if (Object.keys(nextSpanConfig).length > 0) {
        normalized[normalizedWidgetId] = nextSpanConfig;
      }
    });

  return normalized;
}

function normalizeWidgetHeights(rawHeights, allowedWidgetIds) {
  if (!rawHeights || typeof rawHeights !== 'object' || Array.isArray(rawHeights)) {
    return {};
  }

  const allowed = new Set(
    Array.isArray(allowedWidgetIds)
      ? allowedWidgetIds.map((id) => String(id || '').trim()).filter(Boolean)
      : []
  );
  if (allowed.size === 0) return {};

  const normalized = {};
  Object.entries(rawHeights)
    .slice(0, MAX_WIDGETS_PER_PAGE)
    .forEach(([widgetId, rawHeightConfig]) => {
      const normalizedWidgetId = String(widgetId || '').trim().slice(0, MAX_KEY_LENGTH);
      if (!normalizedWidgetId || !allowed.has(normalizedWidgetId)) return;

      const nextHeightConfig = {};
      if (typeof rawHeightConfig === 'number' || typeof rawHeightConfig === 'string') {
        const height = clampWidgetHeight(rawHeightConfig);
        if (height) nextHeightConfig.lg = height;
      } else if (rawHeightConfig && typeof rawHeightConfig === 'object' && !Array.isArray(rawHeightConfig)) {
        BREAKPOINTS.forEach((breakpoint) => {
          const height = clampWidgetHeight(rawHeightConfig[breakpoint]);
          if (height) nextHeightConfig[breakpoint] = height;
        });
      }

      if (Object.keys(nextHeightConfig).length > 0) {
        normalized[normalizedWidgetId] = nextHeightConfig;
      }
    });

  return normalized;
}

function areOrdersEqual(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right)) return false;
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

function areSpanMapsEqual(left, right) {
  const leftKeys = Object.keys(left || {}).sort();
  const rightKeys = Object.keys(right || {}).sort();
  if (!areOrdersEqual(leftKeys, rightKeys)) return false;

  return leftKeys.every((widgetId) => {
    const leftSpanConfig = left[widgetId] || {};
    const rightSpanConfig = right[widgetId] || {};
    const leftBreakpoints = Object.keys(leftSpanConfig).sort();
    const rightBreakpoints = Object.keys(rightSpanConfig).sort();
    if (!areOrdersEqual(leftBreakpoints, rightBreakpoints)) return false;

    return leftBreakpoints.every((breakpoint) => (
      clampGridSpan(leftSpanConfig[breakpoint]) === clampGridSpan(rightSpanConfig[breakpoint])
    ));
  });
}

function areHeightMapsEqual(left, right) {
  const leftKeys = Object.keys(left || {}).sort();
  const rightKeys = Object.keys(right || {}).sort();
  if (!areOrdersEqual(leftKeys, rightKeys)) return false;

  return leftKeys.every((widgetId) => {
    const leftHeightConfig = left[widgetId] || {};
    const rightHeightConfig = right[widgetId] || {};
    const leftBreakpoints = Object.keys(leftHeightConfig).sort();
    const rightBreakpoints = Object.keys(rightHeightConfig).sort();
    if (!areOrdersEqual(leftBreakpoints, rightBreakpoints)) return false;

    return leftBreakpoints.every((breakpoint) => (
      clampWidgetHeight(leftHeightConfig[breakpoint]) === clampWidgetHeight(rightHeightConfig[breakpoint])
    ));
  });
}

function sanitizeSingleWidgetSpan(rawSpanConfig) {
  const nextSpanConfig = {};
  if (!rawSpanConfig || typeof rawSpanConfig !== 'object' || Array.isArray(rawSpanConfig)) {
    return nextSpanConfig;
  }
  BREAKPOINTS.forEach((breakpoint) => {
    const span = clampGridSpan(rawSpanConfig[breakpoint]);
    if (span) nextSpanConfig[breakpoint] = span;
  });
  return nextSpanConfig;
}

function sanitizeSingleWidgetHeight(rawHeightConfig) {
  const nextHeightConfig = {};
  if (!rawHeightConfig || typeof rawHeightConfig !== 'object' || Array.isArray(rawHeightConfig)) {
    return nextHeightConfig;
  }
  BREAKPOINTS.forEach((breakpoint) => {
    const height = clampWidgetHeight(rawHeightConfig[breakpoint]);
    if (height) nextHeightConfig[breakpoint] = height;
  });
  return nextHeightConfig;
}

export default function useAdminWidgetLayout(pageKey, allowedWidgetIds) {
  const { user, isAuthenticated, updateUser } = useAuth();
  const { i18n } = useTranslation();
  const { enqueueSnackbar } = useSnackbar();
  const isFr = i18n.language?.startsWith('fr');

  const allowedIds = useMemo(
    () => normalizeWidgetOrder(allowedWidgetIds, allowedWidgetIds),
    [allowedWidgetIds]
  );
  const [order, setOrderState] = useState(() => allowedIds);
  const [widgetSpans, setWidgetSpansState] = useState({});
  const [widgetHeights, setWidgetHeightsState] = useState({});

  useEffect(() => {
    const layouts = normalizeLayoutsMap(user?.adminWidgetLayouts);
    const savedPageLayout = layouts[pageKey] || {};
    const nextOrder = normalizeWidgetOrder(savedPageLayout.order, allowedIds);
    const nextSpans = normalizeWidgetSpans(savedPageLayout.spans, nextOrder);
    const nextHeights = normalizeWidgetHeights(savedPageLayout.heights, nextOrder);

    setOrderState((current) => (areOrdersEqual(current, nextOrder) ? current : nextOrder));
    setWidgetSpansState((current) => (areSpanMapsEqual(current, nextSpans) ? current : nextSpans));
    setWidgetHeightsState((current) => (
      areHeightMapsEqual(current, nextHeights) ? current : nextHeights
    ));
  }, [allowedIds, pageKey, user?.adminWidgetLayouts]);

  const saveLayout = useCallback(async ({ nextOrderInput, nextSpansInput, nextHeightsInput }) => {
    if (!pageKey) return;

    const nextOrder = normalizeWidgetOrder(nextOrderInput, allowedIds);
    const nextSpans = normalizeWidgetSpans(nextSpansInput, nextOrder);
    const nextHeights = normalizeWidgetHeights(nextHeightsInput, nextOrder);

    setOrderState(nextOrder);
    setWidgetSpansState(nextSpans);
    setWidgetHeightsState(nextHeights);

    if (!isAuthenticated || !user?.id || nextOrder.length === 0) return;

    const currentLayouts = normalizeLayoutsMap(user?.adminWidgetLayouts);
    const currentPageLayout = currentLayouts[pageKey] || {};
    const currentPageOrder = normalizeWidgetOrder(currentPageLayout.order, allowedIds);
    const currentPageSpans = normalizeWidgetSpans(currentPageLayout.spans, currentPageOrder);
    const currentPageHeights = normalizeWidgetHeights(currentPageLayout.heights, currentPageOrder);
    if (
      areOrdersEqual(currentPageOrder, nextOrder)
      && areSpanMapsEqual(currentPageSpans, nextSpans)
      && areHeightMapsEqual(currentPageHeights, nextHeights)
    ) return;

    const nextLayouts = {
      ...currentLayouts,
      [pageKey]: {
        order: nextOrder,
        ...(Object.keys(nextSpans).length > 0 ? { spans: nextSpans } : {}),
        ...(Object.keys(nextHeights).length > 0 ? { heights: nextHeights } : {}),
      },
    };

    try {
      await userApi.updatePreferences({ adminWidgetLayouts: nextLayouts });
      updateUser({ adminWidgetLayouts: nextLayouts });
    } catch (error) {
      enqueueSnackbar(
        error?.response?.data?.error?.message
          || (isFr ? 'Impossible d’enregistrer la disposition des widgets.' : 'Failed to save widget layout.'),
        { variant: 'error' }
      );
    }
  }, [
    allowedIds,
    enqueueSnackbar,
    isAuthenticated,
    isFr,
    pageKey,
    updateUser,
    user?.adminWidgetLayouts,
    user?.id,
  ]);

  const saveOrder = useCallback((rawOrder) => (
    saveLayout({
      nextOrderInput: rawOrder,
      nextSpansInput: widgetSpans,
      nextHeightsInput: widgetHeights,
    })
  ), [saveLayout, widgetHeights, widgetSpans]);

  const saveWidgetSpan = useCallback((widgetId, rawSpanConfig) => {
    const normalizedWidgetId = String(widgetId || '').trim().slice(0, MAX_KEY_LENGTH);
    if (!normalizedWidgetId || !allowedIds.includes(normalizedWidgetId)) return;

    const nextWidgetSpan = sanitizeSingleWidgetSpan(rawSpanConfig);
    const nextSpans = {
      ...widgetSpans,
    };
    if (Object.keys(nextWidgetSpan).length > 0) {
      nextSpans[normalizedWidgetId] = nextWidgetSpan;
    } else {
      delete nextSpans[normalizedWidgetId];
    }

    saveLayout({
      nextOrderInput: order,
      nextSpansInput: nextSpans,
      nextHeightsInput: widgetHeights,
    });
  }, [allowedIds, order, saveLayout, widgetHeights, widgetSpans]);

  const saveWidgetHeight = useCallback((widgetId, rawHeightConfig) => {
    const normalizedWidgetId = String(widgetId || '').trim().slice(0, MAX_KEY_LENGTH);
    if (!normalizedWidgetId || !allowedIds.includes(normalizedWidgetId)) return;

    const nextWidgetHeight = sanitizeSingleWidgetHeight(rawHeightConfig);
    const nextHeights = {
      ...widgetHeights,
    };
    if (Object.keys(nextWidgetHeight).length > 0) {
      nextHeights[normalizedWidgetId] = nextWidgetHeight;
    } else {
      delete nextHeights[normalizedWidgetId];
    }

    saveLayout({
      nextOrderInput: order,
      nextSpansInput: widgetSpans,
      nextHeightsInput: nextHeights,
    });
  }, [allowedIds, order, saveLayout, widgetHeights, widgetSpans]);

  return {
    order,
    setOrder: saveOrder,
    widgetSpans,
    setWidgetSpan: saveWidgetSpan,
    widgetHeights,
    setWidgetHeight: saveWidgetHeight,
  };
}
