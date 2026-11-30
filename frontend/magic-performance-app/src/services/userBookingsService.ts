import type { UserBooking } from '../interfaces/BookingInterfaces';
import { apiService } from './apiService';

type ApiDataResponse<T> = {
  data: T;
  timestamp: string;
  version?: string;
};

class UserBookingsService {
  async getCurrentUserBookings(): Promise<UserBooking[]> {
    const response = await apiService.get<ApiDataResponse<UserBooking[]>>('/users/me/bookings');
    return response.data;
  }

  async getUserBookingsByMonth(month: string): Promise<UserBooking[]> {
    const response = await apiService.get<ApiDataResponse<UserBooking[]>>(`/users/me/bookings?month=${encodeURIComponent(month)}`);
    return response.data;
  }
}

export const userBookingsService = new UserBookingsService();

export { UserBookingsService };
