#!/usr/bin/env node
/* Rebuilds the 3D engine bundle from engine/src and puts it where the sites take it from.
   Only needed after a change in engine/src. The committed shared/brand/assets/engine/ub-engine.js
   is what the sites use; a plain clone never has to run this.

     node tools/engine.mjs           npm ci + build in engine/, copy dist/ub-engine.js to shared/brand/assets/engine/
     node tools/engine.mjs --check   same build, but only compare: exit 1 if the committed bundle is not what engine/src gives

   This is the one step that downloads packages (three 0.170.0 and esbuild 0.24.0, pinned in
   engine/package-lock.json, into engine/node_modules). After a real rebuild run "npm run build"
   so the three sites take the new engine (the toned site patches it; see sites/toned/tools/tone-engine.mjs). */
import { copyFileSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const engine = join(repo, 'engine');
const built = join(engine, 'dist', 'ub-engine.js');
const shared = join(repo, 'shared', 'brand', 'assets', 'engine', 'ub-engine.js');
const run = (cmd) => { const r = spawnSync(cmd, { cwd: engine, stdio: 'inherit', shell: true }); if (r.status !== 0) process.exit(r.status || 1); };

run('npm ci --no-audit --no-fund');
run('npm run build');
if (process.argv.includes('--check')) {
  const same = readFileSync(built).equals(readFileSync(shared));
  console.log(same ? 'shared/brand/assets/engine/ub-engine.js is exactly what engine/src builds.' : 'shared/brand/assets/engine/ub-engine.js differs from the build of engine/src. Run: npm run build:engine && npm run build');
  process.exit(same ? 0 : 1);
}
copyFileSync(built, shared);
console.log('Copied engine/dist/ub-engine.js to shared/brand/assets/engine/. Now run: npm run build');
