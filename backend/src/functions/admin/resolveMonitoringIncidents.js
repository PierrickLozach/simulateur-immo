const { getPrismaClient } = require('../../utils/db');
const { requireAdmin } = require('../../middleware/auth');
const { success, badRequest, serverError } = require('../../utils/response');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { isValidUuid, sanitizeStringWithLimit } = require('../../utils/validators');

const MAX_INCIDENT_IDS = 200;

function parseBody(event) {
  if (!event || event.body === undefined || event.body === null || event.body === '') {
    return {};
  }

  if (typeof event.body === 'string') {
    return JSON.parse(event.body);
  }

  if (typeof event.body === 'object' && !Array.isArray(event.body)) {
    return event.body;
  }

  return {};
}

function normalizeIncidentIds(rawIds) {
  if (!Array.isArray(rawIds)) return null;

  const deduped = [];
  rawIds.forEach((rawId) => {
    const id = String(rawId || '').trim();
    if (!id || deduped.includes(id)) return;
    deduped.push(id);
  });

  return deduped;
}

/**
 * Resolve monitoring incidents so they no longer appear in active incident lists.
 * POST /api/v1/admin/monitoring/incidents/resolve
 *
 * Body:
 * - incidentIds: string[] (required)
 * - resolutionNote: string (optional)
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;

    let body;
    try {
      body = parseBody(event);
    } catch (_) {
      return badRequest('Invalid request body');
    }

    const incidentIds = normalizeIncidentIds(body.incidentIds);
    if (!incidentIds || incidentIds.length === 0) {
      return badRequest('incidentIds must be a non-empty array');
    }
    if (incidentIds.length > MAX_INCIDENT_IDS) {
      return badRequest(`Too many incident IDs. Maximum allowed is ${MAX_INCIDENT_IDS}.`);
    }
    if (incidentIds.some((id) => !isValidUuid(id))) {
      return badRequest('One or more incident IDs are invalid');
    }

    const resolutionNote = body.resolutionNote
      ? sanitizeStringWithLimit(body.resolutionNote, 300)
      : null;

    const prisma = getPrismaClient();
    const matchingIncidents = await prisma.auditLog.findMany({
      where: {
        id: { in: incidentIds },
        action: 'CLIENT_ERROR',
      },
      select: {
        id: true,
        resolvedAt: true,
      },
    });

    const matchingIds = matchingIncidents.map((incident) => incident.id);
    const unresolvedIds = matchingIncidents
      .filter((incident) => !incident.resolvedAt)
      .map((incident) => incident.id);

    let resolvedCount = 0;
    const resolvedAt = new Date();
    if (unresolvedIds.length > 0) {
      const updateResult = await prisma.auditLog.updateMany({
        where: {
          id: { in: unresolvedIds },
          action: 'CLIENT_ERROR',
          resolvedAt: null,
        },
        data: {
          resolvedAt,
          resolvedBy: authResult.user.id,
          resolutionNote,
        },
      });
      resolvedCount = Number(updateResult?.count || 0);

      const clientInfo = getClientInfo(event);
      await createAuditLog({
        userId: authResult.user.id,
        action: 'RESOLVE_MONITORING_INCIDENTS',
        entity: 'monitoring_incident',
        entityId: unresolvedIds.length === 1 ? unresolvedIds[0] : 'bulk',
        oldValues: {
          incidentIds: unresolvedIds,
          resolvedAt: null,
        },
        newValues: {
          incidentIds: unresolvedIds,
          resolvedAt: resolvedAt.toISOString(),
          resolutionNote,
        },
        ...clientInfo,
      });
    }

    return success({
      requestedCount: incidentIds.length,
      matchedCount: matchingIds.length,
      resolvedCount,
      alreadyResolvedCount: matchingIds.length - unresolvedIds.length,
      notFoundCount: incidentIds.length - matchingIds.length,
      resolvedAt: resolvedCount > 0 ? resolvedAt.toISOString() : null,
    });
  } catch (error) {
    console.error('Resolve monitoring incidents error:', error);
    return serverError('Failed to resolve monitoring incidents');
  }
};
