import { describe, expect, it, vi, afterEach } from 'vitest';
import { generateMagicPassword } from '../../helpers/passwordUtils';

describe('passwordUtils', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns a password with Magic prefix and exactly 4 digits', () => {
    const password = generateMagicPassword();
    expect(password).toMatch(/^Magic\d{4}$/);
  });

  it('zero-pads the numeric suffix', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.0001); // floor(1) => "0001"
    expect(generateMagicPassword()).toBe('Magic0001');
  });
});
