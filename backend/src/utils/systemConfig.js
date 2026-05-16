const DEFAULT_COGNITO_SECURITY_CONFIG = {
  requireMfaForAdmins: false,
  requireMfaForAllUsers: false,
  allowForgotPassword: true,
};

function parseConfigValue(value, fallback = {}) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch (_) {
      return fallback;
    }
  }
  if (typeof value === 'object') return value;
  return fallback;
}

async function getCognitoSecurityConfig(prisma) {
  const config = await prisma.systemConfig.findUnique({
    where: { key: 'cognito_security_config' },
  }).catch(() => null);
  const parsed = parseConfigValue(config?.value, {});

  return {
    ...DEFAULT_COGNITO_SECURITY_CONFIG,
    ...parsed,
  };
}

module.exports = {
  DEFAULT_COGNITO_SECURITY_CONFIG,
  parseConfigValue,
  getCognitoSecurityConfig,
};
