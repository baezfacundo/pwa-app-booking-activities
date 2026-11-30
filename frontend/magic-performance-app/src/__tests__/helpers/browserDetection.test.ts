import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  isSafari,
  isIOS,
  isIOSSafari,
  supportsDynamicViewport,
  getBestViewportHeightUnit,
  applySafariClass,
  setViewportHeightProperty,
} from '../../helpers/browserDetection';

// ── Helpers to stub navigator UA / vendor ────────────────────────────────────

function stubNavigator(userAgent: string, vendor: string) {
  vi.stubGlobal('navigator', {
    userAgent,
    vendor,
  });
}

// ── isSafari ─────────────────────────────────────────────────────────────────

describe('isSafari', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns true for a typical Safari UA with Apple vendor', () => {
    stubNavigator(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
      'Apple Computer, Inc.',
    );
    expect(isSafari()).toBe(true);
  });

  it('returns false for Chrome (has Chrome in UA)', () => {
    stubNavigator(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Google Inc.',
    );
    expect(isSafari()).toBe(false);
  });

  it('returns false for Firefox (no Safari in UA)', () => {
    stubNavigator(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:120.0) Gecko/20100101 Firefox/120.0',
      '',
    );
    expect(isSafari()).toBe(false);
  });

  it('returns false when UA contains CriOS (Chrome on iOS)', () => {
    stubNavigator(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.0.0 Mobile/15E148 Safari/604.1',
      'Apple Computer, Inc.',
    );
    expect(isSafari()).toBe(false);
  });

  it('returns false when vendor is not Apple', () => {
    stubNavigator(
      'Mozilla/5.0 AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
      'Google Inc.',
    );
    expect(isSafari()).toBe(false);
  });
});

// ── isIOS ─────────────────────────────────────────────────────────────────────

describe('isIOS', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns true for iPhone UA', () => {
    stubNavigator(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      'Apple Computer, Inc.',
    );
    expect(isIOS()).toBe(true);
  });

  it('returns true for iPad UA', () => {
    stubNavigator(
      'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      'Apple Computer, Inc.',
    );
    expect(isIOS()).toBe(true);
  });

  it('returns true for iPod UA', () => {
    stubNavigator(
      'Mozilla/5.0 (iPod touch; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/604.5.6 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      'Apple Computer, Inc.',
    );
    expect(isIOS()).toBe(true);
  });

  it('returns false for macOS Safari UA (no iPhone/iPad/iPod)', () => {
    stubNavigator(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
      'Apple Computer, Inc.',
    );
    expect(isIOS()).toBe(false);
  });

  it('returns false for Chrome desktop UA', () => {
    stubNavigator(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
      'Google Inc.',
    );
    expect(isIOS()).toBe(false);
  });
});

// ── isIOSSafari ───────────────────────────────────────────────────────────────

describe('isIOSSafari', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns true for an iPhone running Safari', () => {
    stubNavigator(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      'Apple Computer, Inc.',
    );
    expect(isIOSSafari()).toBe(true);
  });

  it('returns false for macOS Safari (is Safari but not iOS)', () => {
    stubNavigator(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
      'Apple Computer, Inc.',
    );
    expect(isIOSSafari()).toBe(false);
  });

  it('returns false for Chrome on iOS (is iOS but not Safari)', () => {
    stubNavigator(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.0.0 Mobile/15E148 Safari/604.1',
      'Apple Computer, Inc.',
    );
    expect(isIOSSafari()).toBe(false);
  });
});

// ── supportsDynamicViewport ───────────────────────────────────────────────────

describe('supportsDynamicViewport', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns true when CSS.supports("height", "100dvh") is true', () => {
    vi.stubGlobal('CSS', { supports: vi.fn().mockReturnValue(true) });
    expect(supportsDynamicViewport()).toBe(true);
  });

  it('returns false when CSS.supports("height", "100dvh") is false', () => {
    vi.stubGlobal('CSS', { supports: vi.fn().mockReturnValue(false) });
    expect(supportsDynamicViewport()).toBe(false);
  });

  it('returns false when CSS is undefined', () => {
    vi.stubGlobal('CSS', undefined);
    expect(supportsDynamicViewport()).toBe(false);
  });
});

// ── getBestViewportHeightUnit ─────────────────────────────────────────────────

