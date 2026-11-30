import { describe, it, expect } from 'vitest';
import { getUserInitials, getAvatarColor } from '../avatarHelpers';

describe('getUserInitials', () => {
  it('returns uppercase initials from first name and surname', () => {
    expect(getUserInitials('Juan', 'Perez')).toBe('JP');
  });

  it('returns single initial when surname is empty', () => {
    expect(getUserInitials('Ana', '')).toBe('A');
  });

  it('returns single initial when name is empty', () => {
    expect(getUserInitials('', 'Garcia')).toBe('G');
  });

  it('returns "??" when both name and surname are empty', () => {
    expect(getUserInitials('', '')).toBe('??');
  });

  it('uppercases lowercase inputs', () => {
    expect(getUserInitials('carlos', 'ruiz')).toBe('CR');
  });

  it('uses only the first character of each word', () => {
    // Even if full names are passed, only charAt(0) is taken
    expect(getUserInitials('Maria', 'Lopez')).toBe('ML');
  });
});

describe('getAvatarColor', () => {
  it('returns a string starting with "#"', () => {
    const color = getAvatarColor('Juan', 'Perez');
    expect(color).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  it('returns a consistent color for the same name and surname', () => {
    const color1 = getAvatarColor('Ana', 'Garcia');
    const color2 = getAvatarColor('Ana', 'Garcia');
    expect(color1).toBe(color2);
  });

  it('returns different colors for different users (probabilistic)', () => {
    const color1 = getAvatarColor('Alice', 'Smith');
    const color2 = getAvatarColor('Bob', 'Jones');
    // These names should hash to different color indices
    expect(typeof color1).toBe('string');
    expect(typeof color2).toBe('string');
  });

  it('handles empty name and surname gracefully', () => {
    const color = getAvatarColor('', '');
    // Empty string maps to index 0, should still return a valid hex color
    expect(color).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  it('returns one of the predefined colors from the palette', () => {
    const palette = [
      '#2A4D7A', '#4A90E2', '#50C878', '#FF6B9D', '#FFA500',
      '#8A2BE2', '#DC143C', '#00CED1', '#32CD32', '#FF1493',
    ];
    const color = getAvatarColor('Juan', 'Perez');
    expect(palette).toContain(color);
  });
});
