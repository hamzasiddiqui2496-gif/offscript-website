#!/usr/bin/env node
/* Writes public/index.html from src/index.html by putting each product screen where its marker is.
   The screens are the shared parts in <repo>/shared/brand/product-screens/parts.

     node tools/build.mjs           write public/index.html
     node tools/build.mjs --check   exit 1 if public/index.html is not what the sources give
*/
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const parts = resolve(site, '..', '..', 'shared', 'brand', 'product-screens', 'parts');
let n = 0;
const out = readFileSync(join(site, 'src', 'index.html'), 'utf8').replace(/\r\n/g, '\n').replace(/^<!-- ps:([\w-]+) -->$/gm, (m, name) => {
  const f = join(parts, name + '.html');
  if (!existsSync(f)) throw new Error('no such product screen: ' + name);
  n++; return readFileSync(f, 'utf8').replace(/\r\n/g, '\n').trimEnd();
});
if (/<!-- ps:/.test(out)) throw new Error('a marker was left in place');
const target = join(site, 'public', 'index.html');
if (process.argv.includes('--check')) {
  const same = existsSync(target) && readFileSync(target, 'utf8') === out;
  console.log(same ? 'public/index.html matches src/index.html + the shared product screens (' + n + ').' : 'public/index.html is out of date. Run: node tools/build.mjs');
  process.exit(same ? 0 : 1);
}
writeFileSync(target, out);
console.log('public/index.html written, ' + n + ' product screens placed, ' + out.length + ' bytes.');
