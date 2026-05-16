import { alpha, createTheme } from '@mui/material/styles';
import {
  DEFAULT_THEME_VARIANT,
  THEME_VARIANT_OPTIONS,
  normalizeThemeVariant,
} from '../utils/themeVariants';

const LIGHT_PALETTE_BASE = {
  primary: {
    main: '#2f5bff',
    light: '#5f80ff',
    dark: '#2143c7',
    contrastText: '#f7f9ff',
  },
  secondary: {
    main: '#50607c',
    light: '#6f7f9c',
    dark: '#3d4b63',
  },
  success: {
    main: '#2c7fb8',
  },
  error: {
    main: '#c24c5a',
  },
  warning: {
    main: '#b57a35',
  },
  background: {
    default: '#f4f7fc',
    paper: '#ffffff',
  },
  text: {
    primary: '#0f172a',
    secondary: '#51607a',
  },
  divider: '#d7dfef',
};

const DARK_PALETTE_BASE = {
  primary: {
    main: '#7c98ff',
    light: '#a4b7ff',
    dark: '#5c75db',
    contrastText: '#0d142a',
  },
  secondary: {
    main: '#8fa1c0',
    light: '#b4c2db',
    dark: '#6f819f',
  },
  success: {
    main: '#4ca9d9',
  },
  error: {
    main: '#ff8b9a',
  },
  warning: {
    main: '#d7a55a',
  },
  background: {
    default: '#0b1120',
    paper: '#111a2e',
  },
  text: {
    primary: '#e5ecfa',
    secondary: '#a5b2cc',
  },
  divider: '#2a3552',
};

