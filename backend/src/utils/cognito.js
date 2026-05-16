const {
  CognitoIdentityProviderClient,
  AdminCreateUserCommand,
  AdminSetUserPasswordCommand,
  AdminDeleteUserCommand,
  AdminInitiateAuthCommand,
  RevokeTokenCommand,
  ForgotPasswordCommand,
  ConfirmForgotPasswordCommand,
  ConfirmSignUpCommand,
  SignUpCommand,
  AdminSetUserMFAPreferenceCommand,
  AdminRespondToAuthChallengeCommand,
  AssociateSoftwareTokenCommand,
  VerifySoftwareTokenCommand,
} = require('@aws-sdk/client-cognito-identity-provider');

const region = process.env.AWS_REGION || 'eu-central-1';

const cognitoClient = new CognitoIdentityProviderClient({ region });

function isCognitoBypassEnabled() {
  // Bypass mode allows local/offline/test environments to run auth flows
  // without needing live Cognito credentials/network calls.
  const explicitBypass = process.env.COGNITO_BYPASS_OFFLINE;

  if (explicitBypass === 'true') return true;
  if (explicitBypass === 'false') return false;

  return process.env.IS_OFFLINE === 'true' || process.env.NODE_ENV === 'test';
}

function ensureCognitoConfigured() {
  // Guard all wrappers so configuration mistakes fail fast with a clear message.
  if (!process.env.COGNITO_USER_POOL_ID || !process.env.COGNITO_CLIENT_ID) {
    throw new Error(
      'COGNITO_USER_POOL_ID and COGNITO_CLIENT_ID must be configured when COGNITO_BYPASS_OFFLINE is disabled'
    );
  }
}

async function adminCreateUser(params) {
  // Centralized wrappers keep Cognito usage consistent and easy to mock in tests.
  ensureCognitoConfigured();
  return cognitoClient.send(new AdminCreateUserCommand(params));
}

async function adminSetUserPassword(params) {
  ensureCognitoConfigured();
  return cognitoClient.send(new AdminSetUserPasswordCommand(params));
}

async function adminDeleteUser(params) {
  ensureCognitoConfigured();
  return cognitoClient.send(new AdminDeleteUserCommand(params));
}

async function adminInitiateAuth(params) {
  ensureCognitoConfigured();
  return cognitoClient.send(new AdminInitiateAuthCommand(params));
}

async function signUp(params) {
  ensureCognitoConfigured();
  return cognitoClient.send(new SignUpCommand(params));
}

async function forgotPassword(params) {
  ensureCognitoConfigured();
  return cognitoClient.send(new ForgotPasswordCommand(params));
}

async function confirmForgotPassword(params) {
  ensureCognitoConfigured();
  return cognitoClient.send(new ConfirmForgotPasswordCommand(params));
}

async function confirmSignUp(params) {
  ensureCognitoConfigured();
  return cognitoClient.send(new ConfirmSignUpCommand(params));
}

async function adminSetUserMfaPreference(params) {
  ensureCognitoConfigured();
  return cognitoClient.send(new AdminSetUserMFAPreferenceCommand(params));
}

async function adminRespondToAuthChallenge(params) {
  ensureCognitoConfigured();
  return cognitoClient.send(new AdminRespondToAuthChallengeCommand(params));
}

async function associateSoftwareToken(params) {
  ensureCognitoConfigured();
  return cognitoClient.send(new AssociateSoftwareTokenCommand(params));
}

async function verifySoftwareToken(params) {
  ensureCognitoConfigured();
  return cognitoClient.send(new VerifySoftwareTokenCommand(params));
}

async function revokeToken(params) {
  ensureCognitoConfigured();
  return cognitoClient.send(new RevokeTokenCommand(params));
}

module.exports = {
  isCognitoBypassEnabled,
  adminCreateUser,
  adminSetUserPassword,
  adminDeleteUser,
  adminInitiateAuth,
  signUp,
  forgotPassword,
  confirmForgotPassword,
  confirmSignUp,
  adminSetUserMfaPreference,
  adminRespondToAuthChallenge,
  associateSoftwareToken,
  verifySoftwareToken,
  revokeToken,
};
