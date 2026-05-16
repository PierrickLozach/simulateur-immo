const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, unauthorized, serverError } = require('../../utils/response');
const { extractUser } = require('../../utils/auth');

async function handler(event) {
  try {
    const tokenUser = await extractUser(event);
    
    if (!tokenUser) {
      return unauthorized('Authentication required');
    }

    const prisma = getPrismaClient();
    
    // Find user by cognitoId
    const user = await prisma.user.findUnique({
      where: { cognitoId: tokenUser.cognitoId },
    });

    if (!user) {
      return unauthorized('User not found');
    }

    const body = JSON.parse(event.body || '{}');
    const { name, data } = body;

    if (!name || !data) {
      return badRequest('Name and data are required');
    }

    const simulation = await prisma.simulation.create({
      data: {
        userId: user.id,
        name,
        data,
      },
    });

    return success({ simulation }, 201);
  } catch (error) {
    console.error('Error creating simulation:', error);
    return serverError('Failed to create simulation');
  }
}

module.exports = { main: handler };
