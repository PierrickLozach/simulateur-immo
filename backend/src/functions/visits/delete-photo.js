const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, unauthorized, notFound, serverError } = require('../../utils/response');
const { extractUser } = require('../../utils/auth');
const fs = require('fs');

async function handler(event) {
  try {
    const tokenUser = await extractUser(event);
    if (!tokenUser) {
      return unauthorized('Authentication required');
    }

    const { photoId } = event.pathParameters || {};
    if (!photoId) {
      return badRequest('Photo ID is required');
    }

    const prisma = getPrismaClient();
    const user = await prisma.user.findUnique({
      where: { cognitoId: tokenUser.cognitoId },
    });

    if (!user) {
      return unauthorized('User not found');
    }

    const photo = await prisma.visitPhoto.findUnique({
      where: { id: photoId },
      include: {
        visit: {
          include: { project: true },
        },
      },
    });

    if (!photo || photo.visit.project.userId !== user.id) {
      return notFound('Photo not found');
    }

    // Delete file from disk
    if (fs.existsSync(photo.path)) {
      fs.unlinkSync(photo.path);
    }

    await prisma.visitPhoto.delete({ where: { id: photoId } });

    return success({ deleted: true });
  } catch (error) {
    console.error('Error deleting photo:', error);
    return serverError('Failed to delete photo');
  }
}

module.exports = { main: handler };
