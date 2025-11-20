# Image Optimization Guide

## Quick Optimization Options

### Option 1: Use Online Tools (Fastest)
1. Visit https://squoosh.app/ or https://tinypng.com/
2. Upload your images from `public/images/`
3. Set quality to 80-85%
4. Convert to WebP format
5. Replace original images

### Option 2: Use ImageMagick (Command Line)

Install ImageMagick:
```bash
# Windows (using chocolatey)
choco install imagemagick

# Mac
brew install imagemagick

# Linux
sudo apt-get install imagemagick
```

Run optimization:
```bash
# Navigate to public/images directory
cd public/images

# Convert and compress all JPGs to WebP (80% quality)
for file in *.jpg; do
  magick "$file" -quality 80 "${file%.jpg}.webp"
done
```

### Option 3: Automated Node Script

Create a script to automate optimization (requires sharp package):

```bash
npm install --save-dev sharp
```

Then create `scripts/optimize-images.js`:
```javascript
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const inputDir = path.join(__dirname, '../public/images');
const outputDir = path.join(__dirname, '../public/images-optimized');

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir);
}

fs.readdirSync(inputDir).forEach(file => {
  if (file.match(/\.(jpg|jpeg|png)$/i)) {
    sharp(path.join(inputDir, file))
      .webp({ quality: 80 })
      .toFile(path.join(outputDir, file.replace(/\.(jpg|jpeg|png)$/i, '.webp')))
      .then(() => console.log(`Optimized: ${file}`))
      .catch(err => console.error(`Error: ${file}`, err));
  }
});
```

Run: `node scripts/optimize-images.js`

## Expected Results

- **Size Reduction**: 60-80% smaller files
- **Format**: WebP (better compression than JPG)
- **Quality**: Visually identical at 80% quality
- **Load Time**: 3-5x faster initial load

## After Optimization

Update image paths in `src/components/PageFlipBook.tsx`:
```typescript
const IMAGES = [
  "/images/1.webp",  // Changed from .jpg
  "/images/2.webp",
  // ... etc
];
```
