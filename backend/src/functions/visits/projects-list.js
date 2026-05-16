const { getPrismaClient } = require('../../utils/db');
const { success, unauthorized, serverError } = require('../../utils/response');
const { extractUser } = require('../../utils/auth');

async function handler(event) {
  try {
    const tokenUser = await extractUser(event);
    if (!tokenUser) {
      return unauthorized('Authentication required');
    }

    const prisma = getPrismaClient();
    const user = await prisma.user.findUnique({
      where: { cognitoId: tokenUser.cognitoId },
    });

    if (!user) {
      return unauthorized('User not found');
    }

    const projects = await prisma.visitProject.findMany({
      where: { userId: user.id },
      include: {
        _count: { select: { visits: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return success({ projects });
  } catch (error) {
    console.error('Error listing visit projects:', error);
    return serverError('Failed to list projects');
  }
}

module.exports = { main: handler };
