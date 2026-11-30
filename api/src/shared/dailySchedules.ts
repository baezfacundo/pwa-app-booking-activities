export type DailyScheduleDayOfWeek =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export type DailyScheduleSlotStatus = 'active' | 'cancelled';

export type DailyScheduleEnrollType = 'default' | 'manual';

export interface DailyScheduleUser {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  enrollType: DailyScheduleEnrollType;
  enrolled?: boolean;
  cancelled?: boolean;
}

export interface DailyScheduleSlot {
  status: DailyScheduleSlotStatus;
  capacity: number;
  reason?: string;
  users: DailyScheduleUser[];
  totalUsers: number;
}

export interface DailyScheduleDocument {
  id: string;
  date: string;
  dayOfWeek: DailyScheduleDayOfWeek;
  slots: Record<string, DailyScheduleSlot>;
  updatedAt: string;
}