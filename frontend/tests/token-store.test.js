const { expect } = require('chai');

function loadTokenStore() {
  const modulePath = require.resolve('../src/utils/tokenStore');
  delete require.cache[modulePath];
  return require(modulePath);
}

describe('Frontend - Token Store Persistence', () => {
  afterEach(() => {
    const modulePath = require.resolve('../src/utils/tokenStore');
    delete require.cache[modulePath];
  });

  it('stores tokens in memory for the current runtime', () => {
    const tokenStore = loadTokenStore();

    tokenStore.setAuthTokens({
      accessToken: 'access-123',
      idToken: 'id-456',
    });

    expect(tokenStore.getAccessToken()).to.equal('access-123');
    expect(tokenStore.getIdToken()).to.equal('id-456');
  });

  it('does not persist tokens across module reloads', () => {
    let tokenStore = loadTokenStore();

    tokenStore.setAuthTokens({
      accessToken: 'access-123',
      idToken: 'id-456',
    });

    tokenStore = loadTokenStore();
    expect(tokenStore.getAccessToken()).to.equal(null);
    expect(tokenStore.getIdToken()).to.equal(null);
  });

  it('clears in-memory tokens', () => {
    const tokenStore = loadTokenStore();

    tokenStore.setAuthTokens({
      accessToken: 'to-clear',
      idToken: 'to-clear',
    });

    tokenStore.clearAuthTokens();

    expect(tokenStore.getAccessToken()).to.be.null;
    expect(tokenStore.getIdToken()).to.be.null;
    expect(tokenStore.hasAccessToken()).to.be.false;
  });
});
