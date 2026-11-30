import { getHandler } from '@azure/functions';
import { makeRequest, makeContext, parseBody, mockMemberUser, mockAdminUser, sampleUserRecord } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getUsersContainer: jest.fn(() => ({})),
    getItem: jest.fn(),
    updateItem: jest.fn(),
  },
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('$2a$10$newhash'),
  compare: jest.fn().mockResolvedValue(true),
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import { settings } from '../shared/settings';
import bcrypt from 'bcryptjs';
import '../functions/changeUserPassword/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockGetItem = CosmosDBService.getItem as jest.Mock;
const mockUpdateItem = CosmosDBService.updateItem as jest.Mock;
const mockCompare = bcrypt.compare as jest.Mock;
const mockShouldBypassAuth = jest.spyOn(settings, 'shouldBypassAuth');

describe('changeUserPassword endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('ChangeUserPassword');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    mockShouldBypassAuth.mockReturnValue(false);
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));
    mockGetItem.mockResolvedValue(sampleUserRecord);
    mockUpdateItem.mockResolvedValue(sampleUserRecord);
    mockCompare.mockResolvedValue(true);
  });

  afterAll(() => {
    mockShouldBypassAuth.mockRestore();
  });

  // ── Happy path (member changing own password) ─────────────────────────────
  it('should return 200 when member changes own password with correct current password', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { currentPassword: 'oldpass123', newPassword: 'newpass456' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(parseBody(response).data.message).toBe('Password changed successfully');
  });

  it('should hash the new password before storing', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { currentPassword: 'oldpass', newPassword: 'mynewpass' },
    });

    await handler(req, ctx);

    const { hash } = require('bcryptjs');
    expect(hash).toHaveBeenCalledWith('mynewpass', 10);
    expect(mockUpdateItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(String),
      'user-123',
      expect.arrayContaining([
        expect.objectContaining({ path: '/passwordHash', value: '$2a$10$newhash' }),
      ])
    );
  });

  // ── Happy path (admin changing any user's password) ───────────────────────
  it('should allow admin to change password without currentPassword', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockAdminUser));

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { newPassword: 'adminsetpass' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
    // Admin should not need to verify old password
    expect(mockCompare).not.toHaveBeenCalled();
  });

  it('should require currentPassword while auth bypass is enabled locally', async () => {
    mockShouldBypassAuth.mockReturnValue(true);
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, { user_id: 'user-123', role: 'admin' }));

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { newPassword: 'newpassword' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('La contraseña actual es obligatoria');
  });

  it('should reject an incorrect currentPassword while auth bypass is enabled locally', async () => {
    mockShouldBypassAuth.mockReturnValue(true);
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, { user_id: 'user-123', role: 'admin' }));
    mockCompare.mockResolvedValueOnce(false);

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { currentPassword: 'wrongpass', newPassword: 'newpassword' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
    expect(parseBody(response).error).toBe('La contraseña actual es incorrecta');
  });

  // ── Missing auth (401) ───────────────────────────────────────────────────
  it('should return 401 when not authenticated', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const req = makeRequest({ params: { userId: 'user-123' }, body: {} });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
  });

  // ── Validation errors (400) ──────────────────────────────────────────────
  it('should return 400 when userId param is missing', async () => {
    const req = makeRequest({ params: {}, body: { newPassword: 'pass123' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('El ID de usuario es obligatorio');
  });

  it('should return 400 for invalid JSON', async () => {
    const req = {
      headers: { get: () => null },
      params: { userId: 'user-123' },
      query: { get: () => null },
      json: async () => { throw new SyntaxError('Bad JSON'); },
    };
    mockRequireAuth.mockImplementation((req: any, _ctx: any, h: any) => h(req, _ctx, mockMemberUser));
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('Formato JSON inválido');
  });

  it('should return 400 when newPassword is missing', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { currentPassword: 'oldpass' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('La nueva contraseña es obligatoria');
  });

  it('should return 400 when newPassword is less than 6 characters', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { currentPassword: 'oldpass', newPassword: 'abc' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('La contraseña debe tener al menos 6 caracteres');
  });

  it('should return 400 when newPassword is exactly 5 characters', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { currentPassword: 'oldpass', newPassword: 'abc12' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
  });

  it('should return 400 when non-admin user does not provide currentPassword', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { newPassword: 'newpassword' }, // no currentPassword
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('La contraseña actual es obligatoria');
  });

  // ── Forbidden (403) ──────────────────────────────────────────────────────
  it('should return 403 when non-admin user tries to change another user password', async () => {
    const req = makeRequest({
      params: { userId: 'other-user-999' },
      body: { currentPassword: 'old', newPassword: 'newpass' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(403);
  });

  // ── Not found (404) ──────────────────────────────────────────────────────
  it('should return 404 when user is not found', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('Not found'));

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { currentPassword: 'oldpass', newPassword: 'newpass123' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(404);
  });

  // ── Auth error (401) — wrong current password ────────────────────────────
  it('should return 401 when current password is incorrect', async () => {
    mockCompare.mockResolvedValueOnce(false);

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { currentPassword: 'wrongpass', newPassword: 'newpass123' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
    expect(parseBody(response).error).toBe('La contraseña actual es incorrecta');
  });

  // ── Server error (500) ───────────────────────────────────────────────────
  it('should return 500 when database throws', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('DB error'));

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { currentPassword: 'oldpass', newPassword: 'newpass123' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al cambiar la contraseña');
  });
});
