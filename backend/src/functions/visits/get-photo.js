const { getPrismaClient } = require('../../utils/db');
const { badRequest, notFound, serverError } = require('../../utils/response');
const fs = require('fs');

async function handler(event) {
  try {
    const { photoId } = event.pathParameters || {};
    if (!photoId) {
      return badRequest('Photo ID is required');
    }

    const prisma = getPrismaClient();
    const photo = await prisma.visitPhoto.findUnique({
      where: { id: photoId },
    });

    if (!photo || !fs.existsSync(photo.path)) {
      return notFound('Photo not found');
    }

    const fileContent = fs.readFileSync(photo.path);

    return {
      statusCode: 200,
      headers: {
        'Content-Type': photo.mimeType,
        'Content-Disposition': `inline; filename="${photo.originalName}"`,
        'Cache-Control': 'public, max-age=31536000',
      },
      body: fileContent.toString('base64'),
      isBase64Encoded: true,
    };
  } catch (error) {
    console.error('Error getting photo:', error);
    return serverError('Failed to get photo');
  }
}

module.exports = { main: handler };
