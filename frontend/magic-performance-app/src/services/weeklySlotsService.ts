import { APP_CONSTANTS } from '../helpers/constants';
import type { DayId } from '../helpers/dayUtils';
import type { WeeklySlotsResponse, RosterSlotInfo } from '../interfaces/BookingInterfaces';
import { apiService } from './apiService';

type ApiDataResponse<T> = {
  data: T;
  timestamp: string;
  version?: string;
};

type ApiRosterSlotInfo = Omit<RosterSlotInfo, 'enrolled'> & {
  enrolled?: Array<{ id: string; name: string; avatar?: string; avatarUrl?: string }>;
};

class WeeklySlotsService {
  async getWeeklySlots(): Promise<WeeklySlotsResponse> {
    const response = await apiService.get<ApiDataResponse<WeeklySlotsResponse>>('/settings/weekly-slots');
    return {
      ...response.data,
      defaultCapacity: response.data.defaultCapacity ?? APP_CONSTANTS.DEFAULT_SESSION_CAPACITY,
    };
  }

  async updateWeeklySlots(availableSlots: Record<string, string[]>): Promise<WeeklySlotsResponse> {
    const response = await apiService.put<ApiDataResponse<WeeklySlotsResponse>, { availableSlots: Record<string, string[]> }>(
      '/settings/weekly-slots',
      { availableSlots }
    );
    return {
      ...response.data,
      defaultCapacity: response.data.defaultCapacity ?? APP_CONSTANTS.DEFAULT_SESSION_CAPACITY,
    };
  }

  async getWeeklyRosterSlots(day?: DayId): Promise<RosterSlotInfo[]> {
    const response = await apiService.get<ApiDataResponse<ApiRosterSlotInfo[]>>('/roster/slots', {
      params: day ? { day } : undefined,
    });
    return response.data.map((slot) => ({
      ...slot,
      enrolled: slot.enrolled?.map((person) => ({
        id: person.id,
        name: person.name,
        avatarUrl: person.avatarUrl ?? person.avatar,
      })),
    }));
  }
}

export const weeklySlotsService = new WeeklySlotsService();

export { WeeklySlotsService };
