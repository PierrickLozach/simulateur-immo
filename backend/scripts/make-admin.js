const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;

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

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

function parseArg(flagName) {
  const arg = process.argv.find((item) => item.startsWith(`${flagName}=`));
  if (arg) return arg.split('=').slice(1).join('=');

  const index = process.argv.indexOf(flagName);
  if (index !== -1) return process.argv[index + 1];

  return null;
}

async function main() {
  const projectRoot = path.resolve(__dirname, '..', '..');
  loadEnvFile(path.join(projectRoot, '.env'));
  loadEnvFile(path.join(__dirname, '..', '.env'));

  const emailArg = parseArg('--email');
  const roleArg = (parseArg('--role') || 'ADMIN').toUpperCase();

  if (!emailArg) {
    console.error('Usage: npm run user:make-admin -- --email your@email.com [--role ADMIN|SUPER_ADMIN]');
    process.exit(1);
  }

  if (!['ADMIN', 'SUPER_ADMIN'].includes(roleArg)) {
    console.error(`Invalid role "${roleArg}". Allowed values: ADMIN, SUPER_ADMIN.`);
    process.exit(1);
  }

  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is missing. Load .env first or set DATABASE_URL.');
    process.exit(1);
  }

  const prisma = new PrismaClient({
    datasources: {
      db: { url: process.env.DATABASE_URL },
    },
  });

  try {
    const email = emailArg.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      console.error(`User not found for email: ${email}`);
      process.exit(1);
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        role: roleArg,
        status: 'ACTIVE',
      },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
      },
    });

    console.log(`Updated user ${updated.email} -> role=${updated.role}, status=${updated.status}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('Failed to promote user:', error.message);
  process.exit(1);
});
