const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, badRequest, serverError } = require('../../utils/response');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const {
  applyVersionedMutation,
  buildSyncConflictResponse,
  withSyncMetadata,
} = require('../../utils/sync');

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

function sanitizeWidgetOrder(rawWidgetIds) {
  if (!Array.isArray(rawWidgetIds)) return [];

  const dedupedWidgetIds = [];
  rawWidgetIds.slice(0, MAX_WIDGETS_PER_PAGE).forEach((widgetId) => {
    const trimmedWidgetId = String(widgetId || '').trim().slice(0, MAX_KEY_LENGTH);
    if (!trimmedWidgetId || dedupedWidgetIds.includes(trimmedWidgetId)) return;
    dedupedWidgetIds.push(trimmedWidgetId);
  });
  return dedupedWidgetIds;
}

function sanitizeWidgetSpans(rawSpans, allowedWidgetIds) {
  if (!rawSpans || typeof rawSpans !== 'object' || Array.isArray(rawSpans)) {
    return {};
  }

  const allowed = new Set(Array.isArray(allowedWidgetIds) ? allowedWidgetIds : []);
  if (allowed.size === 0) return {};

  const normalizedSpans = {};
  Object.entries(rawSpans)
    .slice(0, MAX_WIDGETS_PER_PAGE)
    .forEach(([widgetId, rawSpanConfig]) => {
      const trimmedWidgetId = String(widgetId || '').trim().slice(0, MAX_KEY_LENGTH);
      if (!trimmedWidgetId || !allowed.has(trimmedWidgetId)) return;

      const nextSpanConfig = {};
      if (typeof rawSpanConfig === 'number' || typeof rawSpanConfig === 'string') {
        const legacySpan = clampGridSpan(rawSpanConfig);
        if (legacySpan) nextSpanConfig.lg = legacySpan;
      } else if (rawSpanConfig && typeof rawSpanConfig === 'object' && !Array.isArray(rawSpanConfig)) {
        BREAKPOINTS.forEach((breakpoint) => {
          const span = clampGridSpan(rawSpanConfig[breakpoint]);
          if (span) nextSpanConfig[breakpoint] = span;
        });
      }

      if (Object.keys(nextSpanConfig).length > 0) {
        normalizedSpans[trimmedWidgetId] = nextSpanConfig;
      }
    });

  return normalizedSpans;
}

function sanitizeWidgetHeights(rawHeights, allowedWidgetIds) {
  if (!rawHeights || typeof rawHeights !== 'object' || Array.isArray(rawHeights)) {
    return {};
  }

  const allowed = new Set(Array.isArray(allowedWidgetIds) ? allowedWidgetIds : []);
  if (allowed.size === 0) return {};

  const normalizedHeights = {};
  Object.entries(rawHeights)
    .slice(0, MAX_WIDGETS_PER_PAGE)
    .forEach(([widgetId, rawHeightConfig]) => {
      const trimmedWidgetId = String(widgetId || '').trim().slice(0, MAX_KEY_LENGTH);
      if (!trimmedWidgetId || !allowed.has(trimmedWidgetId)) return;

      const nextHeightConfig = {};
      if (typeof rawHeightConfig === 'number' || typeof rawHeightConfig === 'string') {
        const legacyHeight = clampWidgetHeight(rawHeightConfig);
        if (legacyHeight) nextHeightConfig.lg = legacyHeight;
      } else if (rawHeightConfig && typeof rawHeightConfig === 'object' && !Array.isArray(rawHeightConfig)) {
        BREAKPOINTS.forEach((breakpoint) => {
          const height = clampWidgetHeight(rawHeightConfig[breakpoint]);
          if (height) nextHeightConfig[breakpoint] = height;
        });
      }

      if (Object.keys(nextHeightConfig).length > 0) {
        normalizedHeights[trimmedWidgetId] = nextHeightConfig;
      }
    });

  return normalizedHeights;
}

