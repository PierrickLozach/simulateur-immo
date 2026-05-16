const crypto = require('crypto');
const { getPrismaClient } = require('../../utils/db');
const { success, badRequest, serverError } = require('../../utils/response');
const { createAuditLog } = require('../../utils/audit');
const { secureCompare } = require('../../utils/security');
const { logSecurityEvent } = require('../../utils/securityLogger');

/**
 * Handle payment provider webhooks.
 * POST /api/v1/payments/webhook/{provider}
 */
module.exports.handler = async (event) => {
  try {
    const { provider } = event.pathParameters || {};

    if (provider === 'paddle') {
      return handlePaddleWebhook(event);
    } else if (provider === 'stripe') {
      return handleStripeWebhook(event);
    }

    return badRequest('Unknown payment provider');
  } catch (error) {
    console.error('Webhook error:', error);
    return serverError('Webhook processing failed');
  }
};

async function handlePaddleWebhook(event) {
  const rawBody = event.isBase64Encoded
    ? Buffer.from(String(event.body || ''), 'base64').toString('utf8')
    : (typeof event.body === 'string' ? event.body : JSON.stringify(event.body || {}));
  let body;
  try {
    body = JSON.parse(rawBody);
  } catch (_) {
    return badRequest('Invalid payload');
  }

  // Verify Paddle webhook signature
  const signature = event.headers?.['paddle-signature'] || '';
  const webhookSecret = process.env.PADDLE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    logSecurityEvent('PADDLE_WEBHOOK_MISCONFIGURED', { reason: 'missing_secret' }, 'error');
    return serverError('Webhook endpoint is not configured');
  }

  if (!signature) {
    logSecurityEvent('PADDLE_WEBHOOK_REJECTED', { reason: 'missing_signature' });
    return badRequest('Invalid signature');
  }

  const ts = signature.split(';').find((s) => s.startsWith('ts='))?.replace('ts=', '');
  const h1 = signature.split(';').find((s) => s.startsWith('h1='))?.replace('h1=', '');
  const tsAsNumber = Number(ts);
  const nowSeconds = Math.floor(Date.now() / 1000);
  const isTimestampValid = Number.isFinite(tsAsNumber) && Math.abs(nowSeconds - tsAsNumber) <= 5 * 60;

  if (!isTimestampValid || !h1) {
    logSecurityEvent('PADDLE_WEBHOOK_REJECTED', { reason: 'invalid_signature_metadata' });
    return badRequest('Invalid signature');
  }

  const payload = `${ts}:${rawBody}`;
  const computedSignature = crypto.createHmac('sha256', webhookSecret).update(payload).digest('hex');

  if (!secureCompare(h1, computedSignature)) {
    logSecurityEvent('PADDLE_WEBHOOK_REJECTED', { reason: 'signature_mismatch' });
    return badRequest('Invalid signature');
  }

  const eventType = body.event_type;
  const data = body.data;
  const prisma = getPrismaClient();

  switch (eventType) {
    case 'subscription.created':
    case 'subscription.updated': {
      const userId = data.custom_data?.userId;
      if (!userId) break;

      const tier = data.custom_data?.tier || 'PRO';
      const status = mapPaddleStatus(data.status);

      await prisma.subscription.upsert({
        where: { userId },
        update: {
          tier,
          status,
          paymentProvider: 'PADDLE',
          providerSubscriptionId: data.id,
          providerCustomerId: data.customer_id,
          currentPeriodStart: data.current_billing_period?.starts_at
            ? new Date(data.current_billing_period.starts_at)
            : null,
          currentPeriodEnd: data.current_billing_period?.ends_at
            ? new Date(data.current_billing_period.ends_at)
            : null,
          cancelAtPeriodEnd: data.scheduled_change?.action === 'cancel',
        },
        create: {
          userId,
          tier,
          status,
          paymentProvider: 'PADDLE',
          providerSubscriptionId: data.id,
          providerCustomerId: data.customer_id,
        },
      });

      await createAuditLog({
        userId,
        action: `SUBSCRIPTION_${eventType === 'subscription.created' ? 'CREATED' : 'UPDATED'}`,
        entity: 'subscription',
        newValues: { tier, status, provider: 'paddle' },
      });
      break;
    }

    case 'subscription.canceled': {
      const userId = data.custom_data?.userId;
      if (!userId) break;

      await prisma.subscription.update({
        where: { userId },
        data: {
          status: 'CANCELED',
          cancelAtPeriodEnd: true,
        },
      });

      await createAuditLog({
        userId,
        action: 'SUBSCRIPTION_CANCELED',
        entity: 'subscription',
      });
      break;
    }

    case 'transaction.completed': {
      const subscriptionId = data.subscription_id;
      if (!subscriptionId) break;

      const subscription = await prisma.subscription.findFirst({
        where: { providerSubscriptionId: subscriptionId },
      });

      if (subscription) {
        const totalAmount = data.details?.totals?.total || '0';
        const taxAmount = data.details?.totals?.tax || '0';
        const providerPaymentId = String(data.id || '').trim();

        if (!providerPaymentId) break;

        await prisma.payment.upsert({
          where: { providerPaymentId },
          update: {
            amount: parseFloat(totalAmount) / 100,
            currency: data.currency_code || 'EUR',
            status: 'SUCCEEDED',
            taxAmount: parseFloat(taxAmount) / 100,
            country: data.address?.country_code,
          },
          create: {
            subscriptionId: subscription.id,
            providerPaymentId,
            amount: parseFloat(totalAmount) / 100,
            currency: data.currency_code || 'EUR',
            status: 'SUCCEEDED',
            taxAmount: parseFloat(taxAmount) / 100,
            country: data.address?.country_code,
          },
        });
      }
      break;
    }

    default:
      logSecurityEvent('PADDLE_WEBHOOK_UNHANDLED_EVENT', { eventType }, 'info');
  }

  return success({ received: true });
}

