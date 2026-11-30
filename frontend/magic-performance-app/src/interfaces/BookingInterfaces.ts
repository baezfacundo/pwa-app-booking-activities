// Interfaces for Booking System
export interface TimeSlot {
  id: string;
  time: string;
  capacity: number;
  enrolled: Array<{
    id: string;
    name: string;
    avatarUrl?: string;
  }>;
}

export interface BookingData {
  day: string;
  timeSlot: TimeSlot | null;
}

export interface UserBooking {
  id: string;
  day: string;
  time: string;
  date: string;
  status: "confirmed" | "pending" | "completed" | "cancelled";
}

export interface WeeklySlotsResponse {
  id: string;
  type: 'weeklySlots';
  defaultCapacity: number;
  availableSlots: Record<string, string[]>;
}

export interface RosterSlotInfo {
  day: string;
  time: string;
  capacity: number;
  totalUsers: number;
  enrolled?: Array<{ id: string; name: string; avatarUrl?: string }>;
}
