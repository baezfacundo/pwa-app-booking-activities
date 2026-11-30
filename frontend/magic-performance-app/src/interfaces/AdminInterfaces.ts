// Interfaces for Admin Page
export interface ClassDay {
  id: string;
  name: string;
  enabled: boolean;
}

export interface AdminTimeSlot {
  id: string;
  time: string;
  day: string;
  enabled: boolean;
}

// Special dates interfaces
export interface NoClassDate {
  id: string;
  date: string; // ISO format: YYYY-MM-DD
  name: string; // Human-readable name, e.g., "Lunes 24 de Enero"
  reason?: string; // Optional reason for no class
  timeSlots?: string[]; // Optional slots for partial cancellation
}

export interface AdditionalActivityDate {
  id: string;
  date: string; // ISO format: YYYY-MM-DD
  name: string; // Human-readable name, e.g., "Sábado 3 de Enero"
  timeSlots: string[]; // Array of time strings, e.g., ["08:00", "09:00"]
}

export type AdminExceptionType = 'cancel' | 'extra';

export interface AdminException {
  id: string;
  date: string;
  exceptionType: AdminExceptionType;
  reason?: string;
  timeSlots?: string[];
  createdAt?: string;
}

export interface CreateAdminExceptionRequest {
  date: string;
  exceptionType: AdminExceptionType;
  reason?: string;
  timeSlots?: string[];
}

export interface AdminDayDetails {
  date: string; // YYYY-MM-DD
  regularSlots: string[];
  cancelException: AdminException | null;
  extraException: AdminException | null;
  isPast: boolean;
}