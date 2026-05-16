export const DEFAULT_SEARCH_SHORTCUT_KEY = 'k';

function parseObject(value, fallback = {}) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch (_) {
      const trimmed = value.trim();
      return trimmed ? { shortcutKey: trimmed } : fallback;
    }
  }
  return typeof value === 'object' ? value : fallback;
}

export function normalizeSearchShortcutKey(value) {
  const normalized = String(value || '').trim().toLowerCase();
  const match = normalized.match(/[a-z0-9/]/);
  return match ? match[0] : DEFAULT_SEARCH_SHORTCUT_KEY;
}

export function parseSearchUiConfigValue(rawValue) {
  const parsed = parseObject(rawValue, {});
  const candidate = parsed.shortcutKey || parsed.shortcut || parsed.key;
  return {
    shortcutKey: normalizeSearchShortcutKey(candidate),
  };
}

export function getSearchShortcutLabel(shortcutKey, isFr) {
  const key = normalizeSearchShortcutKey(shortcutKey).toUpperCase();
  return isFr ? `Ctrl/Cmd + ${key}` : `Ctrl/Cmd + ${key}`;
}
