import { beforeEach, describe, expect, it, vi } from 'vitest';

const getMock = vi.fn();
const postMock = vi.fn();
const deleteMock = vi.fn();

vi.mock('../services/apiService', () => ({
  apiService: {
    get: getMock,
    post: postMock,
    delete: deleteMock,
  },
}));

describe('specialDatesService', () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    deleteMock.mockReset();
  });

  it('unwraps exceptions returned by the API', async () => {
    const exceptions = [
      {
        id: 'exception-1',
        date: '2026-03-30',
        exceptionType: 'cancel',
        reason: 'Holiday',
      },
    ];

    getMock.mockResolvedValue({
      data: exceptions,
      timestamp: '2026-03-27T00:00:00.000Z',
      version: 'v1',
    });

    const { specialDatesService } = await import('../services/specialDatesService');

    await expect(specialDatesService.getExceptions()).resolves.toEqual(exceptions);
  });

  it('unwraps a created exception', async () => {
    const created = {
      id: 'exception-1',
      date: '2026-03-30',
        exceptionType: 'extra',
        timeSlots: ['08:00', '09:00'],
      };

    postMock.mockResolvedValue({
      data: created,
      timestamp: '2026-03-27T00:00:00.000Z',
      version: 'v1',
    });

    const { specialDatesService } = await import('../services/specialDatesService');

    await expect(specialDatesService.createException({
      date: '2026-03-30',
      exceptionType: 'extra',
      timeSlots: ['08:00', '09:00'],
    })).resolves.toEqual(created);
  });

  it('delegates deletes to the API', async () => {
    deleteMock.mockResolvedValue({
      data: { id: 'exception-1' },
      timestamp: '2026-03-27T00:00:00.000Z',
      version: 'v1',
    });

    const { specialDatesService } = await import('../services/specialDatesService');

    await expect(specialDatesService.deleteException('exception-1')).resolves.toBeUndefined();
    expect(deleteMock).toHaveBeenCalledWith('/exceptions/exception-1');
  });
});