#!/usr/bin/env node
/* Copies the brand files this site imports from <repo>/shared/brand into public/, byte for byte.
   shared/brand is the source; never edit the copies under public/ assets/brand, assets/engine or assets/img.
   One exception in this toned variant: public/assets/engine/ub-engine.js is the shared engine build passed through
   tools/tone-engine.mjs (13 exact replacements that add the window.UB_TONE dial). It is rebuilt here.

     node tools/sync-brand.mjs           copy
     node tools/sync-brand.mjs --check   exit 1 if any copy differs from shared/brand (use in CI)
*/
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tone } from './tone-engine.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const site = resolve(here, '..', 'public');
const guide = resolve(here, '..', '..', '..', 'shared', 'brand');
const check = process.argv.includes('--check');

/* [path in shared/brand, path in public] */
const MAP = [
  ['fonts.css', 'assets/brand/fonts.css'],
  ['tokens.css', 'assets/brand/tokens.css'],
  ['components.css', 'assets/brand/components.css'],
  ['product-screens.css', 'assets/brand/product-screens.css'],
  ['product-screens.js', 'assets/brand/product-screens.js'],
  ['assets/fonts/unbounded-latin.woff2', 'assets/brand/assets/fonts/unbounded-latin.woff2'],
  ['assets/fonts/sora-latin.woff2', 'assets/brand/assets/fonts/sora-latin.woff2'],
  ['assets/fonts/jetbrains-mono-latin.woff2', 'assets/brand/assets/fonts/jetbrains-mono-latin.woff2'],
  ['assets/logo/offscript-logo-light.svg', 'assets/brand/assets/logo/offscript-logo-light.svg'],
  ['assets/logo/offscript-mark-light.svg', 'assets/brand/assets/logo/offscript-mark-light.svg'],
  ['assets/engine/ub-engine.js', 'assets/engine/ub-engine.js'],
  /* engine texture slots (sky, portal, monolith) and the chapter stills of the fallback ladder */
  ['assets/img/ub-01.jpg', 'assets/img/ub-01.jpg'],
  ['assets/img/ub-02.jpg', 'assets/img/ub-02.jpg'],
  ['assets/img/ub-03.jpg', 'assets/img/ub-03.jpg'],
  ['assets/img/ub-04.jpg', 'assets/img/ub-04.jpg'],
  ['assets/img/ub-06.jpg', 'assets/img/ub-06.jpg'],
  ['assets/img/ub-08.jpg', 'assets/img/ub-08.jpg'],
  ['assets/img/ub-10.jpg', 'assets/img/ub-10.jpg'],
  ['assets/img/ub-og-composite.jpg', 'assets/img/og.jpg']
];

const TONED = 'assets/engine/ub-engine.js';
const hash = (b) => createHash('sha256').update(b).digest('hex');
const sha = (p) => hash(readFileSync(p));
const want = (from, to) => to === TONED ? hash(Buffer.from(tone(readFileSync(join(guide, from), 'utf8')), 'utf8')) : sha(join(guide, from));
let bad = 0, done = 0;
for (const [from, to] of MAP) {
  const src = join(guide, from), dst = join(site, to);
  if (!existsSync(src)) { console.error('missing in shared/brand: ' + from); bad++; continue; }
  if (check) {
    if (!existsSync(dst) || want(from, to) !== sha(dst)) { console.error('out of date: ' + to); bad++; }
    continue;
  }
  mkdirSync(dirname(dst), { recursive: true });
  if (to === TONED) writeFileSync(dst, tone(readFileSync(src, 'utf8'))); else copyFileSync(src, dst);
  done++;
}
if (check) console.log(bad ? bad + ' file(s) differ from shared/brand. Run: node tools/sync-brand.mjs' : 'Brand files match shared/brand (' + MAP.length + '; the engine is its toned build).');
else console.log('Copied ' + done + ' of ' + MAP.length + ' brand files.');
process.exit(bad ? 1 : 0);
