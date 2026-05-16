const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { created, badRequest, serverError } = require('../../utils/response');
const { validateRequired, sanitizeString } = require('../../utils/validators');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const {
  applyVersionedMutation,
  buildSyncConflictResponse,
  withSyncMetadata,
} = require('../../utils/sync');

/**
 * Submit user feedback.
 * POST /api/v1/feedback
 *
 * Body: { type, subject, message, rating }
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body || {};

    const errors = validateRequired(body, ['type', 'subject', 'message']);
    if (errors.length > 0) return badRequest('Validation failed', errors);

    const { type, subject, message, rating } = body;

    const validTypes = ['BUG', 'FEATURE_REQUEST', 'GENERAL', 'COMPLAINT'];
    if (!validTypes.includes(type)) {
      return badRequest('Invalid feedback type');
    }

    if (rating !== undefined && (rating < 1 || rating > 5)) {
      return badRequest('Rating must be between 1 and 5');
    }

    const prisma = getPrismaClient();
    const nextFeedbackInput = {
      type,
      subject: sanitizeString(subject),
      message: sanitizeString(message),
      rating: rating || null,
    };
    const syncResult = await applyVersionedMutation({
      prisma,
      event,
      userId: user.id,
      method: 'POST',
      route: '/feedback',
      payload: nextFeedbackInput,
      readCurrentSnapshot: async () => ({ queue: 'feedback' }),
      applyMutation: async (tx) => {
        const feedback = await tx.feedback.create({
          data: {
            userId: user.id,
            type: nextFeedbackInput.type,
            subject: nextFeedbackInput.subject,
            message: nextFeedbackInput.message,
            rating: nextFeedbackInput.rating,
            status: 'NEW',
          },
        });

        return {
          id: feedback.id,
          type: feedback.type,
          subject: feedback.subject,
          status: feedback.status,
          createdAt: feedback.createdAt,
        };
      },
    });

    if (syncResult.conflict) {
      return buildSyncConflictResponse(syncResult.conflictData);
    }

    if (!syncResult.duplicate) {
      const clientInfo = getClientInfo(event);
      await createAuditLog({
        userId: user.id,
        action: 'FEEDBACK_SUBMITTED',
        entity: 'feedback',
        entityId: syncResult.data?.id,
        newValues: { type, subject },
        ...clientInfo,
      });
    }

    return created(withSyncMetadata(syncResult.data, syncResult));
  } catch (error) {
    console.error('Create feedback error:', error);
    return serverError('Failed to submit feedback');
  }
};
