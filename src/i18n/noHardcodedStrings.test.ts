import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..');
const DIRS = ['app', 'components', 'features'];
const TURKISH = /[çğıöşüÇĞİÖŞÜ]/;

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

/** Removes block and line comments (naively, but good enough for a guard). */
function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => line.replace(/(^|[^:'"`\\])\/\/.*$/, '$1'))
    .join('\n');
}

describe('no hardcoded Turkish UI strings', () => {
  for (const d of DIRS) {
    for (const file of walk(join(ROOT, d))) {
      it(file.slice(ROOT.length + 1), () => {
        const lines = stripComments(readFileSync(file, 'utf8')).split('\n');
        const bad = lines.filter((l) => TURKISH.test(l));
        expect(bad).toEqual([]);
      });
    }
  }
});
