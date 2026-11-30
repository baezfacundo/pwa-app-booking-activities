import { describe, it, expect } from 'vitest';
import { validateEmail, isValidEmail } from '../emailValidation';

describe('validateEmail', () => {
  it('returns undefined for a valid email', () => {
    expect(validateEmail('user@example.com')).toBeUndefined();
  });

  it('returns error message when email is empty', () => {
    expect(validateEmail('')).toBe('El email es requerido');
  });

  it('returns error message for an invalid email format', () => {
    expect(validateEmail('not-an-email')).toBe('Por favor ingresa un email válido');
  });

  it('accepts email with subdomain', () => {
    expect(validateEmail('user@mail.example.com')).toBeUndefined();
  });

  it('accepts email with plus tag', () => {
    expect(validateEmail('user+tag@example.com')).toBeUndefined();
  });

  it('returns invalid format error when missing domain', () => {
    expect(validateEmail('user@')).toBe('Por favor ingresa un email válido');
  });

  it('returns invalid format error when missing @', () => {
    expect(validateEmail('userexample.com')).toBe('Por favor ingresa un email válido');
  });

  it('returns error when email contains spaces', () => {
    expect(validateEmail('user name@example.com')).toBe('Por favor ingresa un email válido');
  });
});

describe('isValidEmail', () => {
  it('returns true for a valid email', () => {
    expect(isValidEmail('user@example.com')).toBe(true);
  });

  it('returns false for an empty string', () => {
    expect(isValidEmail('')).toBe(false);
  });

  it('returns false for an email without @', () => {
    expect(isValidEmail('userexample.com')).toBe(false);
  });

  it('returns false for an email without domain', () => {
    expect(isValidEmail('user@')).toBe(false);
  });

  it('returns false for an email with spaces', () => {
    expect(isValidEmail('user name@example.com')).toBe(false);
  });

  it('returns true for email with subdomain', () => {
    expect(isValidEmail('user@sub.domain.org')).toBe(true);
  });
});
