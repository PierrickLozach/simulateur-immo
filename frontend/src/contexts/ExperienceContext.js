import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const ExperienceContext = createContext(null);
const isBrowser = typeof window !== 'undefined';
const STORAGE_KEY = 'cxPreferences:v1';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const DEFAULT_PREFERENCES = {
  clarity: 'SIMPLE',
  textSize: 'DEFAULT',
  motion: 'SYSTEM',
  homepageGoal: 'START',
};

const ALLOWED_VALUES = {
  clarity: new Set(['SIMPLE', 'DETAILED']),
  textSize: new Set(['DEFAULT', 'LARGE']),
  motion: new Set(['SYSTEM', 'STANDARD', 'REDUCED']),
  homepageGoal: new Set(['START', 'PRICING', 'COMPLIANCE', 'LEARN', 'UX', 'ANALYTICS', 'EMAIL', 'DESIGN']),
};

function sanitizePreference(key, value, fallback) {
  const normalized = String(value || '').toUpperCase();
  if (ALLOWED_VALUES[key]?.has(normalized)) return normalized;
  return fallback;
}

function normalizePreferences(raw = {}) {
  return {
    clarity: sanitizePreference('clarity', raw.clarity, DEFAULT_PREFERENCES.clarity),
    textSize: sanitizePreference('textSize', raw.textSize, DEFAULT_PREFERENCES.textSize),
    motion: sanitizePreference('motion', raw.motion, DEFAULT_PREFERENCES.motion),
    homepageGoal: sanitizePreference('homepageGoal', raw.homepageGoal, DEFAULT_PREFERENCES.homepageGoal),
  };
}

function readStoredPreferences() {
  if (!isBrowser) return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    return normalizePreferences(JSON.parse(raw));
  } catch (_) {
    return DEFAULT_PREFERENCES;
  }
}

function shouldReduceMotion(motionPreference) {
  if (motionPreference === 'REDUCED') return true;
  if (motionPreference === 'STANDARD') return false;
  if (!isBrowser || !window.matchMedia) return false;
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function applyDocumentPreferences(preferences) {
  if (!isBrowser) return;
  const root = document.documentElement;
  root.classList.toggle('cx-text-large', preferences.textSize === 'LARGE');
  root.classList.toggle('cx-reduced-motion', shouldReduceMotion(preferences.motion));
  root.setAttribute('data-cx-clarity', preferences.clarity.toLowerCase());
  root.setAttribute('data-cx-goal', preferences.homepageGoal.toLowerCase());
}

export function ExperienceProvider({ children }) {
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);

  useEffect(() => {
    setPreferences(readStoredPreferences());
  }, []);

  useEffect(() => {
    applyDocumentPreferences(preferences);
    if (!isBrowser) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch (_) {
      // Ignore storage quota/privacy mode failures.
    }
  }, [preferences]);

  useEffect(() => {
    if (!isBrowser || !window.matchMedia || preferences.motion !== 'SYSTEM') return undefined;
    const media = window.matchMedia(REDUCED_MOTION_QUERY);
    const syncFromSystem = () => applyDocumentPreferences(preferences);
    media.addEventListener('change', syncFromSystem);
    return () => media.removeEventListener('change', syncFromSystem);
  }, [preferences]);

  const updatePreference = (key, value) => {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_PREFERENCES, key)) return;
    setPreferences((prev) => normalizePreferences({ ...prev, [key]: value }));
  };

  const resetPreferences = () => {
    setPreferences(DEFAULT_PREFERENCES);
  };

  const value = useMemo(() => ({
    preferences,
    updatePreference,
    resetPreferences,
    isSimpleMode: preferences.clarity === 'SIMPLE',
    isMotionReduced: shouldReduceMotion(preferences.motion),
  }), [preferences]);

  return (
    <ExperienceContext.Provider value={value}>
      {children}
    </ExperienceContext.Provider>
  );
}

export function useExperience() {
  const context = useContext(ExperienceContext);
  if (!context) {
    throw new Error('useExperience must be used within an ExperienceProvider');
  }
  return context;
}

export default ExperienceContext;
