// Generator of the shared product screens. It reads the product prototype's source file
// ("G3-System.dc.html") and writes the kit. THE PROTOTYPE SOURCE IS NOT IN THIS REPOSITORY (it is a
// third-party capture and is not ours to redistribute), so in a plain clone this script cannot run and
// is not part of "npm run build". The files it produced are committed and are what the sites use:
//      shared/brand/product-screens.css              (mockup CSS: original colours as --ps-* properties, brand fonts, scoped under .ps)
//      shared/brand/product-screens/parts/*.html     (static markup of each screen / composition)
// To change a screen without the prototype source, edit those files by hand (see docs/NOTES.md).
//
// With the prototype source at hand:
//   node shared/brand/product-screens/build.mjs <path to G3-System.dc.html> [--port-check <dir>]
//   (or set PROTOTYPE_SOURCE). The line numbers in PARTS below are tied to that exact file.
//   --port-check <dir> also writes <dir>/index.html + page-only.css: the whole prototype page with its
//   original page CSS and fonts on top of this kit, used to compare the port with the prototype.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const pcAt = args.indexOf('--port-check');
const portCheckDir = pcAt >= 0 && args[pcAt + 1] ? resolve(args[pcAt + 1]) : null;
const srcArg = args.find((a, i) => !a.startsWith('--') && (pcAt < 0 || i !== pcAt + 1)) || process.env.PROTOTYPE_SOURCE;
if (!srcArg || !existsSync(srcArg)) {
  console.error('product-screens/build.mjs needs the prototype source file, which is not part of this repository.\n' +
    'Usage: node shared/brand/product-screens/build.mjs <path to G3-System.dc.html> [--port-check <dir>]\n' +
    'The generated product-screens.css and parts/*.html are committed; the sites build without this step.');
  process.exit(2);
}
const srcFile = resolve(srcArg);
const src = readFileSync(srcFile, 'utf8').replace(/\r\n/g, '\n');
const lines = src.split('\n');
const L = (a, b = a) => lines.slice(a - 1, b).join('\n');
const screens = createRequire(import.meta.url)(join(here, '..', 'product-screens.js'));

/* ------------------------------------------------------------------ css: parse */
const cssText = src.slice(src.indexOf('<style>') + 7, src.indexOf('</style>'));
function parse(text) {
  const out = []; let i = 0;
  while (i < text.length) {
    if (/\s/.test(text[i])) { i++; continue; }
    if (text.startsWith('/*', i)) { const e = text.indexOf('*/', i); out.push({ t: 'c', text: text.slice(i, e + 2) }); i = e + 2; continue; }
    const open = text.indexOf('{', i); if (open < 0) break;
    const pre = text.slice(i, open).trim();
    let d = 1, j = open + 1; while (d) { if (text[j] === '{') d++; else if (text[j] === '}') d--; j++; }
    const body = text.slice(open + 1, j - 1);
    if (/^@keyframes/.test(pre)) out.push({ t: 'k', pre, body });
    else if (pre[0] === '@') out.push({ t: 'a', pre, kids: parse(body) });
    else out.push({ t: 'r', sel: pre.split(',').map((s) => s.trim()), body: body.trim() });
    i = j;
  }
  return out;
}
const tree = parse(cssText);

