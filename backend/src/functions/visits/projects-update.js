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
      return badRequest('Project ID is required');
    }

    const body = JSON.parse(event.body || '{}');
    const { name, description } = body;

    const prisma = getPrismaClient();
    const user = await prisma.user.findUnique({
      where: { cognitoId: tokenUser.cognitoId },
    });

    if (!user) {
      return unauthorized('User not found');
    }

    const existing = await prisma.visitProject.findFirst({
      where: { id, userId: user.id },
    });

    if (!existing) {
      return notFound('Project not found');
    }

    const project = await prisma.visitProject.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(description !== undefined && { description: description?.trim() || null }),
      },
    });

    return success({ project });
  } catch (error) {
    console.error('Error updating visit project:', error);
    return serverError('Failed to update project');
  }
}

module.exports = { main: handler };
