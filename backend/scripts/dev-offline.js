#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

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

function startOffline() {
  const projectRoot = path.resolve(__dirname, '..', '..');
  const backendRoot = path.resolve(__dirname, '..');
  loadEnvFile(path.join(projectRoot, '.env'), { override: true });
  loadEnvFile(path.join(backendRoot, '.env'), { override: true });
  if (!String(process.env.AWS_ACCOUNT_ID || '').trim()) {
    process.env.AWS_ACCOUNT_ID = '000000000000';
  }
  const serverlessBin = path.join('/app', 'node_modules', 'serverless', 'bin', 'serverless.js');
  const args = ['offline', 'start', '--stage', 'dev', '--httpPort', '3008', '--lambdaPort', '3009', '--host', '0.0.0.0', '--ignoreJWTSignature'];
  if (!String(process.env.DATABASE_URL || '').trim()) {
    console.error('DATABASE_URL is missing.');
    process.exit(1);
  }
  const child = spawn(process.execPath, [serverlessBin, ...args], { cwd: backendRoot, env: process.env, stdio: 'inherit' });
  child.on('exit', (code) => process.exit(code || 0));
}

startOffline();
