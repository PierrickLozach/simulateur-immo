const validator = require('validator');

/**
 * Validates an email address.
 */
function isValidEmail(email) {
  return typeof email === 'string' && validator.isEmail(email);
}

/**
 * Validates a password meets security requirements.
 * Min 8 chars, at least one uppercase, one lowercase, one number, one symbol.
 */
function isValidPassword(password) {
  if (typeof password !== 'string') return false;
  return validator.isStrongPassword(password, {
    minLength: 8,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 1,
  });
}

/**
 * Sanitizes a string to prevent XSS.
 */
function sanitizeString(str) {
  if (typeof str !== 'string') return '';
  return validator.escape(validator.trim(str));
}

/**
 * Sanitizes string and enforces a max length.
 */
function sanitizeStringWithLimit(str, maxLength = 500) {
  const cleaned = sanitizeString(str);
  return cleaned.slice(0, Math.max(1, maxLength));
}

/**
 * Validates a UUID.
 */
function isValidUuid(id) {
  return typeof id === 'string' && validator.isUUID(id);
}

/**
 * Validates a slug.
 */
function isValidSlug(slug) {
  return typeof slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

/**
 * Validates pagination parameters.
 */
function validatePagination(page, limit) {
  const parsedPage = parseInt(page, 10);
  const parsedLimit = parseInt(limit, 10);

  const validPage = Number.isNaN(parsedPage) ? 1 : Math.max(1, parsedPage);
  const validLimit = Number.isNaN(parsedLimit)
    ? 20
    : Math.min(100, Math.max(1, parsedLimit));

  return { page: validPage, limit: validLimit, skip: (validPage - 1) * validLimit };
}

/**
 * Validates that required fields are present.
 */
function validateRequired(body, fields) {
  const errors = [];
  for (const field of fields) {
    if (body[field] === undefined || body[field] === null || body[field] === '') {
      errors.push({ field, message: `${field} is required` });
    }
  }
  return errors;
}

/**
 * Validates a locale string.
 */
function isValidLocale(locale) {
  const supportedLocales = ['en', 'fr'];
  return supportedLocales.includes(locale);
}

/**
 * Validates an absolute HTTP(S) URL.
 */
function isValidHttpUrl(value, { allowHttp = false } = {}) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:') return true;
    return allowHttp && parsed.protocol === 'http:';
  } catch (_) {
    return false;
  }
}

/**
 * Validates ISO-like date input.
 */
function isValidDateString(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime());
}

module.exports = {
  isValidEmail,
  isValidPassword,
  sanitizeString,
  sanitizeStringWithLimit,
  isValidUuid,
  isValidSlug,
  validatePagination,
  validateRequired,
  isValidLocale,
  isValidHttpUrl,
  isValidDateString,
};
