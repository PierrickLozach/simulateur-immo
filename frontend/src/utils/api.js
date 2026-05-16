import axios from 'axios';
import {
  attachSyncHeadersToConfig,
  captureSyncMetadataFromResponse,
  queueMutationRequest,
  setupOfflineSync,
  shouldQueueMutationRequest,
} from './offlineSync';
import {
  clearAuthTokens,
  getAccessToken,
  getRefreshToken,
  hasAccessToken,
  setAuthTokens,
} from './tokenStore';
import { captureApiError, captureApiPerformance } from './monitoring';

const isBrowser = typeof window !== 'undefined';
// Base URL resolution supports both browser runtime and SSR/runtime scripts.
const configuredApiBaseUrl = String(process.env.REACT_APP_API_URL || '').trim().replace(/\/+$/, '');
const API_BASE_URL = configuredApiBaseUrl || (
  isBrowser
    ? ''
    : String(process.env.API_URL || 'http://localhost:3001').trim().replace(/\/+$/, '')
);
const API_V1_BASE_URL = API_BASE_URL ? `${API_BASE_URL}/api/v1` : '/api/v1';
const API_URL_PARSE_BASE = API_BASE_URL || (isBrowser ? window.location.origin : 'http://localhost:3000');
const OFFLINE_PUBLIC_GET_CACHE_KEY = 'offlinePublicGetCache:v1';
const OFFLINE_PUBLIC_GET_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_OFFLINE_PUBLIC_GET_ENTRIES = 50;
const MAX_OFFLINE_PUBLIC_GET_PAYLOAD_BYTES = 300 * 1024;
// Prevent multiple simultaneous refresh calls when many requests fail with 401.
let activeRefreshPromise = null;

// Only public read endpoints are cached for offline fallback.
const PUBLIC_GET_CACHEABLE_ROUTES = [
  /^\/public\/config$/,
  /^\/blog\/posts$/,
  /^\/blog\/posts\/[^/]+$/,
  /^\/blog\/categories$/,
  /^\/blog\/tags$/,
];

function shouldForceLoginRedirect(pathname = '') {
  const currentPath = String(pathname || '/');
  // Keep visitors on the landing page instead of forcing a login navigation.
  if (currentPath === '/') return false;
  return currentPath !== '/login';
}

function normalizeApiPath(url = '') {
  let pathname = String(url || '/');
  try {
    pathname = new URL(pathname, API_URL_PARSE_BASE).pathname;
  } catch (_) {
    pathname = String(url || '/');
  }

  if (pathname.startsWith('/api/v1')) {
    pathname = pathname.slice('/api/v1'.length) || '/';
  }

  return pathname || '/';
}

function shouldSkipMonitoring(config) {
  if (!config) return true;
  if (config.__skipMonitoring) return true;
  const path = normalizeApiPath(config.url || '/');
  return path === '/audit/track';
}

function appendSearchParam(params, key, value) {
  if (value === undefined || value === null) return;
  if (Array.isArray(value)) {
    value.forEach((item) => appendSearchParam(params, key, item));
    return;
  }
  params.append(key, String(value));
}

function getSortedSearchParams(config) {
  // Query params are sorted to build deterministic cache keys.
  // Example: ?b=2&a=1 and ?a=1&b=2 should hit the same cache entry.
  const parsed = new URL(config.url || '/', API_URL_PARSE_BASE);
  const params = new URLSearchParams(parsed.search || '');
  const hasInlineSearch = Boolean(parsed.search && parsed.search !== '?');

  if (!hasInlineSearch && config.params && typeof config.params === 'object') {
    const keys = Object.keys(config.params).sort((a, b) => a.localeCompare(b));
    keys.forEach((key) => appendSearchParam(params, key, config.params[key]));
  }

  const sortedEntries = Array.from(params.entries()).sort(([keyA], [keyB]) => (
    keyA.localeCompare(keyB)
  ));
  return new URLSearchParams(sortedEntries);
}

function buildPublicGetCacheKey(config) {
  const path = normalizeApiPath(config?.url || '/');
  const query = getSortedSearchParams(config).toString();
  return query ? `${path}?${query}` : path;
}

