const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, badRequest, serverError } = require('../../utils/response');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { parseJsonBody } = require('../../utils/security');

const ALLOWED_TYPES = new Set(['PAGE_VIEW', 'UI_ACTION', 'CLIENT_ERROR', 'CLIENT_METRIC']);
const MAX_TEXT_LENGTH = 1024;
const MAX_METADATA_DEPTH = 4;
const MAX_OBJECT_KEYS = 40;
const MAX_ARRAY_ITEMS = 20;

function sanitizePath(pathValue) {
  const value = String(pathValue || '').trim();
  if (!value.startsWith('/')) return null;
  return value.slice(0, 512);
}

function sanitizeString(value, maxLength = MAX_TEXT_LENGTH) {
  const normalized = String(value || '').trim();
  return normalized.slice(0, maxLength);
}

function sanitizeMetadata(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (depth >= MAX_METADATA_DEPTH) return '[truncated]';

  if (Array.isArray(value)) {
    return value.slice(0, MAX_ARRAY_ITEMS).map((entry) => sanitizeMetadata(entry, depth + 1));
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value).slice(0, MAX_OBJECT_KEYS);
    return entries.reduce((acc, [key, entry]) => {
      const safeKey = sanitizeString(key, 120);
      if (!safeKey) return acc;
      acc[safeKey] = sanitizeMetadata(entry, depth + 1);
      return acc;
    }, {});
  }

  if (typeof value === 'string') return sanitizeString(value);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  return sanitizeString(value);
}

function resolveEventType(type) {
  switch (type) {
    case 'PAGE_VIEW':
      return { action: 'PAGE_VIEW', entity: 'page' };
    case 'UI_ACTION':
      return { action: 'UI_ACTION', entity: 'ui_action' };
    case 'CLIENT_ERROR':
      return { action: 'CLIENT_ERROR', entity: 'client_error' };
    case 'CLIENT_METRIC':
      return { action: 'CLIENT_METRIC', entity: 'client_metric' };
    default:
      return null;
  }
}

module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const { value: body, error: bodyError } = parseJsonBody(event, {});
    if (bodyError) return badRequest(bodyError);
    const type = String(body.type || 'PAGE_VIEW').toUpperCase();
    const routePath = sanitizePath(body.path);
    const metadata = body.metadata && typeof body.metadata === 'object'
      ? sanitizeMetadata(body.metadata)
      : {};

    if (!ALLOWED_TYPES.has(type)) {
      return badRequest('Invalid audit type. Supported types: PAGE_VIEW, UI_ACTION, CLIENT_ERROR, CLIENT_METRIC');
    }

    if (!routePath) {
      return badRequest('Invalid path. Path must start with "/"');
    }

    const eventType = resolveEventType(type);
    if (!eventType) {
      return badRequest('Unsupported audit type');
    }

    const prisma = getPrismaClient();
    const analyticsConsent = await prisma.userConsent.findFirst({
      where: {
        userId: user.id,
        type: 'ANALYTICS',
        granted: true,
        revokedAt: null,
      },
      select: { id: true },
    });

    if (!analyticsConsent) {
      return success({ tracked: false, reason: 'analytics_consent_required' });
    }

    const { action, entity } = eventType;

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action,
      entity,
      entityId: routePath,
      newValues: {
        path: routePath,
        title: body.title ? sanitizeString(body.title, 200) : '',
        referrer: body.referrer ? sanitizeString(body.referrer, 500) : '',
        metadata,
      },
      ...clientInfo,
    });

    return success({ tracked: true });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Audit track error:', error);
    return serverError('Failed to track audit event');
  }
};
