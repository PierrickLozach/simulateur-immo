import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { auditApi } from '../../utils/api';
import { isAnalyticsTelemetryAllowed } from '../../utils/monitoring';

function getCurrentPath(location) {
  return `${location.pathname}${location.search || ''}`;
}

export default function RouteAuditTracker() {
  const location = useLocation();
  const { isAuthenticated, loading } = useAuth();
  const lastTrackedPath = useRef(null);

  useEffect(() => {
    if (loading || !isAuthenticated || typeof window === 'undefined') return;
    if (!isAnalyticsTelemetryAllowed()) return;

    const path = getCurrentPath(location);
    if (lastTrackedPath.current === path) return;

    lastTrackedPath.current = path;

    auditApi.track({
      type: 'PAGE_VIEW',
      path,
      title: document.title || '',
      referrer: document.referrer || '',
      metadata: {
        language: window.localStorage.getItem('i18nextLng') || 'en',
      },
    }).catch(() => {
      // Silent failure by design to avoid blocking navigation.
    });
  }, [location.pathname, location.search, isAuthenticated, loading, location]);

  return null;
}