describe('getBestViewportHeightUnit', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns "dvh" when dynamic viewport is supported', () => {
    vi.stubGlobal('CSS', { supports: vi.fn().mockReturnValue(true) });
    expect(getBestViewportHeightUnit()).toBe('dvh');
  });

  it('returns "lvh" when only large viewport is supported', () => {
    const supportsMap: Record<string, boolean> = {
      '100dvh': false,
      '100lvh': true,
      '-webkit-fill-available': false,
    };
    vi.stubGlobal('CSS', {
      supports: vi.fn((_prop: string, value: string) => supportsMap[value] ?? false),
    });
    expect(getBestViewportHeightUnit()).toBe('lvh');
  });

  it('returns "-webkit-fill-available" when only that is supported', () => {
    const supportsMap: Record<string, boolean> = {
      '100dvh': false,
      '100lvh': false,
      '-webkit-fill-available': true,
    };
    vi.stubGlobal('CSS', {
      supports: vi.fn((_prop: string, value: string) => supportsMap[value] ?? false),
    });
    expect(getBestViewportHeightUnit()).toBe('-webkit-fill-available');
  });

  it('returns "vh" as ultimate fallback when nothing is supported', () => {
    vi.stubGlobal('CSS', { supports: vi.fn().mockReturnValue(false) });
    expect(getBestViewportHeightUnit()).toBe('vh');
  });
});

// ── applySafariClass ──────────────────────────────────────────────────────────

describe('applySafariClass', () => {
  beforeEach(() => {
    // Clean up any classes added by a previous test
    document.documentElement.classList.remove('is-safari', 'is-ios', 'is-ios-safari');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.classList.remove('is-safari', 'is-ios', 'is-ios-safari');
  });

  it('adds "is-safari" and "is-ios" and "is-ios-safari" classes for iOS Safari UA', () => {
    stubNavigator(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      'Apple Computer, Inc.',
    );
    applySafariClass();
    expect(document.documentElement.classList.contains('is-safari')).toBe(true);
    expect(document.documentElement.classList.contains('is-ios')).toBe(true);
    expect(document.documentElement.classList.contains('is-ios-safari')).toBe(true);
  });

  it('adds "is-safari" only (not ios classes) for macOS Safari', () => {
    stubNavigator(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
      'Apple Computer, Inc.',
    );
    applySafariClass();
    expect(document.documentElement.classList.contains('is-safari')).toBe(true);
    expect(document.documentElement.classList.contains('is-ios')).toBe(false);
    expect(document.documentElement.classList.contains('is-ios-safari')).toBe(false);
  });

  it('adds no classes for a non-Safari/non-iOS Chrome UA', () => {
    stubNavigator(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
      'Google Inc.',
    );
    applySafariClass();
    expect(document.documentElement.classList.contains('is-safari')).toBe(false);
    expect(document.documentElement.classList.contains('is-ios')).toBe(false);
    expect(document.documentElement.classList.contains('is-ios-safari')).toBe(false);
  });
});

// ── setViewportHeightProperty ─────────────────────────────────────────────────

describe('setViewportHeightProperty', () => {
  afterEach(() => {
    document.documentElement.style.removeProperty('--vh');
    document.documentElement.style.removeProperty('--vw');
  });

  it('sets --vh CSS custom property on document.documentElement', () => {
    setViewportHeightProperty();
    const vh = document.documentElement.style.getPropertyValue('--vh');
    expect(vh).toBeTruthy();
    expect(vh).toMatch(/px$/);
  });

  it('sets --vw CSS custom property on document.documentElement', () => {
    setViewportHeightProperty();
    const vw = document.documentElement.style.getPropertyValue('--vw');
    expect(vw).toBeTruthy();
    expect(vw).toMatch(/px$/);
  });

  it('--vh value equals 1% of window.innerHeight', () => {
    setViewportHeightProperty();
    const expected = `${window.innerHeight * 0.01}px`;
    expect(document.documentElement.style.getPropertyValue('--vh')).toBe(expected);
  });

  it('--vw value equals 1% of window.innerWidth', () => {
    setViewportHeightProperty();
    const expected = `${window.innerWidth * 0.01}px`;
    expect(document.documentElement.style.getPropertyValue('--vw')).toBe(expected);
  });
});
