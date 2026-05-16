const dns = require('dns').promises;
const net = require('net');

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
]);

function isPrivateIpv4(ip) {
  const parts = ip.split('.').map((part) => parseInt(part, 10));
  if (parts.length !== 4 || parts.some((part) => Number.isNaN(part) || part < 0 || part > 255)) {
    return true;
  }

  const [a, b] = parts;

  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 0) return true;
  if (a >= 224) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;

  return false;
}

function isPrivateIpv6(ip) {
  const normalized = ip.toLowerCase();
  if (normalized === '::1') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
  if (normalized.startsWith('fe80:')) return true;
  if (normalized.startsWith('::ffff:')) {
    const mapped = normalized.replace('::ffff:', '');
    return isPrivateIpv4(mapped);
  }
  return false;
}

function isPrivateIp(ip) {
  const ipVersion = net.isIP(ip);
  if (!ipVersion) return true;
  if (ipVersion === 4) return isPrivateIpv4(ip);
  return isPrivateIpv6(ip);
}

function isBlockedHostname(hostname) {
  const normalized = String(hostname || '').trim().toLowerCase();
  if (!normalized) return true;
  if (BLOCKED_HOSTNAMES.has(normalized)) return true;
  if (normalized.endsWith('.internal') || normalized.endsWith('.local')) return true;
  if (normalized.endsWith('.localhost')) return true;
  return false;
}

function normalizeAllowedSuffixes(allowedHostSuffixes = []) {
  return allowedHostSuffixes
    .map((suffix) => String(suffix || '').trim().toLowerCase())
    .filter(Boolean);
}

function hostnameMatchesAllowedSuffix(hostname, allowedHostSuffixes = []) {
  if (!allowedHostSuffixes.length) return true;

  const normalized = String(hostname || '').trim().toLowerCase();
  return allowedHostSuffixes.some((suffix) => (
    normalized === suffix || normalized.endsWith(`.${suffix}`)
  ));
}

async function resolveIps(hostname) {
  const addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  return addresses.map((entry) => entry.address);
}

async function ensureSafeOutboundUrl(urlValue, options = {}) {
  const {
    allowedHostSuffixes = [],
    allowHttp = false,
    allowedPorts = [],
  } = options;

  let parsed;
  try {
    parsed = new URL(urlValue);
  } catch (_) {
    return { ok: false, reason: 'invalid_url' };
  }

  const protocol = parsed.protocol.toLowerCase();
  if (protocol !== 'https:' && !(allowHttp && protocol === 'http:')) {
    return { ok: false, reason: 'invalid_protocol' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'userinfo_not_allowed' };
  }

  if (parsed.hash) {
    parsed.hash = '';
  }

  const hostname = parsed.hostname.toLowerCase();
  if (isBlockedHostname(hostname)) {
    return { ok: false, reason: 'blocked_hostname' };
  }

  const normalizedSuffixes = normalizeAllowedSuffixes(allowedHostSuffixes);
  if (!hostnameMatchesAllowedSuffix(hostname, normalizedSuffixes)) {
    return { ok: false, reason: 'host_not_allowlisted' };
  }

  if (parsed.port) {
    const port = parseInt(parsed.port, 10);
    if (Number.isNaN(port) || port <= 0 || port > 65535) {
      return { ok: false, reason: 'invalid_port' };
    }

    if (allowedPorts.length > 0 && !allowedPorts.includes(port)) {
      return { ok: false, reason: 'port_not_allowlisted' };
    }
  }

  const literalIpVersion = net.isIP(hostname);
  if (literalIpVersion && isPrivateIp(hostname)) {
    return { ok: false, reason: 'private_ip_literal' };
  }

  try {
    const ips = literalIpVersion ? [hostname] : await resolveIps(hostname);
    if (ips.length === 0) {
      return { ok: false, reason: 'dns_resolution_failed' };
    }

    const hasPrivateIp = ips.some((ip) => isPrivateIp(ip));
    if (hasPrivateIp) {
      return { ok: false, reason: 'private_ip_resolution' };
    }
  } catch (_) {
    return { ok: false, reason: 'dns_resolution_failed' };
  }

  return { ok: true, url: parsed.toString() };
}

module.exports = {
  ensureSafeOutboundUrl,
  isPrivateIp,
};
