const { expect } = require('chai');

const {
  DEFAULT_THEME_VARIANT,
  THEME_VARIANT_OPTIONS,
  getThemeVariantLabel,
  normalizeThemeVariant,
} = require('../src/utils/themeVariants');
const { getAppTheme } = require('../src/theme');

describe('Theme Variant Utilities', () => {
  it('normalizes known variant values', () => {
    expect(normalizeThemeVariant('compact')).to.equal('COMPACT');
    expect(normalizeThemeVariant(' modern ')).to.equal('MODERN');
    expect(normalizeThemeVariant('ANIMATED')).to.equal('ANIMATED');
  });

  it('falls back to NORMAL for unknown values', () => {
    expect(normalizeThemeVariant('')).to.equal(DEFAULT_THEME_VARIANT);
    expect(normalizeThemeVariant('custom-theme')).to.equal(DEFAULT_THEME_VARIANT);
  });

  it('returns localized labels for theme variants', () => {
    expect(getThemeVariantLabel('PROFESSIONAL')).to.equal('Professional');
    expect(getThemeVariantLabel('PROFESSIONAL', true)).to.equal('Professionnel');
  });

  it('exposes the expected variant catalog', () => {
    const keys = THEME_VARIANT_OPTIONS.map((option) => option.key);
    expect(keys).to.deep.equal([
      'COMPACT',
      'MODERN',
      'NORMAL',
      'GRADIENT',
      'GRAY',
      'PROFESSIONAL',
      'ANIMATED',
    ]);
  });
});

describe('Theme Factory', () => {
  it('builds variant-specific palettes', () => {
    const gradientLightTheme = getAppTheme('light', 'GRADIENT');
    const grayDarkTheme = getAppTheme('dark', 'GRAY');

    expect(gradientLightTheme.palette.primary.main).to.equal('#6f46f6');
    expect(grayDarkTheme.palette.primary.main).to.equal('#a8b0bd');
  });

  it('falls back to NORMAL palette for unknown variants', () => {
    const unknownVariantTheme = getAppTheme('light', 'unknown');
    expect(unknownVariantTheme.palette.primary.main).to.equal('#2f5bff');
  });
});
