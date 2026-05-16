const { getPrismaClient } = require('../../utils/db');
const { requireAdmin } = require('../../middleware/auth');
const { success, badRequest, notFound, serverError } = require('../../utils/response');
const {
  isValidUuid,
  isValidPassword,
  validateRequired,
} = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { isCognitoBypassEnabled, adminSetUserPassword } = require('../../utils/cognito');
const { hashPassword } = require('../../utils/localAuth');
const { parseJsonBody } = require('../../utils/security');

/**
 * Reset a user password (admin only).
 * POST /api/v1/admin/users/{id}/reset-password
 *
 * Body: { newPassword, confirmPassword }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;
    const { user: admin } = authResult;

    const { id } = event.pathParameters || {};
    if (!id || !isValidUuid(id)) return badRequest('Invalid user ID');

    const { value: body, error: bodyError } = parseJsonBody(event);
    if (bodyError) return badRequest(bodyError);

    const errors = validateRequired(body, ['newPassword', 'confirmPassword']);
    if (errors.length > 0) return badRequest('Validation failed', errors);

    const { newPassword, confirmPassword } = body;
    if (newPassword !== confirmPassword) {
      return badRequest('Passwords do not match');
    }

    if (!isValidPassword(newPassword)) {
      return badRequest(
        'Password must be at least 8 characters with uppercase, lowercase, number, and symbol'
      );
    }

    const prisma = getPrismaClient();
    const targetUser = await prisma.user.findUnique({ where: { id } });
    if (!targetUser) return notFound('User not found');
    if (targetUser.status === 'DELETED') return badRequest('Deleted users cannot be modified');

    const localBypass = isCognitoBypassEnabled();
    if (localBypass) {
      await prisma.user.update({
        where: { id: targetUser.id },
        data: { passwordHash: await hashPassword(newPassword) },
      });
    } else {
      await adminSetUserPassword({
        UserPoolId: process.env.COGNITO_USER_POOL_ID,
        Username: targetUser.cognitoId || targetUser.email.toLowerCase(),
        Password: newPassword,
        Permanent: true,
      });
    }

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: admin.id,
      action: 'ADMIN_RESET_USER_PASSWORD',
      entity: 'user',
      entityId: targetUser.id,
      newValues: {
        targetUserId: targetUser.id,
        mode: localBypass ? 'LOCAL_BYPASS' : 'COGNITO',
      },
      ...clientInfo,
    });

    return success({
      id: targetUser.id,
      email: targetUser.email,
      message: 'Password reset successfully.',
    });
  } catch (error) {
    console.error('Admin reset user password error:', error);

    if (error.code === 'InvalidPasswordException' || error.name === 'InvalidPasswordException') {
      return badRequest(
        'Password must be at least 8 characters with uppercase, lowercase, number, and symbol'
      );
    }

    if (error.code === 'UserNotFoundException' || error.name === 'UserNotFoundException') {
      return notFound('User not found');
    }

    return serverError('Failed to reset user password');
  }
};
