# Safari/WebKit Viewport Fixes

## Problem
Users reported that the website appears very small in Safari, especially on iOS devices and when running as a PWA (Progressive Web App). This is a well-known Safari/WebKit viewport sizing issue.

## Root Causes
1. **Viewport Meta Tag**: Safari requires specific viewport configuration to display properly
2. **Viewport Units**: Older Safari versions don't support modern viewport units like `dvh`, `lvh`
3. **PWA Mode**: Safari behaves differently when the app is installed as a PWA vs running in browser
4. **iOS Safe Areas**: Devices with notches (iPhone X and newer) require special handling
5. **Dynamic UI**: Safari's address bar shows/hides dynamically, changing viewport height

## Solutions Implemented

### 1. Optimized Viewport Meta Tag (`index.html`)
```html
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover, minimum-scale=1.0, maximum-scale=5.0" />
```
- `width=device-width`: Matches device screen width
- `initial-scale=1.0`: Prevents initial zoom
- `viewport-fit=cover`: Ensures full screen usage on notched devices
- `minimum-scale=1.0, maximum-scale=5.0`: Allows zoom for accessibility (required for App Store)

### 2. Multi-Layer Viewport Height Fallback Strategy
We use a cascading fallback approach for viewport height across all CSS files:

```css
min-height: 100vh;                              /* Standard fallback */
min-height: -webkit-fill-available;             /* Safari iOS < 17 */
min-height: 100lvh;                              /* Large viewport (Safari 17+) */
min-height: 100dvh;                              /* Dynamic viewport (Safari 17+) */
min-height: calc(var(--vh, 1vh) * 100);         /* JS-based fallback for oldest browsers */
```

**Viewport Unit Explanation:**
- `vh`: Standard viewport height (can extend under address bar)
- `-webkit-fill-available`: WebKit-specific, fills available space in container
- `lvh` (Large Viewport Height): Always full height, even with browser UI
- `dvh` (Dynamic Viewport Height): Adapts as browser UI shows/hides
- `--vh`: CSS custom property set via JavaScript for maximum compatibility

### 3. Browser Detection (`browserDetection.ts`)
New utility functions for detecting Safari and checking feature support:

- `isSafari()`: Detects Safari browser
- `isIOS()`: Detects iOS devices
- `isIOSSafari()`: Detects Safari on iOS specifically
- `supportsDynamicViewport()`: Checks for `dvh`/`dvw` support
- `supportsLargeViewport()`: Checks for `lvh`/`lvw` support
- `applySafariClass()`: Adds CSS classes to `<html>` for targeted styling
- `setViewportHeightProperty()`: Sets `--vh` CSS custom property

### 4. Safari-Specific CSS Classes
JavaScript automatically adds these classes to the `<html>` element:
- `.is-safari`: Applied when Safari is detected
- `.is-ios`: Applied when iOS is detected
- `.is-ios-safari`: Applied when Safari on iOS is detected

These classes enable targeted CSS fixes without affecting other browsers.

### 5. Safari-Specific CSS Fixes (`safari-fixes.css`)
Dedicated stylesheet with Safari/WebKit-specific optimizations:

- Hardware acceleration for smoother animations
- Input zoom prevention (16px font-size minimum on iOS)
- Fixed positioning fixes
- Touch handling improvements
- Safe area inset handling
- Material-UI component optimizations
- Backdrop-filter support
- Smooth scrolling

### 6. Feature Detection with @supports
Using CSS `@supports` for progressive enhancement:

```css
@supports (height: 100dvh) {
  /* Modern Safari 17+ */
}

@supports (height: 100lvh) and (not (height: 100dvh)) {
  /* Safari 17+ without dvh */
}

@supports (height: -webkit-fill-available) and (not (height: 100lvh)) {
  /* Older Safari */
}
```

### 7. Initialization in `main.tsx`
Browser detection and viewport property initialization on app load:

```typescript
applySafariClass();
setViewportHeightProperty();
window.addEventListener('resize', setViewportHeightProperty);
window.addEventListener('orientationchange', setViewportHeightProperty);
```

