import { getHandler } from '@azure/functions';
import { makeRequest, makeContext, parseBody, mockMemberUser, mockAdminUser, sampleUserRecord } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('@azure/storage-blob', () => ({
  BlobServiceClient: jest.fn(),
  StorageSharedKeyCredential: jest.fn(),
}));

jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getUsersContainer: jest.fn(() => ({})),
    getWeeklyRosterContainer: jest.fn(() => ({})),
    getItem: jest.fn(),
    updateItem: jest.fn(),
    executeQuery: jest.fn(),
  },
}));

import { requireAuth } from '../shared/authMiddleware';
import { CosmosDBService } from '../shared/cosmosDbService';
import { BlobServiceClient, StorageSharedKeyCredential } from '@azure/storage-blob';
import { settings } from '../shared/settings';
import '../functions/updateUserProfile/index';

const mockRequireAuth = requireAuth as jest.Mock;
const mockGetItem = CosmosDBService.getItem as jest.Mock;
const mockUpdateItem = CosmosDBService.updateItem as jest.Mock;
const mockExecuteQuery = CosmosDBService.executeQuery as jest.Mock;
const mockBlobServiceClient = BlobServiceClient as unknown as jest.Mock;
const mockStorageSharedKeyCredential = StorageSharedKeyCredential as unknown as jest.Mock;
const mockDeleteIfExists = jest.fn();
const mockGetBlobClient = jest.fn();
const mockGetContainerClient = jest.fn();
const originalStorageSettings = {
  accountName: settings.AZURE_STORAGE_ACCOUNT_NAME,
  accountKey: settings.AZURE_STORAGE_ACCOUNT_KEY,
  container: settings.AZURE_STORAGE_AVATARS_CONTAINER,
};

const updatedUser = { ...sampleUserRecord, firstName: 'Updated', lastName: 'Name' };

