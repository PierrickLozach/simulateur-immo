let accessToken = null;
let idToken = null;
let refreshToken = null;

const isBrowser = typeof window !== 'undefined';
const REFRESH_TOKEN_STORAGE_KEY = 'refreshToken:v2';
const LEGACY_STORAGE_KEY = 'devRefreshToken:v1';

function readStoredRefreshToken() {
  if (!isBrowser) return null;
  try {
    // Try localStorage first (persistent across browser sessions)
    let token = window.localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
    if (token) return token;

    // Migrate from old sessionStorage key if present
    token = window.sessionStorage.getItem(LEGACY_STORAGE_KEY);
    if (token) {
      window.localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, token);
      window.sessionStorage.removeItem(LEGACY_STORAGE_KEY);
      return token;
    }

    return null;
  } catch (_) {
    return null;
  }
}

function writeStoredRefreshToken(token) {
  if (!isBrowser) return;
  try {
    if (token) {
      window.localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
    }
    // Clean up legacy key if present
    window.sessionStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch (_) {
    // Ignore storage failures in restricted environments.
  }
}

export function setAuthTokens(tokens = {}) {
  accessToken = tokens.accessToken || null;
  idToken = tokens.idToken || null;
  if (typeof tokens.refreshToken === 'string') {
    refreshToken = tokens.refreshToken || null;
    writeStoredRefreshToken(refreshToken);
  }
}

export function getAccessToken() {
  return accessToken;
}

export function getIdToken() {
  return idToken;
}

export function getRefreshToken() {
  if (refreshToken) return refreshToken;
  refreshToken = readStoredRefreshToken();
  return refreshToken;
}

export function hasStoredRefreshToken() {
  return Boolean(getRefreshToken());
}

export function clearAuthTokens() {
  accessToken = null;
  idToken = null;
  refreshToken = null;
  writeStoredRefreshToken(null);
}

export function hasAccessToken() {
  return Boolean(accessToken);
}
