import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const srcDir = path.join(rootDir, 'frontend', 'dist');
const srcIndex = path.join(srcDir, 'index.html');
const destDir = path.join(rootDir, 'dist');

if (!fs.existsSync(srcIndex)) {
  console.error(`Error: Missing expected build output at ${srcIndex}`);
  process.exit(1);
}

fs.rmSync(destDir, { recursive: true, force: true });
fs.cpSync(srcDir, destDir, { recursive: true });
console.log(`Copied ${srcDir} -> ${destDir}`);