function sanitizeAdminWidgetLayouts(value) {
  if (value === undefined) return undefined;
  if (value === null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) return null;

  const normalized = {};
  const entries = Object.entries(value).slice(0, MAX_LAYOUT_PAGES);

  entries.forEach(([pageKey, pageLayout]) => {
    const trimmedPageKey = String(pageKey || '').trim().slice(0, MAX_KEY_LENGTH);
    if (!trimmedPageKey) return;

    const rawOrder = Array.isArray(pageLayout)
      ? pageLayout
      : (pageLayout && typeof pageLayout === 'object' && !Array.isArray(pageLayout)
        ? pageLayout.order
        : null);

    const sanitizedOrder = sanitizeWidgetOrder(rawOrder);
    if (sanitizedOrder.length === 0) return;

    const rawSpans = pageLayout && typeof pageLayout === 'object' && !Array.isArray(pageLayout)
      ? pageLayout.spans
      : {};
    const sanitizedSpans = sanitizeWidgetSpans(rawSpans, sanitizedOrder);
    const rawHeights = pageLayout && typeof pageLayout === 'object' && !Array.isArray(pageLayout)
      ? pageLayout.heights
      : {};
    const sanitizedHeights = sanitizeWidgetHeights(rawHeights, sanitizedOrder);

    normalized[trimmedPageKey] = {
      order: sanitizedOrder,
      ...(Object.keys(sanitizedSpans).length > 0 ? { spans: sanitizedSpans } : {}),
      ...(Object.keys(sanitizedHeights).length > 0 ? { heights: sanitizedHeights } : {}),
    };
  });

  return normalized;
}

/**
 * Update user preferences (theme, locale, etc.).
 * PUT /api/v1/users/me/preferences
 *
 * Body: { themePreference, locale, adminWidgetLayouts }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body || {};
    const { themePreference, locale, adminWidgetLayouts } = body;

    const updateData = {};

    if (themePreference !== undefined) {
      const validThemes = ['LIGHT', 'DARK', 'SYSTEM'];
      if (!validThemes.includes(themePreference)) {
        return badRequest('Invalid theme preference. Must be LIGHT, DARK, or SYSTEM');
      }
      updateData.themePreference = themePreference;
    }

    if (locale !== undefined) {
      const supportedLocales = ['en', 'fr'];
      if (!supportedLocales.includes(locale)) {
        return badRequest('Unsupported locale');
      }
      updateData.locale = locale;
    }

    if (adminWidgetLayouts !== undefined) {
      const normalizedLayouts = sanitizeAdminWidgetLayouts(adminWidgetLayouts);
      if (normalizedLayouts === null) {
        return badRequest('Invalid admin widget layouts. Expected an object map of page -> layout settings.');
      }
      updateData.adminWidgetLayouts = normalizedLayouts;
    }

    if (Object.keys(updateData).length === 0) {
      return badRequest('No preferences to update');
    }

    const prisma = getPrismaClient();
    const oldValues = {
      themePreference: user.themePreference,
      locale: user.locale,
      adminWidgetLayouts: user.adminWidgetLayouts || {},
    };
    const syncResult = await applyVersionedMutation({
      prisma,
      event,
      userId: user.id,
      method: 'PUT',
      route: '/users/me/preferences',
      payload: updateData,
      readCurrentSnapshot: async (tx) => {
        const current = await tx.user.findUnique({
          where: { id: user.id },
          select: {
            themePreference: true,
            locale: true,
            adminWidgetLayouts: true,
          },
        });
        return current || {};
      },
      applyMutation: async (tx) => {
        const updatedUser = await tx.user.update({
          where: { id: user.id },
          data: updateData,
        });

        return {
          themePreference: updatedUser.themePreference,
          locale: updatedUser.locale,
          adminWidgetLayouts: updatedUser.adminWidgetLayouts || {},
        };
      },
    });

    if (syncResult.conflict) {
      return buildSyncConflictResponse(syncResult.conflictData);
    }

    if (!syncResult.duplicate) {
      const clientInfo = getClientInfo(event);
      await createAuditLog({
        userId: user.id,
        action: 'UPDATE_PREFERENCES',
        entity: 'user',
        entityId: user.id,
        oldValues,
        newValues: updateData,
        ...clientInfo,
      });
    }

    return success(withSyncMetadata(syncResult.data, syncResult));
  } catch (error) {
    console.error('Update preferences error:', error);
    return serverError('Failed to update preferences');
  }
};
