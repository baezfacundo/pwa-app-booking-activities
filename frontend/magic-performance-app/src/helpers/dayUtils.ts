export const DAYS_OF_WEEK = [
  { id: 'monday', name: 'Lunes' },
  { id: 'tuesday', name: 'Martes' },
  { id: 'wednesday', name: 'Miércoles' },
  { id: 'thursday', name: 'Jueves' },
  { id: 'friday', name: 'Viernes' },
  { id: 'saturday', name: 'Sábado' },
  { id: 'sunday', name: 'Domingo' },
] as const;

export type DayId = (typeof DAYS_OF_WEEK)[number]['id'];
export type DayName = (typeof DAYS_OF_WEEK)[number]['name'];

export const DAY_NAME_BY_ID = DAYS_OF_WEEK.reduce<Record<DayId, DayName>>((dayMap, { id, name }) => {
  dayMap[id] = name;
  return dayMap;
}, {} as Record<DayId, DayName>);

export const DAY_ID_BY_NAME = DAYS_OF_WEEK.reduce<Record<DayName, DayId>>((dayMap, { id, name }) => {
  dayMap[name] = id;
  return dayMap;
}, {} as Record<DayName, DayId>);

export const DAY_INDEX_BY_ID = DAYS_OF_WEEK.reduce<Record<DayId | 'sunday', number>>((dayMap, { id }, index) => {
  dayMap[id] = index + 1;
  return dayMap;
}, { sunday: 0 } as Record<DayId | 'sunday', number>);

export const DAY_NAMES_SUNDAY_FIRST = [
  DAY_NAME_BY_ID.sunday,
  DAY_NAME_BY_ID.monday,
  DAY_NAME_BY_ID.tuesday,
  DAY_NAME_BY_ID.wednesday,
  DAY_NAME_BY_ID.thursday,
  DAY_NAME_BY_ID.friday,
  DAY_NAME_BY_ID.saturday,
] as const;

export const DEFAULT_WEEKLY_SCHEDULE = DAYS_OF_WEEK.reduce<Record<string, string | null>>((schedule, { name }) => {
  schedule[name] = null;
  return schedule;
}, {});

export const AVAILABLE_DAYS = [DAY_NAME_BY_ID.monday, DAY_NAME_BY_ID.wednesday] as const;

export const formatDateAsLocalIso = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export function parseLocalIsoDate(dateString: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const localDate = new Date(year, month - 1, day);

  return Number.isNaN(localDate.getTime()) ? null : localDate;
}

export const getDayOfWeekIndex = (dayId: string): number => {
  return DAY_INDEX_BY_ID[dayId as keyof typeof DAY_INDEX_BY_ID] || 0;
};

export const getCurrentWeekRange = (baseDate: Date = new Date()) => {
  const currentDay = baseDate.getDay();
  const daysToMonday = currentDay === 0 ? -6 : 1 - currentDay;

  const startOfWeek = new Date(baseDate);
  startOfWeek.setDate(baseDate.getDate() + daysToMonday);
  startOfWeek.setHours(0, 0, 0, 0);

  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);
  endOfWeek.setHours(23, 59, 59, 999);

  return { startOfWeek, endOfWeek };
};

export const isPastDate = (dateString: string, today: Date = new Date()): boolean => {
  const [yearString, monthString, dayString] = dateString.split('-');
  const year = Number(yearString);
  const month = Number(monthString);
  const day = Number(dayString);

  const date = new Date(year, month - 1, day);
  date.setHours(0, 0, 0, 0);

  const normalizedToday = new Date(today);
  normalizedToday.setHours(0, 0, 0, 0);

  return date < normalizedToday;
};

export const getDateForDayInCurrentWeek = (dayId: string, baseDate: Date = new Date()): string | null => {
  const { startOfWeek } = getCurrentWeekRange(baseDate);
  const targetDayIndex = getDayOfWeekIndex(dayId);

  const resultDate = new Date(startOfWeek);
  const daysToAdd = targetDayIndex === 0 ? 6 : targetDayIndex - 1;
  resultDate.setDate(startOfWeek.getDate() + daysToAdd);

  return formatDateAsLocalIso(resultDate);
};

export function formatTrainingDate(dateString: string): string {
  const localDate = parseLocalIsoDate(dateString);

  if (!localDate) {
    return dateString;
  }

  return localDate.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

/** Abbreviated day labels (e.g. 'Lun', 'Mar', …) keyed by day id */
export const DAY_LABELS_SHORT: Record<string, string> = {
  monday: 'Lun',
  tuesday: 'Mar',
  wednesday: 'Mié',
  thursday: 'Jue',
  friday: 'Vie',
  saturday: 'Sáb',
  sunday: 'Dom',
};

/**
 * Calculates the age in complete years from a birth date string (ISO format).
 * Returns 0 if the date is invalid.
 */
export function calculateAge(birthDate: string): number {
  const birth = parseLocalIsoDate(birthDate);
  if (!birth) return 0;

  const today = new Date();
  const age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    return age - 1;
  }
  return age;
}