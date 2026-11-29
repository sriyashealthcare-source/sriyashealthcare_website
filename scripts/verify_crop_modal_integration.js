import fs from 'fs';
import path from 'path';

console.log('--- SRIYAS HEALTHCARE ADMIN IMAGE CROP INTEGRATION AUDIT ---');

const clientSrc = path.resolve('client', 'src');
const filesToCheck = [
  {
    name: 'ImageCropModal.jsx',
    path: path.join(clientSrc, 'components', 'admin', 'ImageCropModal.jsx'),
    requiredSnippets: [
      'ASPECT_PRESETS',
      '16/9',
      '4/3',
      '1/1',
      '3/4',
      'Free Crop',
      'handleMouseDown',
      'handleTouchStart',
      'handleWheel',
      'rotate',
      'handleApplyCrop',
      'previewCanvasRef',
      'image-crop-mockup-frame'
    ]
  },
  {
    name: 'ImageUploadField.jsx',
    path: path.join(clientSrc, 'components', 'admin', 'homepage', 'ImageUploadField.jsx'),
    requiredSnippets: [
      'ImageCropModal',
      'cropModalOpen',
      'handleOpenRecrop',
      'Re-crop',
      'handleCropApply'
    ]
  },
  {
    name: 'ProductForm.jsx',
    path: path.join(clientSrc, 'components', 'admin', 'ProductForm.jsx'),
    requiredSnippets: [
      'ImageCropModal',
      'cropModalOpen',
      'handleCropApply',
      'handleRecropExisting',
      'handleRecropNew',
      'Re-crop',
      'targetContext="product"'
    ]
  },
  {
    name: 'BrandCategoryManagement.jsx',
    path: path.join(clientSrc, 'pages', 'admin', 'BrandCategoryManagement.jsx'),
    requiredSnippets: [
      'ImageCropModal',
      'cropConfig',
      'targetContext: \'brand-logo\'',
      'targetContext: \'category-logo\'',
      'targetContext: \'hero\'',
      'btn-recrop-brand-logo'
    ]
  },
  {
    name: 'AdminContactManagement.jsx',
    path: path.join(clientSrc, 'pages', 'admin', 'AdminContactManagement.jsx'),
    requiredSnippets: [
      'ImageCropModal',
      'handlePhotoFileUpload',
      'handleRecropOfficeImage',
      'Re-crop',
      'targetContext="office"'
    ]
  }
];

let allPassed = true;

for (const file of filesToCheck) {
  if (!fs.existsSync(file.path)) {
    console.error(`❌ Missing file: ${file.name}`);
    allPassed = false;
    continue;
  }

  const content = fs.readFileSync(file.path, 'utf8');
  const missing = file.requiredSnippets.filter(s => !content.includes(s));

  if (missing.length > 0) {
    console.error(`❌ ${file.name} missing snippets:`, missing);
    allPassed = false;
  } else {
    console.log(`✅ ${file.name}: all ${file.requiredSnippets.length} required wiring points verified.`);
  }
}

// Check client/dist bundle
const distAssets = path.resolve('client', 'dist', 'assets');
if (fs.existsSync(distAssets)) {
  const jsFiles = fs.readdirSync(distAssets).filter(f => f.endsWith('.js'));
  if (jsFiles.length > 0) {
    const bundleContent = fs.readFileSync(path.join(distAssets, jsFiles[0]), 'utf8');
    const bundleChecks = ['16:9 Widescreen', '4:3 Editorial', '1:1 Square', '3:4 Portrait', 'Re-crop'];
    const missingBundle = bundleChecks.filter(s => !bundleContent.includes(s));
    if (missingBundle.length > 0) {
      console.error('❌ Bundle missing features:', missingBundle);
      allPassed = false;
    } else {
      console.log(`✅ Production bundle (${jsFiles[0]}): verified ImageCropModal bundled with all aspect presets and re-crop actions.`);
    }
  }
}

if (allPassed) {
  console.log('\n🎉 ALL INTEGRATION CHECKS PASSED SUCCESSFULLY!');
  process.exit(0);
} else {
  console.error('\n❌ SOME CHECKS FAILED.');
  process.exit(1);
}
