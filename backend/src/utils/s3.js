const {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const s3 = new S3Client({
  region: process.env.AWS_REGION || 'eu-central-1',
});

const BUCKET = process.env.ASSETS_BUCKET || 'saas-portal-assets-dev';

/**
 * Generates a pre-signed URL for uploading files to S3.
 */
async function getSignedUploadUrl(key, contentType, expiresIn = 300) {
  return getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      ContentType: contentType,
      ACL: 'private',
    }),
    { expiresIn }
  );
}

/**
 * Generates a pre-signed URL for reading files from S3.
 */
async function getSignedReadUrl(key, expiresIn = 3600) {
  return getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: BUCKET,
      Key: key,
    }),
    { expiresIn }
  );
}

/**
 * Uploads a buffer directly to S3.
 */
async function uploadBuffer(key, buffer, contentType) {
  return s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    })
  );
}

/**
 * Deletes a file from S3.
 */
async function deleteFile(key) {
  return s3.send(
    new DeleteObjectCommand({
      Bucket: BUCKET,
      Key: key,
    })
  );
}

/**
 * Gets an object from S3.
 */
async function getObject(key) {
  return s3.send(
    new GetObjectCommand({
      Bucket: BUCKET,
      Key: key,
    })
  );
}

module.exports = {
  getSignedUploadUrl,
  getSignedReadUrl,
  uploadBuffer,
  deleteFile,
  getObject,
};
