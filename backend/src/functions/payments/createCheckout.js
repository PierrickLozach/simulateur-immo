const { getPrismaClient } = require('../../utils/db');
const { authenticateUser } = require('../../middleware/auth');
const { success, badRequest, serverError } = require('../../utils/response');
const { createAuditLog, getClientInfo } = require('../../utils/audit');
const { isValidHttpUrl } = require('../../utils/validators');

function getSafeAppUrl() {
  const fallback = 'http://localhost:3000';
  const configured = String(process.env.APP_URL || fallback).trim().replace(/\/+$/, '');
  const isProduction = process.env.NODE_ENV === 'production' || process.env.STAGE === 'production';
  const valid = isValidHttpUrl(configured, { allowHttp: !isProduction });
  return valid ? configured : fallback;
}

function parseConfigValue(value, fallback = {}) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch (_) {
      return fallback;
    }
  }
  return value;
}

function normalizeProvider(value, fallback = 'paddle') {
  const normalized = String(value || '').trim().toLowerCase();
  if (normalized === 'paddle' || normalized === 'stripe') return normalized;
  return fallback;
}

function getProviderOrder(paymentProviderConfig = {}) {
  const active = normalizeProvider(
    paymentProviderConfig.active,
    normalizeProvider(process.env.PAYMENT_PROVIDER, 'paddle')
  );
  const fallback = normalizeProvider(
    paymentProviderConfig.fallback,
    active === 'paddle' ? 'stripe' : 'paddle'
  );

  if (active === fallback) {
    return [active];
  }

  return [active, fallback];
}

/**
 * Create a checkout session for subscription upgrade.
 * POST /api/v1/payments/checkout
 *
 * Body: { tier, interval }
 * tier: 'PRO' | 'ENTERPRISE'
 * interval: 'monthly' | 'yearly'
 */
module.exports.handler = async (event) => {
  try {
    const authResult = await authenticateUser(event);
    if (authResult.error) return authResult.error;
    const { user } = authResult;

    const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body || {};
    const { tier, interval = 'monthly' } = body;

    if (!tier || !['PRO', 'ENTERPRISE'].includes(tier)) {
      return badRequest('Invalid tier. Must be PRO or ENTERPRISE');
    }

    if (!['monthly', 'yearly'].includes(interval)) {
      return badRequest('Invalid interval. Must be monthly or yearly');
    }

    const prisma = getPrismaClient();
    const planKey = `${tier.toLowerCase()}_${interval}`;
    const configs = await prisma.systemConfig.findMany({
      where: {
        key: {
          in: ['payment_provider', 'paddle_config', 'stripe_config'],
        },
      },
    });
    const byKey = Object.fromEntries(configs.map((cfg) => [cfg.key, parseConfigValue(cfg.value)]));
    const providerOrder = getProviderOrder(byKey.payment_provider || {});

    const providerConfigs = {
      paddle: byKey.paddle_config || {},
      stripe: byKey.stripe_config || {},
    };

    const isProviderReady = {
      paddle: Boolean(providerConfigs.paddle?.plans?.[planKey]?.priceId),
      stripe: Boolean(providerConfigs.stripe?.plans?.[planKey]?.priceId && process.env.STRIPE_SECRET_KEY),
    };

    const selectedProvider = providerOrder.find((provider) => isProviderReady[provider]);
    if (!selectedProvider) {
      return badRequest('Requested plan is not configured for any enabled payment provider');
    }

    const selectedPlan = providerConfigs[selectedProvider].plans?.[planKey];

    let checkoutData;
    if (selectedProvider === 'paddle') {
      checkoutData = await createPaddleCheckout(user, selectedPlan, tier, interval);
    } else {
      checkoutData = await createStripeCheckout(user, selectedPlan, tier, interval);
    }

    const clientInfo = getClientInfo(event);
    await createAuditLog({
      userId: user.id,
      action: 'CHECKOUT_INITIATED',
      entity: 'subscription',
      newValues: {
        tier,
        interval,
        provider: selectedProvider,
        fallbackUsed: providerOrder[0] !== selectedProvider,
      },
      ...clientInfo,
    });

    return success({
      ...checkoutData,
      provider: selectedProvider,
    });
  } catch (error) {
    console.error('Checkout error:', error);
    return serverError('Failed to create checkout session');
  }
};

async function createPaddleCheckout(user, plan, tier, interval) {
  const appUrl = getSafeAppUrl();

  // Paddle checkout is handled client-side with Paddle.js
  // We return the necessary data for the client to open the checkout overlay
  return {
    provider: 'paddle',
    priceId: plan.priceId,
    customData: {
      userId: user.id,
      tier,
      interval,
    },
    customer: {
      email: user.email,
    },
    settings: {
      displayMode: 'overlay',
      theme: 'light',
      locale: user.locale || 'en',
      successUrl: `${appUrl}/payment/success`,
    },
  };
}

async function createStripeCheckout(user, plan, tier, interval) {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error('Stripe is not configured');
  }

  const appUrl = getSafeAppUrl();
  const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    payment_method_types: ['card'],
    customer_email: user.email,
    line_items: [
      {
        price: plan.priceId,
        quantity: 1,
      },
    ],
    metadata: {
      userId: user.id,
      tier,
      interval,
    },
    success_url: `${appUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl}/pricing`,
    automatic_tax: { enabled: true },
    tax_id_collection: { enabled: true },
    billing_address_collection: 'required',
  });

  return {
    provider: 'stripe',
    sessionId: session.id,
    url: session.url,
  };
}
