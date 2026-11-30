import { describe, expect, it } from 'vitest';
import {
  formatTrainingDate,
  getCurrentWeekRange,
  getDateForDayInCurrentWeek,
  isPastDate,
} from '../../helpers/dayUtils';

describe('formatTrainingDate', () => {
  it('returns a string for a valid date', () => {
    const result = formatTrainingDate('2025-12-22');
    expect(typeof result).toBe('string');
  });

  it('result contains the year as a number string for a valid date', () => {
    const result = formatTrainingDate('2025-12-22');
    expect(result).toContain('2025');
  });

  it('result is different from the input for a valid date (locale formatting applied)', () => {
    const input = '2025-12-22';
    const result = formatTrainingDate(input);
    expect(result).not.toBe(input);
  });

  it('handles January 1st correctly (first day of year)', () => {
    const result = formatTrainingDate('2025-01-01');
    expect(result).toContain('2025');
    expect(typeof result).toBe('string');
    expect(result).not.toBe('2025-01-01');
  });

  it('handles December 31st correctly (last day of year)', () => {
    const result = formatTrainingDate('2025-12-31');
    expect(result).toContain('2025');
    expect(typeof result).toBe('string');
    expect(result).not.toBe('2025-12-31');
  });

  it('handles a leap year date correctly (Feb 29)', () => {
    const result = formatTrainingDate('2024-02-29');
    expect(result).toContain('2024');
    expect(result).not.toBe('2024-02-29');
  });

  it('result is a non-empty string for any valid date', () => {
    const result = formatTrainingDate('2023-06-15');
    expect(result.length).toBeGreaterThan(0);
  });

  it('returns original string for invalid formats', () => {
    expect(formatTrainingDate('not-a-date')).toBe('not-a-date');
    expect(formatTrainingDate('2025/01/15')).toBe('2025/01/15');
    expect(formatTrainingDate('')).toBe('');
    expect(formatTrainingDate('2025-12')).toBe('2025-12');
    expect(formatTrainingDate('22-12-2025')).toBe('22-12-2025');
    expect(formatTrainingDate('2025-12-22T10:00:00')).toBe('2025-12-22T10:00:00');
    expect(formatTrainingDate('2025-12-22-extra')).toBe('2025-12-22-extra');
  });

  it('still returns a string when JavaScript normalizes out-of-range dates', () => {
    expect(typeof formatTrainingDate('2025-13-45')).toBe('string');
    expect(typeof formatTrainingDate('2025-00-01')).toBe('string');
  });
});

describe('weekly date helpers', () => {
  const baseDate = new Date(2026, 2, 25, 10, 0, 0, 0);

  it('gets the Monday-Sunday range for the current week', () => {
    const { startOfWeek, endOfWeek } = getCurrentWeekRange(baseDate);

    expect(startOfWeek.getFullYear()).toBe(2026);
    expect(startOfWeek.getMonth()).toBe(2);
    expect(startOfWeek.getDate()).toBe(23);
    expect(endOfWeek.getFullYear()).toBe(2026);
    expect(endOfWeek.getMonth()).toBe(2);
    expect(endOfWeek.getDate()).toBe(29);
  });

  it('maps a weekday id to its local ISO date inside the current week', () => {
    expect(getDateForDayInCurrentWeek('monday', baseDate)).toBe('2026-03-23');
    expect(getDateForDayInCurrentWeek('wednesday', baseDate)).toBe('2026-03-25');
    expect(getDateForDayInCurrentWeek('sunday', baseDate)).toBe('2026-03-29');
  });

  it('detects past dates relative to a provided current date', () => {
    expect(isPastDate('2026-03-24', baseDate)).toBe(true);
    expect(isPastDate('2026-03-25', baseDate)).toBe(false);
    expect(isPastDate('2026-03-26', baseDate)).toBe(false);
  });
});