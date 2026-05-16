import { hasAccessToken } from './tokenStore';

const isBrowser = typeof window !== 'undefined';

const QUEUE_STORAGE_KEY = 'offlineMutationQueue:v1';
const CONFLICT_STORAGE_KEY = 'offlineMutationConflicts:v1';
const SYNC_VERSION_STORAGE_KEY = 'offlineSyncVersion:v1';
const SYNC_DEVICE_ID_STORAGE_KEY = 'offlineSyncDeviceId:v1';

const QUEUE_EVENT_NAME = 'offline-queue-updated';
const CONFLICT_EVENT_NAME = 'offline-conflicts-updated';
const SYNC_EVENT_NAME = 'offline-queue-sync';

const MAX_QUEUE_ENTRIES = 100;
const MAX_CONFLICT_ENTRIES = 50;
const MAX_PAYLOAD_BYTES = 200 * 1024;

let isAutoSyncInitialized = false;
let activeFlushPromise = null;
let lastSyncStateBootstrapAt = 0;

const QUEUEABLE_ROUTES = [
  { method: 'PUT', pattern: /^\/users\/me$/ },
  { method: 'PUT', pattern: /^\/users\/me\/preferences$/ },
  { method: 'PUT', pattern: /^\/users\/me\/onboarding$/ },
  { method: 'POST', pattern: /^\/feedback$/ },
];

