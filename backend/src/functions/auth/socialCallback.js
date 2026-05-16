const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, serverError } = require('../../utils/response');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { sendWelcomeEmail } = require('../../utils/email');
const { isValidEmail, sanitizeStringWithLimit } = require('../../utils/validators');
const { parseJsonBody } = require('../../utils/security');
const { verifyCognitoToken } = require('../../utils/auth');
const { isCognitoBypassEnabled } = require('../../utils/cognito');

const PROVIDER_IDENTITY_NAMES = {
  GOOGLE: 'Google',
  FACEBOOK: 'Facebook',
  APPLE: 'SignInWithApple',
  GITHUB: 'GitHub',
};

function parseIdentities(identitiesClaim) {
  if (!identitiesClaim) return [];

  if (Array.isArray(identitiesClaim)) {
    return identitiesClaim;
  }

  if (typeof identitiesClaim === 'string') {
    try {
      const parsed = JSON.parse(identitiesClaim);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  return [];
}

/**
 * Handle social login callback from Cognito hosted UI or direct provider.
 * POST /api/v1/auth/social/{provider}/callback
 *
 * Body: { providerId, email, firstName, lastName, accessToken }
 */
module.exports.handler = async (event) => {
  try {
    if (process.env.ENABLE_DIRECT_SOCIAL_CALLBACK !== 'true') {
      return badRequest('Direct social callback is disabled');
    }

    if (isCognitoBypassEnabled()) {
      return badRequest('Direct social callback requires Cognito');
    }

    const provider = event.pathParameters?.provider?.toUpperCase();
    const validProviders = ['GOOGLE', 'FACEBOOK', 'APPLE', 'GITHUB'];

    if (!validProviders.includes(provider)) {
      return badRequest(`Unsupported provider: ${provider}`);
    }

    const { value: body, error: bodyError } = parseJsonBody(event);
    if (bodyError) return badRequest(bodyError);

    const { idToken } = body;

    if (!idToken || typeof idToken !== 'string') {
      return badRequest('Missing required social login token');
    }

    const claims = await verifyCognitoToken(idToken, 'id');
    const identities = parseIdentities(claims.identities);
    const providerIdentityName = PROVIDER_IDENTITY_NAMES[provider];
    const matchingIdentity = identities.find((identity) => (
      String(identity?.providerName || '').trim() === providerIdentityName
    ));

    if (!matchingIdentity) {
      return badRequest(`Token is not associated with provider: ${provider}`);
    }

    const providerId = sanitizeStringWithLimit(
      matchingIdentity.userId || matchingIdentity.providerUserId || claims.sub || '',
      255
    );
    const cognitoId = sanitizeStringWithLimit(claims.sub || '', 255);
    const email = String(claims.email || '').toLowerCase();
    const firstName = sanitizeStringWithLimit(claims.given_name || body.firstName || '', 100);
    const lastName = sanitizeStringWithLimit(claims.family_name || body.lastName || '', 100);

    if (!providerId || !cognitoId) {
      return badRequest('Unable to resolve social identity');
    }
    if (!isValidEmail(email)) {
      return badRequest('Invalid email address');
    }
    if (claims.email_verified === false) {
      return badRequest('Email must be verified by the identity provider');
    }

    const prisma = getPrismaClient();

    // Check if social login exists
    let socialLogin = await prisma.socialLogin.findUnique({
      where: {
        provider_providerId: { provider, providerId },
      },
      include: { user: { include: { subscription: true } } },
    });

    let user;

    if (socialLogin) {
      // Existing social login - update last login
      user = socialLogin.user;
      await prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });
    } else {
      // Check if user exists with this email
      const existingUser = await prisma.user.findUnique({
        where: { email: email.toLowerCase() },
        include: { subscription: true },
      });

      if (existingUser) {
        // Link social login to existing user
        await prisma.socialLogin.create({
          data: {
            userId: existingUser.id,
            provider,
            providerId,
          },
        });
        user = existingUser;
      } else {
        // Create new user with social login
        user = await prisma.user.create({
          data: {
            cognitoId,
            email,
            firstName,
            lastName,
            emailVerified: true,
            status: 'ACTIVE',
            socialLogins: {
              create: { provider, providerId },
            },
            subscription: {
              create: { tier: 'FREE', status: 'ACTIVE' },
            },
            consents: {
              create: [
                { type: 'TERMS_OF_SERVICE', granted: true },
                { type: 'PRIVACY_POLICY', granted: true },
              ],
            },
          },
          include: { subscription: true },
        });

        sendWelcomeEmail(user.email, user.firstName).catch((err) =>
          console.error('Welcome email error:', err.message)
        );
      }
    }

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'SOCIAL_LOGIN',
      entity: 'user',
      entityId: user.id,
      newValues: { provider },
      ...clientInfo,
    });

    return success({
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
    });
  } catch (error) {
    console.error('Social callback error:', error);
    return serverError('Social login failed');
  }
};
