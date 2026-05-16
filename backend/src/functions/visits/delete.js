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

    const existing = await prisma.visit.findUnique({
      where: { id },
      include: { project: true },
    });

    if (!existing || existing.project.userId !== user.id) {
      return notFound('Visit not found');
    }

    await prisma.visit.delete({ where: { id } });

    return success({ deleted: true });
  } catch (error) {
    console.error('Error deleting visit:', error);
    return serverError('Failed to delete visit');
  }
}

module.exports = { main: handler };
