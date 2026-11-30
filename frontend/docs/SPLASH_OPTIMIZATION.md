# Splash Screen Image Optimization

## Problem
The splash screen images were taking a long time to load and sometimes wouldn't display before the app loaded. The splash screen images totaled approximately 20MB, which was too large for fast loading, especially on slower connections or mobile devices. Additionally, 12 of the 40 images were not being used (not referenced in index.html).

## Solution Implemented

### 1. Image Compression (Primary Optimization)
- **Tool**: Used `sharp` library for PNG optimization
- **Result**: Reduced splash screen directory size from ~20MB to ~8.1MB (58.82% reduction)
- **Quality**: Maintained high visual quality while significantly reducing file size
- **Script**: `optimize-splash-images.js` - can be run with `npm run optimize-splash`

### 2. Remove Unused Images
- **Analysis**: Identified 12 splash images not referenced in index.html
- **Result**: Removed unused images, reducing size from 8.1MB to 5.4MB (additional 2.7MB saved)
- **Final Count**: 28 images (down from 40 original images)

### 3. Build-time Compression
- **Tools**: Added `vite-plugin-compression` for both Gzip and Brotli compression
- **Configuration**: 
  - Compresses files larger than 10KB
  - Creates both `.gz` and `.br` versions for optimal server delivery
  - Works on JS, CSS, and other text-based assets
- **Note**: PNG images benefit less from gzip/brotli since they're already compressed by the PNG format

### 4. Service Worker Cache Optimization
- **Configuration**: Updated `maximumFileSizeToCacheInBytes` to 3MB
- **Result**: Allows larger optimized splash images to be cached properly
- **Benefit**: After first load, splash images are served from cache instantly

## Performance Impact

### Before Optimization
- Total splash images: ~20MB
- Service worker precache: ~22MB
- Slow loading, especially on mobile/slow connections
- Some splash images might not load in time

### After Optimization
- Total splash images: ~5.4MB (73% reduction, 28 images used out of 40 original)
- Service worker precache: ~7.96MB (64% reduction from ~22MB)
- Faster loading on all connections
- Better caching behavior
- Improved user experience

## How to Re-optimize Images

If new splash images are added or existing ones need re-optimization:

```bash
npm run optimize-splash
```

This will optimize all PNG images in the `public/splash` directory using the same compression settings.

## Technical Details

### Image Optimization Settings
```javascript
sharp(filePath)
  .png({
    quality: 85,
    compressionLevel: 9,
    adaptiveFiltering: true,
    palette: true
  })
```

### Compression Settings
- **Gzip**: Standard compression for broad compatibility
- **Brotli**: Better compression ratio, supported by modern browsers
- **Threshold**: 10KB minimum file size

## Server Configuration Recommendation

For optimal performance, ensure your web server:
1. Serves `.br` files when client supports Brotli (most modern browsers)
2. Falls back to `.gz` files for older browsers
3. Sets appropriate `Cache-Control` headers for splash images
4. Enables HTTP/2 for better parallel loading

## Maintenance

- The optimization script is idempotent - it can be run multiple times safely
- Original images are replaced with optimized versions
- Always keep a backup of original source images if high-res versions are needed for other purposes
