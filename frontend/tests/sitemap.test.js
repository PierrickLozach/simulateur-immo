const { expect } = require('chai');

const {
  MAX_URLS_PER_FILE,
  STATIC_PUBLIC_PATHS,
  applyLocationPageQualityGates,
  buildCoverageReport,
  buildSitemapArtifacts,
  buildUrlsetXml,
  createStaticEntries,
  formatLastmod,
  resolveBaseUrl,
} = require('../src/server/sitemap');

describe('Sitemap utilities', () => {
  it('formats lastmod in YYYY-MM-DD', () => {
    expect(formatLastmod('2026-02-19T16:24:00.000Z')).to.equal('2026-02-19');
    expect(formatLastmod('invalid-date')).to.equal('');
  });

  it('resolves and normalizes base URL', () => {
    expect(resolveBaseUrl('https://example.com/')).to.equal('https://example.com');
    expect(resolveBaseUrl('not-a-url')).to.equal('http://localhost:3000');
  });

  it('builds urlset XML without deprecated tags', () => {
    const xml = buildUrlsetXml([
      { loc: 'https://example.com/', lastmod: '2026-02-19' },
      { loc: 'https://example.com/pricing' },
    ]);

    expect(xml).to.include('<urlset');
    expect(xml).to.include('<loc>https://example.com/</loc>');
    expect(xml).to.include('<lastmod>2026-02-19</lastmod>');
    expect(xml).to.not.include('<priority>');
    expect(xml).to.not.include('<changefreq>');
  });

  it('creates static entries from the public route list', () => {
    const entries = createStaticEntries('https://example.com', '2026-02-19');
    expect(entries).to.have.length(STATIC_PUBLIC_PATHS.length);
    expect(entries[0]).to.deep.equal({
      loc: 'https://example.com/',
      lastmod: '2026-02-19',
    });
  });

  it('splits sitemap files at 50,000 URL limit', () => {
    const entries = Array.from({ length: MAX_URLS_PER_FILE + 1 }, (_, index) => ({
      loc: `https://example.com/page-${index + 1}`,
      lastmod: '2026-02-19',
    }));
    const artifacts = buildSitemapArtifacts({ baseUrl: 'https://example.com', entries });

    expect(artifacts.hasIndex).to.equal(true);
    expect(artifacts.files).to.have.length(2);
    expect(artifacts.files[0].count).to.equal(MAX_URLS_PER_FILE);
    expect(artifacts.files[1].count).to.equal(1);
    expect(artifacts.indexXml).to.include('<sitemapindex');
  });

  it('reports static route coverage gaps', () => {
    const report = buildCoverageReport([{ loc: 'https://example.com/' }], 'https://example.com');
    expect(report.expectedStaticPaths).to.equal(STATIC_PUBLIC_PATHS.length);
    expect(report.coveredStaticPaths).to.equal(1);
    expect(report.missingPaths).to.include('/pricing');
  });

  it('enforces location quality hard stop at 50+ pages without justification', () => {
    const entries = Array.from({ length: 50 }, (_, index) => ({
      loc: `https://example.com/locations/city-${index + 1}`,
    }));

    const gate = applyLocationPageQualityGates(entries, {
      uniqueContentPercent: 80,
      justification: '',
    });

    expect(gate.locationCount).to.equal(50);
    expect(gate.errors).to.have.length(1);
  });
});
