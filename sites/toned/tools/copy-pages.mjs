#!/usr/bin/env node
/* The toned site shows the same pages as the full site; only site.css, site.js and the engine differ.
   This copies the seven shared files from ../full/public into ../public, byte for byte.
   Run it after "node sites/full/tools/build.mjs" (npm run build does both, in that order).

     node tools/copy-pages.mjs           copy
     node tools/copy-pages.mjs --check   exit 1 if any of them differs
*/
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const from = resolve(here, '..', '..', 'full', 'public');
const to = resolve(here, '..', 'public');
const FILES = ['index.html', '404.html', 'assets/js/config.js', 'assets/js/boot.js', 'robots.txt', 'sitemap.xml', 'site.webmanifest'];
const check = process.argv.includes('--check');
let bad = 0;
for (const f of FILES) {
  const a = join(from, f), b = join(to, f);
  if (!existsSync(a)) { console.error('missing in sites/full/public: ' + f); bad++; continue; }
  if (check) { if (!existsSync(b) || !readFileSync(a).equals(readFileSync(b))) { console.error('differs from sites/full/public: ' + f); bad++; } }
  else copyFileSync(a, b);
}
console.log(check ? (bad ? bad + ' file(s) differ. Run: node tools/copy-pages.mjs' : 'Pages match sites/full/public (' + FILES.length + ').') : 'Copied ' + (FILES.length - bad) + ' of ' + FILES.length + ' files from sites/full/public.');
process.exit(bad ? 1 : 0);
