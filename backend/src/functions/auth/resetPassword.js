const { success, badRequest, serverError } = require('../../utils/response');
const { isValidEmail, isValidPassword, validateRequired } = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { getPrismaClient } = require('../../utils/db');
const { isCognitoBypassEnabled, confirmForgotPassword } = require('../../utils/cognito');
const { hashPassword } = require('../../utils/localAuth');
const { parseJsonBody } = require('../../utils/security');
const { checkRateLimit, getClientIp } = require('../../middleware/rateLimit');

/**
 * Reset password with confirmation code.
 * POST /api/v1/auth/reset-password
 *
 * Body: { email, code, newPassword, confirmPassword }
 */
module.exports.handler = async (event) => {
  try {
    const ip = getClientIp(event);
    const rateLimited = await checkRateLimit(`reset_password_${ip}`, 3600000, 8);
    if (rateLimited) return rateLimited;

    const { value: body, error: bodyError } = parseJsonBody(event);
    if (bodyError) return badRequest(bodyError);

    const requiredFields = isCognitoBypassEnabled()
      ? ['email', 'newPassword', 'confirmPassword']
      : ['email', 'code', 'newPassword', 'confirmPassword'];

    const errors = validateRequired(body, requiredFields);
    if (errors.length > 0) {
      return badRequest('Validation failed', errors);
    }

    const { email, code, newPassword, confirmPassword } = body;

    if (newPassword !== confirmPassword) {
      return badRequest('Passwords do not match');
    }

    if (!isValidEmail(email)) {
      return badRequest('Invalid email address');
    }

    if (!isValidPassword(newPassword)) {
      return badRequest(
        'Password must be at least 8 characters with uppercase, lowercase, number, and symbol'
      );
    }

    const prisma = getPrismaClient();

    if (isCognitoBypassEnabled()) {
      const localUser = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
      if (localUser) {
        await prisma.user.update({
          where: { id: localUser.id },
          data: { passwordHash: await hashPassword(newPassword) },
        });
      }
    } else {
      await confirmForgotPassword({
        ClientId: process.env.COGNITO_CLIENT_ID,
        Username: email.toLowerCase(),
        ConfirmationCode: code,
        Password: newPassword,
      });
    }

    // Audit log
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (user) {
      const clientInfo = getClientInfo(event);
      await createAuditLog({
        userId: user.id,
        action: 'PASSWORD_RESET',
        entity: 'user',
        entityId: user.id,
        ...clientInfo,
      });
    }

    return success({ message: 'Password has been reset successfully. You can now log in.' });
  } catch (error) {
    console.error('Reset password error:', error);
    if (error.code === 'CodeMismatchException' || error.name === 'CodeMismatchException') {
      return badRequest('Invalid or expired verification code');
    }
    if (error.code === 'ExpiredCodeException' || error.name === 'ExpiredCodeException') {
      return badRequest('Verification code has expired. Please request a new one.');
    }
    return serverError('Password reset failed. Please try again.');
  }
};
