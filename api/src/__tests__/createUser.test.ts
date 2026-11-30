import { getHandler } from '@azure/functions';
import { makeRequest, makeContext, parseBody, sampleUserRecord } from './helpers';

// ── Mock all external dependencies BEFORE importing the endpoint ──────────────
jest.mock('../shared/cosmosDbService', () => ({
  CosmosDBService: {
    getUserEmailLookupContainer: jest.fn(() => ({})),
    getUsersContainer: jest.fn(() => ({})),
    getItem: jest.fn(),
    createItem: jest.fn(),
    deleteItem: jest.fn(),
  },
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('$2a$10$hashedpassword'),
  compare: jest.fn().mockResolvedValue(true),
}));

jest.mock('uuid', () => ({
  v4: jest.fn().mockReturnValue('generated-uuid-1234'),
}));

jest.mock('../shared/jwtUtils', () => ({
  extractTokenFromCookie: jest.fn().mockReturnValue(null),
  verifyJwtToken: jest.fn().mockReturnValue(null),
}));

// ── Import after mocks so module-load side effects use mocked modules ─────────
import { CosmosDBService } from '../shared/cosmosDbService';
import { extractTokenFromCookie, verifyJwtToken } from '../shared/jwtUtils';
import '../functions/createUser/index'; // registers app.http('CreateUser', ...)

// ── Typed references for easy jest control ───────────────────────────────────
const mockGetItem = CosmosDBService.getItem as jest.Mock;
const mockCreateItem = CosmosDBService.createItem as jest.Mock;
const mockDeleteItem = CosmosDBService.deleteItem as jest.Mock;
const mockExtractTokenFromCookie = extractTokenFromCookie as jest.Mock;
const mockVerifyJwtToken = verifyJwtToken as jest.Mock;

