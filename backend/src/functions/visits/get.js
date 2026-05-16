const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, unauthorized, notFound, serverError } = require('../../utils/response');
const { extractUser } = require('../../utils/auth');

async function handler(event) {
  try {
    const tokenUser = await extractUser(event);
    if (!tokenUser) {
      return unauthorized('Authentication required');
    }

    const { id } = event.pathParameters || {};
    if (!id) {
      return badRequest('Visit ID is required');
    }

    const prisma = getPrismaClient();
    const user = await prisma.user.findUnique({
      where: { cognitoId: tokenUser.cognitoId },
    });

    if (!user) {
      return unauthorized('User not found');
    }

    const visit = await prisma.visit.findUnique({
      where: { id },
      include: {
        project: true,
        photos: {
          orderBy: { sortOrder: 'asc' },
        },
      },
    });

    if (!visit) {
      return notFound('Visit not found');
    }

    // Verify ownership
    if (visit.project.userId !== user.id) {
      return notFound('Visit not found');
    }

    return success({ visit });
  } catch (error) {
    console.error('Error getting visit:', error);
    return serverError('Failed to get visit');
  }
}

module.exports = { main: handler };
