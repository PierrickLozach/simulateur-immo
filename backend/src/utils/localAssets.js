const fs = require('fs');
const path = require('path');

function assertSafeKey(key) {
  if (!key || typeof key !== 'string') {
    throw new Error('Asset key is required');
  }
  if (key.includes('..') || key.includes('\\') || key.startsWith('/')) {
    throw new Error('Invalid asset key');
  }
}

function getRepoRoot() {
  // backend/src/utils -> repository root
  return path.resolve(__dirname, '../../..');
}

function toSystemPath(posixPath) {
  return posixPath.split('/').join(path.sep);
}

function saveLocalAsset(key, buffer) {
  assertSafeKey(key);
  if (!Buffer.isBuffer(buffer)) {
    throw new Error('Asset buffer must be a Buffer');
  }

  const repoRoot = getRepoRoot();
  const relativePath = path.posix.join('uploads', key);
  const targets = [
    path.join(repoRoot, 'frontend', 'public'),
    path.join(repoRoot, 'frontend', 'dist', 'client'),
  ];

  targets.forEach((baseDir) => {
    const shouldWrite = baseDir.endsWith(path.join('frontend', 'public')) || fs.existsSync(baseDir);
    if (!shouldWrite) return;

    const destination = path.join(baseDir, toSystemPath(relativePath));
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, buffer);
  });

  return `/${relativePath}`;
}

function buildAppUrl(assetPath) {
  const appUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const normalizedPath = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  return `${appUrl}${normalizedPath}`;
}

module.exports = {
  saveLocalAsset,
  buildAppUrl,
};
