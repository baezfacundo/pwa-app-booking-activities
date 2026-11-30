import type { UserBooking } from '../interfaces/BookingInterfaces';
import { apiService } from './apiService';

interface ApiEnvelope<T> {
  data: T;
  timestamp: string;
  version: string;
}

interface UpcomingBookingResponse {
  date: string;
  slotKey: string;
  time: string;
  movementType: 'enroll' | 'cancel';
}

function isCancelledMovementType(value: UpcomingBookingResponse['movementType']): boolean {
  return value === 'cancel';
}

function formatBookingDay(date: string): string {
  const weekday = new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00.000Z`));

  return weekday.charAt(0).toUpperCase() + weekday.slice(1);
}

function mapUpcomingBookingToUserBooking(booking: UpcomingBookingResponse): UserBooking {
  return {
    id: booking.slotKey,
    day: formatBookingDay(booking.date),
    time: booking.time,
    date: booking.date,
    status: isCancelledMovementType(booking.movementType) ? 'cancelled' : 'confirmed',
  };
}

class BookingService {
  private readonly baseUrl = '/users/me/upcoming-bookings';

  async getUpcomingBookings(fromDate?: string): Promise<UserBooking[]> {
    const response = await apiService.get<ApiEnvelope<UpcomingBookingResponse[]>>(this.baseUrl, {
      params: fromDate ? { fromDate } : undefined,
    });

    return response.data.map(mapUpcomingBookingToUserBooking);
  }
}

export const bookingService = new BookingService();
export { BookingService };