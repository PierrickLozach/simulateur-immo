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
    
    // Find user by cognitoId
    const user = await prisma.user.findUnique({
      where: { cognitoId: tokenUser.cognitoId },
    });

    if (!user) {
      return unauthorized('User not found');
    }

    const simulations = await prisma.simulation.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });

    return success({ simulations });
  } catch (error) {
    console.error('Error listing simulations:', error);
    return serverError('Failed to list simulations');
  }
}

module.exports = { main: handler };
