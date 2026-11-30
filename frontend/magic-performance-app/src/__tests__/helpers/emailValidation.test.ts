import { describe, it, expect } from 'vitest';
import { validateEmail, isValidEmail } from '../../helpers/emailValidation';

// ── validateEmail ─────────────────────────────────────────────────────────────

describe('validateEmail', () => {
  describe('empty / falsy input', () => {
    it('returns required error for empty string', () => {
      expect(validateEmail('')).toBe('El email es requerido');
    });
  });

  describe('invalid format', () => {
    it('returns invalid error when there is no @ symbol', () => {
      expect(validateEmail('notanemail')).toBe('Por favor ingresa un email válido');
    });

    it('returns invalid error when there is no domain', () => {
      expect(validateEmail('user@')).toBe('Por favor ingresa un email válido');
    });

    it('returns invalid error when there is no TLD (no dot in domain)', () => {
      expect(validateEmail('user@domain')).toBe('Por favor ingresa un email válido');
    });

    it('returns invalid error for email with leading space', () => {
      expect(validateEmail(' user@domain.com')).toBe('Por favor ingresa un email válido');
    });

    it('returns invalid error for email with trailing space', () => {
      expect(validateEmail('user@domain.com ')).toBe('Por favor ingresa un email válido');
    });

    it('returns invalid error for email with space inside local part', () => {
      expect(validateEmail('us er@domain.com')).toBe('Por favor ingresa un email válido');
    });

    it('returns invalid error for email with space in domain', () => {
      expect(validateEmail('user@do main.com')).toBe('Por favor ingresa un email válido');
    });

    it('returns invalid error for double-@ email', () => {
      expect(validateEmail('user@@domain.com')).toBe('Por favor ingresa un email válido');
    });

    it('returns invalid error for only @', () => {
      expect(validateEmail('@')).toBe('Por favor ingresa un email válido');
    });

    it('returns invalid error for email starting with @', () => {
      expect(validateEmail('@domain.com')).toBe('Por favor ingresa un email válido');
    });
  });

  describe('valid email', () => {
    it('returns undefined for a standard valid email', () => {
      expect(validateEmail('user@example.com')).toBeUndefined();
    });

    it('returns undefined for email with subdomain', () => {
      expect(validateEmail('user@mail.example.com')).toBeUndefined();
    });

    it('returns undefined for email with plus sign in local part', () => {
      expect(validateEmail('user+tag@example.com')).toBeUndefined();
    });

    it('returns undefined for email with dots in local part', () => {
      expect(validateEmail('first.last@example.com')).toBeUndefined();
    });

    it('returns undefined for email with numbers', () => {
      expect(validateEmail('user123@example123.com')).toBeUndefined();
    });

    it('returns undefined for email with short TLD', () => {
      expect(validateEmail('user@example.io')).toBeUndefined();
    });

    it('returns undefined for email with long TLD', () => {
      expect(validateEmail('user@example.travel')).toBeUndefined();
    });
  });
});

// ── isValidEmail ──────────────────────────────────────────────────────────────

describe('isValidEmail', () => {
  describe('empty / falsy input', () => {
    it('returns false for empty string', () => {
      expect(isValidEmail('')).toBe(false);
    });
  });

  describe('invalid format', () => {
    it('returns false for plain word without @', () => {
      expect(isValidEmail('notanemail')).toBe(false);
    });

    it('returns false when missing domain after @', () => {
      expect(isValidEmail('user@')).toBe(false);
    });

    it('returns false when domain has no dot', () => {
      expect(isValidEmail('user@domain')).toBe(false);
    });

    it('returns false for email with space in local part', () => {
      expect(isValidEmail('us er@domain.com')).toBe(false);
    });

    it('returns false for email with space in domain', () => {
      expect(isValidEmail('user@do main.com')).toBe(false);
    });

    it('returns false for double @', () => {
      expect(isValidEmail('a@@b.com')).toBe(false);
    });

    it('returns false for only @', () => {
      expect(isValidEmail('@')).toBe(false);
    });
  });

  describe('valid email', () => {
    it('returns true for standard email', () => {
      expect(isValidEmail('user@example.com')).toBe(true);
    });

    it('returns true for email with subdomain', () => {
      expect(isValidEmail('user@sub.example.com')).toBe(true);
    });

    it('returns true for email with plus tag', () => {
      expect(isValidEmail('user+tag@example.com')).toBe(true);
    });

    it('returns true for email with dots', () => {
      expect(isValidEmail('first.last@example.com')).toBe(true);
    });

    it('returns true for numeric local part', () => {
      expect(isValidEmail('123@example.com')).toBe(true);
    });
  });
});
