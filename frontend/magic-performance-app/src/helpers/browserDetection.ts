/**
 * Browser Detection Utilities
 * Specifically for Safari/WebKit detection and feature support
 */

/**
 * Detects if the browser is Safari (including iOS Safari)
 * Note: This checks for Safari specifically, not just WebKit
 */
export function isSafari(): boolean {
  if (typeof window === 'undefined' || !window.navigator) {
    return false;
  }

  const userAgent = window.navigator.userAgent;
  const vendor = window.navigator.vendor;

  // Check for Safari: has Safari in UA, has Apple vendor, and does NOT have Chrome or Chromium
  const hasSafari = /Safari/.test(userAgent);
  const hasAppleVendor = /Apple Computer/.test(vendor);
  const notChrome = !/Chrome|CriOS|Chromium/.test(userAgent);

  return hasSafari && hasAppleVendor && notChrome;
}

/**
 * Detects if the browser is running on iOS (iPhone, iPad, iPod)
 */
export function isIOS(): boolean {
  if (typeof window === 'undefined' || !window.navigator) {
    return false;
  }

  const userAgent = window.navigator.userAgent;

  // Check for iOS devices
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return /iPhone|iPad|iPod/.test(userAgent) && !(window as any).MSStream;
}

/**
 * Detects if the browser is Safari on iOS specifically
 */
export function isIOSSafari(): boolean {
  return isSafari() && isIOS();
}

/**
 * Checks if the browser supports dynamic viewport units (dvh, dvw)
 */
export function supportsDynamicViewport(): boolean {
  if (typeof CSS === 'undefined' || !CSS.supports) {
    return false;
  }

  return CSS.supports('height', '100dvh');
}

/**
 * Checks if the browser supports large viewport units (lvh, lvw)
 */
export function supportsLargeViewport(): boolean {
  if (typeof CSS === 'undefined' || !CSS.supports) {
    return false;
  }

  return CSS.supports('height', '100lvh');
}

/**
 * Checks if the browser supports small viewport units (svh, svw)
 */
export function supportsSmallViewport(): boolean {
  if (typeof CSS === 'undefined' || !CSS.supports) {
    return false;
  }

  return CSS.supports('height', '100svh');
}

/**
 * Checks if the browser supports -webkit-fill-available
 */
export function supportsWebkitFillAvailable(): boolean {
  if (typeof CSS === 'undefined' || !CSS.supports) {
    return false;
  }

  return CSS.supports('height', '-webkit-fill-available');
}

/**
 * Gets the best supported viewport unit for height
 * Returns the most modern/appropriate unit based on browser support
 */
export function getBestViewportHeightUnit(): string {
  if (supportsDynamicViewport()) {
    return 'dvh';
  }
  if (supportsLargeViewport()) {
    return 'lvh';
  }
  if (supportsWebkitFillAvailable()) {
    return '-webkit-fill-available';
  }
  return 'vh';
}

/**
 * Gets the best supported viewport unit for width
 * Returns the most modern/appropriate unit based on browser support
 */
export function getBestViewportWidthUnit(): string {
  if (supportsDynamicViewport()) {
    return 'dvw';
  }
  if (supportsLargeViewport()) {
    return 'lvw';
  }
  return 'vw';
}

/**
 * Applies Safari-specific CSS class to document root if needed
 * Call this on app initialization
 */
export function applySafariClass(): void {
  if (typeof document === 'undefined') {
    return;
  }

  const root = document.documentElement;

  if (isSafari()) {
    root.classList.add('is-safari');
  }

  if (isIOS()) {
    root.classList.add('is-ios');
  }

  if (isIOSSafari()) {
    root.classList.add('is-ios-safari');
  }
}

/**
 * Sets a CSS custom property with the actual viewport height
 * Useful for fallback on older browsers
 * Call this on load and resize events
 */
export function setViewportHeightProperty(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  // Set --vh to 1% of actual viewport height
  const vh = window.innerHeight * 0.01;
  document.documentElement.style.setProperty('--vh', `${vh}px`);

  // Set --vw to 1% of actual viewport width
  const vw = window.innerWidth * 0.01;
  document.documentElement.style.setProperty('--vw', `${vw}px`);
}
