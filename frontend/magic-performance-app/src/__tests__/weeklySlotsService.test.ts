import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getMock, putMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
  putMock: vi.fn(),
}));

vi.mock('../services/apiService', () => ({
  apiService: {
    get: getMock,
    put: putMock,
  },
}));

import { weeklySlotsService } from '../services/weeklySlotsService';

describe('weeklySlotsService', () => {
  beforeEach(() => {
    getMock.mockReset();
    putMock.mockReset();
  });

  it('unwraps availableSlots from the API response', async () => {
    getMock.mockResolvedValue({
      data: {
        id: 'weeklySlots',
        type: 'weeklySlots',
        defaultCapacity: 9,
        availableSlots: {
          monday: ['09:00', '10:00'],
          wednesday: ['15:00'],
        },
      },
      timestamp: '2026-03-27T00:00:00.000Z',
      version: 'v1',
    });

    await expect(weeklySlotsService.getWeeklySlots()).resolves.toEqual({
      id: 'weeklySlots',
      type: 'weeklySlots',
      defaultCapacity: 9,
      availableSlots: {
        monday: ['09:00', '10:00'],
        wednesday: ['15:00'],
      },
    });
  });

  it('fetches roster slots with day filter when day is provided', async () => {
    const rosterSlots = [
      { day: 'monday', time: '09:00', capacity: 10, totalUsers: 3 },
      { day: 'monday', time: '10:00', capacity: 10, totalUsers: 5, enrolled: [{ id: 'u1', name: 'Alice' }] },
    ];
    getMock.mockResolvedValue({ data: rosterSlots, timestamp: '2026-01-01T00:00:00.000Z' });

    await expect(weeklySlotsService.getWeeklyRosterSlots('monday')).resolves.toEqual(rosterSlots);
    expect(getMock).toHaveBeenCalledWith('/roster/slots', { params: { day: 'monday' } });
  });

  it('normalizes enrolled avatar to avatarUrl when API returns avatar', async () => {
    getMock.mockResolvedValue({
      data: [
        {
          day: 'monday',
          time: '10:00',
          capacity: 10,
          totalUsers: 1,
          enrolled: [{ id: 'u1', name: 'Alice', avatar: 'https://example.com/u1.png' }],
        },
      ],
      timestamp: '2026-01-01T00:00:00.000Z',
    });

    await expect(weeklySlotsService.getWeeklyRosterSlots('monday')).resolves.toEqual([
      {
        day: 'monday',
        time: '10:00',
        capacity: 10,
        totalUsers: 1,
        enrolled: [{ id: 'u1', name: 'Alice', avatarUrl: 'https://example.com/u1.png' }],
      },
    ]);
  });

  it('keeps enrolled avatarUrl when API already returns avatarUrl', async () => {
    getMock.mockResolvedValue({
      data: [
        {
          day: 'monday',
          time: '10:00',
          capacity: 10,
          totalUsers: 1,
          enrolled: [{ id: 'u1', name: 'Alice', avatarUrl: 'https://example.com/u1.png' }],
        },
      ],
      timestamp: '2026-01-01T00:00:00.000Z',
    });

    await expect(weeklySlotsService.getWeeklyRosterSlots('monday')).resolves.toEqual([
      {
        day: 'monday',
        time: '10:00',
        capacity: 10,
        totalUsers: 1,
        enrolled: [{ id: 'u1', name: 'Alice', avatarUrl: 'https://example.com/u1.png' }],
      },
    ]);
  });

  it('fetches all roster slots without params when day is not provided', async () => {
    const rosterSlots = [
      { day: 'tuesday', time: '11:00', capacity: 8, totalUsers: 1 },
    ];
    getMock.mockResolvedValue({ data: rosterSlots, timestamp: '2026-01-01T00:00:00.000Z' });

    await expect(weeklySlotsService.getWeeklyRosterSlots()).resolves.toEqual(rosterSlots);
    expect(getMock).toHaveBeenCalledWith('/roster/slots', { params: undefined });
  });

  it('unwraps availableSlots when updating weekly slots', async () => {
    putMock.mockResolvedValue({
      data: {
        id: 'weeklySlots',
        type: 'weeklySlots',
        defaultCapacity: 8,
        availableSlots: {
          monday: ['08:00'],
        },
      },
      timestamp: '2026-03-27T00:00:00.000Z',
      version: 'v1',
    });

    await expect(weeklySlotsService.updateWeeklySlots({ monday: ['08:00'] })).resolves.toEqual({
      id: 'weeklySlots',
      type: 'weeklySlots',
      defaultCapacity: 8,
      availableSlots: {
        monday: ['08:00'],
      },
    });
    expect(putMock).toHaveBeenCalledWith('/settings/weekly-slots', {
      availableSlots: {
        monday: ['08:00'],
      },
    });
  });
});