describe('updateUserProfile endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('UpdateUserProfile');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    settings.AZURE_STORAGE_ACCOUNT_NAME = 'fbpwamrt';
    settings.AZURE_STORAGE_ACCOUNT_KEY = 'test-storage-key';
    settings.AZURE_STORAGE_AVATARS_CONTAINER = 'avatars';
    mockDeleteIfExists.mockResolvedValue(undefined);
    mockGetBlobClient.mockReturnValue({ deleteIfExists: mockDeleteIfExists });
    mockGetContainerClient.mockReturnValue({ getBlobClient: mockGetBlobClient });
    mockBlobServiceClient.mockImplementation(() => ({ getContainerClient: mockGetContainerClient }));
    mockStorageSharedKeyCredential.mockImplementation(() => ({}));
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));
    mockGetItem.mockResolvedValue(sampleUserRecord);
    mockUpdateItem.mockResolvedValue(updatedUser);
    mockExecuteQuery.mockResolvedValue([]);
  });

  afterAll(() => {
    settings.AZURE_STORAGE_ACCOUNT_NAME = originalStorageSettings.accountName;
    settings.AZURE_STORAGE_ACCOUNT_KEY = originalStorageSettings.accountKey;
    settings.AZURE_STORAGE_AVATARS_CONTAINER = originalStorageSettings.container;
  });

  // ── Happy path ───────────────────────────────────────────────────────────
  it('should return 200 with updated user profile', async () => {
    const req = makeRequest({
      headers: { cookie: 'auth_token=validtoken' },
      params: { userId: 'user-123' },
      body: { firstName: 'Updated', lastName: 'Name' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    const body = parseBody(response);
    expect(body.data.passwordHash).toBeUndefined();
  });

  it('should allow updating individual fields', async () => {
    const req = makeRequest({
      headers: { cookie: 'auth_token=validtoken' },
      params: { userId: 'user-123' },
      body: { birthDate: '1995-05-20' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
    expect(mockUpdateItem).toHaveBeenCalledWith(
      expect.anything(),
      'user-123',
      'user-123',
      expect.arrayContaining([
        expect.objectContaining({ path: '/birthDate', value: '1995-05-20' }),
      ])
    );
  });

  it('should allow admin to update any user profile', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, { ...mockAdminUser }));

    const req = makeRequest({
      headers: { cookie: 'auth_token=admintoken' },
      params: { userId: 'user-123' }, // different userId
      body: { firstName: 'AdminUpdated' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
  });

  it('should update weeklyLimit when valid', async () => {
    const req = makeRequest({
      headers: { cookie: 'auth_token=validtoken' },
      params: { userId: 'user-123' },
      body: { weeklyLimit: 7 },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
    expect(mockUpdateItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(String),
      expect.any(String),
      expect.arrayContaining([{ op: 'set', path: '/weeklyLimit', value: 7 }])
    );
  });

  // ── Missing auth (401) ───────────────────────────────────────────────────
  it('should return 401 when not authenticated', async () => {
    mockRequireAuth.mockResolvedValueOnce({
      status: 401,
      headers: {},
      body: JSON.stringify({ error: 'Autenticación requerida' }),
    });

    const req = makeRequest({ params: { userId: 'user-123' }, body: { firstName: 'X' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(401);
  });

  // ── Validation errors (400) ──────────────────────────────────────────────
  it('should return 400 when userId param is missing', async () => {
    const req = makeRequest({ params: {}, body: { firstName: 'X' } });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('El ID de usuario es obligatorio');
  });

  it('should return 400 for invalid JSON', async () => {
    const req = {
      headers: { get: (h: string) => h === 'origin' ? null : null },
      params: { userId: 'user-123' },
      query: { get: () => null },
      json: async () => { throw new SyntaxError('Bad JSON'); },
    };
    mockRequireAuth.mockImplementation((req: any, _ctx: any, h: any) => h(req, _ctx, mockMemberUser));
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('Formato JSON inválido');
  });

  it('should return 400 when weeklyLimit is not a valid integer', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { weeklyLimit: 3.5 },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toContain('weeklyLimit debe ser');
  });

  it('should return 400 when weeklyLimit is out of range (>7)', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { weeklyLimit: 101 },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
  });

  it('should update avatarUrl when provided', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { avatarUrl: 'https://fbpwamrt.blob.core.windows.net/avatars/users/user-123/new-avatar.png' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(mockUpdateItem).toHaveBeenCalledWith(
      expect.anything(),
      'user-123',
      'user-123',
      expect.arrayContaining([
        expect.objectContaining({ path: '/avatarUrl', value: 'https://fbpwamrt.blob.core.windows.net/avatars/users/user-123/new-avatar.png' }),
      ])
    );
  });

  it('should allow external avatar URLs', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { avatarUrl: 'https://cdn.example.com/avatars/user-123.png' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(mockUpdateItem).toHaveBeenCalledWith(
      expect.anything(),
      'user-123',
      'user-123',
      expect.arrayContaining([
        expect.objectContaining({ path: '/avatarUrl', value: 'https://cdn.example.com/avatars/user-123.png' }),
      ])
    );
  });

  it('should update avatarUrl without depending on storage side effects', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { avatarUrl: 'https://fbpwamrt.blob.core.windows.net/avatars/users/user-123/new-avatar.png' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
    expect(ctx.warn).not.toHaveBeenCalled();
  });

  it('should return 400 when weeklyLimit is negative', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { weeklyLimit: -1 },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
  });

  it('should return 400 when no valid fields are provided', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: {},
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('No hay campos válidos para actualizar');
  });

  // ── Role update ──────────────────────────────────────────────────────────
  it('should allow admin to update role to admin', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, { ...mockAdminUser }));
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { role: 'admin' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
    expect(mockUpdateItem).toHaveBeenCalledWith(
      expect.anything(),
      'user-123',
      'user-123',
      expect.arrayContaining([{ op: 'set', path: '/role', value: 'admin' }])
    );
  });

  it('should allow admin to update role to member', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, { ...mockAdminUser }));
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { role: 'member' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(200);
    expect(mockUpdateItem).toHaveBeenCalledWith(
      expect.anything(),
      'user-123',
      'user-123',
      expect.arrayContaining([{ op: 'set', path: '/role', value: 'member' }])
    );
  });

  it('should return 403 when non-admin tries to change role', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { role: 'admin' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(403);
    expect(parseBody(response).error).toBe('Acceso denegado');
  });

  it('should return 400 when role is invalid', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, { ...mockAdminUser }));
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { role: 'superuser' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toContain('rol');
  });

  // ── Forbidden (403) ──────────────────────────────────────────────────────
  it('should return 403 when user tries to update another user profile', async () => {
    const req = makeRequest({
      params: { userId: 'other-user-999' },
      body: { firstName: 'Hack' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(403);
    expect(parseBody(response).error).toBe('Acceso denegado');
  });

  // ── Not found (404) ──────────────────────────────────────────────────────
  it('should return 404 when user is not found', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('Not found'));

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { firstName: 'X' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(404);
  });

  // ── Server error (500) ───────────────────────────────────────────────────
  it('should return 500 when database throws', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('DB error'));

    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { firstName: 'X' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al actualizar el perfil de usuario');
  });

  // ── syncProfileInWeeklyRoster ────────────────────────────────────────────
  describe('syncProfileInWeeklyRoster', () => {
    const userWithSchedule = {
      ...sampleUserRecord,
      defaultSchedule: [
        { day: 'monday', time: '09:00' },
        { day: 'wednesday', time: '18:30' },
      ],
    };

    const rosterSlot = {
      id: 'monday|09:00',
      dayOfWeek: 'monday',
      capacity: 7,
      users: [
        { userId: 'user-123', firstName: 'Test', lastName: 'User' },
        { userId: 'other-user', firstName: 'Other', lastName: 'Person' },
      ],
      totalUsers: 2,
    };

    beforeEach(() => {
      mockGetItem.mockResolvedValue(userWithSchedule);
    });

    it('should update firstName and lastName in weekly roster slots', async () => {
      mockExecuteQuery.mockResolvedValue([rosterSlot]);

      const req = makeRequest({
        params: { userId: 'user-123' },
        body: { firstName: 'NewFirst', lastName: 'NewLast' },
      });
      const response = await handler(req, ctx);

      expect(response.status).toBe(200);
      expect(mockExecuteQuery).toHaveBeenCalledWith(
        expect.anything(),
        expect.stringContaining('SELECT * FROM c WHERE c.id IN'),
        expect.arrayContaining([
          { name: '@id0', value: 'monday|09:00' },
          { name: '@id1', value: 'wednesday|18:30' },
        ]),
      );
      expect(mockUpdateItem).toHaveBeenCalledWith(
        expect.anything(),
        'monday|09:00',
        'monday',
        [
          {
            op: 'set',
            path: '/users',
            value: expect.arrayContaining([
              expect.objectContaining({ userId: 'user-123', firstName: 'NewFirst', lastName: 'NewLast' }),
            ]),
          },
        ],
      );
    });

    it('should update avatarUrl in weekly roster slots', async () => {
      mockExecuteQuery.mockResolvedValue([rosterSlot]);

      const req = makeRequest({
        params: { userId: 'user-123' },
        body: { avatarUrl: 'https://example.com/avatar.png' },
      });
      const response = await handler(req, ctx);

      expect(response.status).toBe(200);
      expect(mockUpdateItem).toHaveBeenCalledWith(
        expect.anything(),
        'monday|09:00',
        'monday',
        [
          {
            op: 'set',
            path: '/users',
            value: expect.arrayContaining([
              expect.objectContaining({ userId: 'user-123', avatarUrl: 'https://example.com/avatar.png' }),
            ]),
          },
        ],
      );
    });

    it('should not update roster slots when user is not found in the slot', async () => {
      const slotWithoutUser = { ...rosterSlot, users: [{ userId: 'other-user', firstName: 'Other', lastName: 'Person' }] };
      mockExecuteQuery.mockResolvedValue([slotWithoutUser]);

      const req = makeRequest({
        params: { userId: 'user-123' },
        body: { firstName: 'NewFirst' },
      });
      const response = await handler(req, ctx);

      expect(response.status).toBe(200);
      // updateItem is called once for the users document, not for any roster slot
      expect(mockUpdateItem).not.toHaveBeenCalledWith(
        expect.anything(),
        'monday|09:00',
        expect.anything(),
        expect.anything(),
      );
    });

    it('should skip syncProfileInWeeklyRoster when no profile fields changed', async () => {
      const req = makeRequest({
        params: { userId: 'user-123' },
        body: { weeklyLimit: 5 },
      });
      const response = await handler(req, ctx);

      expect(response.status).toBe(200);
      // syncProfileInWeeklyRoster is guarded by Object.keys(profileUpdates).length > 0
      // weeklyLimit is not a profile field, so executeQuery should not be called
      expect(mockExecuteQuery).not.toHaveBeenCalled();
    });
  });
});
