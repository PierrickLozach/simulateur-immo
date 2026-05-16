const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, unauthorized, serverError } = require('../../utils/response');
const { extractUser } = require('../../utils/auth');

async function handler(event) {
  try {
    const tokenUser = await extractUser(event);
    if (!tokenUser) {
      return unauthorized('Authentication required');
    }

    const body = JSON.parse(event.body || '{}');
    const { name, description } = body;

    if (!name?.trim()) {
      return badRequest('Project name is required');
    }

    const prisma = getPrismaClient();
    const user = await prisma.user.findUnique({
      where: { cognitoId: tokenUser.cognitoId },
    });

    if (!user) {
      return unauthorized('User not found');
    }

    const project = await prisma.visitProject.create({
      data: {
        userId: user.id,
        name: name.trim(),
        description: description?.trim() || null,
      },
    });

    return success({ project }, 201);
  } catch (error) {
    console.error('Error creating visit project:', error);
    return serverError('Failed to create project');
  }
}

module.exports = { main: handler };
