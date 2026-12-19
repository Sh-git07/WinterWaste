import fs from 'node:fs';
import path from 'node:path';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

const enPath = path.join(process.cwd(), 'frontend', 'src', 'locales', 'en.json');
const hiPath = path.join(process.cwd(), 'frontend', 'src', 'locales', 'hi.json');

const en = JSON.parse(fs.readFileSync(enPath, 'utf8')) as Record<string, unknown>;
const hi = JSON.parse(fs.readFileSync(hiPath, 'utf8')) as Record<string, unknown>;

const enKeys = new Set(flattenKeys(en));
const hiKeys = new Set(flattenKeys(hi));

const missingInHi = [...enKeys].filter((k) => !hiKeys.has(k));
const missingInEn = [...hiKeys].filter((k) => !enKeys.has(k));

if (missingInHi.length > 0 || missingInEn.length > 0) {
  if (missingInHi.length > 0) {
    console.error(`Missing in hi.json (${missingInHi.length}):\n  - ${missingInHi.join('\n  - ')}`);
  }
  if (missingInEn.length > 0) {
    console.error(`Missing in en.json (${missingInEn.length}):\n  - ${missingInEn.join('\n  - ')}`);
  }
  process.exit(1);
}

console.log(`i18n check PASSED: ${enKeys.size} keys match between en.json and hi.json.`);
