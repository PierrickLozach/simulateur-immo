const { getPrismaClient } = require('../utils/db');
const { extractUser } = require('../utils/auth');
const { unauthorized, forbidden } = require('../utils/response');
const { createAuditLog, getClientInfo } = require('../utils/audit');

function extractRouteInfo(event = {}) {
  const method = event.requestContext?.http?.method || event.httpMethod || 'UNKNOWN';
  const path = event.rawPath
    || event.requestContext?.http?.path
    || event.path
    || 'unknown';
  return { method, path };
}

/**
 * Middleware to authenticate a user and attach user data to the event.
 * Returns null if auth succeeds (allowing the handler to continue),
 * or an error response if auth fails.
 */
async function authenticateUser(event) {
  // `extractUser` validates the bearer token and returns token claims.
  const tokenUser = await extractUser(event);

  if (!tokenUser) {
    return { error: unauthorized('Authentication required') };
  }

  const prisma = getPrismaClient();

  const user = await prisma.user.findUnique({
    where: { cognitoId: tokenUser.cognitoId },
    include: { subscription: true },
  });

  if (!user) {
    return { error: unauthorized('User not found') };
  }

  if (user.status === 'SUSPENDED') {
    return { error: forbidden('Account is suspended') };
  }

  if (user.status === 'DELETED' || user.status === 'PENDING_DELETION') {
    return { error: forbidden('Account has been deleted') };
  }

  // Successful authentications are audit-logged with route + client metadata.
  // This creates an access trail for investigations and admin reporting.
  const { method, path } = extractRouteInfo(event);
  const clientInfo = getClientInfo(event);
  await createAuditLog({
    userId: user.id,
    action: 'API_ACCESS',
    entity: 'api_route',
    entityId: `${method} ${path}`,
    newValues: {
      method,
      path,
    },
    ...clientInfo,
  });

  return { user };
}

/**
 * Middleware to require admin role.
 */
async function requireAdmin(event) {
  const result = await authenticateUser(event);
  if (result.error) return result;

  // Both admin roles are accepted for now; business logic can narrow this later.
  if (result.user.role !== 'ADMIN' && result.user.role !== 'SUPER_ADMIN') {
    return { error: forbidden('Admin access required') };
  }

  return result;
}

/**
 * Middleware to require a specific subscription tier.
 */
async function requireTier(event, requiredTier) {
  const result = await authenticateUser(event);
  if (result.error) return result;

  const tierHierarchy = { FREE: 0, PRO: 1, ENTERPRISE: 2 };
  const userTier = result.user.subscription?.tier || 'FREE';

  if (tierHierarchy[userTier] < tierHierarchy[requiredTier]) {
    return {
      error: forbidden(`This feature requires a ${requiredTier} subscription`),
    };
  }

  return result;
}

module.exports = { authenticateUser, requireAdmin, requireTier };
