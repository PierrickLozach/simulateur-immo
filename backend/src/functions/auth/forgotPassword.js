const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, serverError } = require('../../utils/response');
const { isValidEmail } = require('../../utils/validators');
const { checkRateLimit, getClientIp } = require('../../middleware/rateLimit');
const { isCognitoBypassEnabled, forgotPassword } = require('../../utils/cognito');
const { parseJsonBody } = require('../../utils/security');
const { getCognitoSecurityConfig } = require('../../utils/systemConfig');

/**
 * Initiate forgot password flow.
 * POST /api/v1/auth/forgot-password
 *
 * Body: { email }
 */
module.exports.handler = async (event) => {
  try {
    const ip = getClientIp(event);
    const rateLimited = await checkRateLimit(`forgot_${ip}`, 3600000, 5); // 5 per hour
    if (rateLimited) return rateLimited;

    const { value: body, error: bodyError } = parseJsonBody(event);
    if (bodyError) {
      return badRequest(bodyError);
    }
    const { email } = body;

    if (!email || !isValidEmail(email)) {
      return badRequest('A valid email address is required');
    }

    const prisma = getPrismaClient();
    const securityConfig = await getCognitoSecurityConfig(prisma);
    const forgotPasswordEnabled = Boolean(securityConfig.allowForgotPassword);

    if (!forgotPasswordEnabled) {
      return success({
        message: 'Password recovery is disabled for this workspace. Please contact support.',
        requiresCode: false,
      });
    }

    const requiresCode = !isCognitoBypassEnabled();

    if (requiresCode) {
      try {
        await forgotPassword({
          ClientId: process.env.COGNITO_CLIENT_ID,
          Username: email.toLowerCase(),
        });
      } catch (error) {
        // Don't reveal whether the user exists
        console.error('Forgot password error:', error.code || error.name);
      }
    }

    const message = requiresCode
      ? 'If an account with that email exists, a password reset code has been sent.'
      : 'If an account with that email exists, you can now set a new password.';

    // Always return success to prevent email enumeration
    return success({
      message,
      requiresCode,
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    return serverError('Request failed. Please try again.');
  }
};