const VARIANT_PALETTE_OVERRIDES = {
  COMPACT: {
    light: {
      primary: {
        main: '#1f58d8',
        light: '#4e7af0',
        dark: '#173d99',
        contrastText: '#f8fbff',
      },
      secondary: {
        main: '#435673',
        light: '#617692',
        dark: '#334258',
      },
      background: {
        default: '#f2f5fa',
        paper: '#ffffff',
      },
      text: {
        primary: '#0f172a',
        secondary: '#4a5a74',
      },
      divider: '#d4dce8',
    },
    dark: {
      primary: {
        main: '#8ea7ff',
        light: '#b0c1ff',
        dark: '#6682e3',
        contrastText: '#0c1427',
      },
      secondary: {
        main: '#9cb0d1',
        light: '#bdcce4',
        dark: '#7b8eab',
      },
      background: {
        default: '#0d1425',
        paper: '#121c31',
      },
      text: {
        primary: '#e2e9f7',
        secondary: '#a8b6cf',
      },
      divider: '#2d3955',
    },
  },
  MODERN: {
    light: {
      primary: {
        main: '#0f7bff',
        light: '#4aa0ff',
        dark: '#075acc',
        contrastText: '#f4fbff',
      },
      secondary: {
        main: '#176f71',
        light: '#2d9395',
        dark: '#105558',
      },
      background: {
        default: '#eef6ff',
        paper: '#ffffff',
      },
      text: {
        primary: '#0a223a',
        secondary: '#3e596f',
      },
      divider: '#ccdeef',
    },
    dark: {
      primary: {
        main: '#5cb8ff',
        light: '#88cbff',
        dark: '#2f92d8',
        contrastText: '#041426',
      },
      secondary: {
        main: '#76d2cd',
        light: '#9de3de',
        dark: '#52a9a3',
      },
      background: {
        default: '#061421',
        paper: '#0d1f2f',
      },
      text: {
        primary: '#dbeeff',
        secondary: '#9db8cf',
      },
      divider: '#244155',
    },
  },
  GRADIENT: {
    light: {
      primary: {
        main: '#6f46f6',
        light: '#8c6dff',
        dark: '#4e2fcc',
        contrastText: '#faf7ff',
      },
      secondary: {
        main: '#ef476f',
        light: '#ff6d93',
        dark: '#c9345b',
      },
      background: {
        default: '#f6f4ff',
        paper: '#ffffff',
      },
      text: {
        primary: '#1a1f3b',
        secondary: '#5b5f80',
      },
      divider: '#ddd8f4',
    },
    dark: {
      primary: {
        main: '#b29bff',
        light: '#cdbdff',
        dark: '#8a73e8',
        contrastText: '#1a1035',
      },
      secondary: {
        main: '#ff8cb0',
        light: '#ffacc8',
        dark: '#e6658f',
      },
      background: {
        default: '#120f24',
        paper: '#191433',
      },
      text: {
        primary: '#eee9ff',
        secondary: '#b9b2d8',
      },
      divider: '#312a52',
    },
  },
  GRAY: {
    light: {
      primary: {
        main: '#495260',
        light: '#66707f',
        dark: '#353d49',
        contrastText: '#f7f8fa',
      },
      secondary: {
        main: '#6b7280',
        light: '#838c9a',
        dark: '#4f5663',
      },
      background: {
        default: '#f3f4f6',
        paper: '#ffffff',
      },
      text: {
        primary: '#20262f',
        secondary: '#5b6471',
      },
      divider: '#d4d8df',
    },
    dark: {
      primary: {
        main: '#a8b0bd',
        light: '#c2c8d2',
        dark: '#838c99',
        contrastText: '#12161d',
      },
      secondary: {
        main: '#8f98a8',
        light: '#abb3c1',
        dark: '#6f7887',
      },
      background: {
        default: '#14181f',
        paper: '#1b2029',
      },
      text: {
        primary: '#e4e8ef',
        secondary: '#b1b9c7',
      },
      divider: '#333a46',
    },
  },
  PROFESSIONAL: {
    light: {
      primary: {
        main: '#0f4c81',
        light: '#2f6ca4',
        dark: '#0a3760',
        contrastText: '#f7fbff',
      },
      secondary: {
        main: '#5a7289',
        light: '#7a8fa3',
        dark: '#425669',
      },
      background: {
        default: '#f2f6fb',
        paper: '#ffffff',
      },
      text: {
        primary: '#10253b',
        secondary: '#4b637b',
      },
      divider: '#cbd7e4',
    },
    dark: {
      primary: {
        main: '#7bb0e3',
        light: '#a4caed',
        dark: '#5495cf',
        contrastText: '#082039',
      },
      secondary: {
        main: '#a8bdd0',
        light: '#c6d5e2',
        dark: '#8398ac',
      },
      background: {
        default: '#071522',
        paper: '#0d1e31',
      },
      text: {
        primary: '#e2f1ff',
        secondary: '#a8c0d6',
      },
      divider: '#27435e',
    },
  },
  ANIMATED: {
    light: {
      primary: {
        main: '#0f9dff',
        light: '#48beff',
        dark: '#0776c7',
        contrastText: '#f5fcff',
      },
      secondary: {
        main: '#f34489',
        light: '#ff6aa5',
        dark: '#c42f68',
      },
      success: {
        main: '#00a884',
      },
      background: {
        default: '#eefaff',
        paper: '#ffffff',
      },
      text: {
        primary: '#09263c',
        secondary: '#49637a',
      },
      divider: '#c5e3f0',
    },
    dark: {
      primary: {
        main: '#57c3ff',
        light: '#86d7ff',
        dark: '#2d9ed6',
        contrastText: '#031627',
      },
      secondary: {
        main: '#ff8ec0',
        light: '#ffafd4',
        dark: '#dd679f',
      },
      success: {
        main: '#36d8b1',
      },
      background: {
        default: '#041522',
        paper: '#0b2233',
      },
      text: {
        primary: '#def3ff',
        secondary: '#9ec0d8',
      },
      divider: '#20506a',
    },
  },
};

