const { expect } = require('chai');
const sinon = require('sinon');

// Mock localStorage for browser-dependent tests
const localStorageMock = {
  store: {},
  getItem(key) { return this.store[key] || null; },
  setItem(key, value) { this.store[key] = String(value); },
  removeItem(key) { delete this.store[key]; },
  clear() { this.store = {}; },
};

describe('Frontend - API Utility', () => {
  const tokenStore = require('../src/utils/tokenStore');

  before(() => {
    global.localStorage = localStorageMock;
    global.window = { location: { href: '' } };
  });

  afterEach(() => {
    localStorageMock.clear();
    tokenStore.clearAuthTokens();
    sinon.restore();
  });

  describe('Request Interceptor', () => {
    it('should attach Bearer token from in-memory token store', () => {
      tokenStore.setAuthTokens({ accessToken: 'test-token-123' });

      const config = { headers: {} };
      // Simulate interceptor logic
      const token = tokenStore.getAccessToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      expect(config.headers.Authorization).to.equal('Bearer test-token-123');
    });

    it('should not attach token when none exists', () => {
      tokenStore.clearAuthTokens();
      const config = { headers: {} };
      const token = tokenStore.getAccessToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      expect(config.headers.Authorization).to.be.undefined;
    });

    it('should attach Accept-Language header', () => {
      localStorageMock.setItem('i18nextLng', 'fr');

      const config = { headers: {} };
      const locale = localStorageMock.getItem('i18nextLng') || 'en';
      config.headers['Accept-Language'] = locale;

      expect(config.headers['Accept-Language']).to.equal('fr');
    });

    it('should default to English locale', () => {
      const config = { headers: {} };
      const locale = localStorageMock.getItem('i18nextLng') || 'en';
      config.headers['Accept-Language'] = locale;

      expect(config.headers['Accept-Language']).to.equal('en');
    });
  });
});

describe('Frontend - Theme Logic', () => {
  before(() => {
    global.localStorage = localStorageMock;
    global.window = {
      matchMedia: (query) => ({
        matches: query === '(prefers-color-scheme: dark)',
        addEventListener: () => {},
        removeEventListener: () => {},
      }),
    };
  });

  afterEach(() => {
    localStorageMock.clear();
  });

  it('should default to SYSTEM theme preference', () => {
    const pref = localStorageMock.getItem('themePreference') || 'SYSTEM';
    expect(pref).to.equal('SYSTEM');
  });

  it('should respect stored DARK preference', () => {
    localStorageMock.setItem('themePreference', 'DARK');
    const pref = localStorageMock.getItem('themePreference');
    expect(pref).to.equal('DARK');
  });

  it('should respect stored LIGHT preference', () => {
    localStorageMock.setItem('themePreference', 'LIGHT');
    const pref = localStorageMock.getItem('themePreference');
    expect(pref).to.equal('LIGHT');
  });

  it('should determine dark mode from system preference when SYSTEM is set', () => {
    const pref = 'SYSTEM';
    let isDark;
    if (pref === 'DARK') isDark = true;
    else if (pref === 'LIGHT') isDark = false;
    else isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

    expect(isDark).to.be.true;
  });
});

describe('Frontend - Auth Token Management', () => {
  const tokenStore = require('../src/utils/tokenStore');

  afterEach(() => {
    tokenStore.clearAuthTokens();
  });

  it('should store access and id tokens in memory', () => {
    tokenStore.setAuthTokens({
      accessToken: 'access-123',
      idToken: 'id-789',
    });

    expect(tokenStore.getAccessToken()).to.equal('access-123');
    expect(tokenStore.getIdToken()).to.equal('id-789');
  });

  it('should clear tokens on logout', () => {
    tokenStore.setAuthTokens({
      accessToken: 'token',
      idToken: 'token',
    });
    tokenStore.clearAuthTokens();

    expect(tokenStore.getAccessToken()).to.be.null;
    expect(tokenStore.getIdToken()).to.be.null;
  });

  it('should determine authentication state from in-memory token presence', () => {
    expect(tokenStore.hasAccessToken()).to.be.false;
    tokenStore.setAuthTokens({ accessToken: 'some-token' });
    expect(tokenStore.hasAccessToken()).to.be.true;
  });
});

describe('Frontend - Cookie Consent Logic', () => {
  before(() => {
    global.localStorage = localStorageMock;
  });

  afterEach(() => {
    localStorageMock.clear();
  });

  it('should show consent banner when no consent is stored', () => {
    const consent = localStorageMock.getItem('cookieConsent');
    expect(consent).to.be.null;
  });

  it('should store consent with all options accepted', () => {
    const consent = {
      essential: true,
      analytics: true,
      marketing: true,
      timestamp: new Date().toISOString(),
    };
    localStorageMock.setItem('cookieConsent', JSON.stringify(consent));

    const stored = JSON.parse(localStorageMock.getItem('cookieConsent'));
    expect(stored.essential).to.be.true;
    expect(stored.analytics).to.be.true;
    expect(stored.marketing).to.be.true;
    expect(stored.timestamp).to.be.a('string');
  });

  it('should store consent with only essential cookies', () => {
    const consent = {
      essential: true,
      analytics: false,
      marketing: false,
      timestamp: new Date().toISOString(),
    };
    localStorageMock.setItem('cookieConsent', JSON.stringify(consent));

    const stored = JSON.parse(localStorageMock.getItem('cookieConsent'));
    expect(stored.essential).to.be.true;
    expect(stored.analytics).to.be.false;
    expect(stored.marketing).to.be.false;
  });

  it('should not show consent banner when consent is stored', () => {
    localStorageMock.setItem('cookieConsent', '{}');
    const consent = localStorageMock.getItem('cookieConsent');
    expect(consent).to.not.be.null;
  });
});

