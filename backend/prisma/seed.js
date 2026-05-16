const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function createIfMissing(model, uniqueField, records) {
  for (const record of records) {
    await model.upsert({
      where: { [uniqueField]: record[uniqueField] },
      update: {},
      create: record,
    });
  }
}

async function main() {
  console.log('🌱 Starting database seed...');

  // System configurations
  const configs = [
    {
      key: 'payment_provider',
      value: JSON.stringify({ active: 'paddle', fallback: 'stripe' }),
      category: 'payment',
    },
    {
      key: 'paddle_config',
      value: JSON.stringify({
        sandbox: true,
        vendorId: '',
        plans: {
          pro_monthly: { priceId: '', amount: 29, currency: 'EUR' },
          pro_yearly: { priceId: '', amount: 290, currency: 'EUR' },
          enterprise_monthly: { priceId: '', amount: 99, currency: 'EUR' },
          enterprise_yearly: { priceId: '', amount: 990, currency: 'EUR' },
        },
      }),
      category: 'payment',
    },
    {
      key: 'stripe_config',
      value: JSON.stringify({
        plans: {
          pro_monthly: { priceId: '', amount: 2900, currency: 'eur' },
          pro_yearly: { priceId: '', amount: 29000, currency: 'eur' },
          enterprise_monthly: { priceId: '', amount: 9900, currency: 'eur' },
          enterprise_yearly: { priceId: '', amount: 99000, currency: 'eur' },
        },
      }),
      category: 'payment',
    },
    {
      key: 'zendesk_config',
      value: JSON.stringify({
        enabled: false,
        chatKey: '',
        subdomain: '',
      }),
      category: 'integrations',
    },
    {
      key: 'chatwoot_config',
      value: JSON.stringify({
        enabled: false,
        baseUrl: '',
        websiteToken: '',
        position: 'right',
      }),
      category: 'integrations',
    },
    {
      key: 'support_chat_provider',
      value: JSON.stringify({
        provider: 'zendesk',
      }),
      category: 'integrations',
    },
    {
      key: 'social_login_config',
      value: JSON.stringify({
        google: { enabled: true },
        facebook: { enabled: true },
        apple: { enabled: true },
        github: {
          enabled: true,
          authUrl: '',
        },
      }),
      category: 'integrations',
    },
    {
      key: 'cognito_security_config',
      value: JSON.stringify({
        requireMfaForAdmins: false,
        requireMfaForAllUsers: false,
        allowForgotPassword: true,
        mfaMethod: 'SOFTWARE_TOKEN_MFA',
      }),
      category: 'integrations',
    },
    {
      key: 'default_trial_duration_days',
      value: JSON.stringify({ days: 14 }),
      category: 'features',
    },
    {
      key: 'gdpr_config',
      value: JSON.stringify({
        dataRetentionDays: 730,
        deletionGracePeriodDays: 30,
      }),
      category: 'gdpr',
    },
    {
      key: 'onboarding_steps',
      value: JSON.stringify({
        steps: [
          { key: 'welcome', title: 'Welcome', required: true },
          { key: 'profile', title: 'Complete Your Profile', required: true },
          { key: 'preferences', title: 'Set Preferences', required: false },
          { key: 'tour', title: 'Product Tour', required: false },
        ],
      }),
      category: 'onboarding',
    },
    {
      key: 'supported_locales',
      value: JSON.stringify({
        default: 'en',
        available: ['en', 'fr'],
      }),
      category: 'i18n',
    },
    {
      key: 'theme_variant',
      value: JSON.stringify({
        variant: 'NORMAL',
      }),
      category: 'platform',
    },
  ];

  await createIfMissing(prisma.systemConfig, 'key', configs);
  console.log('  ✅ System configs seeded');

  // Default features
  const features = [
    {
      key: 'dashboard_analytics',
      name: 'Dashboard Analytics',
      description: 'Advanced analytics dashboard with charts and insights',
      enabled: true,
      rolloutPercentage: 100,
      trialDurationDays: 14,
      requiredTier: 'FREE',
    },
    {
      key: 'api_access',
      name: 'API Access',
      description: 'Programmatic access to the platform via REST API',
      enabled: true,
      rolloutPercentage: 100,
      trialDurationDays: 7,
      requiredTier: 'PRO',
    },
    {
      key: 'team_collaboration',
      name: 'Team Collaboration',
      description: 'Invite team members and collaborate in real-time',
      enabled: true,
      rolloutPercentage: 50,
      trialDurationDays: 14,
      requiredTier: 'PRO',
    },
    {
      key: 'custom_branding',
      name: 'Custom Branding',
      description: 'White-label solution with custom branding options',
      enabled: true,
      rolloutPercentage: 100,
      trialDurationDays: 7,
      requiredTier: 'ENTERPRISE',
    },
    {
      key: 'priority_support',
      name: 'Priority Support',
      description: '24/7 priority support with dedicated account manager',
      enabled: true,
      rolloutPercentage: 100,
      trialDurationDays: 0,
      requiredTier: 'ENTERPRISE',
    },
    {
      key: 'advanced_export',
      name: 'Advanced Export',
      description: 'Export data in multiple formats (CSV, PDF, Excel)',
      enabled: false,
      rolloutPercentage: 0,
      trialDurationDays: 14,
      requiredTier: 'PRO',
    },
    {
      key: 'new_feature',
      name: 'New Feature',
      description: 'Reserved launchpad for your next product capability',
      enabled: false,
      rolloutPercentage: 0,
      trialDurationDays: 14,
      requiredTier: 'PRO',
    },
  ];

  await createIfMissing(prisma.feature, 'key', features);
  console.log('  ✅ Features seeded');

  // Blog categories
  const categories = [
    { name: 'Product Updates', slug: 'product-updates', description: 'Latest product news and updates' },
    { name: 'Engineering', slug: 'engineering', description: 'Technical posts from our engineering team' },
    { name: 'Company News', slug: 'company-news', description: 'Company announcements and news' },
    { name: 'Tutorials', slug: 'tutorials', description: 'How-to guides and tutorials' },
    { name: 'Industry Insights', slug: 'industry-insights', description: 'Market trends and analysis' },
  ];

  await createIfMissing(prisma.blogCategory, 'slug', categories);
  console.log('  ✅ Blog categories seeded');

  // Blog tags
  const tags = [
    { name: 'SaaS', slug: 'saas' },
    { name: 'Tutorial', slug: 'tutorial' },
    { name: 'Release', slug: 'release' },
    { name: 'Security', slug: 'security' },
    { name: 'Performance', slug: 'performance' },
    { name: 'Tips', slug: 'tips' },
    { name: 'Best Practices', slug: 'best-practices' },
    { name: 'API', slug: 'api' },
  ];

  await createIfMissing(prisma.blogTag, 'slug', tags);
  console.log('  ✅ Blog tags seeded');

  console.log('🌱 Database seed completed!');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
