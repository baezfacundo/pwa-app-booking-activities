import { DAYS_OF_WEEK } from './dayUtils';
import type { ClassDay, AdminTimeSlot } from '../interfaces/AdminInterfaces';

export function buildClassDaysFromAvailableSlots(availableSlots: Record<string, string[]>): ClassDay[] {
  return DAYS_OF_WEEK
    .filter((day) => Array.isArray(availableSlots[day.id]))
    .map((day) => ({
      id: day.id,
      name: day.name,
      enabled: true,
    }));
}

export function buildTimeSlotsFromAvailableSlots(availableSlots: Record<string, string[]>): AdminTimeSlot[] {
  return Object.entries(availableSlots)
    .reduce<AdminTimeSlot[]>((slots, [dayId, times]) => {
      times.forEach((time) => {
        slots.push({
          id: `${dayId}-${time}`,
          time,
          day: dayId,
          enabled: true,
        });
      });

      return slots;
    }, [])
    .sort((left, right) => {
      const dayCompare = left.day.localeCompare(right.day);
      return dayCompare !== 0 ? dayCompare : left.time.localeCompare(right.time);
    });
}

export function buildAvailableSlots(classDays: ClassDay[], timeSlots: AdminTimeSlot[]): Record<string, string[]> {
  const enabledDayIds = new Set(classDays.filter((day) => day.enabled).map((day) => day.id));
  const availableSlots: Record<string, string[]> = {};

  classDays.forEach((day) => {
    if (day.enabled) {
      availableSlots[day.id] = [];
    }
  });

  timeSlots.forEach((timeSlot) => {
    if (!timeSlot.enabled || !enabledDayIds.has(timeSlot.day)) {
      return;
    }

    if (!availableSlots[timeSlot.day]) {
      availableSlots[timeSlot.day] = [];
    }

    availableSlots[timeSlot.day].push(timeSlot.time);
  });

  Object.keys(availableSlots).forEach((dayId) => {
    availableSlots[dayId] = Array.from(new Set(availableSlots[dayId])).sort();
  });

  return availableSlots;
}