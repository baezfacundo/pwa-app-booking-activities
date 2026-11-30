/**
 * Generates a password in the format `Magic####`,
 * where `####` is a zero-padded random number from 0000 to 9999.
 */
export const generateMagicPassword = (): string => {
  const randomSuffix = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `Magic${randomSuffix}`;
};
