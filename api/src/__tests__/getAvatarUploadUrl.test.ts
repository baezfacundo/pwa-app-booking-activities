import { getHandler } from '@azure/functions';
import { makeContext, makeRequest, mockAdminUser, mockMemberUser, parseBody } from './helpers';

jest.mock('../shared/authMiddleware', () => ({
  requireAuth: jest.fn(),
}));

jest.mock('@azure/storage-blob', () => ({
  BlobSASPermissions: {
    parse: jest.fn(() => 'cw'),
  },
  StorageSharedKeyCredential: jest.fn(),
  SASProtocol: {
    Https: 'https',
  },
  generateBlobSASQueryParameters: jest.fn(() => ({
    toString: () => 'sig=test-sas',
  })),
}));

jest.mock('uuid', () => ({
  v4: jest.fn(() => 'avatar-uuid'),
}));

import { requireAuth } from '../shared/authMiddleware';
import { settings } from '../shared/settings';
import '../functions/getAvatarUploadUrl/index';

const mockRequireAuth = requireAuth as jest.Mock;

describe('getAvatarUploadUrl endpoint', () => {
  let handler: Function;
  let ctx: any;
  const originalStorageSettings = {
    accountName: settings.AZURE_STORAGE_ACCOUNT_NAME,
    accountKey: settings.AZURE_STORAGE_ACCOUNT_KEY,
    container: settings.AZURE_STORAGE_AVATARS_CONTAINER,
  };

  beforeAll(() => {
    handler = getHandler('GetAvatarUploadUrl');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    settings.AZURE_STORAGE_ACCOUNT_NAME = 'fbpwamrt';
    settings.AZURE_STORAGE_ACCOUNT_KEY = 'test-storage-key';
    settings.AZURE_STORAGE_AVATARS_CONTAINER = 'avatars';
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockMemberUser));
  });

  afterAll(() => {
    settings.AZURE_STORAGE_ACCOUNT_NAME = originalStorageSettings.accountName;
    settings.AZURE_STORAGE_ACCOUNT_KEY = originalStorageSettings.accountKey;
    settings.AZURE_STORAGE_AVATARS_CONTAINER = originalStorageSettings.container;
  });

  it('returns an upload URL for the authenticated user', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { fileName: 'avatar.png', contentType: 'image/png' },
    });

    const response = await handler(req, ctx);
    const body = parseBody(response);

    expect(response.status).toBe(200);
    expect(body.data.blobUrl).toBe('https://fbpwamrt.blob.core.windows.net/avatars/users/user-123/avatar-uuid.png');
    expect(body.data.uploadUrl).toContain('sig=test-sas');
  });

  it('returns 400 when fileName is missing', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { contentType: 'image/png' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('El nombre de archivo es obligatorio');
  });

  it('returns 400 when content type is not an image', async () => {
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { fileName: 'avatar.pdf', contentType: 'application/pdf' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('Tipo de archivo de avatar no soportado');
  });

  it('returns 403 when a non-admin user tries to upload another user avatar', async () => {
    const req = makeRequest({
      params: { userId: 'other-user' },
      body: { fileName: 'avatar.png', contentType: 'image/png' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(403);
  });

  it('allows an admin to request an upload URL for another user', async () => {
    mockRequireAuth.mockImplementation((req, _ctx, h) => h(req, _ctx, mockAdminUser));
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { fileName: 'avatar.png', contentType: 'image/png' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(200);
  });

  it('returns 500 when storage configuration is missing', async () => {
    settings.AZURE_STORAGE_ACCOUNT_KEY = '';
    const req = makeRequest({
      params: { userId: 'user-123' },
      body: { fileName: 'avatar.png', contentType: 'image/png' },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('La carga de avatar no está configurada');
  });
});