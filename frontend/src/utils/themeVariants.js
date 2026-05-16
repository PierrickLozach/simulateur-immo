export const DEFAULT_THEME_VARIANT = 'NORMAL';

export const THEME_VARIANT_OPTIONS = Object.freeze([
  { key: 'COMPACT', label: 'Compact', labelFr: 'Compact' },
  { key: 'MODERN', label: 'Modern', labelFr: 'Moderne' },
  { key: 'NORMAL', label: 'Normal', labelFr: 'Normal' },
  { key: 'GRADIENT', label: 'Gradient', labelFr: 'Degrade' },
  { key: 'GRAY', label: 'Gray', labelFr: 'Gris' },
  { key: 'PROFESSIONAL', label: 'Professional', labelFr: 'Professionnel' },
  { key: 'ANIMATED', label: 'Animated', labelFr: 'Anime' },
]);

const THEME_VARIANT_KEYS = new Set(THEME_VARIANT_OPTIONS.map((option) => option.key));

export function normalizeThemeVariant(rawValue) {
  const normalized = String(rawValue || '').trim().toUpperCase();
  return THEME_VARIANT_KEYS.has(normalized) ? normalized : DEFAULT_THEME_VARIANT;
}

export function getThemeVariantLabel(themeVariant, isFr = false) {
  const normalized = normalizeThemeVariant(themeVariant);
  const option = THEME_VARIANT_OPTIONS.find((item) => item.key === normalized);
  if (!option) {
    const fallbackOption = THEME_VARIANT_OPTIONS.find((item) => item.key === DEFAULT_THEME_VARIANT);
    return isFr ? fallbackOption.labelFr : fallbackOption.label;
  }
  return isFr ? option.labelFr : option.label;
}
