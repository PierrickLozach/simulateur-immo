const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, unauthorized, notFound, serverError } = require('../../utils/response');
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

    const { id } = event.pathParameters || {};
    
    if (!id) {
      return badRequest('Simulation ID is required');
    }

    // Check ownership
    const existing = await prisma.simulation.findFirst({
      where: { id, userId: user.id },
    });

    if (!existing) {
      return notFound('Simulation not found');
    }

    await prisma.simulation.delete({
      where: { id },
    });

    return success({ message: 'Simulation deleted' });
  } catch (error) {
    console.error('Error deleting simulation:', error);
    return serverError('Failed to delete simulation');
  }
}

module.exports = { main: handler };
