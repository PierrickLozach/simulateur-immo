#!/usr/bin/env node

const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const composeServices = ['postgres', 'redis'];

function isTruthy(value) {
  return ['1', 'true', 'yes', 'on'].includes(String(value || '').toLowerCase());
}

function loadEnvFile(filePath, options = {}) {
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

function runCommand(command, args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: rootDir,
      env: process.env,
      stdio: options.stdio || 'pipe',
    });

    let stderr = '';

    if (child.stderr) {
      child.stderr.on('data', (chunk) => {
        stderr += chunk.toString();
      });
    }

    if (child.stdout && options.pipeStdoutToParent) {
      child.stdout.pipe(process.stdout);
    }

    if (child.stderr && options.pipeStderrToParent) {
      child.stderr.pipe(process.stderr);
    }

    child.on('close', (code) => resolve({ code: code || 0, stderr }));
    child.on('error', (error) => resolve({ code: 1, stderr: error.message }));
  });
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const shouldManageDocker = !isTruthy(process.env.SKIP_DOCKER);
const shouldSetupDatabase = !isTruthy(process.env.SKIP_DB_SETUP);
let cleanupStarted = false;

async function startDockerInfra() {
  if (!shouldManageDocker) {
    // eslint-disable-next-line no-console
    console.log('Skipping docker-compose startup (SKIP_DOCKER=true).');
    return;
  }

  // eslint-disable-next-line no-console
  console.log('Starting local Docker infra (postgres, redis)...');
  const result = await runCommand('docker', ['compose', 'up', '-d', ...composeServices], {
    pipeStdoutToParent: true,
    pipeStderrToParent: true,
  });

  if (result.code !== 0) {
    throw new Error(
      'Docker infra startup failed.\n'
      + 'If you use your own Postgres/Redis, run with SKIP_DOCKER=true.\n'
      + `Details: ${result.stderr.trim() || 'unknown error'}`
    );
  }
}

async function stopDockerInfra() {
  if (!shouldManageDocker) return;

  // eslint-disable-next-line no-console
  console.log('Stopping local Docker infra (postgres, redis)...');
  const result = await runCommand('docker', ['compose', 'stop', ...composeServices], {
    pipeStdoutToParent: true,
    pipeStderrToParent: true,
  });

  if (result.code !== 0) {
    // eslint-disable-next-line no-console
    console.warn(`Docker infra stop failed: ${result.stderr.trim() || 'unknown error'}`);
  }
}

async function setupDatabase() {
  if (!shouldSetupDatabase) {
    // eslint-disable-next-line no-console
    console.log('Skipping database bootstrap (SKIP_DB_SETUP=true).');
    return;
  }

  const maxAttempts = 15;
  let migrated = false;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    // eslint-disable-next-line no-console
    console.log(`Applying Prisma migrations (attempt ${attempt}/${maxAttempts})...`);
    const migrateResult = await runCommand(npmCmd, ['run', 'db:migrate'], {
      pipeStdoutToParent: true,
      pipeStderrToParent: true,
    });

    if (migrateResult.code === 0) {
      migrated = true;
      break;
    }

    if (attempt === maxAttempts) {
      throw new Error(`Database migration failed: ${migrateResult.stderr.trim() || 'unknown error'}`);
    }

    // eslint-disable-next-line no-console
    console.log('Database not ready yet, retrying in 2s...');
    await sleep(2000);
  }

  if (!migrated) {
    throw new Error('Database migration failed: unable to connect after retries');
  }

  // eslint-disable-next-line no-console
  console.log('Seeding database defaults...');
  const seedResult = await runCommand(npmCmd, ['run', 'db:seed'], {
    pipeStdoutToParent: true,
    pipeStderrToParent: true,
  });
  if (seedResult.code !== 0) {
    throw new Error(`Database seed failed: ${seedResult.stderr.trim() || 'unknown error'}`);
  }
}

function startApp() {
  return spawn(npmCmd, ['run', 'dev:app'], {
    cwd: rootDir,
    env: process.env,
    stdio: 'inherit',
  });
}

async function cleanupAndExit(code) {
  if (cleanupStarted) return;
  cleanupStarted = true;
  await stopDockerInfra();
  process.exit(code || 0);
}

async function main() {
  loadEnvFile(path.join(rootDir, '.env'), { override: true });
  loadEnvFile(path.join(rootDir, 'backend', '.env'), { override: true });

  await startDockerInfra();
  await setupDatabase();
  const appChild = startApp();

  const forwardSignal = (signal) => {
    if (!appChild.killed) {
      appChild.kill(signal);
      return;
    }
    cleanupAndExit(0);
  };

  process.on('SIGINT', () => forwardSignal('SIGINT'));
  process.on('SIGTERM', () => forwardSignal('SIGTERM'));

  appChild.on('close', (code) => {
    cleanupAndExit(code || 0);
  });
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start dev environment:', error);
  process.exit(1);
});
