#!/usr/bin/env node
/* Static checks. No dependencies.   node tools/check.mjs   (exit 1 on any failure)
   - every local href / src / CSS url() resolves to a file
   - every #anchor, aria-controls, aria-labelledby, aria-describedby and label[for] resolves to an id
   - no duplicate ids
   - nothing is loaded from another origin at runtime
   - every var(--x) used in site.css is defined in tokens.css or site.css
   - the brand files are byte-identical to shared/brand (the engine: identical to the shared engine build
     passed through tools/tone-engine.mjs)
   - index.html, 404.html, config.js, boot.js, robots.txt, sitemap.xml and site.webmanifest are
     byte-identical to ../full/public (same content, screens and mockups)
   All paths below are relative to ../public, the folder that is served and deployed. */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', 'public');
const fails = []; let checked = 0;
const fail = (m) => fails.push(m);
const read = (p) => readFileSync(join(root, p), 'utf8');
const local = (file, ref) => {
  const clean = ref.split('#')[0].split('?')[0];
  if (!clean) return null;
  return clean.startsWith('/') ? join(root, clean) : join(root, dirname(file), clean);
};

for (const page of ['index.html', '404.html']) {
  const html = read(page);
  const noComments = html.replace(/<!--[\s\S]*?-->/g, '');
  const ids = [...noComments.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const seen = new Set();
  for (const id of ids) { if (seen.has(id)) fail(`${page}: duplicate id "${id}"`); seen.add(id); }
  for (const m of noComments.matchAll(/<(link|script|img|a|source|form)\b[^>]*?\s(href|src|action)="([^"]*)"/g)) {
    const [, tag, , ref] = m; checked++;
    if (/^(mailto:|tel:)/.test(ref)) continue;
    if (/^https?:\/\//.test(ref)) { if (tag !== 'a' && !/rel="canonical"/.test(m[0])) fail(`${page}: <${tag}> loads from another origin: ${ref}`); continue; }
    if (ref.startsWith('#')) { if (ref.length > 1 && !seen.has(ref.slice(1))) fail(`${page}: broken anchor ${ref}`); continue; }
    if (ref === '/' || ref.startsWith('/#')) continue;
    const f = local(page, ref);
    if (f && !existsSync(f)) fail(`${page}: missing file ${ref}`);
  }
  for (const m of noComments.matchAll(/\s(aria-controls|aria-labelledby|aria-describedby|for)="([^"]+)"/g)) {
    for (const id of m[2].split(/\s+/)) { checked++; if (!seen.has(id)) fail(`${page}: ${m[1]}="${id}" has no matching id`); }
  }
  if (!/<html lang="/.test(html)) fail(`${page}: <html> has no lang`);
  if (!/<title>[^<]+<\/title>/.test(html)) fail(`${page}: no <title>`);
  for (const m of noComments.matchAll(/<img\b[^>]*>/g)) if (!/\salt="/.test(m[0])) fail(`${page}: <img> without alt: ${m[0].slice(0, 80)}`);
}

for (const css of ['assets/css/site.css', 'assets/brand/fonts.css', 'assets/brand/components.css', 'assets/brand/product-screens.css']) {
  const src = read(css).replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\("data:[^"]*"\)/g, '');
  for (const m of src.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
    if (m[1].startsWith('data:')) continue; checked++;
    if (/^https?:/.test(m[1])) { fail(`${css}: remote url ${m[1]}`); continue; }
    const f = local(css, m[1]); if (f && !existsSync(f)) fail(`${css}: missing file ${m[1]}`);
  }
}

{ /* custom properties */
  const tokens = read('assets/brand/tokens.css') + read('assets/brand/components.css') + read('assets/brand/product-screens.css'), site = read('assets/css/site.css');
  const defined = new Set([...(tokens + site).matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
  const setInJs = new Set([...read('assets/js/site.js').matchAll(/setProperty\('(--[\w-]+)'/g)].map((m) => m[1]));
  const inline = new Set([...read('index.html').matchAll(/style="([^"]*)"/g)].flatMap((m) => [...m[1].matchAll(/(--[\w-]+)\s*:/g)].map((x) => x[1])));
  for (const m of site.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/var\(\s*(--[\w-]+)\s*(,)?/g)) {
    checked++;
    if (!defined.has(m[1]) && !setInJs.has(m[1]) && !inline.has(m[1]) && !m[2]) fail(`site.css: var(${m[1]}) is not defined anywhere and has no fallback`);
  }
}

for (const f of ['robots.txt', 'sitemap.xml', 'site.webmanifest', 'favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'assets/img/og.jpg', 'assets/vendor/lenis.min.js', 'assets/engine/ub-engine.js', 'assets/brand/product-screens.css', 'assets/brand/product-screens.js'])
  { checked++; if (!existsSync(join(root, f))) fail(`missing ${f}`); }
try { for (const i of JSON.parse(read('site.webmanifest')).icons) if (!existsSync(join(root, i.src))) fail(`manifest icon missing: ${i.src}`); } catch (e) { fail('site.webmanifest is not valid JSON'); }
if (/[\u00dc\u00fc]bermensch|ubermensch/i.test(read('index.html') + read('404.html') + read('assets/js/site.js'))) fail('internal direction name appears in customer-facing files');

const sync = spawnSync(process.execPath, [join(here, 'sync-brand.mjs'), '--check'], { encoding: 'utf8' });
if (sync.status !== 0) fail('brand files differ from shared/brand:\n' + (sync.stdout + sync.stderr).trim());

for (const page of ['index.html', '404.html', 'assets/js/config.js', 'assets/js/boot.js', 'robots.txt', 'sitemap.xml', 'site.webmanifest']) {
  const full = join(here, '..', '..', 'full', 'public', page); checked++;
  if (!existsSync(full)) { fail(`sites/full/public/${page} not found: cannot confirm the content is unchanged`); continue; }
  if (!readFileSync(full).equals(readFileSync(join(root, page)))) fail(`${page} differs from sites/full/public/${page}: this variant changes motion only (site.css, site.js, engine). Run: node tools/copy-pages.mjs`);
}

if (fails.length) { console.error(fails.map((f) => 'FAIL  ' + f).join('\n')); console.error(`\n${fails.length} problem(s), ${checked} references checked.`); process.exit(1); }
console.log(`OK. ${checked} references checked, brand files match shared/brand, pages match sites/full/public.`);
