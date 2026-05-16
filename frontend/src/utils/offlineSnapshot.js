const isBrowser = typeof window !== 'undefined';

const AUTH_SNAPSHOT_KEY = 'offlineAuthSnapshot:v1';
const DASHBOARD_SNAPSHOT_KEY = 'offlineDashboardSnapshot:v1';

const AUTH_SNAPSHOT_TTL_MS = 12 * 60 * 60 * 1000;
const DASHBOARD_SNAPSHOT_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_FEATURE_SNAPSHOT_ENTRIES = 100;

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

function removeStorageKey(key) {
  if (!isBrowser) return;
  try {
    window.localStorage.removeItem(key);
  } catch (_) {
    // Ignore localStorage failures.
  }
}

function isFresh(savedAt, ttlMs) {
  const timestamp = Number(savedAt);
  if (!Number.isFinite(timestamp) || timestamp <= 0) return false;
  return Date.now() - timestamp <= ttlMs;
}

function normalizeOwner(owner) {
  return String(owner || '').trim();
}

function sanitizeUserSnapshot(user = {}) {
  return {
    id: user?.id || null,
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    email: user?.email || '',
    avatarUrl: user?.avatarUrl || '',
    locale: user?.locale || 'en',
    themePreference: user?.themePreference || 'SYSTEM',
    role: 'USER', // Snapshot mode never grants admin privileges.
    mfaEnabled: Boolean(user?.mfaEnabled),
    onboardingCompleted: Boolean(user?.onboardingCompleted),
    subscription: {
      tier: user?.subscription?.tier || 'FREE',
      status: user?.subscription?.status || 'ACTIVE',
    },
  };
}

function sanitizeFeatureSnapshot(feature = {}) {
  return {
    key: feature?.key || '',
    name: feature?.name || '',
    description: feature?.description || '',
    requiredTier: feature?.requiredTier || 'FREE',
    hasAccess: Boolean(feature?.hasAccess),
    accessReason: feature?.accessReason || null,
    trialAvailable: Boolean(feature?.trialAvailable),
    trialDurationDays: Number(feature?.trialDurationDays || 0),
    trial: feature?.trial
      ? {
        isActive: Boolean(feature.trial.isActive),
        expiresAt: feature.trial.expiresAt || null,
      }
      : null,
  };
}

export function getSnapshotOwner(user = {}) {
  return user?.id || user?.email || null;
}

export function saveAuthSnapshot(user = {}) {
  const owner = normalizeOwner(getSnapshotOwner(user));
  if (!owner) return false;

  writeStorageJson(AUTH_SNAPSHOT_KEY, {
    owner,
    savedAt: Date.now(),
    user: sanitizeUserSnapshot(user),
  });
  return true;
}

export function readAuthSnapshot() {
  const payload = readStorageJson(AUTH_SNAPSHOT_KEY, null);
  if (!payload || !isFresh(payload.savedAt, AUTH_SNAPSHOT_TTL_MS)) {
    clearAuthSnapshot();
    return null;
  }

  const owner = normalizeOwner(payload.owner);
  if (!owner || !payload.user || typeof payload.user !== 'object') {
    clearAuthSnapshot();
    return null;
  }

  return {
    owner,
    savedAt: Number(payload.savedAt),
    user: sanitizeUserSnapshot(payload.user),
  };
}

export function clearAuthSnapshot() {
  removeStorageKey(AUTH_SNAPSHOT_KEY);
}

export function saveDashboardSnapshot(ownerInput, features = []) {
  const owner = normalizeOwner(ownerInput);
  if (!owner || !Array.isArray(features)) return false;

  const sanitizedFeatures = features
    .slice(0, MAX_FEATURE_SNAPSHOT_ENTRIES)
    .map((feature) => sanitizeFeatureSnapshot(feature))
    .filter((feature) => Boolean(feature.key));

  writeStorageJson(DASHBOARD_SNAPSHOT_KEY, {
    owner,
    savedAt: Date.now(),
    features: sanitizedFeatures,
  });
  return true;
}

export function readDashboardSnapshot(ownerInput) {
  const owner = normalizeOwner(ownerInput);
  if (!owner) return null;

  const payload = readStorageJson(DASHBOARD_SNAPSHOT_KEY, null);
  if (!payload || !isFresh(payload.savedAt, DASHBOARD_SNAPSHOT_TTL_MS)) {
    clearDashboardSnapshot();
    return null;
  }

  if (normalizeOwner(payload.owner) !== owner) return null;
  if (!Array.isArray(payload.features)) return null;

  return payload.features.map((feature) => sanitizeFeatureSnapshot(feature));
}

export function clearDashboardSnapshot() {
  removeStorageKey(DASHBOARD_SNAPSHOT_KEY);
}
