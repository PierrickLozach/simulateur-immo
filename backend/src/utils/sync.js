const { buildResponse } = require('./response');

const MAX_SYNC_TOKEN_LENGTH = 120;

function readHeader(event, headerName) {
  const headers = event?.headers || {};
  const target = String(headerName || '').toLowerCase();
  const direct = headers[headerName] || headers[target];
  if (direct !== undefined && direct !== null) return String(direct);

  const matchKey = Object.keys(headers).find((key) => key.toLowerCase() === target);
  return matchKey ? String(headers[matchKey]) : '';
}

function sanitizeSyncToken(value) {
  if (value === null || value === undefined) return null;
  const normalized = String(value).trim();
  if (!normalized) return null;
  if (normalized.length > MAX_SYNC_TOKEN_LENGTH) {
    return normalized.slice(0, MAX_SYNC_TOKEN_LENGTH);
  }
  return normalized;
}

function parseBaseVersion(rawValue) {
  if (rawValue === null || rawValue === undefined || rawValue === '') return null;
  const numeric = Number(rawValue);
  if (!Number.isInteger(numeric) || numeric < 0) return null;
  return numeric;
}

function toJsonValue(value) {
  if (value === undefined) return null;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch (_) {
    return null;
  }
}

function parseSyncContext(event) {
  const mutationId = sanitizeSyncToken(readHeader(event, 'x-sync-mutation-id'));
  const deviceId = sanitizeSyncToken(readHeader(event, 'x-sync-device-id'));
  const baseVersion = parseBaseVersion(readHeader(event, 'x-sync-base-version'));

  return {
    mutationId,
    deviceId,
    baseVersion,
  };
}

async function getOrCreateUserSyncState(prisma, userId) {
  const existing = await prisma.userSyncState.findUnique({ where: { userId } });
  if (existing) return existing;

  return prisma.userSyncState.create({
    data: {
      userId,
      dataVersion: 0,
    },
  });
}

function buildSyncConflictResponse(conflictData) {
  return buildResponse(409, {
    success: false,
    error: {
      message: 'Sync conflict detected. Refresh and re-apply your changes.',
      code: 'SYNC_VERSION_CONFLICT',
    },
    data: {
      sync: {
        version: conflictData?.currentVersion || 0,
        status: 'conflict',
      },
      conflict: conflictData,
    },
  });
}

function withSyncMetadata(payload, syncResult) {
  const data = payload && typeof payload === 'object' && !Array.isArray(payload)
    ? { ...payload }
    : { value: payload };

  data.sync = {
    version: syncResult.version,
    mutationId: syncResult.mutationId || null,
    status: syncResult.duplicate ? 'duplicate' : 'applied',
    duplicate: Boolean(syncResult.duplicate),
  };

  return data;
}

async function applyVersionedMutation({
  prisma,
  event,
  userId,
  method,
  route,
  payload,
  readCurrentSnapshot,
  applyMutation,
}) {
  if (!prisma) throw new Error('Missing prisma client');
  if (!userId) throw new Error('Missing userId');
  if (typeof applyMutation !== 'function') throw new Error('applyMutation must be a function');

  const sync = parseSyncContext(event);
  const mutationMethod = String(method || event?.requestContext?.http?.method || 'UNKNOWN').toUpperCase();
  const mutationRoute = String(route || event?.rawPath || event?.path || 'unknown');
  const mutationPayload = toJsonValue(payload);

  return prisma.$transaction(async (tx) => {
    const syncState = await getOrCreateUserSyncState(tx, userId);

    if (sync.mutationId) {
      const existingMutation = await tx.syncMutation.findUnique({
        where: {
          userId_clientMutationId: {
            userId,
            clientMutationId: sync.mutationId,
          },
        },
      });

      if (existingMutation) {
        if (existingMutation.status === 'CONFLICT') {
          return {
            conflict: true,
            mutationId: sync.mutationId,
            version: syncState.dataVersion,
            conflictData: existingMutation.conflictData || {
              expectedVersion: sync.baseVersion,
              currentVersion: syncState.dataVersion,
            },
          };
        }

        return {
          conflict: false,
          duplicate: true,
          mutationId: sync.mutationId,
          version: Number.isInteger(existingMutation.appliedVersion)
            ? existingMutation.appliedVersion
            : syncState.dataVersion,
          data: existingMutation.responseData || null,
        };
      }
    }

    if (Number.isInteger(sync.baseVersion) && sync.baseVersion !== syncState.dataVersion) {
      const latestSnapshot = typeof readCurrentSnapshot === 'function'
        ? await readCurrentSnapshot(tx)
        : null;
      const conflictData = {
        expectedVersion: sync.baseVersion,
        currentVersion: syncState.dataVersion,
        latestSnapshot,
      };

      if (sync.mutationId) {
        await tx.syncMutation.create({
          data: {
            userId,
            clientMutationId: sync.mutationId,
            deviceId: sync.deviceId,
            method: mutationMethod,
            route: mutationRoute,
            baseVersion: sync.baseVersion,
            appliedVersion: null,
            status: 'CONFLICT',
            payload: mutationPayload,
            conflictData,
          },
        });
      }

      return {
        conflict: true,
        duplicate: false,
        mutationId: sync.mutationId,
        version: syncState.dataVersion,
        conflictData,
      };
    }

    const mutationData = await applyMutation(tx, {
      currentVersion: syncState.dataVersion,
      sync,
    });

    const updateResult = await tx.userSyncState.updateMany({
      where: {
        userId,
        dataVersion: syncState.dataVersion,
      },
      data: {
        dataVersion: { increment: 1 },
        lastMutationAt: new Date(),
      },
    });

    if (updateResult.count !== 1) {
      throw new Error('SYNC_VERSION_RACE');
    }

    const nextVersion = syncState.dataVersion + 1;
    const responseData = toJsonValue(mutationData) || {};

    if (sync.mutationId) {
      await tx.syncMutation.create({
        data: {
          userId,
          clientMutationId: sync.mutationId,
          deviceId: sync.deviceId,
          method: mutationMethod,
          route: mutationRoute,
          baseVersion: sync.baseVersion,
          appliedVersion: nextVersion,
          status: 'APPLIED',
          payload: mutationPayload,
          responseData,
        },
      });
    }

    return {
      conflict: false,
      duplicate: false,
      mutationId: sync.mutationId,
      version: nextVersion,
      data: responseData,
    };
  });
}

module.exports = {
  applyVersionedMutation,
  buildSyncConflictResponse,
  getOrCreateUserSyncState,
  parseSyncContext,
  withSyncMetadata,
};
