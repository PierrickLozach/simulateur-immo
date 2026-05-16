const { expect } = require('chai');

const {
  isValidEmail,
  isValidPassword,
  sanitizeString,
  isValidUuid,
  isValidSlug,
  validatePagination,
  validateRequired,
  isValidLocale,
} = require('../src/utils/validators');

describe('Validators Utility', () => {
  describe('isValidEmail()', () => {
    it('should accept valid email addresses', () => {
      expect(isValidEmail('user@example.com')).to.be.true;
      expect(isValidEmail('user+tag@domain.co.uk')).to.be.true;
    });

    it('should reject invalid email addresses', () => {
      expect(isValidEmail('')).to.be.false;
      expect(isValidEmail('not-an-email')).to.be.false;
      expect(isValidEmail('@domain.com')).to.be.false;
      expect(isValidEmail(null)).to.be.false;
      expect(isValidEmail(undefined)).to.be.false;
      expect(isValidEmail(123)).to.be.false;
    });
  });

  describe('isValidPassword()', () => {
    it('should accept strong passwords', () => {
      expect(isValidPassword('MyP@ssw0rd!')).to.be.true;
      expect(isValidPassword('Str0ng!Pass')).to.be.true;
    });

    it('should reject weak passwords', () => {
      expect(isValidPassword('short')).to.be.false;
      expect(isValidPassword('nouppercase1!')).to.be.false;
      expect(isValidPassword('NOLOWERCASE1!')).to.be.false;
      expect(isValidPassword('NoNumbers!')).to.be.false;
      expect(isValidPassword('NoSymbols1')).to.be.false;
      expect(isValidPassword('')).to.be.false;
      expect(isValidPassword(null)).to.be.false;
    });
  });

  describe('sanitizeString()', () => {
    it('should escape HTML entities', () => {
      const result = sanitizeString('<script>alert("xss")</script>');
      expect(result).to.not.include('<script>');
      expect(result).to.include('&lt;');
    });

    it('should trim whitespace', () => {
      expect(sanitizeString('  hello  ')).to.equal('hello');
    });

    it('should handle non-string inputs', () => {
      expect(sanitizeString(null)).to.equal('');
      expect(sanitizeString(undefined)).to.equal('');
      expect(sanitizeString(123)).to.equal('');
    });
  });

  describe('isValidUuid()', () => {
    it('should accept valid UUIDs', () => {
      expect(isValidUuid('550e8400-e29b-41d4-a716-446655440000')).to.be.true;
    });

    it('should reject invalid UUIDs', () => {
      expect(isValidUuid('not-a-uuid')).to.be.false;
      expect(isValidUuid('')).to.be.false;
      expect(isValidUuid(null)).to.be.false;
    });
  });

  describe('isValidSlug()', () => {
    it('should accept valid slugs', () => {
      expect(isValidSlug('hello-world')).to.be.true;
      expect(isValidSlug('my-post-123')).to.be.true;
      expect(isValidSlug('simple')).to.be.true;
    });

    it('should reject invalid slugs', () => {
      expect(isValidSlug('Hello World')).to.be.false;
      expect(isValidSlug('has spaces')).to.be.false;
      expect(isValidSlug('')).to.be.false;
      expect(isValidSlug('UPPERCASE')).to.be.false;
    });
  });

  describe('validatePagination()', () => {
    it('should return default values for missing params', () => {
      const result = validatePagination(undefined, undefined);
      expect(result.page).to.equal(1);
      expect(result.limit).to.equal(20);
      expect(result.skip).to.equal(0);
    });

    it('should calculate skip correctly', () => {
      const result = validatePagination(3, 10);
      expect(result.page).to.equal(3);
      expect(result.limit).to.equal(10);
      expect(result.skip).to.equal(20);
    });

    it('should enforce minimum and maximum limits', () => {
      const result1 = validatePagination(1, 0);
      expect(result1.limit).to.equal(1);

      const result2 = validatePagination(1, 500);
      expect(result2.limit).to.equal(100);
    });

    it('should enforce minimum page number', () => {
      const result = validatePagination(-1, 10);
      expect(result.page).to.equal(1);
    });
  });

  describe('validateRequired()', () => {
    it('should return empty array when all fields present', () => {
      const errors = validateRequired({ email: 'test@test.com', name: 'Test' }, ['email', 'name']);
      expect(errors).to.have.lengthOf(0);
    });

    it('should return errors for missing fields', () => {
      const errors = validateRequired({ email: 'test@test.com' }, ['email', 'name', 'password']);
      expect(errors).to.have.lengthOf(2);
      expect(errors[0].field).to.equal('name');
      expect(errors[1].field).to.equal('password');
    });

    it('should treat empty strings as missing', () => {
      const errors = validateRequired({ email: '' }, ['email']);
      expect(errors).to.have.lengthOf(1);
    });
  });

  describe('isValidLocale()', () => {
    it('should accept supported locales', () => {
      expect(isValidLocale('en')).to.be.true;
      expect(isValidLocale('fr')).to.be.true;
    });

    it('should reject unsupported locales', () => {
      expect(isValidLocale('de')).to.be.false;
      expect(isValidLocale('zh')).to.be.false;
    });
  });
});
