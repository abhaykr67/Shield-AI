/**
 * After `vite build`, zips dist/ for manual Chrome Web Store upload.
 * Usage: node scripts/package-extension.js
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');

if (!fs.existsSync(dist)) {
  console.error('dist/ not found. Run npm run build first.');
  process.exit(1);
}

const out = path.join(root, 'shieldai-extension.zip');
try {
  fs.unlinkSync(out);
} catch {
  /* */
}

const files = fs.readdirSync(dist);
if (process.platform === 'win32') {
  // Windows' own tar writes zips with forward slashes; Compress-Archive writes backslashes, which the store misreads
  const tar = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
  execFileSync(tar, ['-a', '-cf', out, '-C', dist, ...files], { stdio: 'inherit' });
} else {
  execFileSync('zip', ['-qr', out, ...files], { cwd: dist, stdio: 'inherit' });
}

console.log('Created', out);
