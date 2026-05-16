const SENSITIVE_KEY_PATTERN = /(password|token|secret|authorization|cookie|signature|apikey|api_key|jwt|private)/i;

function redactValue(value, depth = 0) {
  if (depth > 3) return '[MaxDepth]';

  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => redactValue(item, depth + 1));
  }

  if (value && typeof value === 'object') {
    return Object.entries(value).reduce((acc, [key, nested]) => {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        acc[key] = '[REDACTED]';
      } else {
        acc[key] = redactValue(nested, depth + 1);
      }
      return acc;
    }, {});
  }

  if (typeof value === 'string' && value.length > 500) {
    return `${value.slice(0, 500)}...[TRUNCATED]`;
  }

  return value;
}

function logSecurityEvent(type, details = {}, severity = 'warn') {
  const payload = {
    category: 'security',
    type,
    severity,
    timestamp: new Date().toISOString(),
    details: redactValue(details),
  };

  if (severity === 'error') {
    // eslint-disable-next-line no-console
    console.error(JSON.stringify(payload));
    return;
  }

  if (severity === 'info') {
    // eslint-disable-next-line no-console
    console.info(JSON.stringify(payload));
    return;
  }

  // eslint-disable-next-line no-console
  console.warn(JSON.stringify(payload));
}

module.exports = {
  logSecurityEvent,
  redactValue,
};
