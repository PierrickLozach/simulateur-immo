const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, serverError } = require('../../utils/response');
const { validateRequired } = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { isCognitoBypassEnabled, confirmSignUp } = require('../../utils/cognito');
const { parseJsonBody } = require('../../utils/security');

/**
 * Confirm email verification.
 * POST /api/v1/auth/confirm-email
 *
 * Body: { email, code }
 */
module.exports.handler = async (event) => {
  try {
    const { value: body, error: bodyError } = parseJsonBody(event);
    if (bodyError) return badRequest(bodyError);

    const requiredFields = isCognitoBypassEnabled() ? ['email'] : ['email', 'code'];
    const errors = validateRequired(body, requiredFields);
    if (errors.length > 0) {
      return badRequest('Validation failed', errors);
    }

    const { email, code } = body;

    if (!isCognitoBypassEnabled()) {
      await confirmSignUp({
        ClientId: process.env.COGNITO_CLIENT_ID,
        Username: email.toLowerCase(),
        ConfirmationCode: code,
      });
    }

    const prisma = getPrismaClient();
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      return success({ message: 'Email verification processed. You can now log in.' });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true },
    });

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'EMAIL_VERIFIED',
      entity: 'user',
      entityId: user.id,
      ...clientInfo,
    });

    return success({ message: 'Email verified successfully. You can now log in.' });
  } catch (error) {
    console.error('Email confirmation error:', error);
    if (error.code === 'CodeMismatchException' || error.name === 'CodeMismatchException') {
      return badRequest('Invalid verification code');
    }
    if (error.code === 'ExpiredCodeException' || error.name === 'ExpiredCodeException') {
      return badRequest('Verification code has expired');
    }
    return serverError('Email verification failed');
  }
};
