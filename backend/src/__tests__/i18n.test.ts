import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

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

describe('i18n locale parity', () => {
  it('en.json and hi.json contain the exact same key set', () => {
    const enPath = path.join(process.cwd(), 'frontend', 'src', 'locales', 'en.json');
    const hiPath = path.join(process.cwd(), 'frontend', 'src', 'locales', 'hi.json');
    const en = JSON.parse(fs.readFileSync(enPath, 'utf8')) as Record<string, unknown>;
    const hi = JSON.parse(fs.readFileSync(hiPath, 'utf8')) as Record<string, unknown>;

    expect(flattenKeys(hi)).toEqual(flattenKeys(en));
  });
});
