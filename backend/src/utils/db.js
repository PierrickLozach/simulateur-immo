const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

let prisma;

function loadEnvFile(filePath, options = {}) {
  // Lightweight .env loader used by backend scripts/lambdas without adding
  // another runtime dependency.
  if (!fs.existsSync(filePath)) return;

  const { override = false } = options;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const eqIndex = line.indexOf('=');
    if (eqIndex < 0) continue;

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();

    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    if (override || !(key in process.env) || String(process.env[key]).trim() === '') {
      process.env[key] = value;
    }
  }
}

function resolveDatabaseUrl() {
  const projectRoot = path.resolve(__dirname, '..', '..', '..');
  // In local/offline workflows we prefer project .env values so development
  // commands can run without cloud-provided environment injection.
  const shouldPreferLocalEnv = process.env.IS_OFFLINE === 'true'
    || process.env.NODE_ENV === 'development'
    || process.env.NODE_ENV === 'dev'
    || process.env.STAGE === 'dev';

  loadEnvFile(path.join(projectRoot, '.env'), { override: shouldPreferLocalEnv });
  loadEnvFile(path.join(projectRoot, 'backend', '.env'), { override: shouldPreferLocalEnv });

  return String(process.env.DATABASE_URL || '').trim();
}

/**
 * Returns a singleton PrismaClient instance.
 * Reuses connections in warm Lambda invocations.
 */
function getPrismaClient() {
  if (!prisma) {
    // Initialize once per warm process. Lambda/container reuse keeps the
    // underlying DB connection pool warm and avoids reconnect overhead.
    const databaseUrl = resolveDatabaseUrl();
    if (!databaseUrl) {
      throw new Error(
        'DATABASE_URL is not set. Define it in the project .env file before starting backend services.'
      );
    }

    prisma = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
      datasources: {
        db: {
          url: databaseUrl,
        },
      },
    });
  }
  return prisma;
}

/**
 * Gracefully disconnect the Prisma client.
 */
async function disconnectPrisma() {
  if (prisma) {
    await prisma.$disconnect();
    prisma = null;
  }
}

module.exports = { getPrismaClient, disconnectPrisma };
