import { describe, it, expect } from 'vitest';
import { formatTrainingDate } from '../dateFormatting';

describe('formatTrainingDate', () => {
  it('returns a formatted Spanish date string for a valid date', () => {
    // 2025-12-22 is a Monday (lunes)
    const result = formatTrainingDate('2025-12-22');
    expect(result).toContain('2025');
    expect(result).toContain('22');
    // Should include the full month name in Spanish
    expect(result).toContain('diciembre');
  });

  it('includes the weekday name in the output', () => {
    // 2025-12-22 is a Monday (lunes) in Spanish
    const result = formatTrainingDate('2025-12-22');
    expect(result).toContain('lunes');
  });

  it('returns the original string for an invalid date format', () => {
    const invalid = 'not-a-date';
    expect(formatTrainingDate(invalid)).toBe(invalid);
  });

  it('returns the original string for a partial date format', () => {
    const partial = '2025-12';
    expect(formatTrainingDate(partial)).toBe(partial);
  });

  it('returns the original string for an empty string', () => {
    expect(formatTrainingDate('')).toBe('');
  });

  it('correctly formats January 1st', () => {
    const result = formatTrainingDate('2025-01-01');
    expect(result).toContain('enero');
    expect(result).toContain('2025');
    expect(result).toContain('01');
  });

  it('correctly formats a date in June', () => {
    const result = formatTrainingDate('2025-06-15');
    expect(result).toContain('junio');
    expect(result).toContain('15');
  });

  it('pads single-digit months and days correctly', () => {
    const result = formatTrainingDate('2025-03-05');
    expect(result).toContain('marzo');
    expect(result).toContain('05');
  });
});
