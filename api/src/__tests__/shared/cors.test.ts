/**
 * Tests for shared/cors.ts
 */

// We'll use module re-imports to test different environment states
describe('getCorsHeaders', () => {
  describe('in development mode', () => {
    beforeEach(() => {
      jest.resetModules();
      jest.doMock('../../shared/settings', () => ({
        settings: {
          CORS_ALLOWED_ORIGINS: ['https://myapp.com'],
          ENVIRONMENT: 'development',
          isDevelopment: () => true,
        },
      }));
    });

    afterEach(() => {
      jest.resetModules();
    });

    it('should always include Content-Type header', async () => {
      const { getCorsHeaders } = await import('../../shared/cors');
      const headers = getCorsHeaders('http://localhost:5173');
      expect(headers['Content-Type']).toBe('application/json; charset=utf-8');
    });

    it('should include Access-Control-Allow-Methods', async () => {
      const { getCorsHeaders } = await import('../../shared/cors');
      const headers = getCorsHeaders('http://localhost:5173');
      expect(headers['Access-Control-Allow-Methods']).toBeDefined();
      expect(headers['Access-Control-Allow-Methods']).toContain('GET');
      expect(headers['Access-Control-Allow-Methods']).toContain('POST');
    });

    it('should include Access-Control-Allow-Headers', async () => {
      const { getCorsHeaders } = await import('../../shared/cors');
      const headers = getCorsHeaders(null);
      expect(headers['Access-Control-Allow-Headers']).toBeDefined();
      expect(headers['Access-Control-Allow-Headers']).toContain('Content-Type');
      expect(headers['Access-Control-Allow-Headers']).toContain('Authorization');
    });

    it('should include Access-Control-Allow-Credentials: true', async () => {
      const { getCorsHeaders } = await import('../../shared/cors');
      const headers = getCorsHeaders(null);
      expect(headers['Access-Control-Allow-Credentials']).toBe('true');
    });

    it('should include Access-Control-Max-Age header', async () => {
      const { getCorsHeaders } = await import('../../shared/cors');
      const headers = getCorsHeaders(null);
      expect(headers['Access-Control-Max-Age']).toBeDefined();
    });

    it('should reflect the request origin in development', async () => {
      const { getCorsHeaders } = await import('../../shared/cors');
      const headers = getCorsHeaders('http://localhost:3000');
      expect(headers['Access-Control-Allow-Origin']).toBe('http://localhost:3000');
    });

    it('should use default localhost origin when origin is null in development', async () => {
      const { getCorsHeaders } = await import('../../shared/cors');
      const headers = getCorsHeaders(null);
      expect(headers['Access-Control-Allow-Origin']).toBe('http://localhost:5173');
    });

    it('should use default origin when origin is undefined in development', async () => {
      const { getCorsHeaders } = await import('../../shared/cors');
      const headers = getCorsHeaders(undefined);
      expect(headers['Access-Control-Allow-Origin']).toBe('http://localhost:5173');
    });
  });

  describe('in production mode', () => {
    beforeEach(() => {
      jest.resetModules();
      jest.doMock('../../shared/settings', () => ({
        settings: {
          CORS_ALLOWED_ORIGINS: ['https://myapp.com', 'https://www.myapp.com'],
          ENVIRONMENT: 'production',
          isDevelopment: () => false,
        },
      }));
    });

    afterEach(() => {
      jest.resetModules();
    });

    it('should allow listed origin in production', async () => {
      const { getCorsHeaders } = await import('../../shared/cors');
      const headers = getCorsHeaders('https://myapp.com');
      expect(headers['Access-Control-Allow-Origin']).toBe('https://myapp.com');
    });

    it('should allow second listed origin in production', async () => {
      const { getCorsHeaders } = await import('../../shared/cors');
      const headers = getCorsHeaders('https://www.myapp.com');
      expect(headers['Access-Control-Allow-Origin']).toBe('https://www.myapp.com');
    });

    it('should not set Access-Control-Allow-Origin for unlisted origin in production', async () => {
      const { getCorsHeaders } = await import('../../shared/cors');
      const headers = getCorsHeaders('https://evil.com');
      expect(headers['Access-Control-Allow-Origin']).toBeUndefined();
    });

    it('should not set Access-Control-Allow-Origin when origin is null in production', async () => {
      const { getCorsHeaders } = await import('../../shared/cors');
      const headers = getCorsHeaders(null);
      expect(headers['Access-Control-Allow-Origin']).toBeUndefined();
    });

    it('should still include other CORS headers in production', async () => {
      const { getCorsHeaders } = await import('../../shared/cors');
      const headers = getCorsHeaders('https://evil.com');
      expect(headers['Content-Type']).toBeDefined();
      expect(headers['Access-Control-Allow-Methods']).toBeDefined();
      expect(headers['Access-Control-Allow-Credentials']).toBe('true');
    });
  });
});