describe('createUser endpoint', () => {
  let handler: Function;
  let ctx: any;

  beforeAll(() => {
    handler = getHandler('CreateUser');
  });

  beforeEach(() => {
    ctx = makeContext();
    jest.clearAllMocks();
    // Default: no auth token, public registration
    mockExtractTokenFromCookie.mockReturnValue(null);
    mockVerifyJwtToken.mockReturnValue(null);
    // Default: email lookup does not exist
    mockGetItem.mockRejectedValue(new Error('Item not found'));
    // Default: item created successfully
    mockCreateItem.mockImplementation(async (_container, item) => item);
    mockDeleteItem.mockResolvedValue(undefined);
  });

  // ── Happy path ───────────────────────────────────────────────────────────
  it('should create a user and return 201 with user data (no passwordHash)', async () => {
    const req = makeRequest({
      body: {
        email: 'newuser@example.com',
        password: 'secret123',
        firstName: 'New',
        lastName: 'User',
        birthDate: '1995-06-15',
      },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(201);
    const body = parseBody(response);
    expect(body.data).toBeDefined();
    expect(body.data.email).toBe('newuser@example.com');
    expect(body.data.passwordHash).toBeUndefined();
    expect(body.data.role).toBe('member'); // forced to 'member' for public registration
    expect(body.data.id).toBe('generated-uuid-1234');
    expect(mockCreateItem).toHaveBeenCalledTimes(2);
    expect(mockCreateItem.mock.calls[1][1]).toEqual({
      id: 'newuser@example.com',
      userId: 'generated-uuid-1234',
      createdAt: body.data.createdAt,
    });
  });

  it('should force role to "member" when unauthenticated caller sends admin role', async () => {
    const req = makeRequest({
      body: {
        email: 'hacker@example.com',
        password: 'pass123',
        firstName: 'Hack',
        lastName: 'Er',
        birthDate: '1990-01-01',
        role: 'admin', // should be ignored for unauthenticated callers
      },
    });

    const response = await handler(req, ctx);
    const body = parseBody(response);
    expect(response.status).toBe(201);
    expect(body.data.role).toBe('member');
  });

  it('should allow admin caller to create a user with role "admin"', async () => {
    mockExtractTokenFromCookie.mockReturnValue('admin-token');
    mockVerifyJwtToken.mockReturnValue({ user_id: 'admin-1', role: 'admin' });

    const req = makeRequest({
      headers: { cookie: 'auth_token=admin-token' },
      body: {
        email: 'newadmin@example.com',
        password: 'pass123',
        firstName: 'New',
        lastName: 'Admin',
        birthDate: '1985-01-01',
        role: 'admin',
      },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(201);
    const body = parseBody(response);
    expect(body.data.role).toBe('admin');
  });

  it('should allow admin caller to create a user with role "member" explicitly', async () => {
    mockExtractTokenFromCookie.mockReturnValue('admin-token');
    mockVerifyJwtToken.mockReturnValue({ user_id: 'admin-1', role: 'admin' });

    const req = makeRequest({
      headers: { cookie: 'auth_token=admin-token' },
      body: {
        email: 'newmember@example.com',
        password: 'pass123',
        firstName: 'New',
        lastName: 'Member',
        birthDate: '1995-01-01',
        role: 'member',
      },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(201);
    const body = parseBody(response);
    expect(body.data.role).toBe('member');
  });

  it('should return 400 when admin sends an invalid role value', async () => {
    mockExtractTokenFromCookie.mockReturnValue('admin-token');
    mockVerifyJwtToken.mockReturnValue({ user_id: 'admin-1', role: 'admin' });

    const req = makeRequest({
      headers: { cookie: 'auth_token=admin-token' },
      body: {
        email: 'user@example.com',
        password: 'pass123',
        firstName: 'A',
        lastName: 'B',
        birthDate: '1990-01-01',
        role: 'superuser',
      },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toContain('rol');
  });

  it('should default role to "member" for admin when no role field is supplied', async () => {
    mockExtractTokenFromCookie.mockReturnValue('admin-token');
    mockVerifyJwtToken.mockReturnValue({ user_id: 'admin-1', role: 'admin' });

    const req = makeRequest({
      headers: { cookie: 'auth_token=admin-token' },
      body: {
        email: 'default@example.com',
        password: 'pass123',
        firstName: 'A',
        lastName: 'B',
        birthDate: '1990-01-01',
      },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(201);
    expect(parseBody(response).data.role).toBe('member');
  });

  it('should force role to "member" for a non-admin authenticated caller sending admin role', async () => {
    mockExtractTokenFromCookie.mockReturnValue('member-token');
    mockVerifyJwtToken.mockReturnValue({ user_id: 'user-1', role: 'member' });

    const req = makeRequest({
      headers: { cookie: 'auth_token=member-token' },
      body: {
        email: 'member@example.com',
        password: 'pass123',
        firstName: 'A',
        lastName: 'B',
        birthDate: '1990-01-01',
        role: 'admin',
      },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(201);
    expect(parseBody(response).data.role).toBe('member');
  });

  it('should include optional fields (avatarUrl, weeklyLimit, defaultSchedule)', async () => {
    const req = makeRequest({
      body: {
        email: 'fulluser@example.com',
        password: 'pass123',
        firstName: 'Full',
        lastName: 'User',
        birthDate: '1990-01-01',
        avatarUrl: 'https://example.com/avatar.jpg',
        weeklyLimit: 5,
        defaultSchedule: [{ day: 'Monday', time: '09:00' }],
      },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(201);
    const body = parseBody(response);
    expect(body.data.avatarUrl).toBe('https://example.com/avatar.jpg');
    expect(body.data.weeklyLimit).toBe(5);
  });

  // ── Validation errors (400) ──────────────────────────────────────────────
  it('should return 400 when email is missing', async () => {
    const req = makeRequest({
      body: { password: 'secret', firstName: 'A', lastName: 'B', birthDate: '2000-01-01' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    const body = parseBody(response);
    expect(body.error).toBe('Error de validación');
    expect(body.details).toContain('El correo electrónico es obligatorio');
  });

  it('should return 400 when email is invalid', async () => {
    const req = makeRequest({
      body: { email: 'not-an-email', password: 'secret', firstName: 'A', lastName: 'B', birthDate: '2000-01-01' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    const body = parseBody(response);
    expect(body.details).toContain('Se requiere un correo electrónico válido');
  });

  it('should return 400 when password is missing', async () => {
    const req = makeRequest({
      body: { email: 'user@example.com', firstName: 'A', lastName: 'B', birthDate: '2000-01-01' },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    const body = parseBody(response);
    expect(body.details).toContain('La contraseña es obligatoria');
  });

  it('should return 400 when firstName is missing', async () => {
    const req = makeRequest({
      body: { email: 'user@example.com', password: 'pass', lastName: 'B', birthDate: '2000-01-01' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    const body = parseBody(response);
    expect(body.details).toContain('El nombre es obligatorio');
  });

  it('should return 400 when lastName is missing', async () => {
    const req = makeRequest({
      body: { email: 'user@example.com', password: 'pass', firstName: 'A', birthDate: '2000-01-01' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    const body = parseBody(response);
    expect(body.details).toContain('El apellido es obligatorio');
  });

  it('should allow creating a user when birthDate is missing', async () => {
    const req = makeRequest({
      body: { email: 'user@example.com', password: 'pass', firstName: 'A', lastName: 'B' },
    });
    const response = await handler(req, ctx);
    expect(response.status).toBe(201);
    const body = parseBody(response);
    expect(body.data.birthDate).toBeUndefined();
  });

  it('should return 400 when all required fields are missing', async () => {
    const req = makeRequest({ body: {} });
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    const body = parseBody(response);
    expect(body.details).toHaveLength(4);
  });

  it('should return 400 for invalid JSON body', async () => {
    const req = {
      headers: { get: () => null },
      params: {},
      query: { get: () => null },
      json: async () => { throw new SyntaxError('Invalid JSON'); },
    };
    const response = await handler(req, ctx);
    expect(response.status).toBe(400);
    expect(parseBody(response).error).toBe('Formato JSON inválido');
  });

  // ── Conflict (409) ───────────────────────────────────────────────────────
  it('should return 409 when email already exists', async () => {
    mockGetItem.mockResolvedValueOnce({
      id: sampleUserRecord.email,
      userId: sampleUserRecord.id,
      createdAt: sampleUserRecord.createdAt,
    });

    const req = makeRequest({
      body: {
        email: 'testuser@example.com',
        password: 'pass123',
        firstName: 'A',
        lastName: 'B',
        birthDate: '2000-01-01',
      },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(409);
    expect(parseBody(response).error).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('should rollback the user when creating email lookup fails with conflict', async () => {
    mockCreateItem
      .mockImplementationOnce(async (_container, item) => item)
      .mockRejectedValueOnce({ code: 409 });

    const req = makeRequest({
      body: {
        email: 'newuser@example.com',
        password: 'pass123',
        firstName: 'A',
        lastName: 'B',
        birthDate: '2000-01-01',
      },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(409);
    expect(parseBody(response).error).toBe('EMAIL_ALREADY_EXISTS');
    expect(mockDeleteItem).toHaveBeenCalledWith(expect.anything(), 'generated-uuid-1234', 'generated-uuid-1234');
  });

  // ── Server error (500) ───────────────────────────────────────────────────
  it('should return 500 when database throws an error', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('DB connection error'));

    const req = makeRequest({
      body: {
        email: 'newuser@example.com',
        password: 'pass123',
        firstName: 'A',
        lastName: 'B',
        birthDate: '2000-01-01',
      },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
    expect(parseBody(response).error).toBe('Error al crear el usuario');
  });

  it('should return 500 when createItem throws an error', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('Item not found: newuser@example.com'));
    mockCreateItem.mockRejectedValueOnce(new Error('Insert failed'));

    const req = makeRequest({
      body: {
        email: 'newuser@example.com',
        password: 'pass123',
        firstName: 'A',
        lastName: 'B',
        birthDate: '2000-01-01',
      },
    });

    const response = await handler(req, ctx);
    expect(response.status).toBe(500);
  });

  it('should delete the user document if email lookup creation fails', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('Item not found: rollback@test.com'));
    mockCreateItem
      .mockResolvedValueOnce({
        ...sampleUserRecord,
        id: 'generated-uuid-1234',
        userId: 'generated-uuid-1234',
        username: 'rollback@test.com',
      })
      .mockRejectedValueOnce(new Error('Lookup insert failed'));

    const req = makeRequest({
      body: {
        email: 'rollback@test.com',
        password: 'pass123',
        firstName: 'A',
        lastName: 'B',
        birthDate: '2000-01-01',
      },
    });

    const response = await handler(req, ctx);

    expect(response.status).toBe(500);
    expect(mockDeleteItem).toHaveBeenCalledWith(expect.anything(), 'generated-uuid-1234', 'generated-uuid-1234');
  });
});
