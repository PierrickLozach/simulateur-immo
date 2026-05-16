const { getPrismaClient } = require('./db');
const net = require('net');

/**
 * Creates an audit log entry.
 *
 * @param {Object} params
 * @param {string} params.userId - The ID of the user performing the action
 * @param {string} params.action - The action performed (e.g., 'CREATE', 'UPDATE', 'DELETE', 'LOGIN')
 * @param {string} params.entity - The entity type (e.g., 'user', 'blog_post', 'subscription')
 * @param {string} [params.entityId] - The ID of the affected entity
 * @param {Object} [params.oldValues] - The previous values (for updates)
 * @param {Object} [params.newValues] - The new values (for creates/updates)
 * @param {string} [params.ipAddress] - The IP address of the request
 * @param {string} [params.userAgent] - The user agent of the request
 */
async function createAuditLog({
  userId,
  action,
  entity,
  entityId = null,
  oldValues = null,
  newValues = null,
  ipAddress = null,
  userAgent = null,
}) {
  const prisma = getPrismaClient();

  try {
    await prisma.auditLog.create({
      data: {
        userId,
        action,
        entity,
        entityId,
        oldValues: oldValues ? JSON.parse(JSON.stringify(oldValues)) : null,
        newValues: newValues ? JSON.parse(JSON.stringify(newValues)) : null,
        ipAddress,
        userAgent,
      },
    });
  } catch (error) {
    // Audit logging should not break the main operation
    console.error('Failed to create audit log:', error.message);
  }
}

function getHeaderValue(headers, headerName) {
  if (!headers || typeof headers !== 'object') return '';

  const targetName = String(headerName || '').toLowerCase();
  const directValue = headers[targetName];
  if (directValue !== undefined && directValue !== null) {
    return Array.isArray(directValue) ? String(directValue[0] || '') : String(directValue);
  }

  const matchedKey = Object.keys(headers).find(
    (candidate) => String(candidate).toLowerCase() === targetName
  );
  if (!matchedKey) return '';

  const value = headers[matchedKey];
  return Array.isArray(value) ? String(value[0] || '') : String(value || '');
}

function normalizeIpCandidate(value) {
  let candidate = String(value || '').trim();
  if (!candidate) return '';

  if (
    (candidate.startsWith('"') && candidate.endsWith('"'))
    || (candidate.startsWith("'") && candidate.endsWith("'"))
  ) {
    candidate = candidate.slice(1, -1).trim();
  }

  if (candidate.toLowerCase().startsWith('for=')) {
    candidate = candidate.slice(4).trim();
  }

  if (!candidate || candidate === '_' || candidate.toLowerCase() === 'unknown') return '';

  if (candidate.startsWith('[')) {
    const bracketEnd = candidate.indexOf(']');
    if (bracketEnd > 0) {
      candidate = candidate.slice(1, bracketEnd);
    }
  }

  // Drop a trailing port on IPv4 literals (203.0.113.5:56324).
  if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(candidate)) {
    candidate = candidate.replace(/:\d+$/, '');
  }

  // Normalize IPv4-mapped IPv6 into plain IPv4.
  if (/^::ffff:/i.test(candidate)) {
    candidate = candidate.slice(7);
  }

  // Remove IPv6 zone identifier if present (fe80::1%lo0).
  candidate = candidate.replace(/%.+$/, '');

  return net.isIP(candidate) ? candidate : '';
}

function extractFromForwardedHeader(value) {
  const headerValue = String(value || '').trim();
  if (!headerValue) return '';

  const forwardedHops = headerValue.split(',');
  for (const hop of forwardedHops) {
    const directives = hop.split(';');
    for (const directive of directives) {
      const [rawKey, ...rawValueParts] = directive.split('=');
      const key = String(rawKey || '').trim().toLowerCase();
      if (key !== 'for' || rawValueParts.length === 0) continue;

      const normalized = normalizeIpCandidate(rawValueParts.join('='));
      if (normalized) return normalized;
    }
  }

  return '';
}

function extractFromXForwardedFor(value) {
  const headerValue = String(value || '').trim();
  if (!headerValue) return '';

  const candidates = headerValue.split(',');
  for (const candidate of candidates) {
    const normalized = normalizeIpCandidate(candidate);
    if (normalized) return normalized;
  }

  return '';
}

/**
 * Extracts client info from the Lambda event.
 */
function getClientInfo(event = {}) {
  const headers = event.headers || {};
  const ipAddress = [
    extractFromForwardedHeader(getHeaderValue(headers, 'forwarded')),
    extractFromXForwardedFor(getHeaderValue(headers, 'x-forwarded-for')),
    normalizeIpCandidate(getHeaderValue(headers, 'x-real-ip')),
    normalizeIpCandidate(getHeaderValue(headers, 'true-client-ip')),
    normalizeIpCandidate(getHeaderValue(headers, 'cf-connecting-ip')),
    normalizeIpCandidate(getHeaderValue(headers, 'fly-client-ip')),
    normalizeIpCandidate(getHeaderValue(headers, 'x-client-ip')),
    normalizeIpCandidate(getHeaderValue(headers, 'x-cluster-client-ip')),
    normalizeIpCandidate(event.requestContext?.http?.sourceIp),
    normalizeIpCandidate(event.requestContext?.identity?.sourceIp),
  ].find(Boolean) || 'unknown';
  const userAgent = String(
    getHeaderValue(headers, 'user-agent')
    || event.requestContext?.http?.userAgent
    || 'unknown'
  ).slice(0, 1024);

  return {
    ipAddress,
    userAgent,
  };
}

module.exports = { createAuditLog, getClientInfo };
