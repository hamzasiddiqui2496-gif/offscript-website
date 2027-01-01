#!/usr/bin/env node
/* Rebuilds everything that is generated into a temporary copy and compares it with what is committed.
   Proves that sync + build reproduce sites/<site>/public byte for byte. Touches nothing in the working tree.

     node tools/verify-output.mjs
*/
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = mkdtempSync(join(tmpdir(), 'offscript-verify-'));
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
let bad = 0, n = 0;
try {
  for (const d of ['sites', 'shared']) cpSync(join(repo, d), join(tmp, d), { recursive: true });
  /* every generated file is deleted from the copy first, so a file the tools fail to write shows up as missing */
  const GENERATED = { full: ['index.html', 'assets/brand', 'assets/engine', 'assets/img'], toned: ['index.html', '404.html', 'assets/js/config.js', 'assets/js/boot.js', 'robots.txt', 'sitemap.xml', 'site.webmanifest', 'assets/brand', 'assets/engine', 'assets/img'], reskin: ['index.html', 'assets/brand', 'assets/img'] };
  for (const [site, list] of Object.entries(GENERATED)) for (const g of list) rmSync(join(tmp, 'sites', site, 'public', g), { recursive: true, force: true });
  const STEPS = [['full', 'sync-brand.mjs'], ['full', 'build.mjs'], ['toned', 'sync-brand.mjs'], ['toned', 'copy-pages.mjs'], ['reskin', 'sync-brand.mjs'], ['reskin', 'build.mjs']];
  for (const [site, tool] of STEPS) {
    const r = spawnSync(process.execPath, [join(tmp, 'sites', site, 'tools', tool)], { encoding: 'utf8' });
    if (r.status !== 0) { console.error('FAIL  sites/' + site + '/tools/' + tool + '\n' + r.stdout + r.stderr); bad++; }
  }
  for (const site of ['full', 'toned', 'reskin']) {
    const a = join(repo, 'sites', site, 'public'), b = join(tmp, 'sites', site, 'public');
    const fa = walk(a).map((f) => relative(a, f)).sort(), fb = walk(b).map((f) => relative(b, f)).sort();
    for (const f of fb) if (!fa.includes(f)) { console.error('FAIL  ' + site + ': the build wrote a file that is not committed: ' + f); bad++; }
    for (const f of fa) {
      n++;
      if (!fb.includes(f)) { console.error('FAIL  ' + site + ': not reproduced: ' + f); bad++; continue; }
      if (!readFileSync(join(a, f)).equals(readFileSync(join(b, f)))) { console.error('FAIL  ' + site + ': differs after a rebuild: ' + f); bad++; }
    }
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
console.log(bad ? bad + ' problem(s).' : 'OK. A clean sync + build reproduces all ' + n + ' served files of the three sites byte for byte.');
process.exit(bad ? 1 : 0);