## Push Notification Fix for iOS PWA

### Problem

On iOS when the app is installed as a PWA, enabling push notifications failed with a generic activation error even though the permission flow completed successfully.

### Root Cause

`pushManager.subscribe` in Safari/iOS requires `applicationServerKey` to be a `BufferSource`-compatible `Uint8Array`. The previous implementation returned an `ArrayBuffer` from `urlBase64ToUint8Array`, which Safari rejected during subscription initialization.

### Fix

`urlBase64ToUint8Array` now returns a `Uint8Array` (the typed array view) rather than the underlying `ArrayBuffer`:

```typescript
// Before – returned the backing ArrayBuffer
function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  // ...
  return buffer;
}

// After – returns the Uint8Array view, compatible with BufferSource on Safari/iOS
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  // ...
  return view;
}
```

The VAPID key is then passed directly to `pushManager.subscribe`:

```typescript
subscription = await registration.pushManager.subscribe({
  userVisibleOnly: true,
  applicationServerKey: urlBase64ToUint8Array(this.vapidPublicKey) as BufferSource,
});
```

### Testing Push Notifications on iOS PWA

1. Install the app to the Home Screen on iPhone/iPad.
2. Open from the Home Screen (standalone mode).
3. Navigate to Settings and enable push notifications.
4. Verify the opt-in completes without an activation error.
5. Send a test notification and confirm it is received.

---

## Browser Support

| Feature | Safari 17+ | Safari 16 | Safari 15.4–15.6 | Safari ≤15.3 |
|---------|------------|-----------|-------------------|--------------|
| dvh/dvw | ✅ | ✅ | ✅ | ❌ |
| lvh/lvw | ✅ | ✅ | ✅ | ❌ |
| svh/svw | ✅ | ✅ | ✅ | ❌ |
| -webkit-fill-available | ✅ | ✅ | ✅ | ✅ |
| viewport-fit | ✅ | ✅ | ✅ | ✅ |
| env(safe-area-inset-*) | ✅ | ✅ | ✅ | ✅ |

## Testing Recommendations

### Desktop Safari
1. Open the site in Safari (macOS)
2. Test at different window sizes
3. Verify text and UI elements are properly sized

### iOS Safari (Browser Mode)
1. Open in Safari on iPhone/iPad
2. Test in portrait and landscape
3. Scroll to hide/show address bar
4. Verify no layout shift or sizing issues

### iOS PWA (Standalone Mode)
1. Add to Home Screen on iPhone/iPad
2. Open from Home Screen
3. Verify full-screen display without Safari UI
4. Test safe area insets on notched devices (iPhone X+)
5. Test rotation behavior

### Specific Test Cases
- ✅ No horizontal scrolling
- ✅ Content fills entire viewport
- ✅ Input fields don't cause zoom on focus
- ✅ Navigation bar stays visible
- ✅ No content hidden behind notch/safe areas
- ✅ Layout stable during address bar show/hide
- ✅ Touch targets are properly sized (min 44x44px)

## Files Modified

1. **index.html** - Updated viewport meta tag
2. **src/index.css** - Added multi-layer viewport fallbacks and Safari-specific rules
3. **src/theme/global.css** - Updated body min-height with fallback strategy
4. **src/theme/safari-fixes.css** - New file with comprehensive Safari fixes
5. **src/helpers/browserDetection.ts** - New utility for browser detection
6. **src/main.tsx** - Initialize Safari detection and viewport properties

## References

- [Apple Developer - Configuring the Viewport](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/UsingtheViewport/UsingtheViewport.html)
- [web.dev - The large, small, and dynamic viewport units](https://web.dev/blog/viewport-units)
- [Can I use - Viewport unit variants](https://caniuse.com/viewport-unit-variants)
- [WebKit - Viewport Units](https://webkit.org/blog/7929/designing-websites-for-iphone-x/)

## Future Considerations

- Monitor Safari updates for new features and deprecations
- Consider removing -webkit-fill-available once Safari 17+ adoption is high enough
- Test on new iOS devices with different screen configurations
- Keep viewport meta tag settings aligned with PWA best practices