const VARIANT_DESIGN_TOKENS = {
  NORMAL: {
    fontFamily: '"Manrope", "Helvetica Neue", "Segoe UI", sans-serif',
    headingFamily: '"Sora", "Manrope", sans-serif',
    shapeRadius: 16,
    cardRadius: 20,
    inputRadius: 14,
    buttonRadius: 999,
    buttonPadding: '9px 18px',
    buttonFontSize: '0.92rem',
    body1Size: '1rem',
    body2Size: '0.94rem',
    body1LineHeight: 1.72,
    body2LineHeight: 1.64,
    cardShadowLight: '0 16px 46px rgba(9, 23, 19, 0.08)',
    cardShadowDark: '0 14px 42px rgba(0, 0, 0, 0.28)',
    appBarBlur: 14,
  },
  COMPACT: {
    fontFamily: '"Manrope", "Helvetica Neue", "Segoe UI", sans-serif',
    headingFamily: '"Sora", "Manrope", sans-serif',
    shapeRadius: 10,
    cardRadius: 14,
    inputRadius: 10,
    buttonRadius: 12,
    buttonPadding: '7px 14px',
    buttonFontSize: '0.84rem',
    body1Size: '0.95rem',
    body2Size: '0.88rem',
    body1LineHeight: 1.56,
    body2LineHeight: 1.5,
    cardShadowLight: '0 10px 24px rgba(14, 24, 39, 0.1)',
    cardShadowDark: '0 10px 26px rgba(0, 0, 0, 0.34)',
    appBarBlur: 10,
  },
  MODERN: {
    fontFamily: '"Space Grotesk", "Manrope", "Segoe UI", sans-serif',
    headingFamily: '"Sora", "Space Grotesk", sans-serif',
    shapeRadius: 20,
    cardRadius: 26,
    inputRadius: 16,
    buttonRadius: 999,
    buttonPadding: '10px 20px',
    buttonFontSize: '0.93rem',
    body1Size: '1rem',
    body2Size: '0.94rem',
    body1LineHeight: 1.72,
    body2LineHeight: 1.64,
    cardShadowLight: '0 22px 56px rgba(10, 35, 68, 0.12)',
    cardShadowDark: '0 20px 50px rgba(2, 8, 18, 0.46)',
    appBarBlur: 16,
  },
  GRADIENT: {
    fontFamily: '"Manrope", "Helvetica Neue", "Segoe UI", sans-serif',
    headingFamily: '"Sora", "Manrope", sans-serif',
    shapeRadius: 18,
    cardRadius: 22,
    inputRadius: 14,
    buttonRadius: 999,
    buttonPadding: '9px 18px',
    buttonFontSize: '0.92rem',
    body1Size: '1rem',
    body2Size: '0.94rem',
    body1LineHeight: 1.72,
    body2LineHeight: 1.64,
    cardShadowLight: '0 18px 48px rgba(70, 44, 163, 0.14)',
    cardShadowDark: '0 18px 48px rgba(14, 10, 33, 0.44)',
    appBarBlur: 16,
  },
  GRAY: {
    fontFamily: '"IBM Plex Sans", "Manrope", "Segoe UI", sans-serif',
    headingFamily: '"IBM Plex Sans", "Manrope", sans-serif',
    shapeRadius: 14,
    cardRadius: 16,
    inputRadius: 11,
    buttonRadius: 10,
    buttonPadding: '8px 16px',
    buttonFontSize: '0.88rem',
    body1Size: '0.98rem',
    body2Size: '0.91rem',
    body1LineHeight: 1.66,
    body2LineHeight: 1.58,
    cardShadowLight: '0 14px 34px rgba(16, 24, 38, 0.08)',
    cardShadowDark: '0 14px 34px rgba(4, 7, 13, 0.42)',
    appBarBlur: 12,
  },
  PROFESSIONAL: {
    fontFamily: '"IBM Plex Sans", "Manrope", "Segoe UI", sans-serif',
    headingFamily: '"IBM Plex Sans", "Manrope", sans-serif',
    shapeRadius: 12,
    cardRadius: 16,
    inputRadius: 12,
    buttonRadius: 12,
    buttonPadding: '8px 16px',
    buttonFontSize: '0.89rem',
    body1Size: '0.99rem',
    body2Size: '0.92rem',
    body1LineHeight: 1.68,
    body2LineHeight: 1.6,
    cardShadowLight: '0 14px 34px rgba(9, 27, 46, 0.09)',
    cardShadowDark: '0 14px 34px rgba(2, 11, 19, 0.44)',
    appBarBlur: 12,
  },
  ANIMATED: {
    fontFamily: '"Space Grotesk", "Manrope", "Segoe UI", sans-serif',
    headingFamily: '"Sora", "Space Grotesk", sans-serif',
    shapeRadius: 18,
    cardRadius: 24,
    inputRadius: 15,
    buttonRadius: 999,
    buttonPadding: '10px 20px',
    buttonFontSize: '0.94rem',
    body1Size: '1.01rem',
    body2Size: '0.95rem',
    body1LineHeight: 1.72,
    body2LineHeight: 1.64,
    cardShadowLight: '0 24px 62px rgba(15, 98, 155, 0.16)',
    cardShadowDark: '0 22px 54px rgba(3, 18, 30, 0.52)',
    appBarBlur: 18,
  },
};

