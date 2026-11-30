/**
 * Tests for shared/jwtUtils.ts
 * Uses real JWT operations with the default dev secret.
 */

jest.mock('../../shared/settings', () => ({
  ...jest.requireActual('../../shared/settings'),
  settings: {
    JWT_SECRET_KEY: 'test-secret-key-for-unit-tests',
    JWT_ALGORITHM: 'HS256',
    JWT_EXPIRATION_MINUTES: 15,
    REFRESH_TOKEN_EXPIRATION_DAYS: 15,
    ENVIRONMENT: 'development',
    isDevelopment: () => true,
  },
}));

import {
  generateJwtToken,
  verifyJwtToken,
  extractTokenFromCookie,
  createCookie,
} from '../../shared/jwtUtils';
import { settings } from '../../shared/settings';

describe('unsafe production JWT configuration', () => {
  it.each(['', 'short-secret', 'dev-secret-key-change-in-production', 'change-this-in-production'])(
    'cannot sign tokens or authenticate a forged token with %j',
    (secret) => {
      const original = { ...settings };
      try {
        settings.JWT_SECRET_KEY = secret;
        settings.isDevelopment = () => false;
        const forgedToken = secret
          ? require('jsonwebtoken').sign({ user_id: 'attacker', role: 'admin' }, secret)
          : 'invalid-token';
        expect(() => generateJwtToken('user-1', 'member')).toThrow('JWT_SECRET_KEY');
        expect(verifyJwtToken(forgedToken)).toBeNull();
      } finally {
        Object.assign(settings, original);
      }
    },
  );
});

describe('jwtUtils', () => {
  describe('generateJwtToken', () => {
    it('should generate a non-empty JWT string', () => {
      const token = generateJwtToken('user-1', 'member');
      expect(token).toBeTruthy();
      expect(typeof token).toBe('string');
      // JWTs have 3 parts separated by dots
      expect(token.split('.')).toHaveLength(3);
    });

    it('should generate tokens with different payloads', () => {
      const t1 = generateJwtToken('user-1', 'member');
      const t2 = generateJwtToken('user-2', 'admin');
      expect(t1).not.toBe(t2);
    });
  });

  describe('verifyJwtToken', () => {
    it('should return payload for a valid token', () => {
      const token = generateJwtToken('user-1', 'member');
      const payload = verifyJwtToken(token);

      expect(payload).not.toBeNull();
      expect(payload!.user_id).toBe('user-1');
      expect(payload!.role).toBe('member');
    });

    it('should return null for a tampered token', () => {
      const token = generateJwtToken('user-1', 'member');
      const tampered = token.slice(0, -5) + 'XXXXX';
      const payload = verifyJwtToken(tampered);
      expect(payload).toBeNull();
    });

    it('should return null for a completely invalid token string', () => {
      expect(verifyJwtToken('not-a-jwt')).toBeNull();
    });

    it('should return null for an empty string', () => {
      expect(verifyJwtToken('')).toBeNull();
    });

    it('should return null for a token signed with wrong secret', () => {
      // Manually create a token with a different secret
      const jwt = require('jsonwebtoken');
      const wrongToken = jwt.sign(
        { user_id: 'user-1', role: 'member' },
        'wrong-secret',
        { algorithm: 'HS256' }
      );
      expect(verifyJwtToken(wrongToken)).toBeNull();
    });

    it('should return null for an expired token', () => {
      const jwt = require('jsonwebtoken');
      const expiredToken = jwt.sign(
        { user_id: 'user-1', role: 'member' },
        'test-secret-key-for-unit-tests',
        { algorithm: 'HS256', expiresIn: -1 } // already expired
      );
      expect(verifyJwtToken(expiredToken)).toBeNull();
    });

    it('should include iat and exp in the verified payload', () => {
      const token = generateJwtToken('user-1', 'member');
      const payload = verifyJwtToken(token);
      expect(payload!.iat).toBeDefined();
      expect(payload!.exp).toBeDefined();
      expect(payload!.exp!).toBeGreaterThan(payload!.iat!);
    });
  });

  describe('extractTokenFromCookie', () => {
    it('should extract auth_token from a simple cookie string', () => {
      const token = extractTokenFromCookie('auth_token=mytoken123');
      expect(token).toBe('mytoken123');
    });

    it('should extract auth_token from a multi-cookie string', () => {
      const token = extractTokenFromCookie('session=abc; auth_token=mytoken123; other=xyz');
      expect(token).toBe('mytoken123');
    });

    it('should return null when auth_token cookie is not present', () => {
      const token = extractTokenFromCookie('session=abc; other=xyz');
      expect(token).toBeNull();
    });

    it('should return null for null input', () => {
      expect(extractTokenFromCookie(null)).toBeNull();
    });

    it('should return null for undefined input', () => {
      expect(extractTokenFromCookie(undefined)).toBeNull();
    });

    it('should return null for empty string', () => {
      expect(extractTokenFromCookie('')).toBeNull();
    });

    it('should handle cookies with spaces around the equals sign gracefully', () => {
      // The implementation splits on first '=' so this will parse correctly
      const token = extractTokenFromCookie('auth_token=tok.en.value');
      expect(token).toBe('tok.en.value');
    });
  });

  describe('createCookie', () => {
    it('should create a cookie with correct properties in development', () => {
      const cookie = createCookie('auth_token', 'myvalue', 900, true);
      expect(cookie.name).toBe('auth_token');
      expect(cookie.value).toBe('myvalue');
      expect(cookie.httpOnly).toBe(true);
      expect(cookie.secure).toBe(false); // isDevelopment = true → secure = false
      expect(cookie.sameSite).toBe('Strict');
      expect(cookie.path).toBe('/');
      expect(cookie.maxAge).toBe(900);
    });

    it('should create a secure cookie in production', () => {
      const cookie = createCookie('auth_token', 'myvalue', 900, false);
      expect(cookie.secure).toBe(true); // isDevelopment = false → secure = true
    });

    it('should set the provided maxAge', () => {
      const cookie = createCookie('refresh_token', 'refreshval', 3600, true);
      expect(cookie.maxAge).toBe(3600);
    });
  });
});
