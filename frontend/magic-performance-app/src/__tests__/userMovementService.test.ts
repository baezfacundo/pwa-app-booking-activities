import { beforeEach, describe, expect, it, vi } from 'vitest';

const postMock = vi.fn();

vi.mock('../services/apiService', () => ({
  apiService: {
    post: postMock,
  },
}));

describe('userMovementService', () => {
  beforeEach(() => {
    postMock.mockReset();
  });

  it('unwraps the API response when creating a user movement', async () => {
    const createdMovement = {
      id: 'movement-1',
      userId: 'user-1',
      movementType: 'cancel',
      fromSlot: '2026-03-31|18:00',
      createdAt: '2026-03-27T00:00:00.000Z',
    };

    postMock.mockResolvedValue({
      data: createdMovement,
      timestamp: '2026-03-27T00:00:00.000Z',
      version: 'v1',
    });

    const { userMovementService } = await import('../services/userMovementService');

    await expect(userMovementService.createUserMovement({
      userId: 'user-1',
      movementType: 'cancel',
      fromSlot: '2026-03-31|18:00',
    })).resolves.toEqual(createdMovement);
  });
});
