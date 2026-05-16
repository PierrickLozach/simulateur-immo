const crypto = require('crypto');
const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, unauthorized, serverError } = require('../../utils/response');
const { isValidEmail, validateRequired } = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { checkRateLimit, getClientIp } = require('../../middleware/rateLimit');
const { isCognitoBypassEnabled, adminInitiateAuth } = require('../../utils/cognito');
const { verifyPassword, generateLocalTokens } = require('../../utils/localAuth');
const { buildRefreshTokenCookie, parseJsonBody, isOfflineRuntime } = require('../../utils/security');
const { logSecurityEvent } = require('../../utils/securityLogger');
const { getCognitoSecurityConfig } = require('../../utils/systemConfig');

function hashIdentifier(value) {
  return crypto.createHash('sha256').update(String(value || '')).digest('hex').slice(0, 24);
}

/**
 * Login a user.
 * POST /api/v1/auth/login
 *
 * Body: { email, password }
 * Returns: { tokens: { accessToken, refreshToken, idToken, expiresIn }, user }
 */
module.exports.handler = async (event) => {
  try {
    // Two independent rate limits:
    // - by IP to reduce broad abuse
    // - by email bucket to slow targeted account brute force attempts
    const ip = getClientIp(event);
    const rateLimited = await checkRateLimit(`login_ip_${ip}`, 900000, 25); // 25 per 15 min by IP
    if (rateLimited) return rateLimited;

    const { value: body, error: bodyError } = parseJsonBody(event);
    if (bodyError) {
      return badRequest(bodyError);
    }

    const errors = validateRequired(body, ['email', 'password']);
    if (errors.length > 0) {
      return badRequest('Validation failed', errors);
    }

    const { email, password } = body;

    if (!isValidEmail(email)) {
      return badRequest('Invalid email address');
    }

    const emailBucket = hashIdentifier(email.toLowerCase());
    const perEmailRateLimited = await checkRateLimit(`login_email_${emailBucket}`, 900000, 10);
    if (perEmailRateLimited) return perEmailRateLimited;

    const prisma = getPrismaClient();
    const securityConfig = await getCognitoSecurityConfig(prisma);

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { subscription: true },
    });

    if (!user) {
      await createAuditLog({
        action: 'LOGIN_FAILED',
        entity: 'auth',
        newValues: { reason: 'invalid_credentials', emailHash: emailBucket },
        ...getClientInfo(event),
      });
      return unauthorized('Invalid email or password');
    }

    if (user.status === 'SUSPENDED') {
      await createAuditLog({
        userId: user.id,
        action: 'LOGIN_BLOCKED',
        entity: 'auth',
        newValues: { reason: 'account_suspended' },
        ...getClientInfo(event),
      });
      return unauthorized('Your account has been suspended. Please contact support.');
    }

    let tokens;

    // Local bypass mode is used in offline/test environments and validates
    // credentials against local password hash instead of Cognito.
    if (isCognitoBypassEnabled()) {
      const isPasswordValid = await verifyPassword(password, user.passwordHash);
      if (!isPasswordValid) {
        await createAuditLog({
          userId: user.id,
          action: 'LOGIN_FAILED',
          entity: 'auth',
          newValues: { reason: 'invalid_credentials' },
          ...getClientInfo(event),
        });
        return unauthorized('Invalid email or password');
      }

      if (!user.emailVerified) {
        return unauthorized('Please verify your email before logging in');
      }

      tokens = generateLocalTokens(user);
    } else {
      let authResult;
      try {
        const params = {
          AuthFlow: 'ADMIN_USER_PASSWORD_AUTH',
          UserPoolId: process.env.COGNITO_USER_POOL_ID,
          ClientId: process.env.COGNITO_CLIENT_ID,
          AuthParameters: {
            USERNAME: email.toLowerCase(),
            PASSWORD: password,
          },
        };

        authResult = await adminInitiateAuth(params);
      } catch (cognitoError) {
        const cognitoCode = cognitoError.name || cognitoError.code;
        logSecurityEvent('COGNITO_AUTH_ERROR', {
          code: cognitoCode,
        });

        if (cognitoCode === 'NotAuthorizedException' || cognitoCode === 'UserNotFoundException') {
          await createAuditLog({
            userId: user.id,
            action: 'LOGIN_FAILED',
            entity: 'auth',
            newValues: { reason: 'invalid_credentials' },
            ...getClientInfo(event),
          });
          return unauthorized('Invalid email or password');
        }

        if (cognitoCode === 'UserNotConfirmedException') {
          return unauthorized('Please verify your email before logging in');
        }

        throw cognitoError;
      }

      // Handle MFA challenge
      if (authResult.ChallengeName === 'SOFTWARE_TOKEN_MFA') {
        // Frontend uses this response to show MFA prompt before final token issue.
        return success({
          challengeName: 'MFA_REQUIRED',
          session: authResult.Session,
          message: 'Please enter your MFA code',
        });
      }

      const authTokens = authResult.AuthenticationResult;
      tokens = {
        accessToken: authTokens.AccessToken,
        refreshToken: authTokens.RefreshToken,
        idToken: authTokens.IdToken,
        expiresIn: authTokens.ExpiresIn,
      };
    }

    const requiresMfa = Boolean(securityConfig.requireMfaForAllUsers)
      || (
        Boolean(securityConfig.requireMfaForAdmins)
        && (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN')
      );
    const mfaEnrollmentRequired = requiresMfa && !user.mfaEnabled;
    if (mfaEnrollmentRequired) {
      await createAuditLog({
        userId: user.id,
        action: 'LOGIN_MFA_ENROLLMENT_REQUIRED',
        entity: 'auth',
        newValues: { reason: 'mfa_required_by_policy' },
        ...getClientInfo(event),
      });
    }

    // Update last login
    const updateData = { lastLoginAt: new Date() };
    if (!isCognitoBypassEnabled() && !user.emailVerified) {
      updateData.emailVerified = true;
    }
    await prisma.user.update({
      where: { id: user.id },
      data: updateData,
    });

    // Audit log
    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'LOGIN',
      entity: 'user',
      entityId: user.id,
      ...clientInfo,
    });

    const responseTokens = {
      // Refresh token is intentionally excluded from body and sent via HttpOnly cookie.
      accessToken: tokens.accessToken,
      idToken: tokens.idToken,
      expiresIn: tokens.expiresIn,
    };
    if ((isCognitoBypassEnabled() || isOfflineRuntime()) && tokens.refreshToken) {
      // Local/offline fallback: expose refresh token in body so frontend can
      // recover sessions even when dev cookies are unavailable.
      responseTokens.refreshToken = tokens.refreshToken;
    }
    const cookies = tokens.refreshToken
      ? [buildRefreshTokenCookie(tokens.refreshToken, event)]
      : [];

    return success({
      tokens: responseTokens,
      mfaEnrollmentRequired,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        locale: user.locale,
        themePreference: user.themePreference,
        adminWidgetLayouts: user.adminWidgetLayouts || {},
        role: user.role,
        onboardingCompleted: user.onboardingCompleted,
        subscription: {
          tier: user.subscription?.tier || 'FREE',
          status: user.subscription?.status || 'ACTIVE',
        },
      },
    }, {}, { cookies, event });
  } catch (error) {
    logSecurityEvent('LOGIN_ERROR', { message: error?.message }, 'error');
    return serverError('Login failed. Please try again.');
  }
};
