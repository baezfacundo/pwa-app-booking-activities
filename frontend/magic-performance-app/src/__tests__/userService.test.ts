import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getMock, postMock, putMock, patchMock, deleteMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
  postMock: vi.fn(),
  putMock: vi.fn(),
  patchMock: vi.fn(),
  deleteMock: vi.fn(),
}));

vi.mock('../services/apiService', () => ({
  apiService: {
    get: getMock,
    post: postMock,
    put: putMock,
    patch: patchMock,
    delete: deleteMock,
  },
}));

import { userService } from '../services/userService';

const sampleUser = {
  id: 'user-1',
  role: 'member' as const,
  email: 'user@example.com',
  firstName: 'First',
  lastName: 'Last',
  birthDate: '2000-01-01',
  avatarUrl: '',
  weeklyLimit: 2,
  defaultSchedule: [],
  isActive: true,
  createdAt: '2026-03-27T00:00:00.000Z',
  updatedAt: '2026-03-27T00:00:00.000Z',
};

const wrappedUser = {
  data: sampleUser,
  timestamp: '2026-03-27T00:00:00.000Z',
  version: 'v1',
};

describe('userService', () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteMock.mockReset();
  });

  it('unwraps the API response when creating a user', async () => {
    const createdUser = {
      ...sampleUser,
      email: 'newuser@example.com',
      firstName: 'New',
      lastName: 'User',
      isActive: false,
    };

    postMock.mockResolvedValue({
      data: createdUser,
      timestamp: '2026-03-27T00:00:00.000Z',
      version: 'v1',
    });

    await expect(userService.createUser({
      email: 'newuser@example.com',
      password: 'secret123',
      firstName: 'New',
      lastName: 'User',
      birthDate: '2000-01-01',
    })).resolves.toEqual(createdUser);
  });

  it('unwraps the API response when logging in', async () => {
    const loggedInUser = { ...sampleUser, email: 'newuser@example.com', isActive: true };

    postMock.mockResolvedValue({
      data: { user: loggedInUser },
      timestamp: '2026-03-27T00:00:00.000Z',
      version: 'v1',
    });

    await expect(userService.loginUser({
      email: 'newuser@example.com',
      password: 'secret123',
    })).resolves.toEqual(loggedInUser);
  });

  it('unwraps the API response when getting a user by ID', async () => {
    getMock.mockResolvedValue(wrappedUser);

    await expect(userService.getUserById('user-1')).resolves.toEqual(sampleUser);
  });

  it('unwraps the API response when updating a user profile', async () => {
    const updatedUser = { ...sampleUser, firstName: 'Updated', lastName: 'Name', birthDate: '2001-02-03' };

    putMock.mockResolvedValue({
      data: updatedUser,
      timestamp: '2026-03-27T00:00:00.000Z',
      version: 'v1',
    });

    await expect(userService.updateUserProfile('user-1', {
      firstName: 'Updated',
      lastName: 'Name',
      birthDate: '2001-02-03',
    })).resolves.toEqual(updatedUser);
  });

  it('unwraps the API response when updating a user schedule', async () => {
    putMock.mockResolvedValue(wrappedUser);

    await expect(userService.updateUserSchedule('user-1', { defaultSchedule: [] })).resolves.toEqual(sampleUser);
  });

  it('unwraps the API response when changing a user password', async () => {
    const successMessage = { message: 'Password changed successfully' };

    putMock.mockResolvedValue({
      data: successMessage,
      timestamp: '2026-03-27T00:00:00.000Z',
      version: 'v1',
    });

    await expect(userService.changeUserPassword('user-1', {
      currentPassword: 'oldpass123',
      newPassword: 'newpass456',
    })).resolves.toEqual(successMessage);
  });

  it('unwraps the API response when deleting a user', async () => {
    const successMessage = { message: 'User deleted successfully' };

    deleteMock.mockResolvedValue({
      data: successMessage,
      timestamp: '2026-03-27T00:00:00.000Z',
      version: 'v1',
    });

    await expect(userService.deleteUser('user-1')).resolves.toEqual(successMessage);
  });

  it('unwraps the API response when deactivating a user', async () => {
    const deactivatedUser = { ...sampleUser, isActive: false };
    patchMock.mockResolvedValue({
      data: deactivatedUser,
      timestamp: '2026-03-27T00:00:00.000Z',
      version: 'v1',
    });

    await expect(userService.deactivateUser('user-1')).resolves.toEqual(deactivatedUser);
  });

  it('unwraps the API response when reactivating a user', async () => {
    patchMock.mockResolvedValue(wrappedUser);

    await expect(userService.reactivateUser('user-1')).resolves.toEqual(sampleUser);
  });

  it('calls /users and unwraps the API response when listing users', async () => {
    const userList = [sampleUser, { ...sampleUser, id: 'user-2', email: 'user2@example.com' }];
    getMock.mockResolvedValue({ data: userList, timestamp: '2026-03-27T00:00:00.000Z', version: 'v1' });

    await expect(userService.listUsers()).resolves.toEqual(userList);
    expect(getMock).toHaveBeenCalledWith('/users');
  });
});