/* ------------------------------------------------------------------ css: which rules are the screens */
const MOCK = /(\.dev\b|\.chip\b|\.win\b|\.fit\b|\.o-[gcp]\b|#bo-|\.e-(g|pw|p|c)\b|\.es\b|\.cd\b|\.hs\b|\.kd\b|\.pl-w\b|\.ag-(w|as|sw|s|v[0-3]?)(?![\w-])|\.g3-|\.bo\b|\.pd\b|\.pb\b|\.ap\b|\.dbp\b|\.pv-[ab]\b)/;
const isMock = (s) => MOCK.test(s) && !/\.hr-/.test(s);
const STATE = /^(\.(k[0-3]|d[12]|e[0-2]|v[01]|w3|lv|dc))+/;
const scope = (s) => (STATE.test(s) ? '.ps' + s : '.ps ' + s);
const KEYFRAMES = ['hsin', 'hso', 'hsw', 'tk0', 'tk1', 'tk2', 'tk3', 'sg0', 'sg1', 'sg2', 'sg3', 'rsin', 'dbdraw', 'chg'];

function split(nodes, mock) {             // -> css text of the mock (or the page) half
  let out = '';
  for (const n of nodes) {
    if (n.t === 'c') { continue; }
    if (n.t === 'k') { const name = n.pre.replace('@keyframes', '').trim(); const k = KEYFRAMES.includes(name); if (k === mock) out += `@keyframes ${mock ? 'ps-' : ''}${name}{${n.body}}\n`; continue; }
    if (n.t === 'a') { const inner = split(n.kids, mock); if (inner.trim()) out += `${n.pre}{\n${inner}}\n`; continue; }
    const sel = n.sel.filter((s) => isMock(s) === mock);
    if (!sel.length) continue;
    out += `${(mock ? sel.map(scope) : sel).join(',')}{${n.body}}\n`;
  }
  return out;
}
let kit = split(tree, true);
let page = split(tree, false);
// the hero places a window and a phone: those placement rules must outrank the kit's scoped defaults
page = page.replace(/(^|[,{\n])(\.hr-[wp]\b)/g, '$1.ps $2');
// the page half keeps the global reduced-motion rule; the kit gets its own, scoped
kit = kit.replace(/@media \(prefers-reduced-motion: reduce\)\{\s*\}\n?/, '');
for (const k of KEYFRAMES) kit = kit.replace(new RegExp(`animation:${k}\\b`, 'g'), `animation:ps-${k}`);

/* ------------------------------------------------------------------ css: fonts and colours become properties */
const FONT = [
  [/font-family:'Inter Display','Inter',sans-serif/g, 'font-family:var(--ps-font)'],
  [/font-family:'Inter',sans-serif/g, 'font-family:var(--ps-font)'],
  [/font-family:'Geist Mono',ui-monospace,monospace/g, 'font-family:var(--ps-mono)'],
  [/font-family:'DejaVu Sans Mono','SF Mono',ui-monospace,monospace/g, 'font-family:var(--ps-mono)'],
];
// the palette, exactly as written in the artifact source. name -> [value, what it is]
export const PALETTE = {
  'bg': ['#090b0e', 'screen ground: back office, client app, window body'],
  'bar': ['#121417', 'window title bar'],
  'panel': ['#0f1114', 'assistant panel, API card'],
  'inset': ['#0c0d0f', 'inset wells, inputs'],
  'surface': ['#17191c', 'chips, tags, raised tiles'],
  'surface-2': ['#1a1c20', 'button and tab gradient, low stop'],
  'surface-3': ['#24272b', 'button and tab gradient, high stop'],
  'text': ['#f3f5f8', 'back office text'],
  'text-app': ['#f2f3f5', 'client app and panel text, light buttons'],
  'text-2': ['#e6e8eb', 'secondary text'],
  'text-3': ['#d7dade', 'icons, tertiary text'],
  'text-4': ['#c4c8ce', 'inactive tabs'],
  'muted': ['#8b9097', 'labels and meta'],
  'muted-2': ['#a7acb3', 'sub-headings, dates'],
  'dim': ['#6b7078', 'dim meta; muted text in the host app'],
  'ink': ['#0b0d10', 'text on light buttons; text in the host app'],
  'white': ['#fff', 'light button edge, host app cards'],
  'green': ['#3ecf8e', 'matched, cleared, completed'],
  'amber': ['#f5a524', 'held, pending, needs a decision'],
  'amber-text': ['#f5c26b', 'amber as text'],
  'blue': ['#5b9dff', 'information, ready'],
  'red': ['#f0616d', 'rejected, high risk'],
  'btc': ['#f7931a', 'Bitcoin'],
  'eth': ['#627eea', 'Ethereum'],
  'usdt': ['#26a17b', 'Tether'],
  'usd': ['#aab1bb', 'US dollar, cash'],
  'host-bg': ['#f3f4f6', 'host app ground (the customer\'s own app, light)'],
  'host-accent': ['#3b5bdb', 'host app brand colour'],
  'host-green': ['#12925a', 'host app positive'],
};
const RGB = { 'green-rgb': '62,207,142', 'amber-rgb': '245,165,36', 'host-accent-rgb': '59,91,219', 'host-ink-rgb': '10,12,16' };
const hexRe = (h) => new RegExp(h.length === 4 ? `${h}(?![0-9a-fA-F])` : h + '(?![0-9a-fA-F])', 'gi');
function colour(text) {
  for (const [name, [hex]] of Object.entries(PALETTE)) text = text.replace(hexRe(hex), `var(--ps-${name})`);
  for (const [name, rgb] of Object.entries(RGB)) text = text.replace(new RegExp(`rgba\\(${rgb},`, 'g'), `rgba(var(--ps-${name}),`);
  return text;
}
for (const [a, b] of FONT) kit = kit.replace(a, b);
// the Receive / Trade / Pay switch is page furniture, not a screen: it takes the page's colours
kit = kit.split('\n').map((ln) => (/^\.ps \.es\b/.test(ln) || /\{?\.ps \.es\b/.test(ln.trim()))
  ? ln.replace(/border:1px solid #0E0E0E/g, 'border:1px solid var(--ps-ctl-line)').replace(/color:#0E0E0E/g, 'color:var(--ps-ctl-fg)').replace(/background:rgba\(14,14,14,\.08\)/g, 'background:var(--ps-ctl-hover)').replace(/background:#0E0E0E;color:#ECEAE5/g, 'background:var(--ps-ctl-on-bg);color:var(--ps-ctl-on-fg)')
  : ln).join('\n');
// what surrounds a screen (outline ring, drop shadow) belongs to the page it sits on
kit = kit.replace(/0 0 0 1px rgba\(14,14,14,\.\d+\)/g, '0 0 0 1px var(--ps-frame)').replace(/rgba\(14,14,14,/g, 'rgba(var(--ps-shadow-rgb),');
kit = colour(kit);

const head = `/* ==========================================================================
   offscript — product screens  ·  v1.0
   The product's own screens and mockups: back office, client app, host app,
   API card, platform strips, agent panel. Generated by
   product-screens/build.mjs from the prototype source; do not edit by hand.

   COLOUR. Product screens are shown in the product's own colours, by decision
   (1 Jan 2027). They do not use the brand tokens and are not dark-only: the
   customer's own app in the Embed demo is light. The values below are the
   prototype's, unchanged, and live only inside .ps.
   TYPE. The screens are set in the brand families (Sora, JetBrains Mono).
   FRAME. The outline ring and drop shadow around a screen belong to the page,
   so they follow the page: --ps-frame / --ps-shadow-rgb.

   Use: put class "ps" on a wrapper (a section is fine) and data-ps on it where
   the screens are live (see product-screens.js). Requires tokens.css + fonts.css.
   ========================================================================== */
/* Sora sets 5 to 6% wider than the face the screens were drawn in. The screens are fixed 1440 x 1024 and
   390 x 844 layouts, so the same Sora file is declared once more at 94.5% for use inside .ps only. */
@font-face { font-family: "Sora Screens"; font-style: normal; font-weight: 300 700; font-display: swap; src: url("assets/fonts/sora-latin.woff2") format("woff2"); size-adjust: 94.5%; }
.ps {
  /* ---- type: the brand families */
  --ps-font: "Sora Screens", var(--font-sans, "Sora", system-ui, sans-serif);
  --ps-mono: var(--font-mono, "JetBrains Mono", ui-monospace, monospace);
  /* ---- frame: set by the page the screen sits on (prototype: ring rgba(14,14,14,.82), shadow 14,14,14 on a light page) */
  --ps-frame: var(--line-2, rgba(232, 238, 242, .28));
  --ps-shadow-rgb: 0, 0, 0;
  /* ---- the Receive / Trade / Pay switch: page furniture, page colours */
  --ps-ctl-line: var(--border-control, rgba(232, 238, 242, .4));
  --ps-ctl-fg: var(--text, #E8EEF2);
  --ps-ctl-hover: var(--surface-raised, #10131E);
  --ps-ctl-on-bg: var(--text, #E8EEF2);
  --ps-ctl-on-fg: var(--bg, #04050A);
  /* ---- product palette: the prototype's values, exactly */
${Object.entries(PALETTE).map(([n, [v, what]]) => `  --ps-${n}: ${v};`.padEnd(34) + `/* ${what} */`).join('\n')}
${Object.entries(RGB).map(([n, v]) => `  --ps-${n}: ${v};`).join('\n')}
}
`;
const tail = `
/* ---- reduced motion: the screens hold still */
@media (prefers-reduced-motion: reduce) { .ps *, .ps *::before, .ps *::after { animation: none !important; transition: none !important; } }
`;
writeFileSync(join(here, '..', 'product-screens.css'), head + kit + tail);

/* ------------------------------------------------------------------ markup: template -> static */
const v0 = screens.vals({ path: 0, e: 0, a: 0, dec: 0 });
const SIMPLE = { hCls: '', pCls: '', eCls: '', aCls: '', p0: 'on', p1: '', pp0: 'true', pp1: 'false', et0: 'on', et1: '', et2: '', es0: 'true', es1: 'false', es2: 'false', at0: 'on', at1: '', at2: '', at3: '', as0: 'true', as1: 'false', as2: 'false', as3: 'false', mExp: 'false', note: '' };
const val = (p) => (p.includes('.') ? v0[p.split('.')[0]][p.split('.')[1]] : SIMPLE[p]);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
function stat(html) {
  html = html.replace(/ ref="\{\{ (\w+) \}\}"/g, (m, n) => (n === 'setVol' ? ' data-ps-vol' : ''));
  html = html.replace(/ on[A-Z]\w+="\{\{ \w+ \}\}"/g, '');
  html = html.replace(/ ([\w-]+)="([^"]*\{\{[^"]*)"/g, (m, attr, value) => {
    let extra = '';
    const out = value.replace(/\{\{ ([\w.]+) \}\}/g, (mm, p) => {
      const x = val(p); if (x === undefined) throw new Error('hole ' + p);
      if (p.includes('.') && attr === 'class') extra += ` data-ps-c="${p}" data-ps-cv="${x}"`;
      if (p.includes('.') && attr === 'aria-label') extra += ` data-ps-a="${p}"`;
      return x;
    }).replace(/\s+/g, ' ').trim();
    return (out || attr !== 'class' ? ` ${attr}="${out}"` : '') + extra;
  });
  html = html.replace(/\{\{ ([\w.]+) \}\}/g, (m, p) => { const x = val(p); if (x === undefined) throw new Error('hole ' + p); return `<span data-ps-t="${p}">${esc(x)}</span>`; });
  html = html.replace(/ style="([^"]*)"/g, (m, s) => ` style="${colour(s)}"`);
  if (/\{\{|sc-for|sc-if/.test(html)) throw new Error('unresolved template syntax');
  return html;
}
function dedent(s) { const ls = s.split('\n'); const n = Math.min(...ls.filter((l) => l.trim() && /^\s/.test(l)).map((l) => l.match(/^ */)[0].length), 99); return ls.map((l) => (l.startsWith(' '.repeat(n === 99 ? 0 : n)) ? l.slice(n === 99 ? 0 : n) : l)).join('\n').trim() + '\n'; }
const PARTS = {
  'hero-window': L(1036, 1048),                 // back office dashboard, in a window
  'hero-phone': L(1049),                        // client app home, in a phone
  'one': L(1064, 1152),                         // Offscript One: customer record + the same customer's app
  'embed': L(1156, 1190),                       // Offscript Embed: switch, host app phone, API card
  'strip-trading': L(1203).replace(/<\/li>\s*$/, ''),
  'strip-custody': L(1205).replace(/<\/li>\s*$/, ''),
  'strip-payments': L(1207).replace(/<\/li>\s*$/, ''),
  'strip-compliance': L(1209).replace(/<\/li>\s*$/, ''),
  'strip-reporting': L(1211).replace(/<\/li>\s*$/, ''),
  'strip-backoffice': L(1213).replace(/<\/li>\s*$/, ''),
  'balances': L(1215, 1231),                    // back office balances, in a window
  'agents-window': L(1248, 1387),               // four back office screens + the assistant panel
  'platform-list': L(1201, 1214),               // the six platform cells (icon, title, line, strip), as one list
};
mkdirSync(join(here, 'parts'), { recursive: true });
const parts = {};
for (const [name, raw] of Object.entries(PARTS)) {
  if (!/^<(div|ul)/.test(raw.trim()) || (raw.match(/<div\b/g) || []).length !== (raw.match(/<\/div>/g) || []).length) throw new Error('part boundary: ' + name);
  parts[name] = dedent(stat(raw));
  writeFileSync(join(here, 'parts', name + '.html'), parts[name]);
}

/* ------------------------------------------------------------------ port check: the whole page, original page CSS + the kit */
let body = stat(L(1001, 1435));
body = body.replace('<section id="hero">', '<section id="hero" class="ps" data-ps="hero">')
  .replace('<section id="products" class="pr dk">', '<section id="products" class="pr dk ps v0 e0" data-ps="paths">')
  .replace('<section id="platform" class="pl">', '<section id="platform" class="pl ps">')
  .replace('<section id="agents" class="ag">', '<section id="agents" class="ag ps k0 w3" data-ps="agents">');
for (const must of ['class="pl ps"', 'data-ps="hero"', 'data-ps="paths"', 'data-ps="agents"']) if (!body.includes(must)) throw new Error('root not placed: ' + must);
const kitHref = portCheckDir ? (relative(portCheckDir, join(here, '..')).split('\\').join('/') || '.') : '.';
const check = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Port check: original page CSS + product-screens kit, original fonts</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&family=Inter:wght@400;500;600&display=swap">
<link rel="stylesheet" href="${kitHref}/product-screens.css">
<style>
${page}
/* the prototype's own surround and fonts, so this page can be compared with the prototype pixel for pixel */
.ps{--ps-font:'Inter',sans-serif;--ps-mono:'Geist Mono',ui-monospace,monospace;--ps-frame:rgba(14,14,14,.82);--ps-shadow-rgb:14,14,14;--ps-ctl-line:#0E0E0E;--ps-ctl-fg:#0E0E0E;--ps-ctl-hover:rgba(14,14,14,.08);--ps-ctl-on-bg:#0E0E0E;--ps-ctl-on-fg:#ECEAE5}
.ps .bo-mono{font-family:'DejaVu Sans Mono','SF Mono',ui-monospace,monospace}
</style>
</head><body>
${body}
<script src="${kitHref}/product-screens.js"></script>
<script>
// page-level bits of the prototype that are not screens: menu, form note, radio sync
(function(){var h=document.getElementById('hero'),mb=document.querySelector('.mb');mb.addEventListener('click',function(){var o=h.classList.toggle('mo');mb.setAttribute('aria-expanded',o?'true':'false');});
document.querySelectorAll('.mn a').forEach(function(a){a.addEventListener('click',function(){h.classList.remove('mo');});});
var w=document.querySelectorAll('input[name=want]');w[0].checked=true;document.addEventListener('ps:change',function(e){if(e.detail.kind==='paths')w[e.detail.state.path].checked=true;});
var f=document.querySelector('.ct-f'),n=f.querySelector('[data-ps-t=note]');f.addEventListener('submit',function(e){e.preventDefault();var em=f.querySelector('input[type=email]'),v=String(em.value||'').trim();if(!v||v.indexOf('@')<1){n.textContent='Enter a work email.';em.focus();return;}n.textContent='This is a prototype, so nothing was sent.';});})();
</script>
</body></html>
`;
if (portCheckDir) {
  mkdirSync(portCheckDir, { recursive: true });
  writeFileSync(join(portCheckDir, 'index.html'), check);
  writeFileSync(join(portCheckDir, 'page-only.css'), page);
}
console.log('kit css', (head + kit + tail).length, 'bytes; parts', Object.keys(parts).map((k) => k + ':' + parts[k].length).join(' '));
