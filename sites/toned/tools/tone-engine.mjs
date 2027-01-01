#!/usr/bin/env node
/* Builds this variant's engine file from the shared engine build (<repo>/shared/brand/assets/engine/ub-engine.js),
   by exact text replacement.

     node tools/tone-engine.mjs           write public/assets/engine/ub-engine.js
     node tools/tone-engine.mjs --check   exit 1 if public/assets/engine/ub-engine.js is not exactly that result

   Why: UberEngine 2.0.0 has no public parameter for bloom, aberration, field of view, shake, flash,
   particle count or grain (see <repo>/engine/API.txt). The engine source and the shared build are NOT
   edited. Instead the 13 replacements below add ONE dial, read once when the script is evaluated:

     window.UB_TONE   number in (0, 1], default 1.   1 = the original engine, value for value.

   The page sets it (public/assets/js/site.js: TONE = 0.6, and 1 under reduced motion so the stills are the
   original's). Every replacement must match exactly once, or the build stops: a new engine build
   cannot be patched silently in the wrong place.

   What the dial (T) scales
     keyframes   bloom, rays, flare, ca, warp, vortex, lens, ov, fov, exp, sat, thr:
                 value = rest + (value - rest) * T, rest = the p = 0 keyframe. scan = scan * T.
     impacts     flash brightness * T, flash decay rate / T (so duration * T), flash aberration * T,
                 shake displacement * T, shake roll * T, shake share of the core overload * T.
                 With T < 1 each impact (0.78 and 0.975) fires once per engine instance (page load).
     camera      journey roll * T.
     particles   count * T per tier (brightness per particle unchanged), streak length * T, drift * T.
     finish      grain * T. */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const KEYS = 'bloom,rays,flare,ca,warp,vortex,lens,ov,fov,exp,sat,thr';

/* [what, find, replace] */
export const PATCHES = [
  ['dial', 'var __UberEngineBundle=(()=>{',
    'var __UBT=(function(){try{var t=+window.UB_TONE;return t>0&&t<=1?t:1}catch(e){return 1}})();var __UberEngineBundle=(()=>{'],
  ['keyframes', 'for(let i=1;i<$t.length;i++)for(let e in $t[0])e in $t[i]||($t[i][e]=$t[i-1][e]);',
    'for(let i=1;i<$t.length;i++)for(let e in $t[0])e in $t[i]||($t[i][e]=$t[i-1][e]);' +
    'if(__UBT<1){let f="' + KEYS + '".split(","),a=$t[0];for(let i=1;i<$t.length;i++)for(let k of f)$t[i][k]=a[k]+($t[i][k]-a[k])*__UBT;for(let i=0;i<$t.length;i++)$t[i].scan*=__UBT}'],
  ['journey roll', 'n.roll=Math.sin(e*Math.PI*6)*.025+(e>.5&&e<.667?Math.sin((e-.5)*6*Math.PI)*.05:0)',
    'n.roll=(Math.sin(e*Math.PI*6)*.025+(e>.5&&e<.667?Math.sin((e-.5)*6*Math.PI)*.05:0))*__UBT'],
  ['impacts once', 'K<.78&&G>=.78&&$e(1),K<.975&&G>=.975&&$e(.45)',
    'K<.78&&G>=.78&&!$e.a&&($e.a=__UBT<1,$e(1)),K<.975&&G>=.975&&!$e.b&&($e.b=__UBT<1,$e(.45))'],
  ['flash duration', 'se*=Math.exp(-F*3.2)', 'se*=Math.exp(-F*3.2/__UBT)'],
  ['flash brightness', 'W.flash=se*.9', 'W.flash=se*.9*__UBT'],
  ['flash aberration', 're.ca+se*.01', 're.ca+se*.01*__UBT'],
  ['shake displacement', 'let et=fe*fe,ft=z*31;', 'let et=fe*fe*__UBT,ft=z*31;'],
  ['shake roll', 'Math.sin(z*27)*.02*fe', 'Math.sin(z*27)*.02*fe*__UBT'],
  ['shake in overload', 'h.uImpact.value=Jt(re.ov+fe*.35,0,1.4)', 'h.uImpact.value=Jt(re.ov+fe*.35*__UBT,0,1.4)'],
  ['particle count', 'l.W.particles.setCount(F.particles)', 'l.W.particles.setCount(F.particles*__UBT)'],
  ['streak and drift', 'fn.uStreak.value=_?0:.05,fn.uVortex.value=Ee.core?re.vortex*(re.core>0?1:0):0,fn.uDrift.value=_?0:1,',
    'fn.uStreak.value=_?0:.05*__UBT,fn.uVortex.value=Ee.core?re.vortex*(re.core>0?1:0):0,fn.uDrift.value=_?0:__UBT,'],
  ['grain', 'W.grain=_?.014:.022', 'W.grain=_?.014:.022*__UBT']
];

export function tone(src) {
  let out = src;
  for (const [what, find, rep] of PATCHES) {
    const n = out.split(find).length - 1;
    if (n !== 1) throw new Error(`tone-engine: "${what}" matched ${n} times (expected 1). The engine build changed; update tools/tone-engine.mjs.`);
    out = out.replace(find, () => rep);
  }
  return out;
}

const here = dirname(fileURLToPath(import.meta.url));
export const ENGINE_SRC = resolve(here, '..', '..', '..', 'shared', 'brand', 'assets', 'engine', 'ub-engine.js');
export const ENGINE_DST = resolve(here, '..', 'public', 'assets', 'engine', 'ub-engine.js');

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const built = tone(readFileSync(ENGINE_SRC, 'utf8'));
  if (process.argv.includes('--check')) {
    let cur = ''; try { cur = readFileSync(ENGINE_DST, 'utf8'); } catch { /* missing */ }
    if (cur !== built) { console.error('public/assets/engine/ub-engine.js is not the toned build of the shared engine. Run: node tools/tone-engine.mjs'); process.exit(1); }
    console.log('Engine is the toned build of the shared engine (' + PATCHES.length + ' replacements).');
  } else {
    writeFileSync(ENGINE_DST, built);
    console.log('Wrote public/assets/engine/ub-engine.js (' + PATCHES.length + ' replacements, ' + built.length + ' bytes).');
  }
}