function safeJsonParse(rawValue, fallback) {
  if (!rawValue) return fallback;
  try {
    const parsed = JSON.parse(rawValue);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch (_) {
    return fallback;
  }
}

function readStorageJson(key, fallback) {
  if (!isBrowser) return fallback;
  return safeJsonParse(window.localStorage.getItem(key), fallback);
}

function writeStorageJson(key, value) {
  if (!isBrowser) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (_) {
    // Ignore localStorage quota and serialization failures.
  }
}

function emitQueueUpdated(queue) {
  if (!isBrowser) return;
  window.dispatchEvent(
    new CustomEvent(QUEUE_EVENT_NAME, {
      detail: { pending: queue.length },
    })
  );
}

function emitConflictUpdated(conflicts) {
  if (!isBrowser) return;
  window.dispatchEvent(
    new CustomEvent(CONFLICT_EVENT_NAME, {
      detail: { conflicts: conflicts.length },
    })
  );
}

function emitSyncResult(detail) {
  if (!isBrowser) return;
  window.dispatchEvent(
    new CustomEvent(SYNC_EVENT_NAME, {
      detail,
    })
  );
}

function readQueue() {
  const parsed = readStorageJson(QUEUE_STORAGE_KEY, []);
  return Array.isArray(parsed) ? parsed : [];
}

function readConflicts() {
  const parsed = readStorageJson(CONFLICT_STORAGE_KEY, []);
  return Array.isArray(parsed) ? parsed : [];
}

function persistQueue(queue) {
  writeStorageJson(QUEUE_STORAGE_KEY, queue);
  emitQueueUpdated(queue);
}

function persistConflicts(conflicts) {
  writeStorageJson(CONFLICT_STORAGE_KEY, conflicts);
  emitConflictUpdated(conflicts);
}

function getNormalizedPath(url = '') {
  if (!url) return '/';

  let path = String(url);
  if (/^https?:\/\//i.test(path)) {
    try {
      const parsed = new URL(path);
      path = `${parsed.pathname}${parsed.search || ''}`;
    } catch (_) {
      // Keep original path when URL parsing fails.
    }
  }

  if (path.startsWith('/api/v1')) {
    path = path.slice('/api/v1'.length);
  }

  return path.split('?')[0] || '/';
}

function isQueueableRoute(method, path) {
  return QUEUEABLE_ROUTES.some(
    (route) => route.method === method && route.pattern.test(path)
  );
}

function isRetryableError(error) {
  if (!error?.response) return true;
  const status = error.response.status;
  return [429, 500, 502, 503, 504].includes(status);
}

function isSyncConflictError(error) {
  if (!error?.response) return false;
  if (error.response.status !== 409) return false;
  const code = error?.response?.data?.error?.code;
  return !code || code === 'SYNC_VERSION_CONFLICT';
}

function buildSyncErrorDetail(error, entry = null) {
  const rawStatus = Number(error?.response?.status);
  const status = Number.isInteger(rawStatus) && rawStatus > 0 ? rawStatus : null;

  const apiMessage = error?.response?.data?.error?.message;
  const fallbackMessage = typeof error?.message === 'string' ? error.message : '';
  const message = String(apiMessage || fallbackMessage || '').trim().slice(0, 180) || null;

  const code = typeof error?.code === 'string' && error.code.trim()
    ? error.code.trim().slice(0, 80)
    : null;

  const likelyCorsMessage = message && /network error|failed to fetch|load failed/i.test(message);
  const reason = status
    ? 'http'
    : (likelyCorsMessage ? 'network_or_cors' : 'network');

  return {
    status,
    code,
    message,
    path: entry?.path || null,
    method: entry?.method || null,
    reason,
  };
}

function getHeaderValue(headers, key) {
  if (!headers) return null;
  const target = key.toLowerCase();
  const direct = headers[key] || headers[target];
  if (direct !== undefined && direct !== null) return String(direct);

  const matchKey = Object.keys(headers).find(
    (name) => name.toLowerCase() === target
  );
  if (!matchKey) return null;
  const value = headers[matchKey];
  return value === undefined || value === null ? null : String(value);
}

function hasSyncHeaders(headers = {}) {
  return Boolean(
    getHeaderValue(headers, 'x-sync-device-id')
    || getHeaderValue(headers, 'x-sync-mutation-id')
    || getHeaderValue(headers, 'x-sync-base-version')
  );
}

function removeSyncHeaders(headers = {}) {
  const next = {};
  const syncHeaderNames = new Set([
    'x-sync-device-id',
    'x-sync-mutation-id',
    'x-sync-base-version',
  ]);

  Object.keys(headers).forEach((key) => {
    if (!syncHeaderNames.has(String(key).toLowerCase())) {
      next[key] = headers[key];
    }
  });

  return next;
}

function generateMutationId() {
  const deviceId = getSyncDeviceId();
  const random = Math.random().toString(36).slice(2, 10);
  return `${deviceId}-${Date.now().toString(36)}-${random}`;
}

function ensureSyncHeaders(headers = {}) {
  const nextHeaders = { ...headers };

  if (!getHeaderValue(nextHeaders, 'x-sync-device-id')) {
    nextHeaders['x-sync-device-id'] = getSyncDeviceId();
  }

  if (!getHeaderValue(nextHeaders, 'x-sync-mutation-id')) {
    nextHeaders['x-sync-mutation-id'] = generateMutationId();
  }

  if (!getHeaderValue(nextHeaders, 'x-sync-base-version')) {
    nextHeaders['x-sync-base-version'] = String(getSyncVersion());
  }

  return nextHeaders;
}

function extractHeaders(headers) {
  const nextHeaders = {};
  const contentType = getHeaderValue(headers, 'content-type');
  if (contentType) nextHeaders['Content-Type'] = contentType;

  const syncHeaderNames = [
    'x-sync-device-id',
    'x-sync-mutation-id',
    'x-sync-base-version',
  ];

  syncHeaderNames.forEach((key) => {
    const value = getHeaderValue(headers, key);
    if (value) nextHeaders[key] = value;
  });

  return nextHeaders;
}

function normalizePayload(data) {
  if (data === undefined) return null;
  if (typeof data === 'string') {
    return safeJsonParse(data, data);
  }
  return data;
}

function isSupportedPayload(data) {
  if (!isBrowser) return false;
  if (typeof FormData !== 'undefined' && data instanceof FormData) return false;

  try {
    const serialized = JSON.stringify(data);
    return !serialized || serialized.length <= MAX_PAYLOAD_BYTES;
  } catch (_) {
    return false;
  }
}

function buildQueuedEntry(config, reason = 'offline') {
  const method = String(config?.method || 'GET').toUpperCase();
  const url = String(config?.url || '');
  const path = getNormalizedPath(url);
  const data = normalizePayload(config?.data);

  const headers = isQueueableRoute(method, path)
    ? ensureSyncHeaders(extractHeaders(config?.headers || {}))
    : extractHeaders(config?.headers || {});

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    createdAt: new Date().toISOString(),
    method,
    url,
    path,
    data,
    headers,
    attempts: 0,
    reason,
  };
}

