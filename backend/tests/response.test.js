const { expect } = require('chai');

const {
  success,
  created,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  serverError,
} = require('../src/utils/response');

describe('Response Utility', () => {
  describe('success()', () => {
    it('should return a 200 response with data', () => {
      const result = success({ name: 'Test' });
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(200);
      expect(body.success).to.be.true;
      expect(body.data.name).to.equal('Test');
    });

    it('should include meta data when provided', () => {
      const result = success([1, 2], { pagination: { page: 1, total: 10 } });
      const body = JSON.parse(result.body);

      expect(body.pagination.page).to.equal(1);
      expect(body.pagination.total).to.equal(10);
    });

    it('should include security headers', () => {
      const result = success({});

      expect(result.headers['X-Content-Type-Options']).to.equal('nosniff');
      expect(result.headers['X-Frame-Options']).to.equal('DENY');
      expect(result.headers['Content-Type']).to.equal('application/json');
      expect(result.headers['Access-Control-Allow-Headers']).to.include('x-sync-device-id');
      expect(result.headers['Access-Control-Allow-Headers']).to.include('x-request-id');
      expect(result.headers['Access-Control-Max-Age']).to.equal('86400');
      expect(result.headers['Access-Control-Expose-Headers']).to.include('X-RateLimit-Limit');
    });

    it('should set CORS origin to the allowed request origin when provided', () => {
      process.env.CORS_ORIGINS = 'https://app.example.com,https://admin.example.com';
      const result = success({}, {}, {
        event: {
          headers: {
            origin: 'https://admin.example.com',
          },
        },
      });

      expect(result.headers['Access-Control-Allow-Origin']).to.equal('https://admin.example.com');
      delete process.env.CORS_ORIGINS;
    });
  });

  describe('created()', () => {
    it('should return a 201 response', () => {
      const result = created({ id: '123' });
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(201);
      expect(body.success).to.be.true;
      expect(body.data.id).to.equal('123');
    });
  });

  describe('badRequest()', () => {
    it('should return a 400 response with error message', () => {
      const result = badRequest('Invalid input');
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(400);
      expect(body.success).to.be.false;
      expect(body.error.message).to.equal('Invalid input');
    });

    it('should include validation errors when provided', () => {
      const errors = [{ field: 'email', message: 'Email is required' }];
      const result = badRequest('Validation failed', errors);
      const body = JSON.parse(result.body);

      expect(body.error.errors).to.have.lengthOf(1);
      expect(body.error.errors[0].field).to.equal('email');
    });
  });

  describe('unauthorized()', () => {
    it('should return a 401 response', () => {
      const result = unauthorized();
      expect(result.statusCode).to.equal(401);
    });
  });

  describe('forbidden()', () => {
    it('should return a 403 response', () => {
      const result = forbidden('Access denied');
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(403);
      expect(body.error.message).to.equal('Access denied');
    });
  });

  describe('notFound()', () => {
    it('should return a 404 response', () => {
      const result = notFound('Resource not found');
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(404);
      expect(body.error.message).to.equal('Resource not found');
    });
  });

  describe('serverError()', () => {
    it('should return a 500 response', () => {
      const result = serverError();
      const body = JSON.parse(result.body);

      expect(result.statusCode).to.equal(500);
      expect(body.error.message).to.equal('Internal Server Error');
    });
  });
});
