const fs = require('fs');
const path = require('path');
const { expect } = require('chai');
const yaml = require('js-yaml');

const AUTH_MIDDLEWARE_PATTERN = /\b(authenticateUser|requireAdmin|requireTier)\s*\(/;

function resolveHandlerPath(handlerRef) {
  const jsPath = `${handlerRef.replace(/^src\//, 'src/').replace(/\.handler$/, '')}.js`;
  return path.resolve(__dirname, '..', jsPath);
}

function loadServerlessDocument() {
  const serverlessPath = path.resolve(__dirname, '..', 'serverless.yml');
  const raw = fs.readFileSync(serverlessPath, 'utf8');
  // Strip CloudFormation short-form tags unsupported by js-yaml in default mode.
  const normalized = raw.replace(/!(Ref|Sub|GetAtt|Join|If|Equals|Not|And|Or)\s+/g, '');
  return yaml.load(normalized);
}

describe('Auth Route Coverage', () => {
  it('should ensure every API Gateway-authorized handler enforces auth middleware in code', () => {
    const document = loadServerlessDocument();
    const functions = document.functions || {};

    const missingMiddleware = [];

    Object.entries(functions).forEach(([name, definition]) => {
      const events = Array.isArray(definition?.events) ? definition.events : [];
      const httpEvents = events
        .map((event) => event.httpApi)
        .filter(Boolean);

      const hasAuthorizer = httpEvents.some((event) => Boolean(event.authorizer));
      if (!hasAuthorizer) return;

      const handlerRef = String(definition.handler || '');
      if (!handlerRef.startsWith('src/functions/')) return;

      const handlerPath = resolveHandlerPath(handlerRef);
      const source = fs.readFileSync(handlerPath, 'utf8');
      if (!AUTH_MIDDLEWARE_PATTERN.test(source)) {
        missingMiddleware.push({ name, handlerPath });
      }
    });

    expect(
      missingMiddleware,
      `Handlers with authorizer but no middleware guard: ${JSON.stringify(missingMiddleware, null, 2)}`,
    ).to.have.length(0);
  });

  it('should ensure handlers using auth middleware are either API-authorized or explicitly allowlisted', () => {
    const allowlist = new Set([
      'src/functions/auth/verifyMfa.js',
    ]);

    const document = loadServerlessDocument();
    const functions = document.functions || {};

    const handlerAuthorizationMap = new Map();
    Object.entries(functions).forEach(([, definition]) => {
      const events = Array.isArray(definition?.events) ? definition.events : [];
      const httpEvents = events
        .map((event) => event.httpApi)
        .filter(Boolean);

      const handlerRef = String(definition.handler || '');
      if (!handlerRef.startsWith('src/functions/')) return;

      const handlerPath = resolveHandlerPath(handlerRef);
      const relative = path.relative(path.resolve(__dirname, '..'), handlerPath).split(path.sep).join('/');
      const hasAuthorizer = httpEvents.some((event) => Boolean(event.authorizer));

      if (!handlerAuthorizationMap.has(relative)) {
        handlerAuthorizationMap.set(relative, hasAuthorizer);
      } else if (hasAuthorizer) {
        handlerAuthorizationMap.set(relative, true);
      }
    });

    const authUsingWithoutAuthorizer = [];
    Array.from(handlerAuthorizationMap.keys()).forEach((relativePath) => {
      const fullPath = path.resolve(__dirname, '..', relativePath);
      const source = fs.readFileSync(fullPath, 'utf8');
      const usesAuthMiddleware = AUTH_MIDDLEWARE_PATTERN.test(source);
      if (!usesAuthMiddleware) return;

      const hasAuthorizer = handlerAuthorizationMap.get(relativePath);
      if (!hasAuthorizer && !allowlist.has(relativePath)) {
        authUsingWithoutAuthorizer.push(relativePath);
      }
    });

    expect(
      authUsingWithoutAuthorizer,
      `Handlers using auth middleware without API authorizer or allowlist: ${authUsingWithoutAuthorizer.join(', ')}`,
    ).to.have.length(0);
  });
});
