const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  fs.readdirSync(dir).forEach(file => {
    const full = path.join(dir, file);
    if (fs.statSync(full).isDirectory()) {
      results = results.concat(walk(full));
    } else if (file.endsWith('.jsx') || file.endsWith('.js')) {
      results.push(full);
    }
  });
  return results;
}

const adminFiles = walk('client/src/pages/admin').concat(walk('client/src/components/admin'));

console.log('=== ADMIN UPLOAD INPUTS AUDIT ===');
adminFiles.forEach(f => {
  const code = fs.readFileSync(f, 'utf8');
  const lines = code.split('\n');
  lines.forEach((l, idx) => {
    if (
      l.includes('type="file"') ||
      l.includes("type='file'") ||
      l.includes('accept="image') ||
      l.includes("accept='image") ||
      l.includes('accept="')
    ) {
      console.log(`${f}:${idx + 1} -> ${l.trim()}`);
    }
  });
});
