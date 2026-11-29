import fs from 'fs';
import path from 'path';

console.log('--- VERIFYING HARDENED CANVAS EXPORT IN IMAGECROPMODAL ---');

const modalPath = path.resolve('client', 'src', 'components', 'admin', 'ImageCropModal.jsx');
const content = fs.readFileSync(modalPath, 'utf8');

const requiredHardeningPatterns = [
  { desc: 'FileReader.readAsDataURL for File/Blob to prevent tainted canvas', pattern: 'reader.readAsDataURL(imageSrc)' },
  { desc: 'crossOrigin = anonymous set before src on Image instance', pattern: 'img.crossOrigin = \'anonymous\'' },
  { desc: 'Cache-busting timestamp ?t= for local/remote URLs', pattern: 'finalUrl = `${finalUrl}${separator}t=${Date.now()}`' },
  { desc: 'crossOrigin=anonymous on DOM <img> element', pattern: 'crossOrigin="anonymous"' },
  { desc: 'Guard natural dimensions > 0 and complete check before drawing', pattern: '!img.complete || !img.naturalWidth || img.naturalWidth <= 0 || img.naturalHeight <= 0' },
  { desc: 'Cap max output dimension to 1920px', pattern: 'const maxDimension = 1920' },
  { desc: 'Wrap exported Blob in new File instance with lastModified', pattern: 'new File([blob], originalFileName, {' },
  { desc: 'Exact console.error log for crop export error', pattern: 'console.error("Crop export error:", err)' },
  { desc: 'Surfacing the exact error reason in imageError', pattern: 'setImageError(`Crop processing failed: ${reason}. Please try again.`)' }
];

let failed = false;
for (const item of requiredHardeningPatterns) {
  if (content.includes(item.pattern)) {
    console.log(`✅ ${item.desc}`);
  } else {
    console.error(`❌ Missing pattern: ${item.desc} (expected: "${item.pattern}")`);
    failed = true;
  }
}

if (failed) {
  process.exit(1);
} else {
  console.log('\n🎉 ALL HARDENING PATTERNS VERIFIED SUCCESSFULLY!');
  process.exit(0);
}
