import crypto from 'crypto';
import { settings } from './settings';

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  isRevoked: boolean;
  createdAt: string;
  expiresAt: string;
}

export function generateRefreshToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashRefreshToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

export function extractRefreshTokenFromCookie(cookieHeader: string | null | undefined): string | null {
  if (!cookieHeader) return null;
  const cookies: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    const idx = trimmed.indexOf('=');
    if (idx > 0) {
      cookies[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }
  return cookies['refresh_token'] ?? null;
}

export function createRefreshTokenRecord(userId: string, tokenHash: string): RefreshTokenRecord {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + settings.REFRESH_TOKEN_EXPIRATION_DAYS * 24 * 60 * 60 * 1000);
  return {
    id: tokenHash,
    userId,
    tokenHash,
    isRevoked: false,
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
}

export function isTokenValid(record: RefreshTokenRecord): boolean {
  if (record.isRevoked) return false;
  const expiresAt = new Date(record.expiresAt);
  return new Date() < expiresAt;
}
