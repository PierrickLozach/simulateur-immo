const React = require('react');

function buildCommonSchema(baseUrl) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${baseUrl}/#organization`,
        name: 'Base SaaS Portal',
        url: `${baseUrl}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${baseUrl}/icons/icon-192.png`,
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${baseUrl}/#website`,
        name: 'Base SaaS Portal',
        url: `${baseUrl}/`,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${baseUrl}/blog?search={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'WebApplication',
        '@id': `${baseUrl}/#webapplication`,
        name: 'Base SaaS Portal',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        url: `${baseUrl}/`,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'EUR',
          availability: 'https://schema.org/InStock',
          url: `${baseUrl}/register`,
        },
      },
    ],
  };
}

function buildPricingSchema(baseUrl) {
  return {
    '@context': 'https://schema.org',
    '@type': 'OfferCatalog',
    '@id': `${baseUrl}/pricing#offers`,
    name: 'Base SaaS Portal Pricing',
    url: `${baseUrl}/pricing`,
    itemListElement: [
      {
        '@type': 'Offer',
        name: 'Free',
        price: '0',
        priceCurrency: 'EUR',
        availability: 'https://schema.org/InStock',
        url: `${baseUrl}/register?plan=FREE`,
      },
      {
        '@type': 'Offer',
        name: 'Pro',
        price: '29',
        priceCurrency: 'EUR',
        availability: 'https://schema.org/InStock',
        url: `${baseUrl}/register?plan=PRO`,
      },
      {
        '@type': 'Offer',
        name: 'Enterprise',
        price: '99',
        priceCurrency: 'EUR',
        availability: 'https://schema.org/InStock',
        url: `${baseUrl}/register?plan=ENTERPRISE`,
      },
    ],
  };
}

function buildBlogSchema(baseUrl) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    '@id': `${baseUrl}/blog#blog`,
    name: 'Base SaaS Portal Blog',
    url: `${baseUrl}/blog`,
    publisher: {
      '@id': `${baseUrl}/#organization`,
    },
  };
}

function StructuredData({ pathname = '/', nonce = '' }) {
  const configuredBaseUrl = String(process.env.APP_URL || 'http://localhost:3000').trim();
  let baseUrl = 'http://localhost:3000';

  try {
    baseUrl = new URL(configuredBaseUrl).toString().replace(/\/+$/, '');
  } catch (_) {
    baseUrl = 'http://localhost:3000';
  }

  const schemas = [buildCommonSchema(baseUrl)];
  if (pathname.startsWith('/pricing')) schemas.push(buildPricingSchema(baseUrl));
  if (pathname.startsWith('/blog')) schemas.push(buildBlogSchema(baseUrl));

  return React.createElement(
    React.Fragment,
    null,
    ...schemas.map((schema, idx) =>
      React.createElement('script', {
        key: `schema-${idx}`,
        type: 'application/ld+json',
        nonce,
        dangerouslySetInnerHTML: { __html: JSON.stringify(schema) },
      })
    )
  );
}

module.exports = StructuredData;
