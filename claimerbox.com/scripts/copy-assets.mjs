import fs from 'node:fs';
import path from 'node:path';

const srcDir = path.resolve('public');
const destDir = path.resolve('dist/public');

if (fs.existsSync(srcDir)) {
  fs.mkdirSync(destDir, { recursive: true });
  fs.cpSync(srcDir, destDir, { recursive: true });
  console.log('✔ Assets copiados a dist/public');
}
