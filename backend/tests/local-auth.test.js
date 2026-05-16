const { expect } = require('chai');
const { generateLocalTokens, verifyLocalToken } = require('../src/utils/localAuth');

describe('Local Auth Utilities', () => {
  it('should mint unique refresh tokens for back-to-back sessions', () => {
    const user = {
      cognitoId: 'local-test-user',
      email: 'local@example.com',
      role: 'ADMIN',
    };

    const first = generateLocalTokens(user);
    const second = generateLocalTokens(user);

    expect(first.refreshToken).to.be.a('string');
    expect(second.refreshToken).to.be.a('string');
    expect(first.refreshToken).to.not.equal(second.refreshToken);
  });

  it('should verify token use correctly', () => {
    const user = {
      cognitoId: 'local-test-user',
      email: 'local@example.com',
      role: 'USER',
    };

    const tokens = generateLocalTokens(user);

    expect(verifyLocalToken(tokens.refreshToken, 'refresh')).to.be.an('object');
    expect(verifyLocalToken(tokens.refreshToken, 'access')).to.equal(null);
  });
});