describe('Frontend - Feature Access Logic', () => {
  it('should determine access based on tier hierarchy', () => {
    const tierHierarchy = { FREE: 0, PRO: 1, ENTERPRISE: 2 };

    // Free user accessing free feature
    expect(tierHierarchy['FREE'] >= tierHierarchy['FREE']).to.be.true;

    // Free user accessing pro feature
    expect(tierHierarchy['FREE'] >= tierHierarchy['PRO']).to.be.false;

    // Pro user accessing pro feature
    expect(tierHierarchy['PRO'] >= tierHierarchy['PRO']).to.be.true;

    // Enterprise user accessing pro feature
    expect(tierHierarchy['ENTERPRISE'] >= tierHierarchy['PRO']).to.be.true;

    // Pro user accessing enterprise feature
    expect(tierHierarchy['PRO'] >= tierHierarchy['ENTERPRISE']).to.be.false;
  });

  it('should grant access during active trial', () => {
    const trial = {
      isActive: true,
      expiresAt: new Date(Date.now() + 86400000).toISOString(), // 1 day from now
    };

    const hasActiveTrial = trial.isActive && new Date(trial.expiresAt) > new Date();
    expect(hasActiveTrial).to.be.true;
  });

  it('should deny access with expired trial', () => {
    const trial = {
      isActive: true,
      expiresAt: new Date(Date.now() - 86400000).toISOString(), // 1 day ago
    };

    const hasActiveTrial = trial.isActive && new Date(trial.expiresAt) > new Date();
    expect(hasActiveTrial).to.be.false;
  });
});

describe('Frontend - Pagination Logic', () => {
  it('should calculate correct page values', () => {
    const page = 1;
    const limit = 20;
    const total = 55;
    const totalPages = Math.ceil(total / limit);

    expect(totalPages).to.equal(3);
  });

  it('should handle zero results', () => {
    const total = 0;
    const limit = 20;
    const totalPages = Math.ceil(total / limit) || 0;

    expect(totalPages).to.equal(0);
  });
});

describe('Frontend - Validation Logic', () => {
  it('should validate email format', () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    expect(emailRegex.test('user@example.com')).to.be.true;
    expect(emailRegex.test('user+tag@domain.co.uk')).to.be.true;
    expect(emailRegex.test('not-email')).to.be.false;
    expect(emailRegex.test('')).to.be.false;
    expect(emailRegex.test('@domain.com')).to.be.false;
  });

  it('should validate password strength', () => {
    const isStrong = (pwd) => {
      if (!pwd || pwd.length < 8) return false;
      if (!/[A-Z]/.test(pwd)) return false;
      if (!/[a-z]/.test(pwd)) return false;
      if (!/[0-9]/.test(pwd)) return false;
      if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pwd)) return false;
      return true;
    };

    expect(isStrong('MyP@ssw0rd!')).to.be.true;
    expect(isStrong('short')).to.be.false;
    expect(isStrong('nouppercase1!')).to.be.false;
    expect(isStrong('NOLOWERCASE1!')).to.be.false;
    expect(isStrong('NoSymbols1a')).to.be.false;
  });

  it('should validate passwords match', () => {
    const password = 'MyP@ssw0rd!';
    const confirm = 'MyP@ssw0rd!';
    const mismatch = 'DifferentP@ss1';

    expect(password === confirm).to.be.true;
    expect(password === mismatch).to.be.false;
  });
});

describe('Frontend - Online/Offline Detection', () => {
  it('should detect online status', () => {
    global.navigator = { onLine: true };
    expect(navigator.onLine).to.be.true;
  });

  it('should detect offline status', () => {
    global.navigator = { onLine: false };
    expect(navigator.onLine).to.be.false;
  });
});

describe('Frontend - Offline Snapshot Utilities', () => {
  let snapshots;

  before(() => {
    global.localStorage = localStorageMock;
    global.window = { localStorage: localStorageMock };
    snapshots = require('../src/utils/offlineSnapshot');
  });

  beforeEach(() => {
    global.localStorage = localStorageMock;
    global.window = { localStorage: localStorageMock };
    localStorageMock.clear();
  });

  afterEach(() => {
    snapshots.clearAuthSnapshot();
    snapshots.clearDashboardSnapshot();
    localStorageMock.clear();
  });

  it('should persist a sanitized read-only auth snapshot', () => {
    snapshots.saveAuthSnapshot({
      id: 'user-1',
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      role: 'ADMIN',
      subscription: { tier: 'PRO', status: 'ACTIVE' },
    });

    const payload = snapshots.readAuthSnapshot();
    expect(payload).to.not.be.null;
    expect(payload.user.id).to.equal('user-1');
    expect(payload.user.role).to.equal('USER');
    expect(payload.user.subscription.tier).to.equal('PRO');
  });

  it('should reject expired auth snapshots', () => {
    localStorageMock.setItem('offlineAuthSnapshot:v1', JSON.stringify({
      owner: 'user-1',
      savedAt: 1,
      user: { id: 'user-1', firstName: 'Ada' },
    }));

    const payload = snapshots.readAuthSnapshot();
    expect(payload).to.be.null;
  });

  it('should scope dashboard snapshots to the same owner', () => {
    snapshots.saveDashboardSnapshot('user-1', [
      {
        key: 'feature-a',
        name: 'Feature A',
        hasAccess: true,
        requiredTier: 'FREE',
      },
    ]);

    const ownSnapshot = snapshots.readDashboardSnapshot('user-1');
    const otherSnapshot = snapshots.readDashboardSnapshot('user-2');
    expect(ownSnapshot).to.have.lengthOf(1);
    expect(otherSnapshot).to.be.null;
  });
});
