const { success, serverError } = require('../utils/response');
const { getPrismaClient } = require('../utils/db');

/**
 * Health check endpoint.
 * GET /api/v1/health
 * GET /api/v2/health
 */
module.exports.handler = async (event) => {
  try {
    const prisma = getPrismaClient();

    // Test database connection
    await prisma.$queryRaw`SELECT 1`;

    return success({
      status: 'healthy',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      services: {
        database: 'connected',
        api: 'running',
      },
    });
  } catch (error) {
    console.error('Health check failed:', error.message);
    return serverError('Service unhealthy');
  }
};
