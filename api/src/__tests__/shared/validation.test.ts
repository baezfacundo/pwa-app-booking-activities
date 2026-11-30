/**
 * Tests for shared/validation.ts
 */

import { validateEmail, sanitizeString } from '../../shared/validation';

describe('validateEmail', () => {
  // ── Valid emails ─────────────────────────────────────────────────────────
  it('should return true for a standard valid email', () => {
    expect(validateEmail('user@example.com')).toBe(true);
  });

  it('should return true for email with subdomain', () => {
    expect(validateEmail('user@mail.example.com')).toBe(true);
  });

  it('should return true for email with plus sign', () => {
    expect(validateEmail('user+tag@example.com')).toBe(true);
  });

  it('should return true for email with dots in local part', () => {
    expect(validateEmail('first.last@example.com')).toBe(true);
  });

  it('should return true for email with numbers', () => {
    expect(validateEmail('user123@domain456.org')).toBe(true);
  });

  it('should return true for email with hyphens in domain', () => {
    expect(validateEmail('user@my-domain.com')).toBe(true);
  });

  it('should return true for email with uppercase letters (case-insensitive)', () => {
    expect(validateEmail('User@Example.COM')).toBe(true);
  });

  // ── Invalid emails ───────────────────────────────────────────────────────
  it('should return false for empty string', () => {
    expect(validateEmail('')).toBe(false);
  });

  it('should return false for email without @ symbol', () => {
    expect(validateEmail('userexample.com')).toBe(false);
  });

  it('should return false for email without domain', () => {
    expect(validateEmail('user@')).toBe(false);
  });

  it('should return false for email without TLD', () => {
    expect(validateEmail('user@domain')).toBe(false);
  });

  it('should return false for email with single-char TLD', () => {
    expect(validateEmail('user@domain.c')).toBe(false);
  });

  it('should return false for email with spaces', () => {
    expect(validateEmail('user @example.com')).toBe(false);
  });

  it('should return false for plain string', () => {
    expect(validateEmail('not-an-email')).toBe(false);
  });
});

describe('sanitizeString', () => {
  // ── Normal string handling ───────────────────────────────────────────────
  it('should return the string as-is when within length limit', () => {
    expect(sanitizeString('hello')).toBe('hello');
  });

  it('should trim leading whitespace', () => {
    expect(sanitizeString('   hello')).toBe('hello');
  });

  it('should trim trailing whitespace', () => {
    expect(sanitizeString('hello   ')).toBe('hello');
  });

  it('should trim both leading and trailing whitespace', () => {
    expect(sanitizeString('  hello world  ')).toBe('hello world');
  });

  it('should truncate string to the default maxLength of 100', () => {
    const longString = 'a'.repeat(150);
    const result = sanitizeString(longString);
    expect(result).toHaveLength(100);
  });

  it('should truncate to custom maxLength', () => {
    const result = sanitizeString('hello world', 5);
    expect(result).toBe('hello');
  });

  it('should return full string when exactly at maxLength', () => {
    const s = 'a'.repeat(100);
    expect(sanitizeString(s)).toBe(s);
  });

  // ── Non-string inputs ────────────────────────────────────────────────────
  it('should return empty string for null input', () => {
    expect(sanitizeString(null)).toBe('');
  });

  it('should return empty string for undefined input', () => {
    expect(sanitizeString(undefined)).toBe('');
  });

  it('should return empty string for number input', () => {
    expect(sanitizeString(42)).toBe('');
  });

  it('should return empty string for boolean input', () => {
    expect(sanitizeString(true)).toBe('');
  });

  it('should return empty string for object input', () => {
    expect(sanitizeString({ key: 'value' })).toBe('');
  });

  it('should return empty string for array input', () => {
    expect(sanitizeString(['a', 'b'])).toBe('');
  });

  it('should handle empty string correctly', () => {
    expect(sanitizeString('')).toBe('');
  });

  it('should handle string with only whitespace', () => {
    expect(sanitizeString('   ')).toBe('');
  });
});