async function handleStripeWebhook(event) {
  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    logSecurityEvent('STRIPE_WEBHOOK_MISCONFIGURED', { reason: 'missing_secret' }, 'error');
    return serverError('Webhook endpoint is not configured');
  }

  const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
  const sig = event.headers?.['stripe-signature'];
  if (!sig) {
    logSecurityEvent('STRIPE_WEBHOOK_REJECTED', { reason: 'missing_signature' });
    return badRequest('Invalid signature');
  }

  let stripeEvent;
  try {
    const rawBody = event.isBase64Encoded
      ? Buffer.from(String(event.body || ''), 'base64').toString('utf8')
      : (typeof event.body === 'string' ? event.body : JSON.stringify(event.body));
    stripeEvent = stripe.webhooks.constructEvent(
      rawBody,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    logSecurityEvent('STRIPE_WEBHOOK_REJECTED', { reason: 'signature_verification_failed' });
    return badRequest('Invalid signature');
  }

  const prisma = getPrismaClient();

  switch (stripeEvent.type) {
    case 'checkout.session.completed': {
      const session = stripeEvent.data.object;
      const userId = session.metadata?.userId;
      const tier = session.metadata?.tier || 'PRO';

      if (!userId) break;

      const stripeSubscription = await stripe.subscriptions.retrieve(session.subscription);

      await prisma.subscription.upsert({
        where: { userId },
        update: {
          tier,
          status: 'ACTIVE',
          paymentProvider: 'STRIPE',
          providerSubscriptionId: session.subscription,
          providerCustomerId: session.customer,
          currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
          currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
        },
        create: {
          userId,
          tier,
          status: 'ACTIVE',
          paymentProvider: 'STRIPE',
          providerSubscriptionId: session.subscription,
          providerCustomerId: session.customer,
        },
      });

      await createAuditLog({
        userId,
        action: 'SUBSCRIPTION_CREATED',
        entity: 'subscription',
        newValues: { tier, provider: 'stripe' },
      });
      break;
    }

    case 'customer.subscription.updated': {
      const sub = stripeEvent.data.object;
      const subscription = await prisma.subscription.findFirst({
        where: { providerSubscriptionId: sub.id },
      });
      if (!subscription) break;

      await prisma.subscription.update({
        where: { id: subscription.id },
        data: {
          status: mapStripeStatus(sub.status),
          currentPeriodStart: new Date(sub.current_period_start * 1000),
          currentPeriodEnd: new Date(sub.current_period_end * 1000),
          cancelAtPeriodEnd: sub.cancel_at_period_end,
        },
      });
      break;
    }

    case 'customer.subscription.deleted': {
      const sub = stripeEvent.data.object;
      const subscription = await prisma.subscription.findFirst({
        where: { providerSubscriptionId: sub.id },
      });
      if (!subscription) break;

      await prisma.subscription.update({
        where: { id: subscription.id },
        data: { status: 'CANCELED', tier: 'FREE' },
      });
      break;
    }

    case 'invoice.payment_succeeded': {
      const invoice = stripeEvent.data.object;
      const subscription = await prisma.subscription.findFirst({
        where: { providerSubscriptionId: invoice.subscription },
      });
      if (!subscription) break;
      const providerPaymentId = String(invoice.payment_intent || invoice.id || '').trim();
      if (!providerPaymentId) break;

      await prisma.payment.upsert({
        where: { providerPaymentId },
        update: {
          amount: invoice.amount_paid / 100,
          currency: invoice.currency.toUpperCase(),
          status: 'SUCCEEDED',
          taxAmount: invoice.tax ? invoice.tax / 100 : null,
          receiptUrl: invoice.hosted_invoice_url,
        },
        create: {
          subscriptionId: subscription.id,
          providerPaymentId,
          amount: invoice.amount_paid / 100,
          currency: invoice.currency.toUpperCase(),
          status: 'SUCCEEDED',
          taxAmount: invoice.tax ? invoice.tax / 100 : null,
          receiptUrl: invoice.hosted_invoice_url,
        },
      });
      break;
    }

    default:
      logSecurityEvent('STRIPE_WEBHOOK_UNHANDLED_EVENT', { eventType: stripeEvent.type }, 'info');
  }

  return success({ received: true });
}

function mapPaddleStatus(status) {
  const mapping = {
    active: 'ACTIVE',
    trialing: 'TRIALING',
    past_due: 'PAST_DUE',
    paused: 'PAUSED',
    canceled: 'CANCELED',
  };
  return mapping[status] || 'ACTIVE';
}

function mapStripeStatus(status) {
  const mapping = {
    active: 'ACTIVE',
    trialing: 'TRIALING',
    past_due: 'PAST_DUE',
    canceled: 'CANCELED',
    unpaid: 'UNPAID',
    paused: 'PAUSED',
  };
  return mapping[status] || 'ACTIVE';
}
