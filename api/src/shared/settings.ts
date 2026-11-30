export function validateJwtSecretKey(secret: string, isDevelopment: boolean): void {
  const placeholders = [
    'dev-secret-key-change-in-production',
    'change-this-in-production',
  ];

  if (!secret.trim() || (!isDevelopment && (
    secret.trim().length < 32 || placeholders.includes(secret.trim())
  ))) {
    throw new Error('JWT_SECRET_KEY must be a randomly generated secret of at least 32 characters outside development');
  }
}

function parseBooleanEnv(value: string | undefined, defaultValue: boolean): boolean {
  if (value === undefined) {
    return defaultValue;
  }

  const normalizedValue = value.trim().toLowerCase();

  if (['true', '1', 'yes', 'on'].includes(normalizedValue)) {
    return true;
  }

  if (['false', '0', 'no', 'off'].includes(normalizedValue)) {
    return false;
  }

  return defaultValue;
}

export const settings = {
  // Cosmos DB
  COSMOS_DB_ENDPOINT: process.env.COSMOS_DB_ENDPOINT ?? '',
  COSMOS_DB_KEY: process.env.COSMOS_DB_KEY ?? '',
  COSMOS_DB_DATABASE: process.env.COSMOS_DB_DATABASE ?? 'mp',
  COSMOS_DB_USERS_CONTAINER: process.env.COSMOS_DB_USERS_CONTAINER ?? 'users',
  COSMOS_DB_USER_EMAIL_LOOKUP_CONTAINER: process.env.COSMOS_DB_USER_EMAIL_LOOKUP_CONTAINER ?? 'userEmailLookup',
  COSMOS_DB_WEEKLY_ROSTER_CONTAINER: process.env.COSMOS_DB_WEEKLY_ROSTER_CONTAINER ?? 'weeklyRoster',
  COSMOS_DB_USER_MOVEMENTS_CONTAINER: process.env.COSMOS_DB_USER_MOVEMENTS_CONTAINER ?? 'userMovements',
  COSMOS_DB_REFRESH_TOKENS_CONTAINER: process.env.COSMOS_DB_REFRESH_TOKENS_CONTAINER ?? 'refresh-tokens',
  COSMOS_DB_EXCEPTIONS_CONTAINER: process.env.COSMOS_DB_EXCEPTIONS_CONTAINER ?? 'exceptions',
  COSMOS_DB_SETTINGS_CONTAINER: process.env.COSMOS_DB_SETTINGS_CONTAINER ?? 'settings',
  COSMOS_DB_NOTIFICATIONS_CONTAINER: process.env.COSMOS_DB_NOTIFICATIONS_CONTAINER ?? 'notifications',
  COSMOS_DB_PUSH_SUBSCRIPTIONS_CONTAINER: process.env.COSMOS_DB_PUSH_SUBSCRIPTIONS_CONTAINER ?? 'pushSubscriptions',

  // VAPID (Web Push)
  VAPID_PUBLIC_KEY: process.env.VAPID_PUBLIC_KEY ?? '',
  VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY ?? '',
  VAPID_SUBJECT: process.env.VAPID_SUBJECT ?? 'mailto:admin@example.com',

  // CORS
  CORS_ALLOWED_ORIGINS: (process.env.CORS_ALLOWED_ORIGINS ?? 'http://localhost:5173').split(',').map(o => o.trim()),

  // App
  ENVIRONMENT: process.env.ENVIRONMENT ?? 'production',
  API_VERSION: process.env.API_VERSION ?? '1.0.0',
  AUTH_ENABLED: parseBooleanEnv(process.env.AUTH_ENABLED, true),

  // Azure Storage
  AZURE_STORAGE_ACCOUNT_NAME: process.env.AZURE_STORAGE_ACCOUNT_NAME ?? 'fbpwamrt',
  AZURE_STORAGE_ACCOUNT_KEY: process.env.AZURE_STORAGE_ACCOUNT_KEY ?? '',
  AZURE_STORAGE_AVATARS_CONTAINER: process.env.AZURE_STORAGE_AVATARS_CONTAINER ?? 'avatars',
  AVATAR_UPLOAD_SAS_EXPIRATION_MINUTES: parseInt(process.env.AVATAR_UPLOAD_SAS_EXPIRATION_MINUTES ?? '10', 10),

  // JWT
  JWT_SECRET_KEY: process.env.JWT_SECRET_KEY ?? 'dev-secret-key-change-in-production',
  JWT_ALGORITHM: process.env.JWT_ALGORITHM ?? 'HS256',
  JWT_EXPIRATION_MINUTES: parseInt(process.env.JWT_EXPIRATION_MINUTES ?? '15', 10),

  // Refresh Token
  REFRESH_TOKEN_EXPIRATION_DAYS: parseInt(process.env.REFRESH_TOKEN_EXPIRATION_DAYS ?? '15', 10),

  isDevelopment(): boolean {
    return this.ENVIRONMENT.toLowerCase() === 'development';
  },

  shouldBypassAuth(): boolean {
    return this.isDevelopment() && !this.AUTH_ENABLED;
  },

  isAvatarUploadConfigured(): boolean {
    return Boolean(
      this.AZURE_STORAGE_ACCOUNT_NAME
      && this.AZURE_STORAGE_ACCOUNT_KEY
      && this.AZURE_STORAGE_AVATARS_CONTAINER
    );
  },

  validate(): void {
    if (!this.COSMOS_DB_ENDPOINT) throw new Error('COSMOS_DB_ENDPOINT environment variable not set');
    if (!this.COSMOS_DB_KEY) throw new Error('COSMOS_DB_KEY environment variable not set');
    if (!this.COSMOS_DB_DATABASE) throw new Error('COSMOS_DB_DATABASE environment variable not set');
    if (!this.COSMOS_DB_USERS_CONTAINER) throw new Error('COSMOS_DB_USERS_CONTAINER environment variable not set');
    if (!this.COSMOS_DB_USER_EMAIL_LOOKUP_CONTAINER) throw new Error('COSMOS_DB_USER_EMAIL_LOOKUP_CONTAINER environment variable not set');
    if (!this.COSMOS_DB_WEEKLY_ROSTER_CONTAINER) throw new Error('COSMOS_DB_WEEKLY_ROSTER_CONTAINER environment variable not set');
    if (!this.COSMOS_DB_USER_MOVEMENTS_CONTAINER) throw new Error('COSMOS_DB_USER_MOVEMENTS_CONTAINER environment variable not set');
    if (!this.COSMOS_DB_REFRESH_TOKENS_CONTAINER) throw new Error('COSMOS_DB_REFRESH_TOKENS_CONTAINER environment variable not set');
    if (!this.COSMOS_DB_EXCEPTIONS_CONTAINER) throw new Error('COSMOS_DB_EXCEPTIONS_CONTAINER environment variable not set');
    if (!this.COSMOS_DB_SETTINGS_CONTAINER) throw new Error('COSMOS_DB_SETTINGS_CONTAINER environment variable not set');
    validateJwtSecretKey(this.JWT_SECRET_KEY, this.isDevelopment());
  },
};
