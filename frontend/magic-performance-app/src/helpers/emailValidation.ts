/**
 * Validates an email address and returns error message
 * @param email - The email string to validate
 * @returns Error message in Spanish if invalid, undefined if valid
 */
export const validateEmail = (email: string): string | undefined => {
  if (!email) {
    return 'El email es requerido';
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return 'Por favor ingresa un email válido';
  }
  return undefined;
};

/**
 * Validates an email address and returns boolean
 * @param email - The email string to validate
 * @returns true if valid, false if invalid
 */
export const isValidEmail = (email: string): boolean => {
  if (!email) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};