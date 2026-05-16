#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const backendDir = path.join(rootDir, 'backend');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const scriptName = process.argv[2];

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

if (!scriptName) {
  // eslint-disable-next-line no-console
  console.error('Usage: node scripts/run-backend-npm.js <script-name> [extra args]');
  process.exit(1);
}

loadEnvFile(path.join(rootDir, '.env'), { override: true });
loadEnvFile(path.join(backendDir, '.env'), { override: true });

const child = spawn(
  npmCmd,
  ['run', scriptName, '--', ...process.argv.slice(3)],
  {
    cwd: backendDir,
    env: process.env,
    stdio: 'inherit',
  }
);

child.on('exit', (code) => {
  process.exit(code || 0);
});