function upsertQueueEntry(queue, entry) {
  const coalescePaths = new Set([
    '/users/me',
    '/users/me/preferences',
    '/users/me/onboarding',
  ]);

  if (entry.method === 'PUT' && coalescePaths.has(entry.path)) {
    const existingIndex = queue.findIndex(
      (item) => item.method === entry.method && item.path === entry.path
    );
    if (existingIndex >= 0) {
      const next = [...queue];
      next[existingIndex] = {
        ...next[existingIndex],
        ...entry,
        id: next[existingIndex].id,
      };
      return next;
    }
  }

  const next = [...queue, entry];
  if (next.length > MAX_QUEUE_ENTRIES) {
    return next.slice(next.length - MAX_QUEUE_ENTRIES);
  }
  return next;
}

function recordConflict(entry, error) {
  const conflicts = readConflicts();
  const nextEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    method: entry.method,
    path: entry.path,
    mutationId: getHeaderValue(entry.headers, 'x-sync-mutation-id'),
    baseVersion: Number(getHeaderValue(entry.headers, 'x-sync-base-version')),
    conflict: error?.response?.data?.data?.conflict || null,
  };
  const nextConflicts = [nextEntry, ...conflicts].slice(0, MAX_CONFLICT_ENTRIES);
  persistConflicts(nextConflicts);
}

function buildReplayConfig(entry, options = {}) {
  const skipSyncHeaders = options?.skipSyncHeaders === true;
  const headers = skipSyncHeaders
    ? removeSyncHeaders(entry.headers || {})
    : { ...(entry.headers || {}) };

  if (!skipSyncHeaders && isQueueableRoute(entry.method, entry.path)) {
    headers['x-sync-base-version'] = String(getSyncVersion());
    if (!getHeaderValue(headers, 'x-sync-device-id')) {
      headers['x-sync-device-id'] = getSyncDeviceId();
    }
    if (!getHeaderValue(headers, 'x-sync-mutation-id')) {
      headers['x-sync-mutation-id'] = generateMutationId();
    }
  }

  return {
    method: entry.method.toLowerCase(),
    url: entry.url,
    data: entry.data,
    headers,
    __skipOfflineQueue: true,
    __skipSyncHeaders: skipSyncHeaders,
  };
}

function readSyncVersion() {
  if (!isBrowser) return 0;
  const raw = window.localStorage.getItem(SYNC_VERSION_STORAGE_KEY);
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0) return 0;
  return parsed;
}

function writeSyncVersion(version) {
  if (!isBrowser || !Number.isInteger(version) || version < 0) return;
  const current = readSyncVersion();
  if (version < current) return;
  try {
    window.localStorage.setItem(SYNC_VERSION_STORAGE_KEY, String(version));
  } catch (_) {
    // Ignore localStorage errors.
  }
}

export function getSyncVersion() {
  return readSyncVersion();
}

