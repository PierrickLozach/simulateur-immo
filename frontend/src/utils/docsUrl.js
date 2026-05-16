const DEFAULT_DOCS_PATH = '/docs';
const ABSOLUTE_URL_PATTERN = /^https?:\/\//i;

function normalizePathLike(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';

  if (ABSOLUTE_URL_PATTERN.test(trimmed)) {
    return trimmed.replace(/\/+$/, '');
  }

  const normalizedPath = `/${trimmed.replace(/^\/+/, '').replace(/\/+$/, '')}`;
  return normalizedPath === '/' ? DEFAULT_DOCS_PATH : normalizedPath;
}

export function isExternalUrl(value = '') {
  return ABSOLUTE_URL_PATTERN.test(String(value || '').trim());
}

export function getDocsUrl() {
  const configured = process.env.REACT_APP_DOCS_URL || process.env.DOCS_URL || '';
  return normalizePathLike(configured) || DEFAULT_DOCS_PATH;
}

export function isExternalDocsUrl() {
  return isExternalUrl(getDocsUrl());
}
