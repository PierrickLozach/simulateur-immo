const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, conflict, serverError } = require('../../utils/response');
const {
  isValidEmail,
  isValidPassword,
  sanitizeStringWithLimit,
  isValidLocale,
  validateRequired,
} = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { sendWelcomeEmail } = require('../../utils/email');
const { checkRateLimit, getClientIp } = require('../../middleware/rateLimit');
const {
  isCognitoBypassEnabled,
  signUp,
} = require('../../utils/cognito');
const { hashPassword, generateLocalCognitoId } = require('../../utils/localAuth');
const { parseJsonBody } = require('../../utils/security');

/**
 * Register a new user.
 * POST /api/v1/auth/register
 *
 * Body: { email, password, confirmPassword, firstName, lastName, locale, acceptTerms, acceptPrivacy }
 */
module.exports.handler = async (event) => {
  try {
    // Rate limiting
    const ip = getClientIp(event);
    const rateLimited = await checkRateLimit(`register_${ip}`, 3600000, 10); // 10 per hour
    if (rateLimited) return rateLimited;

    const { value: body, error: bodyError } = parseJsonBody(event);
    if (bodyError) {
      return badRequest(bodyError);
    }

    // Validate required fields
    const errors = validateRequired(body, [
      'email',
      'password',
      'confirmPassword',
      'acceptTerms',
      'acceptPrivacy',
    ]);
    if (errors.length > 0) {
      return badRequest('Validation failed', errors);
    }

    const {
      email,
      password,
      confirmPassword,
      firstName,
      lastName,
      locale,
      acceptTerms,
      acceptPrivacy,
    } = body;

    if (password !== confirmPassword) {
      return badRequest('Passwords do not match');
    }

    if (!acceptTerms || !acceptPrivacy) {
      return badRequest('You must accept the Terms of Service and Privacy Policy');
    }

    if (!isValidEmail(email)) {
      return badRequest('Invalid email address');
    }

    if (!isValidPassword(password)) {
      return badRequest(
        'Password must be at least 8 characters with uppercase, lowercase, number, and symbol'
      );
    }

    if (locale && !isValidLocale(locale)) {
      return badRequest('Invalid locale');
    }

    const prisma = getPrismaClient();

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existingUser) {
      return conflict('An account with this email already exists');
    }

    const useLocalAuthBypass = isCognitoBypassEnabled();
    let cognitoId;
    let passwordHash = null;

    if (useLocalAuthBypass) {
      // Local mode stores password hash in our DB and generates a synthetic Cognito ID.
      cognitoId = generateLocalCognitoId();
      passwordHash = await hashPassword(password);
    } else {
      let cognitoUser;

      try {
        cognitoUser = await signUp({
          ClientId: process.env.COGNITO_CLIENT_ID,
          Username: email.toLowerCase(),
          Password: password,
          UserAttributes: [
            { Name: 'email', Value: email.toLowerCase() },
            { Name: 'given_name', Value: sanitizeStringWithLimit(firstName || '', 100) },
            { Name: 'family_name', Value: sanitizeStringWithLimit(lastName || '', 100) },
          ],
        });
      } catch (cognitoError) {
        const cognitoCode = cognitoError.name || cognitoError.code;
        console.error('Cognito error:', cognitoError.message);
        if (cognitoCode === 'UsernameExistsException') {
          return conflict('An account with this email already exists');
        }
        throw cognitoError;
      }

      cognitoId = cognitoUser.UserSub;
    }

    // Create user in database
    // We create default subscription + required legal consents during registration
    // so downstream logic can assume those records already exist.
    const user = await prisma.user.create({
      data: {
        cognitoId,
        email: email.toLowerCase(),
        firstName: sanitizeStringWithLimit(firstName || '', 100),
        lastName: sanitizeStringWithLimit(lastName || '', 100),
        locale: locale || 'en',
        passwordHash,
        emailVerified: useLocalAuthBypass,
        role: 'USER',
        status: 'ACTIVE',
        subscription: {
          create: {
            tier: 'FREE',
            status: 'ACTIVE',
          },
        },
        consents: {
          create: [
            {
              type: 'TERMS_OF_SERVICE',
              granted: true,
              ipAddress: ip,
            },
            {
              type: 'PRIVACY_POLICY',
              granted: true,
              ipAddress: ip,
            },
          ],
        },
      },
      include: {
        subscription: true,
      },
    });

    // Audit log
    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'REGISTER',
      entity: 'user',
      entityId: user.id,
      newValues: { email: user.email },
      ...clientInfo,
    });

    // Send welcome email (non-blocking)
    // Email delivery failures should not fail registration.
    sendWelcomeEmail(user.email, user.firstName).catch((err) =>
      console.error('Failed to send welcome email:', err.message)
    );

    const successMessage = useLocalAuthBypass
      ? 'Registration successful. You can now log in.'
      : 'Registration successful. Please check your email to verify your account.';

    return success(
      {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          locale: user.locale,
          role: user.role,
          subscription: {
            tier: user.subscription.tier,
            status: user.subscription.status,
          },
        },
      },
      { message: successMessage }
    );
  } catch (error) {
    console.error('Registration error:', error);
    return serverError('Registration failed. Please try again.');
  }
};
