const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, unauthorized, notFound, serverError } = require('../../utils/response');
const { extractUser } = require('../../utils/auth');

async function handler(event) {
  try {
    const tokenUser = await extractUser(event);
    if (!tokenUser) {
      return unauthorized('Authentication required');
    }

    const { projectId } = event.pathParameters || {};
    if (!projectId) {
      return badRequest('Project ID is required');
    }

    const prisma = getPrismaClient();
    const user = await prisma.user.findUnique({
      where: { cognitoId: tokenUser.cognitoId },
    });

    if (!user) {
      return unauthorized('User not found');
    }

    // Verify project ownership
    const project = await prisma.visitProject.findFirst({
      where: { id: projectId, userId: user.id },
    });

    if (!project) {
      return notFound('Project not found');
    }

    const visits = await prisma.visit.findMany({
      where: { projectId },
      include: {
        _count: { select: { photos: true } },
      },
      orderBy: { visitDate: 'desc' },
    });

    return success({ visits, project });
  } catch (error) {
    console.error('Error listing visits:', error);
    return serverError('Failed to list visits');
  }
}

module.exports = { main: handler };
