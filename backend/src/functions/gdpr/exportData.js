const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, conflict, serverError } = require('../../utils/response');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { uploadBuffer, getSignedReadUrl } = require('../../utils/s3');
const { sendDataExportReady } = require('../../utils/email');

/**
 * Request a full data export (GDPR right to data portability).
 * POST /api/v1/gdpr/export
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const prisma = getPrismaClient();

    // Check for pending export
    const pendingExport = await prisma.gdprRequest.findFirst({
      where: {
        userId: user.id,
        type: 'DATA_EXPORT',
        status: { in: ['PENDING', 'PROCESSING'] },
      },
    });

    if (pendingExport) {
      return conflict('A data export request is already in progress');
    }

    // Create GDPR request
    const request = await prisma.gdprRequest.create({
      data: {
        userId: user.id,
        type: 'DATA_EXPORT',
        status: 'PROCESSING',
      },
    });

    // Collect all user data
    const userData = await prisma.user.findUnique({
      where: { id: user.id },
      include: {
        subscription: true,
        socialLogins: { select: { provider: true, createdAt: true } },
        feedbacks: true,
        blogPosts: { select: { id: true, title: true, createdAt: true } },
        auditLogs: { orderBy: { createdAt: 'desc' }, take: 1000 },
        featureTrials: { include: { feature: { select: { key: true, name: true } } } },
        consents: true,
        gdprRequests: { select: { type: true, status: true, createdAt: true } },
      },
    });

    if (!userData) {
      return serverError('Failed to load user data for export');
    }

    const normalizedUserData = {
      ...userData,
      socialLogins: userData.socialLogins || [],
      feedbacks: userData.feedbacks || [],
      blogPosts: userData.blogPosts || [],
      auditLogs: userData.auditLogs || [],
      featureTrials: userData.featureTrials || [],
      consents: userData.consents || [],
      gdprRequests: userData.gdprRequests || [],
    };

    // Remove sensitive fields
    const exportData = {
      exportDate: new Date().toISOString(),
      personalData: {
        email: normalizedUserData.email,
        firstName: normalizedUserData.firstName,
        lastName: normalizedUserData.lastName,
        locale: normalizedUserData.locale,
        themePreference: normalizedUserData.themePreference,
        createdAt: normalizedUserData.createdAt,
        lastLoginAt: normalizedUserData.lastLoginAt,
      },
      subscription: normalizedUserData.subscription
        ? {
            tier: normalizedUserData.subscription.tier,
            status: normalizedUserData.subscription.status,
            createdAt: normalizedUserData.subscription.createdAt,
          }
        : null,
      socialLogins: normalizedUserData.socialLogins,
      feedback: normalizedUserData.feedbacks.map((f) => ({
        type: f.type,
        subject: f.subject,
        message: f.message,
        rating: f.rating,
        status: f.status,
        createdAt: f.createdAt,
      })),
      blogPosts: normalizedUserData.blogPosts,
      activityLog: normalizedUserData.auditLogs.map((a) => ({
        action: a.action,
        entity: a.entity,
        createdAt: a.createdAt,
      })),
      featureTrials: normalizedUserData.featureTrials.map((t) => ({
        feature: t.feature.name,
        startedAt: t.startedAt,
        expiresAt: t.expiresAt,
      })),
      consents: normalizedUserData.consents.map((c) => ({
        type: c.type,
        granted: c.granted,
        grantedAt: c.grantedAt,
        revokedAt: c.revokedAt,
      })),
      gdprRequests: normalizedUserData.gdprRequests,
    };

    // Upload to S3
    const key = `gdpr-exports/${user.id}/${request.id}.json`;
    await uploadBuffer(key, Buffer.from(JSON.stringify(exportData, null, 2)), 'application/json');

    // Generate download URL (valid for 24 hours)
    const downloadUrl = await getSignedReadUrl(key, 86400);

    // Update request
    await prisma.gdprRequest.update({
      where: { id: request.id },
      data: {
        status: 'COMPLETED',
        processedAt: new Date(),
        dataUrl: key,
      },
    });

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'GDPR_DATA_EXPORT',
      entity: 'gdpr_request',
      entityId: request.id,
      ...clientInfo,
    });

    // Send email notification
    sendDataExportReady(user.email, downloadUrl).catch((err) =>
      console.error('Export email error:', err.message)
    );

    return success({
      requestId: request.id,
      status: 'COMPLETED',
      downloadUrl,
      expiresIn: '24 hours',
    });
  } catch (error) {
    console.error('GDPR export error:', error);
    return serverError('Failed to process data export request');
  }
};
