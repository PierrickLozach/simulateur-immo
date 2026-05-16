const { SESClient, SendEmailCommand } = require('@aws-sdk/client-ses');

const ses = new SESClient({
  region: process.env.SES_REGION || process.env.AWS_REGION || 'eu-central-1',
});

const FROM_EMAIL = process.env.SES_FROM_EMAIL || 'noreply@yourdomain.com';
const REPLY_TO = process.env.SES_REPLY_TO_EMAIL || 'support@yourdomain.com';

function isEmailBypassEnabled() {
  const explicitBypass = process.env.EMAIL_BYPASS_OFFLINE;

  if (explicitBypass === 'true') return true;
  if (explicitBypass === 'false') return false;

  return process.env.IS_OFFLINE === 'true' || process.env.NODE_ENV === 'test';
}

/**
 * Sends an email via SES.
 */
async function sendEmail({ to, subject, htmlBody, textBody }) {
  if (isEmailBypassEnabled()) {
    return {
      MessageId: `local-email-${Date.now()}`,
      bypassed: true,
      to: Array.isArray(to) ? to : [to],
      subject,
    };
  }

  const params = {
    Destination: {
      ToAddresses: Array.isArray(to) ? to : [to],
    },
    Message: {
      Body: {
        Html: { Charset: 'UTF-8', Data: htmlBody },
        Text: { Charset: 'UTF-8', Data: textBody || htmlBody.replace(/<[^>]+>/g, '') },
      },
      Subject: { Charset: 'UTF-8', Data: subject },
    },
    Source: FROM_EMAIL,
    ReplyToAddresses: [REPLY_TO],
  };

  try {
    const result = await ses.send(new SendEmailCommand(params));
    console.log('Email sent:', result.MessageId);
    return result;
  } catch (error) {
    console.error('Failed to send email:', error.message);
    throw error;
  }
}

/**
 * Sends a welcome email to a new user.
 */
async function sendWelcomeEmail(email, firstName) {
  const name = firstName || 'there';
  return sendEmail({
    to: email,
    subject: `Welcome to ${process.env.APP_NAME || 'Base SaaS Portal'}!`,
    htmlBody: `
      <h1>Welcome, ${name}!</h1>
      <p>Thank you for signing up. We're excited to have you on board.</p>
      <p>Get started by completing your profile and exploring our features.</p>
      <p><a href="${process.env.APP_URL || 'http://localhost:3000'}/dashboard">Go to Dashboard</a></p>
      <p>Best regards,<br>The Team</p>
    `,
  });
}

/**
 * Sends a GDPR data export ready notification.
 */
async function sendDataExportReady(email, downloadUrl) {
  return sendEmail({
    to: email,
    subject: 'Your Data Export is Ready',
    htmlBody: `
      <h1>Your Data Export is Ready</h1>
      <p>Your requested data export has been processed and is ready for download.</p>
      <p><a href="${downloadUrl}">Download Your Data</a></p>
      <p>This link will expire in 24 hours.</p>
      <p>Best regards,<br>The Team</p>
    `,
  });
}

/**
 * Sends a data deletion confirmation.
 */
async function sendDeletionConfirmation(email) {
  return sendEmail({
    to: email,
    subject: 'Account Deletion Request Received',
    htmlBody: `
      <h1>Account Deletion Request</h1>
      <p>We have received your request to delete your account and all associated data.</p>
      <p>Your data will be permanently deleted within ${process.env.GDPR_DELETION_GRACE_PERIOD_DAYS || 30} days.</p>
      <p>If you did not make this request, please contact support immediately.</p>
      <p>Best regards,<br>The Team</p>
    `,
  });
}

module.exports = {
  sendEmail,
  sendWelcomeEmail,
  sendDataExportReady,
  sendDeletionConfirmation,
};
