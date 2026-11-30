import sharp from 'sharp';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SPLASH_DIR = path.join(__dirname, 'public', 'splash');

// PNG optimization settings - adjust these for different quality/size tradeoffs
const PNG_OPTIMIZATION = {
  quality: 85,
  compressionLevel: 9,
  adaptiveFiltering: true,
  palette: true
};

async function optimizeImage(filePath) {
  const fileName = path.basename(filePath);
  console.log(`Optimizing ${fileName}...`);
  
  try {
    const originalStats = await fs.stat(filePath);
    const originalSize = originalStats.size;
    
    // Read the original image
    const image = sharp(filePath);
    const metadata = await image.metadata();
    
    // Create temporary file path using path.join for safety
    const tmpPath = path.join(path.dirname(filePath), `${fileName}.tmp`);
    
    // Optimize with high quality PNG compression
    await image
      .png(PNG_OPTIMIZATION)
      .toFile(tmpPath);
    
    // Replace original with optimized version
    await fs.rename(tmpPath, filePath);
    
    const newStats = await fs.stat(filePath);
    const newSize = newStats.size;
    const savings = ((originalSize - newSize) / originalSize * 100).toFixed(2);
    
    console.log(`  ${fileName}: ${(originalSize / 1024).toFixed(2)}KB -> ${(newSize / 1024).toFixed(2)}KB (${savings}% reduction)`);
    
    return {
      file: fileName,
      originalSize,
      newSize,
      savings: parseFloat(savings)
    };
  } catch (error) {
    console.error(`Error optimizing ${fileName}:`, error);
    return null;
  }
}

async function main() {
  console.log('Starting splash image optimization...\n');
  
  try {
    const files = await fs.readdir(SPLASH_DIR);
    const pngFiles = files.filter(file => file.endsWith('.png'));
    
    console.log(`Found ${pngFiles.length} PNG files to optimize.\n`);
    
    let totalOriginalSize = 0;
    let totalNewSize = 0;
    
    for (const file of pngFiles) {
      const filePath = path.join(SPLASH_DIR, file);
      const result = await optimizeImage(filePath);
      
      if (result) {
        totalOriginalSize += result.originalSize;
        totalNewSize += result.newSize;
      }
    }
    
    const totalSavings = ((totalOriginalSize - totalNewSize) / totalOriginalSize * 100).toFixed(2);
    
    console.log('\n=== Optimization Summary ===');
    console.log(`Total original size: ${(totalOriginalSize / 1024 / 1024).toFixed(2)}MB`);
    console.log(`Total new size: ${(totalNewSize / 1024 / 1024).toFixed(2)}MB`);
    console.log(`Total savings: ${totalSavings}%`);
    console.log(`Files optimized: ${pngFiles.length}`);
    
  } catch (error) {
    console.error('Error during optimization:', error);
    process.exit(1);
  }
}

main();
