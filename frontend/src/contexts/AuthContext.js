import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi, userApi } from '../utils/api';
import {
  clearAuthTokens,
  getRefreshToken,
  hasAccessToken,
  hasStoredRefreshToken,
  setAuthTokens,
} from '../utils/tokenStore';
import {
  clearAuthSnapshot,
  clearDashboardSnapshot,
  readAuthSnapshot,
  saveAuthSnapshot,
} from '../utils/offlineSnapshot';

const AuthContext = createContext(null);
const isBrowser = typeof window !== 'undefined';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isOfflineSnapshot, setIsOfflineSnapshot] = useState(false);

  const tryRestoreSession = useCallback(async () => {
    // Attempt silent session restoration using the refresh cookie.
    // This avoids forcing a login on simple page reloads.
    try {
      const response = await authApi.refreshToken(getRefreshToken());
      const refreshedTokens = response?.data?.data;
      if (!refreshedTokens?.accessToken) {
        return { restored: false, networkFailure: false };
      }

      setAuthTokens(refreshedTokens);
      return { restored: true, networkFailure: false };
    } catch (error) {
      return { restored: false, networkFailure: !error?.response };
    }
  }, []);

  const loadUser = useCallback(async () => {
    // Server rendering should not attempt browser-only auth checks.
    if (!isBrowser) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // Step 1: ensure we have an access token (either existing or refreshed).
      let accessTokenAvailable = hasAccessToken();
      let refreshNetworkFailure = false;

      if (!accessTokenAvailable) {
        // Fast path: if no refresh token stored, skip API call entirely
        if (!hasStoredRefreshToken()) {
          clearAuthTokens();
          setUser(null);
          setIsAuthenticated(false);
          setIsOfflineSnapshot(false);
          return;
        }

        const refreshAttempt = await tryRestoreSession();
        accessTokenAvailable = refreshAttempt.restored;
        refreshNetworkFailure = refreshAttempt.networkFailure;
      }

      if (!accessTokenAvailable) {
        // No usable session. If the network is down, we may still show
        // a read-only offline snapshot to preserve basic usability.
        if (refreshNetworkFailure) {
          const snapshot = readAuthSnapshot();
          if (snapshot?.user) {
            setUser(snapshot.user);
            setIsAuthenticated(false);
            setIsOfflineSnapshot(true);
            return;
          }
        }

        clearAuthTokens();
        setUser(null);
        setIsAuthenticated(false);
        setIsOfflineSnapshot(false);
        return;
      }

      // Step 2: token is available, fetch current user profile from backend.
      const response = await userApi.getProfile();
      const nextUser = response.data.data;
      setUser(nextUser);
      setIsAuthenticated(true);
      setIsOfflineSnapshot(false);
      saveAuthSnapshot(nextUser);
    } catch (error) {
      const isNetworkFailure = !error?.response;
      if (isNetworkFailure) {
        // If backend is unreachable, prefer last known user snapshot
        // instead of hard-failing the entire app.
        const snapshot = readAuthSnapshot();
        if (snapshot?.user) {
          setUser(snapshot.user);
          setIsAuthenticated(false);
          setIsOfflineSnapshot(true);
          return;
        }
      }

      console.error('Failed to load user:', error);
      clearAuthTokens();
      if ([401, 403].includes(error?.response?.status)) {
        clearAuthSnapshot();
        clearDashboardSnapshot();
      }
      setUser(null);
      setIsAuthenticated(false);
      setIsOfflineSnapshot(false);
    } finally {
      // Always release loading state, regardless of success/failure branch.
      setLoading(false);
    }
  }, [tryRestoreSession]);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = async (email, password) => {
    const response = await authApi.login({ email, password });
    const { tokens, user: userData } = response.data.data;

    // Prefer a freshly fetched profile when possible, because login payloads
    // may be intentionally minimal.
    let resolvedUser = userData || null;
    if (tokens) {
      setAuthTokens({
        accessToken: tokens.accessToken,
        idToken: tokens.idToken || null,
        refreshToken: tokens.refreshToken || null,
      });

      try {
        const profileResponse = await userApi.getProfile();
        const profileUser = profileResponse?.data?.data;
        if (profileUser) {
          resolvedUser = profileUser;
        }
      } catch (_) {
        // Keep login response data if full profile fetch fails.
      }

      setUser(resolvedUser);
      setIsAuthenticated(true);
      setIsOfflineSnapshot(false);
      if (resolvedUser) {
        saveAuthSnapshot(resolvedUser);
      }
    }

    return {
      ...response.data.data,
      user: resolvedUser || userData || null,
    };
  };

  const register = async (data) => {
    const response = await authApi.register(data);
    return response.data;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch (_) {
      // Clear local auth state even when the network call fails.
    }
    clearAuthTokens();
    clearAuthSnapshot();
    clearDashboardSnapshot();
    setUser(null);
    setIsAuthenticated(false);
    setIsOfflineSnapshot(false);
  };

  const updateUser = (updates) => {
    // Keep both in-memory state and offline snapshot aligned.
    setUser((prev) => {
      const nextUser = { ...prev, ...updates };
      saveAuthSnapshot(nextUser);
      return nextUser;
    });
  };

  const forgotPassword = async (email) => {
    const response = await authApi.forgotPassword(email);
    return response.data;
  };

  const resetPassword = async (data) => {
    const response = await authApi.resetPassword(data);
    return response.data;
  };

  // Offline snapshot users are never treated as admin to avoid exposing
  // privileged actions without a fresh authorization check.
  const isAdmin = !isOfflineSnapshot && (user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN');

  const value = {
    user,
    loading,
    isAuthenticated,
    isOfflineSnapshot,
    isAdmin,
    login,
    register,
    logout,
    updateUser,
    forgotPassword,
    resetPassword,
    loadUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