export function getSyncDeviceId() {
  if (!isBrowser) return 'device-server';

  const existing = window.localStorage.getItem(SYNC_DEVICE_ID_STORAGE_KEY);
  if (existing && existing.trim()) return existing;

  const generated = `dev-${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
  try {
    window.localStorage.setItem(SYNC_DEVICE_ID_STORAGE_KEY, generated);
  } catch (_) {
    // Ignore localStorage write errors.
  }
  return generated;
}

export function captureSyncMetadataFromResponse(response) {
  const version = response?.data?.data?.sync?.version;
  if (Number.isInteger(version) && version >= 0) {
    writeSyncVersion(version);
  }
}

export function getPendingMutationCount() {
  return readQueue().length;
}

export function getPendingSyncConflictCount() {
  return readConflicts().length;
}

export function clearSyncConflicts() {
  persistConflicts([]);
}

export function subscribeToQueueUpdates(callback) {
  if (!isBrowser || typeof callback !== 'function') return () => {};

  const handleQueueEvent = (event) => {
    const pending = Number.isFinite(event?.detail?.pending)
      ? event.detail.pending
      : getPendingMutationCount();
    callback(pending);
  };

  const handleStorage = (event) => {
    if (event.key !== QUEUE_STORAGE_KEY) return;
    callback(getPendingMutationCount());
  };

  window.addEventListener(QUEUE_EVENT_NAME, handleQueueEvent);
  window.addEventListener('storage', handleStorage);

  return () => {
    window.removeEventListener(QUEUE_EVENT_NAME, handleQueueEvent);
    window.removeEventListener('storage', handleStorage);
  };
}

export function subscribeToSyncConflictUpdates(callback) {
  if (!isBrowser || typeof callback !== 'function') return () => {};

  const handleConflictEvent = (event) => {
    const pending = Number.isFinite(event?.detail?.conflicts)
      ? event.detail.conflicts
      : getPendingSyncConflictCount();
    callback(pending);
  };

  const handleStorage = (event) => {
    if (event.key !== CONFLICT_STORAGE_KEY) return;
    callback(getPendingSyncConflictCount());
  };

  window.addEventListener(CONFLICT_EVENT_NAME, handleConflictEvent);
  window.addEventListener('storage', handleStorage);

  return () => {
    window.removeEventListener(CONFLICT_EVENT_NAME, handleConflictEvent);
    window.removeEventListener('storage', handleStorage);
  };
}

export function attachSyncHeadersToConfig(config) {
  if (!isBrowser || !config) return config;
  if (config.__skipSyncHeaders) return config;

  const method = String(config.method || 'GET').toUpperCase();
  const path = getNormalizedPath(config.url);
  if (!isQueueableRoute(method, path)) return config;

  config.headers = ensureSyncHeaders(config.headers || {});
  return config;
}

export function shouldQueueMutationRequest(config, error) {
  if (!isBrowser || !config || config.__skipOfflineQueue) return false;

  const method = String(config.method || 'GET').toUpperCase();
  const path = getNormalizedPath(config.url);
  if (!isQueueableRoute(method, path)) return false;

  const offline = navigator.onLine === false;
  const noResponse = !error?.response;
  const retryableStatus = [502, 503, 504].includes(error?.response?.status);
  return offline || noResponse || retryableStatus;
}

export function queueMutationRequest(config, reason = 'offline') {
  if (!isBrowser || !config) return null;

  const method = String(config.method || 'GET').toUpperCase();
  const path = getNormalizedPath(config.url);
  const payload = normalizePayload(config.data);
  if (!isQueueableRoute(method, path) || !isSupportedPayload(payload)) return null;

  const entry = buildQueuedEntry(
    {
      ...config,
      method,
      data: payload,
    },
    reason
  );

  const current = readQueue();
  const next = upsertQueueEntry(current, entry);
  persistQueue(next);
  return entry;
}

export async function flushQueuedMutations(apiClient) {
  if (!isBrowser || !apiClient) {
    return {
      synced: 0,
      remaining: getPendingMutationCount(),
      conflicts: getPendingSyncConflictCount(),
      lastError: null,
    };
  }
  if (navigator.onLine === false) {
    return {
      synced: 0,
      remaining: getPendingMutationCount(),
      conflicts: getPendingSyncConflictCount(),
      lastError: null,
    };
  }
  if (activeFlushPromise) {
    return activeFlushPromise;
  }

  activeFlushPromise = (async () => {
    let queue = readQueue();
    if (queue.length === 0) {
      const emptyResult = {
        synced: 0,
        remaining: 0,
        conflicts: getPendingSyncConflictCount(),
        lastError: null,
      };
      emitSyncResult(emptyResult);
      return emptyResult;
    }

    let synced = 0;
    let newConflicts = 0;
    let lastError = null;

    while (queue.length > 0) {
      const current = queue[0];
      try {
        const response = await apiClient.request(buildReplayConfig(current));
        captureSyncMetadataFromResponse(response);

        synced += 1;
        queue = queue.slice(1);
        persistQueue(queue);
      } catch (error) {
        let replayError = error;

        // Fallback path for environments where custom x-sync-* headers are blocked
        // by stale/misconfigured CORS preflight rules.
        if (!error?.response && isQueueableRoute(current.method, current.path) && hasSyncHeaders(current.headers)) {
          try {
            const fallbackResponse = await apiClient.request(
              buildReplayConfig(current, { skipSyncHeaders: true })
            );
            captureSyncMetadataFromResponse(fallbackResponse);
            synced += 1;
            queue = queue.slice(1);
            persistQueue(queue);
            continue;
          } catch (fallbackError) {
            replayError = fallbackError;
          }
        }

        if (isSyncConflictError(replayError)) {
          lastError = buildSyncErrorDetail(replayError, current);
          recordConflict(current, replayError);
          queue = queue.slice(1);
          persistQueue(queue);
          newConflicts += 1;
          break;
        }

        if (isRetryableError(replayError)) {
          lastError = buildSyncErrorDetail(replayError, current);
          queue[0] = {
            ...current,
            attempts: Number(current.attempts || 0) + 1,
            lastError: replayError?.message || 'sync_failed',
            lastErrorStatus: lastError.status,
            lastErrorCode: lastError.code,
            lastErrorAt: new Date().toISOString(),
          };
          persistQueue(queue);
          break;
        }

        // Drop permanently failed requests (validation/auth) to unblock queue.
        queue = queue.slice(1);
        persistQueue(queue);
      }
    }

    if (!lastError && queue.length > 0) {
      const current = queue[0];
      if (current?.lastError || current?.lastErrorStatus || current?.lastErrorCode) {
        const rawStatus = Number(current.lastErrorStatus);
        const status = Number.isInteger(rawStatus) && rawStatus > 0 ? rawStatus : null;
        lastError = {
          status,
          code: typeof current.lastErrorCode === 'string' ? current.lastErrorCode : null,
          message: typeof current.lastError === 'string' ? current.lastError : null,
          path: current.path || null,
          method: current.method || null,
          reason: status ? 'http' : 'network',
        };
      }
    }

    const result = {
      synced,
      remaining: queue.length,
      conflicts: getPendingSyncConflictCount(),
      newConflicts,
      lastError,
    };
    emitSyncResult(result);
    return result;
  })();

  try {
    return await activeFlushPromise;
  } finally {
    activeFlushPromise = null;
  }
}

async function bootstrapSyncState(apiClient) {
  if (!isBrowser || !apiClient || navigator.onLine === false || !hasAccessToken()) return;
  const now = Date.now();
  if (now - lastSyncStateBootstrapAt < 30000) return;
  lastSyncStateBootstrapAt = now;

  try {
    const response = await apiClient.get('/users/me/sync-state', {
      __skipOfflineQueue: true,
      __skipSyncHeaders: true,
    });
    const version = response?.data?.data?.version;
    if (Number.isInteger(version) && version >= 0) {
      writeSyncVersion(version);
    }
  } catch (_) {
    // Ignore when user is not authenticated or endpoint is unavailable.
  }
}

export function setupOfflineSync(apiClient) {
  if (!isBrowser || isAutoSyncInitialized || !apiClient) return;
  isAutoSyncInitialized = true;

  const triggerSync = () => {
    flushQueuedMutations(apiClient).catch(() => {
      // Keep queue for next retry.
    });
  };

  const refreshSyncVersion = () => {
    bootstrapSyncState(apiClient).catch(() => {
      // Ignore bootstrap failures.
    });
  };

  window.addEventListener('online', () => {
    refreshSyncVersion();
    triggerSync();
  });

  window.addEventListener('focus', () => {
    refreshSyncVersion();
    triggerSync();
  });

  window.setTimeout(() => {
    refreshSyncVersion();
    triggerSync();
  }, 1000);
}