function isCacheablePublicGet(config) {
  const method = String(config?.method || 'GET').toUpperCase();
  if (method !== 'GET') return false;
  const path = normalizeApiPath(config?.url || '/');
  return PUBLIC_GET_CACHEABLE_ROUTES.some((pattern) => pattern.test(path));
}

function readOfflinePublicGetCache() {
  if (!isBrowser) return [];
  const raw = window.localStorage.getItem(OFFLINE_PUBLIC_GET_CACHE_KEY);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function writeOfflinePublicGetCache(entries) {
  if (!isBrowser) return;
  try {
    window.localStorage.setItem(OFFLINE_PUBLIC_GET_CACHE_KEY, JSON.stringify(entries));
  } catch (_) {
    // Ignore storage quota failures.
  }
}

function trimPublicGetCache(entries) {
  if (!Array.isArray(entries)) return [];
  return entries
    .sort((a, b) => Number(b?.savedAt || 0) - Number(a?.savedAt || 0))
    .slice(0, MAX_OFFLINE_PUBLIC_GET_ENTRIES);
}

function cachePublicGetResponse(response) {
  // Cache successful small responses from selected public GET endpoints.
  const config = response?.config;
  if (!isBrowser || !config || !isCacheablePublicGet(config) || response?.status !== 200) {
    return;
  }

  let serialized;
  try {
    serialized = JSON.stringify(response.data);
  } catch (_) {
    return;
  }

  if (serialized.length > MAX_OFFLINE_PUBLIC_GET_PAYLOAD_BYTES) return;

  const key = buildPublicGetCacheKey(config);
  const current = readOfflinePublicGetCache().filter((entry) => entry?.key !== key);
  current.unshift({
    key,
    savedAt: Date.now(),
    status: response.status,
    statusText: response.statusText || 'OK',
    data: response.data,
  });
  writeOfflinePublicGetCache(trimPublicGetCache(current));
}

function buildCachedPublicGetResponse(config) {
  // Return cached data only while still inside TTL.
  // Expired entries are removed eagerly.
  if (!isBrowser || !config || !isCacheablePublicGet(config)) return null;
  const key = buildPublicGetCacheKey(config);
  const now = Date.now();
  const entries = readOfflinePublicGetCache();
  const cached = entries.find((entry) => entry?.key === key);
  if (!cached) return null;

  if ((now - Number(cached.savedAt || 0)) > OFFLINE_PUBLIC_GET_TTL_MS) {
    writeOfflinePublicGetCache(entries.filter((entry) => entry?.key !== key));
    return null;
  }

  return {
    data: cached.data,
    status: cached.status || 200,
    statusText: `${cached.statusText || 'OK'} (offline cache)`,
    headers: {
      'x-offline-cache': 'hit',
    },
    config,
  };
}

const api = axios.create({
  baseURL: API_V1_BASE_URL,
  timeout: 30000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

function refreshAccessToken() {
  // Reuse the same refresh promise to deduplicate concurrent refresh attempts.
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = axios.post(
    `${API_BASE_URL}/api/v1/auth/refresh`,
    (() => {
      const fallbackRefreshToken = getRefreshToken();
      return fallbackRefreshToken ? { refreshToken: fallbackRefreshToken } : {};
    })(),
    {
      withCredentials: true,
      headers: {
        'Content-Type': 'application/json',
      },
    }
  )
    .then((response) => {
      const { accessToken, idToken, refreshToken } = response?.data?.data || {};
      if (!accessToken) {
        throw new Error('Missing access token in refresh response');
      }
      setAuthTokens({ accessToken, idToken, refreshToken });
      return accessToken;
    })
    .finally(() => {
      activeRefreshPromise = null;
    });

  return activeRefreshPromise;
}

// Request interceptor to attach auth token
api.interceptors.request.use(
  (config) => {
    // Keep timestamp to compute per-request latency in response interceptor.
    config.__requestStartedAt = Date.now();
    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const locale = isBrowser ? (window.localStorage.getItem('i18nextLng') || 'en') : 'en';
    config.headers['Accept-Language'] = locale;
    // Include sync metadata headers used by offline sync/outbox flows.
    return attachSyncHeadersToConfig(config);
  },
  (error) => Promise.reject(error)
);

// Response interceptor for token refresh
api.interceptors.response.use(
  (response) => {
    captureSyncMetadataFromResponse(response);
    cachePublicGetResponse(response);
    if (!shouldSkipMonitoring(response?.config)) {
      captureApiPerformance({
        url: response?.config?.url || '',
        method: response?.config?.method || '',
        status: response?.status || null,
        durationMs: response?.config?.__requestStartedAt
          ? (Date.now() - Number(response.config.__requestStartedAt))
          : null,
      });
    }
    return response;
  },
  async (error) => {
    // All retry/offline decisions happen in a single place so page code
    // can keep calling `api.*` methods without duplicating this logic.
    const originalRequest = error.config;
    if (!originalRequest) return Promise.reject(error);

    const isRefreshRequest = originalRequest.url?.includes('/auth/refresh');
    const isAuthFlowRequest = [
      '/auth/login',
      '/auth/register',
      '/auth/forgot-password',
      '/auth/reset-password',
      '/auth/confirm-email',
      '/auth/mfa/setup',
      '/auth/mfa/verify',
      '/auth/social/',
    ].some((path) => originalRequest.url?.includes(path));
    const shouldAttemptRefresh = error.response?.status === 401
      && !originalRequest._retry
      && !isRefreshRequest
      && !isAuthFlowRequest
      && hasAccessToken();

    if (shouldAttemptRefresh) {
      originalRequest._retry = true;

      try {
        // Refresh token once, then replay the failed request with new token.
        const accessToken = await refreshAccessToken();
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        clearAuthTokens();
        if (isBrowser && shouldForceLoginRedirect(window.location.pathname)) {
          window.location.href = '/login';
        }
        return Promise.reject(refreshError);
      }
    }

    if (!error.response) {
      // Network-level failure: attempt stale-safe offline fallback for
      // selected public GET endpoints.
      const cachedResponse = buildCachedPublicGetResponse(originalRequest);
      if (cachedResponse) {
        return Promise.resolve(cachedResponse);
      }
    }

    if (shouldQueueMutationRequest(originalRequest, error)) {
      // For eligible write requests, persist intent in local outbox so the
      // UI can continue and sync later when connectivity returns.
      const reason = error?.response?.status ? `http_${error.response.status}` : 'offline';
      const queuedEntry = queueMutationRequest(originalRequest, reason);
      if (queuedEntry) {
        return Promise.resolve({
          data: {
            data: {
              queued: true,
              queuedRequestId: queuedEntry.id,
              message: 'Saved offline. It will sync automatically when connection is restored.',
            },
          },
          status: 202,
          statusText: 'Accepted',
          headers: {},
          config: originalRequest,
        });
      }
    }

    if (!shouldSkipMonitoring(originalRequest)) {
      captureApiError(error);
    }

    return Promise.reject(error);
  }
);

if (isBrowser) {
  setupOfflineSync(api);
}

// Auth API
export const authApi = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  refreshToken: (refreshToken) => api.post(
    '/auth/refresh',
    refreshToken ? { refreshToken } : {}
  ),
  logout: () => api.post('/auth/logout', {}),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (data) => api.post('/auth/reset-password', data),
  confirmEmail: (data) => api.post('/auth/confirm-email', data),
  setupMfa: () => api.post('/auth/mfa/setup'),
  verifyMfa: (data) => api.post('/auth/mfa/verify', data),
  socialCallback: (provider, data) => api.post(`/auth/social/${provider}/callback`, data),
  exchangeOAuthCode: (data) => api.post('/auth/oauth/callback', data),
};

export const publicApi = {
  getConfig: () => api.get('/public/config'),
};

// User API
export const userApi = {
  getProfile: () => api.get('/users/me'),
  getSyncState: () => api.get('/users/me/sync-state'),
  updateProfile: (data) => api.put('/users/me', data),
  updatePreferences: (data) => api.put('/users/me/preferences', data),
  updateOnboarding: (data) => api.put('/users/me/onboarding', data),
  uploadAvatar: (payload) => api.post(
    '/users/me/avatar',
    typeof payload === 'string' ? { contentType: payload } : payload
  ),
};

// Blog API
export const blogApi = {
  listPosts: (params) => api.get('/blog/posts', { params }),
  getPost: (slug) => api.get(`/blog/posts/${slug}`),
  createPost: (data) => api.post('/blog/posts', data),
  updatePost: (id, data) => api.put(`/blog/posts/${id}`, data),
  deletePost: (id) => api.delete(`/blog/posts/${id}`),
  uploadImage: (data) => api.post('/blog/images', data),
  listCategories: () => api.get('/blog/categories'),
  createCategory: (data) => api.post('/blog/categories', data),
  listTags: () => api.get('/blog/tags'),
  createTag: (data) => api.post('/blog/tags', data),
};

// Payment API
export const paymentApi = {
  createCheckout: (data) => api.post('/payments/checkout', data),
  getSubscription: () => api.get('/payments/subscription'),
  cancelSubscription: () => api.post('/payments/subscription/cancel'),
  getInvoices: (params) => api.get('/payments/invoices', { params }),
};

// Feature API
export const featureApi = {
  listFeatures: () => api.get('/features'),
  checkAccess: (featureKey) => api.get(`/features/${featureKey}/access`),
  startTrial: (featureKey) => api.post(`/features/${featureKey}/trial`),
};

// Feedback API
export const feedbackApi = {
  create: (data) => api.post('/feedback', data),
  list: (params) => api.get('/feedback', { params }),
};

// GDPR API
export const gdprApi = {
  exportData: () => api.post('/gdpr/export'),
  deleteData: () => api.post('/gdpr/delete'),
  getRequests: () => api.get('/gdpr/requests'),
  manageConsent: (data) => api.post('/gdpr/consent', data),
};

export const auditApi = {
  track: (data) => api.post('/audit/track', data),
};

// Simulations API
export const simulationsApi = {
  list: () => api.get('/simulations'),
  create: (data) => api.post('/simulations', data),
  update: (id, data) => api.put(`/simulations/${id}`, data),
  delete: (id) => api.delete(`/simulations/${id}`),
};

// Admin API
export const adminApi = {
  getDashboard: (params) => api.get('/admin/dashboard', { params }),
  listUsers: (params) => api.get('/admin/users', { params }),
  updateUser: (id, data) => api.put(`/admin/users/${id}`, data),
  deleteUser: (id, data) => api.delete(`/admin/users/${id}`, { data }),
  resetUserPassword: (id, data) => api.post(`/admin/users/${id}/reset-password`, data),
  listBlogPosts: (params) => api.get('/admin/blog/posts', { params }),
  listFeatures: () => api.get('/admin/features'),
  manageFeatures: (data, id) =>
    id ? api.put(`/admin/features/${id}`, data) : api.post('/admin/features', data),
  getConfig: (params) => api.get('/admin/config', { params }),
  updateConfig: (data) => api.put('/admin/config', data),
  testIntegration: (integration) => api.post(`/admin/integrations/${integration}/test`),
  getMrrStats: () => api.get('/admin/stats/mrr'),
  getMonitoringOverview: (params) => api.get('/admin/monitoring', { params }),
  resolveMonitoringIncidents: (data) => api.post('/admin/monitoring/incidents/resolve', data),
  listFeedback: (params) => api.get('/admin/feedback', { params }),
  updateFeedback: (id, data) => api.put(`/admin/feedback/${id}`, data),
  getAuditLogs: (params) => api.get('/admin/audit-logs', { params }),
};

// Visit Projects & Visits API
export const visitsApi = {
  // Projects
  listProjects: () => api.get('/visit-projects'),
  createProject: (data) => api.post('/visit-projects', data),
  updateProject: (id, data) => api.put(`/visit-projects/${id}`, data),
  deleteProject: (id) => api.delete(`/visit-projects/${id}`),
  
  // Visits
  listVisits: (projectId) => api.get(`/visit-projects/${projectId}/visits`),
  createVisit: (data) => api.post('/visits', data),
  getVisit: (id) => api.get(`/visits/${id}`),
  updateVisit: (id, data) => api.put(`/visits/${id}`, data),
  deleteVisit: (id) => api.delete(`/visits/${id}`),
  
  // Photos
  uploadPhoto: (visitId, formData) => api.post(`/visits/${visitId}/photos`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  getPhotoUrl: (photoId) => `${API_V1_BASE_URL}/visit-photos/${photoId}`,
  deletePhoto: (photoId) => api.delete(`/visit-photos/${photoId}`),
};

export default api;