const MAX_MINIMAL_SHAPE_RADIUS = 1.5;
const MAX_MINIMAL_SURFACE_RADIUS = 4;
const MAX_MINIMAL_ACTION_RADIUS = 3;

function mergePalette(basePalette, overridePalette = {}) {
  const merged = {
    ...basePalette,
    ...overridePalette,
  };

  [
    'primary',
    'secondary',
    'success',
    'error',
    'warning',
    'background',
    'text',
  ].forEach((paletteKey) => {
    merged[paletteKey] = {
      ...(basePalette[paletteKey] || {}),
      ...(overridePalette[paletteKey] || {}),
    };
  });

  return merged;
}

function buildBaseSettings(variantTokens) {
  const minimalShapeRadius = Math.min(MAX_MINIMAL_SHAPE_RADIUS, variantTokens.shapeRadius);
  const minimalSurfaceRadius = Math.min(MAX_MINIMAL_SURFACE_RADIUS, variantTokens.cardRadius);
  const minimalInputRadius = Math.min(MAX_MINIMAL_SHAPE_RADIUS, variantTokens.inputRadius);
  const minimalActionRadius = Math.min(MAX_MINIMAL_ACTION_RADIUS, variantTokens.buttonRadius);

  return {
    typography: {
      fontFamily: variantTokens.fontFamily,
      h1: {
        fontFamily: variantTokens.headingFamily,
        fontWeight: 700,
        fontSize: 'clamp(2.2rem, 4.2vw, 3.8rem)',
        lineHeight: 1.12,
        letterSpacing: '-0.02em',
      },
      h2: {
        fontFamily: variantTokens.headingFamily,
        fontWeight: 650,
        fontSize: 'clamp(1.9rem, 3.2vw, 2.8rem)',
        lineHeight: 1.16,
        letterSpacing: '-0.015em',
      },
      h3: {
        fontFamily: variantTokens.headingFamily,
        fontWeight: 630,
        fontSize: 'clamp(1.5rem, 2.3vw, 2.1rem)',
        lineHeight: 1.22,
        letterSpacing: '-0.01em',
      },
      h4: {
        fontFamily: variantTokens.headingFamily,
        fontWeight: 600,
        fontSize: '1.35rem',
        lineHeight: 1.3,
        letterSpacing: '-0.01em',
      },
      h5: { fontWeight: 600, fontSize: '1.1rem', lineHeight: 1.32 },
      h6: { fontWeight: 600, fontSize: '1rem', lineHeight: 1.34 },
      body1: { fontSize: variantTokens.body1Size, lineHeight: variantTokens.body1LineHeight },
      body2: { fontSize: variantTokens.body2Size, lineHeight: variantTokens.body2LineHeight },
      button: { textTransform: 'none', fontWeight: 600, letterSpacing: '0.01em' },
    },
    shape: {
      borderRadius: minimalShapeRadius,
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: minimalActionRadius,
            padding: variantTokens.buttonPadding,
            fontSize: variantTokens.buttonFontSize,
            lineHeight: 1.25,
            maxWidth: '100%',
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: ({ theme }) => ({
            borderRadius: minimalSurfaceRadius,
            border: `1px solid ${alpha(theme.palette.text.primary, 0.08)}`,
            backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.98)} 0%, ${theme.palette.background.paper} 100%)`,
            boxShadow: theme.palette.mode === 'dark'
              ? variantTokens.cardShadowDark
              : variantTokens.cardShadowLight,
          }),
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: ({ theme }) => ({
            borderRadius: minimalSurfaceRadius,
            border: `1px solid ${alpha(theme.palette.text.primary, 0.08)}`,
            backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.98)} 0%, ${theme.palette.background.paper} 100%)`,
          }),
        },
      },
      MuiTextField: {
        defaultProps: {
          variant: 'outlined',
          size: 'medium',
        },
      },
      MuiFormControl: {
        styleOverrides: {
          root: {
            maxWidth: '100%',
            minWidth: 0,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: ({ theme }) => ({
            borderRadius: minimalInputRadius,
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: alpha(theme.palette.text.primary, 0.16),
            },
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: alpha(theme.palette.primary.main, 0.52),
            },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderWidth: 1,
              borderColor: theme.palette.primary.main,
            },
          }),
        },
      },
      MuiAppBar: {
        styleOverrides: {
          root: ({ theme }) => ({
            boxShadow: 'none',
            borderBottom: `1px solid ${alpha(theme.palette.text.primary, 0.09)}`,
            backgroundColor: alpha(theme.palette.background.default, 0.7),
            backdropFilter: `blur(${variantTokens.appBarBlur}px)`,
          }),
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: minimalActionRadius,
            maxWidth: '100%',
          },
          label: {
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          },
        },
      },
      MuiGrid: {
        styleOverrides: {
          item: {
            minWidth: 0,
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: ({ theme }) => ({
            [theme.breakpoints.down('sm')]: {
              width: 'calc(100% - 24px)',
              maxWidth: 'calc(100% - 24px)',
              margin: 12,
            },
          }),
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            maxWidth: 'min(92vw, 360px)',
          },
        },
      },
      MuiPopover: {
        styleOverrides: {
          paper: {
            maxWidth: 'min(92vw, 420px)',
          },
        },
      },
      MuiTableContainer: {
        styleOverrides: {
          root: {
            width: '100%',
            overflowX: 'auto',
            WebkitOverflowScrolling: 'touch',
          },
        },
      },
      MuiTablePagination: {
        styleOverrides: {
          toolbar: ({ theme }) => ({
            [theme.breakpoints.down('sm')]: {
              flexWrap: 'wrap',
              rowGap: 8,
              paddingLeft: 8,
              paddingRight: 8,
              justifyContent: 'space-between',
            },
          }),
          displayedRows: ({ theme }) => ({
            [theme.breakpoints.down('sm')]: {
              marginLeft: 0,
            },
          }),
          selectLabel: ({ theme }) => ({
            [theme.breakpoints.down('sm')]: {
              margin: 0,
            },
          }),
        },
      },
      MuiTabs: {
        styleOverrides: {
          root: {
            minHeight: 42,
          },
          flexContainer: {
            minWidth: 0,
          },
        },
      },
      MuiLink: {
        styleOverrides: {
          root: ({ theme }) => ({
            textDecorationThickness: 1,
            textUnderlineOffset: 3,
            color: theme.palette.text.primary,
            '&:hover': {
              color: theme.palette.primary.main,
            },
          }),
        },
      },
    },
  };
}

