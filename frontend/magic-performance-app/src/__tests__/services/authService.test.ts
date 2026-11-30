import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AuthService, authService } from '../../services/authService';

// jsdom provides a functional localStorage implementation — no mocking needed.
const TOKEN_KEY = 'authToken';

describe('AuthService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  // ── getToken ────────────────────────────────────────────────────────────────

  describe('getToken', () => {
    it('returns null when nothing is stored', () => {
      expect(authService.getToken()).toBeNull();
    });

    it('returns the stored token after setToken is called', () => {
      localStorage.setItem(TOKEN_KEY, 'my-test-token');
      expect(authService.getToken()).toBe('my-test-token');
    });
  });

  // ── setToken ────────────────────────────────────────────────────────────────

  describe('setToken', () => {
    it('stores the token so getToken can retrieve it', () => {
      authService.setToken('abc-123');
      expect(authService.getToken()).toBe('abc-123');
    });

    it('overwrites a previously stored token', () => {
      authService.setToken('first-token');
      authService.setToken('second-token');
      expect(authService.getToken()).toBe('second-token');
    });
  });

  // ── removeToken ─────────────────────────────────────────────────────────────

  describe('removeToken', () => {
    it('clears the stored token', () => {
      authService.setToken('token-to-remove');
      authService.removeToken();
      expect(authService.getToken()).toBeNull();
    });

    it('does not throw if no token exists', () => {
      expect(() => authService.removeToken()).not.toThrow();
    });
  });

  // ── isAuthenticated ─────────────────────────────────────────────────────────

  describe('isAuthenticated', () => {
    it('returns false when no token is stored', () => {
      expect(authService.isAuthenticated()).toBe(false);
    });

    it('returns true when a non-empty token is stored', () => {
      authService.setToken('valid-token');
      expect(authService.isAuthenticated()).toBe(true);
    });

    it('returns false when stored token is empty string', () => {
      localStorage.setItem(TOKEN_KEY, '');
      expect(authService.isAuthenticated()).toBe(false);
    });

    it('returns false when stored token is whitespace only', () => {
      localStorage.setItem(TOKEN_KEY, '   ');
      expect(authService.isAuthenticated()).toBe(false);
    });
  });

  // ── logout ──────────────────────────────────────────────────────────────────

  describe('logout', () => {
    it('removes the token from localStorage', () => {
      authService.setToken('session-token');
      authService.logout();
      expect(authService.getToken()).toBeNull();
    });

    it('makes isAuthenticated return false after logout', () => {
      authService.setToken('session-token');
      authService.logout();
      expect(authService.isAuthenticated()).toBe(false);
    });

    it('does not throw when called with no active session', () => {
      expect(() => authService.logout()).not.toThrow();
    });

    it('notifies logout listeners when logout is called', () => {
      const listener = vi.fn();
      const unsubscribe = authService.subscribeToLogout(listener);

      authService.logout();

      expect(listener).toHaveBeenCalledTimes(1);
      unsubscribe();
    });

    it('stops notifying listeners after unsubscribe', () => {
      const listener = vi.fn();
      const unsubscribe = authService.subscribeToLogout(listener);

      unsubscribe();
      authService.logout();

      expect(listener).not.toHaveBeenCalled();
    });
  });

  // ── constructor / class export ───────────────────────────────────────────────

  describe('AuthService class export', () => {
    it('can be instantiated separately from the singleton', () => {
      const instance = new AuthService();
      expect(instance).toBeInstanceOf(AuthService);
    });

    it('each instance shares the same localStorage key', () => {
      const instance = new AuthService();
      instance.setToken('shared-key-token');
      // The singleton picks it up since they use the same key
      expect(authService.getToken()).toBe('shared-key-token');
    });
  });
});
