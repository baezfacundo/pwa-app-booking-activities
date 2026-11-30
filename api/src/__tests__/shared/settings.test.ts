import { randomBytes } from 'crypto';
import { settings, validateJwtSecretKey } from '../../shared/settings';

describe('JWT configuration safety', () => {
  it.each([
    '',
    '   ',
    'short-secret',
    '                           short-secret',
    'dev-secret-key-change-in-production',
    'change-this-in-production',
    '  dev-secret-key-change-in-production  ',
  ])('rejects unsafe secrets outside development (%j)', (secret) => {
    expect(() => validateJwtSecretKey(secret, false)).toThrow('JWT_SECRET_KEY');
  });

  it('accepts a randomly generated production secret', () => {
    expect(() => validateJwtSecretKey(randomBytes(32).toString('hex'), false)).not.toThrow();
  });

  it('allows the documented placeholder only in explicit development', () => {
    expect(() => validateJwtSecretKey('dev-secret-key-change-in-production', true)).not.toThrow();
  });

  it('rejects empty secrets even in development', () => {
    expect(() => validateJwtSecretKey('   ', true)).toThrow('JWT_SECRET_KEY');
  });

  it('defaults to production and cannot bypass authentication when ENVIRONMENT is absent', () => {
    const originalEnv = process.env;
    try {
      process.env = { ...originalEnv, AUTH_ENABLED: 'false' };
      delete process.env.ENVIRONMENT;
      jest.isolateModules(() => {
        const { settings: defaults } = require('../../shared/settings');
        expect(defaults.ENVIRONMENT).toBe('production');
        expect(defaults.shouldBypassAuth()).toBe(false);
      });
    } finally {
      process.env = originalEnv;
    }
  });

  it('applies JWT validation through the general settings validation', () => {
    const configured = {
      ...settings,
      COSMOS_DB_ENDPOINT: 'https://example.invalid',
      COSMOS_DB_KEY: 'test-only',
      ENVIRONMENT: 'production',
      JWT_SECRET_KEY: 'change-this-in-production',
    };
    expect(() => configured.validate()).toThrow('JWT_SECRET_KEY');
  });
});