const themeCache = new Map();

export function getAppTheme(mode = 'light', themeVariant = DEFAULT_THEME_VARIANT, direction = 'ltr') {
  const normalizedMode = mode === 'dark' ? 'dark' : 'light';
  const normalizedThemeVariant = normalizeThemeVariant(themeVariant);
  const normalizedDirection = direction === 'rtl' ? 'rtl' : 'ltr';
  const cacheKey = `${normalizedMode}:${normalizedThemeVariant}:${normalizedDirection}`;

  if (themeCache.has(cacheKey)) {
    return themeCache.get(cacheKey);
  }

  const basePalette = normalizedMode === 'dark' ? DARK_PALETTE_BASE : LIGHT_PALETTE_BASE;
  const paletteOverride = VARIANT_PALETTE_OVERRIDES[normalizedThemeVariant]?.[normalizedMode] || {};
  const variantTokens = VARIANT_DESIGN_TOKENS[normalizedThemeVariant] || VARIANT_DESIGN_TOKENS.NORMAL;
  const baseSettings = buildBaseSettings(variantTokens);

  const theme = createTheme({
    ...baseSettings,
    direction: normalizedDirection,
    appDesign: {
      themeVariant: normalizedThemeVariant,
      ...variantTokens,
    },
    palette: {
      mode: normalizedMode,
      ...mergePalette(basePalette, paletteOverride),
    },
  });

  themeCache.set(cacheKey, theme);
  return theme;
}

export const lightTheme = getAppTheme('light', DEFAULT_THEME_VARIANT, 'ltr');
export const darkTheme = getAppTheme('dark', DEFAULT_THEME_VARIANT, 'ltr');

export { THEME_VARIANT_OPTIONS, DEFAULT_THEME_VARIANT, normalizeThemeVariant };
