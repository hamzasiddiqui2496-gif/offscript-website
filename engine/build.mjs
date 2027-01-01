// npm run build  ->  dist/ub-engine.js (one classic IIFE script, three.js bundled, no imports)
import * as esbuild from 'esbuild';
import { statSync, writeFileSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const watch = process.argv.includes('--watch');
const threeVersion = JSON.parse(readFileSync(new URL('./node_modules/three/package.json', import.meta.url))).version;
const opts = {
  entryPoints: ['src/index.js'],
  bundle: true,
  format: 'iife',
  globalName: '__UberEngineBundle',
  target: ['es2018'],
  minify: true,
  legalComments: 'none',
  outfile: 'dist/ub-engine.js',
  banner: { js: `/*! UberEngine 2.0.0 | offscript UBERMENSCH v2 | three.js r${threeVersion.split('.')[1]} (${threeVersion}, MIT, bundled) | classic script, works from file:// */` },
  logLevel: 'info',
};

function sizeNote() {
  const buf = readFileSync('dist/ub-engine.js');
  const kb = (n) => (n / 1024).toFixed(1) + ' KB';
  const note = [
    'dist/ub-engine.js size note',
    '---------------------------',
    'built:       ' + new Date().toISOString(),
    'three.js:    ' + threeVersion + ' (bundled, tree-shaken)',
    'raw:         ' + kb(buf.length) + ' (' + buf.length + ' bytes)',
    'gzip -9:     ' + kb(gzipSync(buf, { level: 9 }).length),
    'format:      classic IIFE, global window.UberEngine, no ES-module imports, no runtime network requests',
    '',
  ].join('\n');
  writeFileSync('dist/ub-engine.size.txt', note);
  console.log(note);
}

if (watch) {
  const c = await esbuild.context({ ...opts, plugins: [{ name: 'size', setup(b) { b.onEnd(() => { try { sizeNote(); } catch (e) { /* first build */ } }); } }] });
  await c.watch();
} else {
  await esbuild.build(opts);
  sizeNote();
}
