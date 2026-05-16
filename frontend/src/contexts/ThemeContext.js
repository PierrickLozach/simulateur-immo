import { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { CacheProvider } from '@emotion/react';
import createCache from '@emotion/cache';
import { prefixer } from 'stylis';
import rtlPlugin from '@mui/stylis-plugin-rtl';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import {
  DEFAULT_THEME_VARIANT,
  THEME_VARIANT_OPTIONS,
  getAppTheme,
  normalizeThemeVariant,
} from '../theme';
import { adminApi, publicApi } from '../utils/api';
import i18n from '../i18n';

const ThemeContext = createContext(null);
const isBrowser = typeof window !== 'undefined';
const GLOBAL_THEME_VARIANT_CACHE_KEY = 'globalThemeVariant';
const THEME_VARIANT_CLASSES = THEME_VARIANT_OPTIONS.map(
  (option) => `theme-variant-${option.key.toLowerCase()}`
);
const ADMIN_LAYOUT_MODE_OPTIONS = ['vertical', 'horizontal'];
const ltrCache = createCache({ key: 'mui', stylisPlugins: [prefixer] });
const rtlCache = createCache({ key: 'muirtl', stylisPlugins: [prefixer, rtlPlugin] });

function normalizeAdminLayoutMode(value) {
  const normalized = String(value || '').trim().toLowerCase();
  return ADMIN_LAYOUT_MODE_OPTIONS.includes(normalized) ? normalized : 'vertical';
}

function resolveThemeVariantFromPublicConfig(rawConfig = {}) {
  const candidate = rawConfig?.theme?.variant
    || rawConfig?.themeVariant
    || rawConfig?.theme_variant?.variant
    || rawConfig?.theme_variant;
  return normalizeThemeVariant(candidate);
}

export function ThemeProvider({ children }) {
  // Keep initial server/client render deterministic to avoid hydration mismatches.
  const [themePreference, setThemePreference] = useState('SYSTEM');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [themeVariant, setThemeVariantState] = useState(DEFAULT_THEME_VARIANT);
  const [direction, setDirection] = useState('ltr');
  const [adminLayoutMode, setAdminLayoutModeState] = useState('vertical');

  useEffect(() => {
    if (!isBrowser) return;

    const storedPreference = window.localStorage.getItem('themePreference') || 'SYSTEM';
    const cachedGlobalThemeVariant = normalizeThemeVariant(
      window.localStorage.getItem(GLOBAL_THEME_VARIANT_CACHE_KEY) || DEFAULT_THEME_VARIANT
    );
    const storedAdminLayoutMode = normalizeAdminLayoutMode(window.localStorage.getItem('adminLayoutMode'));
    const nextDirection = i18n.dir(i18n.language || 'en') === 'rtl' ? 'rtl' : 'ltr';

    let mounted = true;

    setThemePreference(storedPreference);
    setThemeVariantState(cachedGlobalThemeVariant);
    setAdminLayoutModeState(storedAdminLayoutMode);
    setDirection(nextDirection);

    if (storedPreference === 'DARK') {
      setIsDarkMode(true);
    } else if (storedPreference === 'LIGHT') {
      setIsDarkMode(false);
    } else {
      setIsDarkMode(window.matchMedia?.('(prefers-color-scheme: dark)').matches || false);
    }

    const loadGlobalThemeVariant = async () => {
      try {
        const response = await publicApi.getConfig();
        if (!mounted) return;
        const globalThemeVariant = resolveThemeVariantFromPublicConfig(response?.data?.data || {});
        setThemeVariantState(globalThemeVariant);
        window.localStorage.setItem(GLOBAL_THEME_VARIANT_CACHE_KEY, globalThemeVariant);
      } catch (_) {
        // Keep cached fallback when runtime config fetch fails.
      }
    };

    loadGlobalThemeVariant();
    window.addEventListener('focus', loadGlobalThemeVariant);

    return () => {
      mounted = false;
      window.removeEventListener('focus', loadGlobalThemeVariant);
    };
  }, []);

  useEffect(() => {
    const syncDirection = (language) => {
      setDirection(i18n.dir(language || i18n.language || 'en') === 'rtl' ? 'rtl' : 'ltr');
    };

    syncDirection(i18n.language);
    i18n.on('languageChanged', syncDirection);

    return () => {
      i18n.off('languageChanged', syncDirection);
    };
  }, []);

  useEffect(() => {
    if (!isBrowser || !window.matchMedia) return undefined;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const handleChange = (e) => {
      if (themePreference === 'SYSTEM') {
        setIsDarkMode(e.matches);
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [themePreference]);

  useEffect(() => {
    if (!isBrowser) return;

    // Apply dark class for Tailwind and theme variant class for CSS presets.
    const rootElement = document.documentElement;

    if (isDarkMode) {
      rootElement.classList.add('dark');
    } else {
      rootElement.classList.remove('dark');
    }

    THEME_VARIANT_CLASSES.forEach((className) => rootElement.classList.remove(className));
    const activeVariantClass = `theme-variant-${themeVariant.toLowerCase()}`;
    rootElement.classList.add(activeVariantClass);
    rootElement.setAttribute('data-theme-variant', themeVariant.toLowerCase());
    rootElement.setAttribute('dir', direction);
  }, [isDarkMode, themeVariant, direction]);

  const setTheme = (preference) => {
    setThemePreference(preference);
    if (isBrowser) {
      window.localStorage.setItem('themePreference', preference);
    }

    if (preference === 'DARK') {
      setIsDarkMode(true);
    } else if (preference === 'LIGHT') {
      setIsDarkMode(false);
    } else {
      setIsDarkMode(
        isBrowser ? window.matchMedia?.('(prefers-color-scheme: dark)').matches || false : false
      );
    }
  };

  const setThemeVariant = async (nextVariant) => {
    const normalizedVariant = normalizeThemeVariant(nextVariant);
    if (normalizedVariant === themeVariant) return true;

    if (!isBrowser) {
      setThemeVariantState(normalizedVariant);
      return true;
    }

    try {
      await adminApi.updateConfig({
        key: 'theme_variant',
        category: 'platform',
        value: {
          variant: normalizedVariant,
        },
      });
      setThemeVariantState(normalizedVariant);
      window.localStorage.setItem(GLOBAL_THEME_VARIANT_CACHE_KEY, normalizedVariant);
      return true;
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to update global theme variant:', error);
      return false;
    }
  };

  const setAdminLayoutMode = (nextLayoutMode) => {
    const normalizedLayoutMode = normalizeAdminLayoutMode(nextLayoutMode);
    setAdminLayoutModeState(normalizedLayoutMode);

    if (isBrowser) {
      window.localStorage.setItem('adminLayoutMode', normalizedLayoutMode);
    }
  };

  const toggleTheme = () => {
    setTheme(isDarkMode ? 'LIGHT' : 'DARK');
  };

  const theme = useMemo(
    () => getAppTheme(isDarkMode ? 'dark' : 'light', themeVariant, direction),
    [isDarkMode, themeVariant, direction]
  );

  const emotionCache = direction === 'rtl' ? rtlCache : ltrCache;

  const value = {
    isDarkMode,
    themePreference,
    themeVariant,
    themeVariantOptions: THEME_VARIANT_OPTIONS,
    direction,
    isRtl: direction === 'rtl',
    adminLayoutMode,
    adminLayoutModeOptions: ADMIN_LAYOUT_MODE_OPTIONS,
    setTheme,
    setThemeVariant,
    setAdminLayoutMode,
    toggleTheme,
  };

  return (
    <ThemeContext.Provider value={value}>
      <CacheProvider value={emotionCache}>
        <MuiThemeProvider theme={theme}>
          <CssBaseline />
          {children}
        </MuiThemeProvider>
      </CacheProvider>
    </ThemeContext.Provider>
  );
}

export function useThemeContext() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useThemeContext must be used within a ThemeProvider');
  }
  return context;
}

export default ThemeContext;
