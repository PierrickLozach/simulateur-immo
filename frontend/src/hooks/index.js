import { useState, useEffect } from 'react';
import { featureApi } from '../utils/api';
import { useAuth } from '../contexts/AuthContext';

const isBrowser = typeof window !== 'undefined' && typeof navigator !== 'undefined';

/**
 * Hook to check if a user has access to a specific feature.
 */
export function useFeatureAccess(featureKey) {
  const { isAuthenticated, isAdmin } = useAuth();
  const [hasAccess, setHasAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [trial, setTrial] = useState(null);
  const [reason, setReason] = useState(null);

  useEffect(() => {
    if (!featureKey) {
      setHasAccess(false);
      setReason('missing_feature_key');
      setTrial(null);
      setLoading(false);
      return;
    }

    if (!isAuthenticated) {
      setHasAccess(false);
      setReason('unauthenticated');
      setTrial(null);
      setLoading(false);
      return;
    }

    if (isAdmin) {
      setHasAccess(true);
      setReason('admin_override');
      setTrial(null);
      setLoading(false);
      return;
    }

    let mounted = true;

    const check = async () => {
      try {
        const response = await featureApi.checkAccess(featureKey);
        if (mounted) {
          const data = response.data.data;
          setHasAccess(data.hasAccess);
          setReason(data.reason);
          setTrial(data.trial);
        }
      } catch (error) {
        if (mounted) {
          setHasAccess(false);
          setReason('error');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    check();
    return () => { mounted = false; };
  }, [featureKey, isAuthenticated, isAdmin]);

  return { hasAccess, loading, trial, reason };
}

/**
 * Hook to manage online/offline status.
 */
export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(() => (isBrowser ? navigator.onLine : true));

  useEffect(() => {
    if (!isBrowser) return undefined;

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

/**
 * Hook for responsive breakpoints.
 */
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => (
    isBrowser ? window.matchMedia(query).matches : false
  ));

  useEffect(() => {
    if (!isBrowser) return undefined;

    const media = window.matchMedia(query);
    setMatches(media.matches);

    const listener = (e) => setMatches(e.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [query]);

  return matches;
}
