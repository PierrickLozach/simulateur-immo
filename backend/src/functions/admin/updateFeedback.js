const { getPrismaClient } = require('../../utils/db');
const { requireAdmin } = require('../../middleware/auth');
const { success, badRequest, notFound, serverError } = require('../../utils/response');
const { isValidUuid, sanitizeString } = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');

/**
 * Update feedback status and admin note (admin only).
 * PUT /api/v1/admin/feedback/{id}
 *
 * Body: { status, adminNote }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await requireAdmin(event);
    if (authResult.error) return authResult.error;
    const { user: admin } = authResult;

    const { id } = event.pathParameters || {};
    if (!id || !isValidUuid(id)) return badRequest('Invalid feedback ID');

    const prisma = getPrismaClient();
    const feedback = await prisma.feedback.findUnique({ where: { id } });
    if (!feedback) return notFound('Feedback not found');

    const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body || {};
    const { status, adminNote } = body;

    const updateData = {};
    if (status) {
      const validStatuses = ['NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
      if (!validStatuses.includes(status)) return badRequest('Invalid status');
      updateData.status = status;
    }
    if (adminNote !== undefined) {
      updateData.adminNote = sanitizeString(adminNote);
    }

    const updated = await prisma.feedback.update({
      where: { id },
      data: updateData,
    });

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: admin.id,
      action: 'ADMIN_UPDATE_FEEDBACK',
      entity: 'feedback',
      entityId: id,
      oldValues: { status: feedback.status },
      newValues: updateData,
      ...clientInfo,
    });

    return success(updated);
  } catch (error) {
    console.error('Update feedback error:', error);
    return serverError('Failed to update feedback');
  }
};
