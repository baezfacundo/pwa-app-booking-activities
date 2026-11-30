export function validateEmail(email: string): boolean {
  if (!email) return false;
  const pattern = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;
  return pattern.test(email.trim().toLowerCase());
}

export function sanitizeString(value: unknown, maxLength = 100): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}
