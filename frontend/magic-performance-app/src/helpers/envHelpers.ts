// Helper function to get environment variables with validation
export const getEnvVar = (key: string, defaultValue?: string): string => {
  const value = import.meta.env[key] || defaultValue;
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
};

// Helper function to get boolean from environment
export const getEnvBoolean = (
  key: string,
  defaultValue: boolean = false
): boolean => {
  const value = import.meta.env[key];
  if (value === undefined) return defaultValue;
  return value === "true";
};

// Helper function to get number from environment
export const getEnvNumber = (key: string, defaultValue: number): number => {
  const value = import.meta.env[key];
  if (value === undefined) return defaultValue;
  const num = parseInt(value);
  return isNaN(num) ? defaultValue : num;
};
