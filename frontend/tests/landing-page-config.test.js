const { expect } = require('chai');

const {
  createDefaultLandingPageConfig,
  mergeLandingPageConfigWithDefaultText,
  parseLandingPageConfigValue,
  isLandingSectionEnabled,
} = require('../src/utils/landingPageConfig');

describe('Landing Page Config Utilities', () => {
  it('keeps default visibility for missing section keys', () => {
    const parsed = parseLandingPageConfigValue({});

    expect(isLandingSectionEnabled(parsed, 'hero')).to.equal(true);
    expect(isLandingSectionEnabled(parsed, 'features')).to.equal(true);
    expect(isLandingSectionEnabled(parsed, 'pricing')).to.equal(true);

    expect(isLandingSectionEnabled(parsed, 'proof')).to.equal(false);
    expect(isLandingSectionEnabled(parsed, 'ux')).to.equal(false);
    expect(isLandingSectionEnabled(parsed, 'analytics')).to.equal(false);
  });

  it('keeps fallback enabled value when section text exists without enabled flag', () => {
    const parsed = parseLandingPageConfigValue({
      sections: {
        proof: {
          title: { en: 'Custom proof title', fr: 'Titre preuve custom' },
        },
      },
    });

    expect(isLandingSectionEnabled(parsed, 'proof')).to.equal(false);
    expect(parsed.sections.proof.title.en).to.equal('Custom proof title');
    expect(parsed.sections.proof.title.fr).to.equal('Titre preuve custom');
  });

  it('respects explicit enabled flags from persisted config', () => {
    const parsed = parseLandingPageConfigValue({
      sections: {
        proof: { enabled: true },
      },
    });

    expect(isLandingSectionEnabled(parsed, 'proof')).to.equal(true);
  });

  it('drops legacy default text overrides so newer defaults can apply', () => {
    const parsed = parseLandingPageConfigValue({
      sections: {
        hero: {
          title: {
            en: 'Launch Your B2B SaaS Faster With A Production-Ready Frontend',
            fr: 'Lancez Votre SaaS B2B Plus Vite Avec Un Frontend Prêt Pour La Production',
          },
          subtitle: {
            en: 'For founders and product teams who need clear messaging, mobile-first UX, trust signals, and conversion-ready flows from day one.',
            fr: 'Pour les fondateurs et équipes produit qui veulent un message clair, une UX mobile solide, des preuves de confiance et des parcours orientés conversion dès le départ.',
          },
        },
      },
    });

    expect(parsed.sections.hero.title.en).to.equal('');
    expect(parsed.sections.hero.title.fr).to.equal('');
    expect(parsed.sections.hero.subtitle.en).to.equal('');
    expect(parsed.sections.hero.subtitle.fr).to.equal('');
  });

  it('merges sanitized legacy text with the new defaults', () => {
    const merged = mergeLandingPageConfigWithDefaultText(
      {
        sections: {
          hero: {
            title: {
              en: 'Launch Your B2B SaaS Faster With A Production-Ready Frontend',
              fr: 'Lancez Votre SaaS B2B Plus Vite Avec Un Frontend Prêt Pour La Production',
            },
          },
        },
      },
      {
        hero: {
          title: {
            en: 'Launch your SaaS without rebuilding the basics',
            fr: 'Lancez votre SaaS sans refaire les bases',
          },
          subtitle: {
            en: 'Auth, billing, admin, and docs in one production-ready starter.',
            fr: 'Connexion, paiements, admin et docs dans un starter prêt pour la prod.',
          },
        },
      }
    );

    expect(merged.sections.hero.title.en).to.equal('Launch your SaaS without rebuilding the basics');
    expect(merged.sections.hero.title.fr).to.equal('Lancez votre SaaS sans refaire les bases');
    expect(merged.sections.hero.subtitle.en).to.equal('Auth, billing, admin, and docs in one production-ready starter.');
    expect(merged.sections.hero.subtitle.fr).to.equal('Connexion, paiements, admin et docs dans un starter prêt pour la prod.');
  });

  it('returns a full default config shape', () => {
    const defaults = createDefaultLandingPageConfig();
    expect(defaults.sections).to.have.property('proof');
    expect(defaults.sections.proof).to.have.property('enabled', false);
    expect(defaults.sections.proof).to.have.property('title');
    expect(defaults.sections.proof).to.have.property('subtitle');
  });
});
