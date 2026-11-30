import { beforeEach, describe, expect, it, vi } from 'vitest';

const getMock = vi.fn();

vi.mock('../services/apiService', () => ({
  apiService: {
    get: getMock,
  },
}));

describe('userBookingsService', () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  it('unwraps the API response when retrieving current user bookings', async () => {
    const bookings = [
      {
        id: 'booking-1',
        day: 'Lunes',
        time: '08:00',
        date: '2026-03-30',
        status: 'confirmed',
      },
      {
        id: 'movement-1',
        day: 'Martes',
        time: '18:00',
        date: '2026-03-31',
        status: 'cancelled',
      },
    ];

    getMock.mockResolvedValue({
      data: bookings,
      timestamp: '2026-03-27T00:00:00.000Z',
      version: 'v1',
    });

    const { userBookingsService } = await import('../services/userBookingsService');

    await expect(userBookingsService.getCurrentUserBookings()).resolves.toEqual(bookings);
  });
});
