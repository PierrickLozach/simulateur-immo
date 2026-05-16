const { v4: uuidv4 } = require('uuid');
const { requireAdmin } = require('../../middleware/auth');
const { success, badRequest, serverError } = require('../../utils/response');
const { getSignedUploadUrl } = require('../../utils/s3');
const { saveLocalAsset, buildAppUrl } = require('../../utils/localAssets');

const DEFAULT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

function isOfflineS3BypassEnabled() {
  return process.env.IS_OFFLINE === 'true' && (process.env.S3_BYPASS_OFFLINE || 'true') === 'true';
}

function getSafePublicAssetUrl(key) {
  const cloudfrontDomain = process.env.CLOUDFRONT_DOMAIN || '';
  if (cloudfrontDomain && !/your-|yourdomain|example/i.test(cloudfrontDomain)) {
    return `https://${cloudfrontDomain}/${key}`;
  }

  const bucket = process.env.ASSETS_BUCKET || 'saas-portal-assets-dev';
  const region = process.env.AWS_REGION || 'eu-central-1';
  return `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
}

/**
 * Get a pre-signed URL for blog image upload (admin only).
 * POST /api/v1/blog/images
 *
 * Body:
 *  - Presigned mode: { contentType, fileName }
 *  - Offline direct mode step 1: { contentType, fileName } => { uploadMode: 'direct', key }
 *  - Offline direct mode step 2: { contentType, fileName, key, directUpload: true, dataBase64 }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;

    const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body || {};
    const {
      contentType,
      fileName,
      key: providedKey,
      directUpload = false,
      dataBase64,
    } = body;

    const allowedTypes = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
    };

    if (!contentType || !allowedTypes[contentType]) {
      return badRequest('Invalid content type. Allowed: jpeg, png, webp, gif');
    }

    const fallbackExt = allowedTypes[contentType];
    const fileExt = fileName && typeof fileName === 'string' && fileName.includes('.')
      ? fileName.split('.').pop().toLowerCase()
      : fallbackExt;
    const ext = /^[a-z0-9]+$/i.test(fileExt) ? fileExt : fallbackExt;
    const key = providedKey || `blog/images/${uuidv4()}.${ext}`;

    if (key.includes('..') || key.includes('\\') || key.startsWith('/')) {
      return badRequest('Invalid upload key');
    }

    if (isOfflineS3BypassEnabled()) {
      if (!directUpload) {
        return success({
          uploadMode: 'direct',
          key,
          message: 'Offline direct upload mode enabled. Re-submit with directUpload=true and dataBase64.',
        });
      }

      if (!dataBase64 || typeof dataBase64 !== 'string') {
        return badRequest('Missing dataBase64 for direct upload');
      }

      const normalizedBase64 = dataBase64.includes(',')
        ? dataBase64.split(',').pop()
        : dataBase64;
      const buffer = Buffer.from(normalizedBase64, 'base64');
      if (!buffer || buffer.length === 0) {
        return badRequest('Invalid image payload');
      }

      const maxUploadBytes = parseInt(process.env.MAX_UPLOAD_SIZE_BYTES || `${DEFAULT_MAX_UPLOAD_BYTES}`, 10);
      if (buffer.length > maxUploadBytes) {
        return badRequest(`Image too large. Max ${Math.floor(maxUploadBytes / (1024 * 1024))}MB`);
      }

      const localPath = saveLocalAsset(key, buffer);
      return success({
        key,
        publicUrl: buildAppUrl(localPath),
      });
    }

    const uploadUrl = await getSignedUploadUrl(key, contentType, 600);

    return success({
      uploadUrl,
      key,
      publicUrl: getSafePublicAssetUrl(key),
    });
  } catch (error) {
    console.error('Blog image upload error:', error);
    return serverError('Failed to generate upload URL');
  }
};
