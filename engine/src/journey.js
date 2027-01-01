// World layout, the journey camera rig (CatmullRom spline), the chapter keyframe table and the
// standalone brand-book loops. One persistent world; demo scenes build only what they show.
import { Vector3, CatmullRomCurve3, Quaternion, Euler, Color } from 'three';
import { createSky } from './world/sky.js';
import { createFloor } from './world/floor.js';
import { createSun } from './world/sun.js';
import { createParticles } from './world/particles.js';
import { createMonolith } from './world/monolith.js';
import { createClouds } from './world/clouds.js';
import { createRings } from './world/rings.js';
import { createRibbons } from './world/ribbons.js';
import { createLattice } from './world/lattice.js';
import { createCore } from './world/core.js';
import { createGlow } from './world/glow.js';
import { sampleKeys, clamp, smooth, lerp } from './util.js';

export const SCENES = ['journey', 'summit', 'tunnel', 'lattice', 'rails', 'core', 'monolith'];
export const CHAPTERS = ['summit', 'ascent', 'lattice', 'rails', 'core', 'monolith'];

export const LAYOUT = {
  mono0: new Vector3(0, 0, -90),
  tunnel: { y: 90, z0: -520, z1: -1040, R: 16, spacing: 4.5 },
  city: new Vector3(0, 0, -1320),
  rails: { z0: -1470, z1: -2950 },
  core: new Vector3(0, 34, -2560),
  mono1: new Vector3(0, 0, -2962),
};

// camera control points: 3 segments per chapter, 19 points
const CAM = [
  // 0 summit: low, the monolith silhouetted against the dormant portal-sun
  [[0, 3.2, -6], [0, 13.5, -120]], [[-4.5, 4.4, -24], [0, 15, -120]], [[7, 8.5, -46], [0, 22, -150]],
  // 1 ascent: climb past the monolith, rise through the cloud-sea, line up with the ring tunnel
  [[13, 30, -110], [0, 46, -300]], [[3, 64, -300], [0, 54, -620]], [[0, 88.5, -480], [0, 88, -800]],
  // 2 lattice: blast through the tunnel, dive into the hologram city of the stack
  [[0, 90, -905], [0, 86, -1200]], [[0, 62, -1135], [0, 28, -1390]], [[0, 27, -1330], [0, 14, -1600]],
  // 3 rails: skim the rails of light toward the horizon
  [[0, 5.2, -1560], [0, 6, -2000]], [[3, 3.2, -1830], [0, 11, -2400]], [[-3, 6, -2110], [0, 26, -2560]],
  // 4 core: approach, orbit, close on the singularity
  [[0, 17, -2335], [0, 34, -2560]], [[58, 31, -2500], [0, 34, -2560]], [[-36, 38, -2492], [0, 34, -2560]],
  // 5 monolith opens: access light-reveal
  [[-74, 16, -2610], [-10, 30, -2700]], [[0, 16, -2745], [0, 38, -2962]], [[0, 10, -2810], [0, 37, -2962]], [[0, 7, -2842], [0, 36, -2962]],
];

// chapter keyframes over journey progress 0..1 (chapter i spans [i/6, (i+1)/6])
const K = [
  { p: 0.000, exp: 0.95, bloom: 0.70, thr: 1.0, rays: 0.50, rDen: 0.85, rDec: 0.962, flare: 0.20, ca: 0.0030, fog: 0.0011, fu: 0.10, fa: 0.02, sun: 1.0, awake: 0.04, sunSize: 13, sunY: 0.16, warp: 0.0, vortex: 0, lens: 0, open: 0, core: 0, clouds: 1, lattice: 0, ov: 0, fov: 46, wSun: 1, wTun: 0, wCore: 0, wSlit: 0, scan: 0.03, sat: 1.0, stars: 1 },
  { p: 0.090, bloom: 0.85, rays: 0.85, awake: 0.65, flare: 0.30 },
  { p: 0.167, exp: 1.00, bloom: 0.90, rays: 1.00, awake: 1.0, sunY: 0.16 },
  { p: 0.250, rays: 1.20, rDen: 0.95, fog: 0.0014, fu: 0.16, fa: 0.04, clouds: 1, warp: 0.15, fov: 52, sunY: 0.13 },
  { p: 0.305, rays: 0.60, bloom: 0.80, wSun: 0.6, wTun: 0.4, warp: 0.5, fov: 56, clouds: 0.8 },
  { p: 0.370, exp: 0.92, bloom: 0.75, rays: 0.40, rDen: 1.0, wSun: 0, wTun: 1, warp: 1.6, ca: 0.007, fov: 64, fog: 0.0012, clouds: 0.3, sun: 0.7 },
  { p: 0.425, rays: 0.55, wSun: 0.8, wTun: 0.2, warp: 0.5, ca: 0.004, fov: 54, lattice: 1, clouds: 0, sun: 0.45, fog: 0.0013, fu: 0.22, fa: 0.03, sunY: 0.07 },
  { p: 0.500, rays: 0.50, wSun: 1, wTun: 0, warp: 0.25, sun: 0.30, lattice: 1, fov: 52 },
  { p: 0.575, rays: 0.70, wSun: 0.2, wCore: 0.8, warp: 0.9, sun: 0.08, lattice: 0.2, fov: 58, core: 1, fog: 0.0010, fu: 0.12, fa: 0.05 },
  { p: 0.620, sun: 0.0, wSun: 0, wCore: 1 },
  { p: 0.660, rays: 0.90, warp: 0.25, lattice: 0, vortex: 0.35, lens: 0.12, fov: 52, bloom: 1.0 },
  { p: 0.730, rays: 1.00, warp: 0.1, vortex: 1.0, lens: 0.5, bloom: 1.1, ov: 0.25, ca: 0.006, stars: 0.6 },
  { p: 0.765, exp: 1.08, bloom: 1.30, rays: 1.20, lens: 0.65, ov: 0.70, ca: 0.010, fov: 56, sat: 0.8 },
  { p: 0.780, exp: 1.15, bloom: 1.70, thr: 0.9, rays: 1.40, lens: 0.75, ov: 1.0, ca: 0.016, fov: 60, sat: 0.5 },
  { p: 0.810, exp: 1.00, bloom: 1.00, thr: 1.0, rays: 0.80, lens: 0.35, ov: 0.35, core: 0.6, ca: 0.006, fov: 52, sat: 0.75 },
  { p: 0.850, exp: 0.95, bloom: 0.90, rays: 0.70, sat: 1.0, lens: 0.0, ov: 0.0, core: 0.0, vortex: 0, wCore: 0, wSlit: 1, open: 0.10, warp: 0.2, fog: 0.0012, fu: 0.08, fa: 0.02, stars: 0.8 },
  { p: 0.930, exp: 0.95, bloom: 0.75, rays: 0.75, rDen: 0.8, open: 0.55, flare: 0.12, warp: 0.1 },
  { p: 1.000, exp: 0.95, bloom: 0.80, rays: 0.90, rDen: 0.75, open: 1.0, flare: 0.12, ca: 0.005, fov: 54 },
];
// fill missing fields forward so every key is complete
for (let i = 1; i < K.length; i++) for (const k in K[0]) if (!(k in K[i])) K[i][k] = K[i - 1][k];

export function chapterOf(p) { return Math.min(5, Math.floor(clamp(p, 0, 0.99999) * 6)); }

// --------------------------------------------------------------------------------------------
export function buildWorld(ctx, sceneName) {
  const { P, Q } = ctx;
  const show = {
    journey: ['mono0', 'clouds', 'tunnel', 'lattice', 'rails', 'core', 'mono1'],
    summit: ['mono0', 'clouds'],
    tunnel: ['tunnel', 'clouds'],
    lattice: ['lattice'],
    rails: ['rails', 'core', 'mono1'],
    core: ['core', 'rails'],
    monolith: ['mono1', 'rails'],
  }[sceneName] || [];
  const has = (k) => show.indexOf(k) > -1;
  const parts = [];
  const W = {};

  W.sky = createSky(ctx); parts.push(W.sky);
  W.floor = createFloor(ctx); parts.push(W.floor);
  W.sun = createSun(ctx); parts.push(W.sun);
  W.particles = createParticles(ctx, Q.maxParticles); parts.push(W.particles);

  if (has('mono0')) { W.mono0 = createMonolith(ctx, { position: LAYOUT.mono0, size: [4.8, 27, 1.3], range: [0, -400] }); parts.push(W.mono0); }
  if (has('clouds')) { W.clouds = createClouds(ctx, { y0: 20, y1: 42, layers: Q.cloudLayers, center: [0, -700], size: [2600, 820], range: [0, -1150] }); parts.push(W.clouds); }
  if (has('tunnel')) {
    const T = LAYOUT.tunnel, list = [];
    const n = Math.floor((T.z0 - T.z1) / T.spacing);
    for (let i = 0; i < n; i++) {
      const oct = i % 8 === 0, tick = i % 4 === 2, aur = i === 110;
      list.push({
        pos: new Vector3(0, T.y, T.z0 - i * T.spacing), quat: new Quaternion(),
        R: oct ? T.R * 1.22 : T.R, th: oct ? 0.16 : 0.07, type: oct ? 1 : tick ? 2 : 0, seed: (i * 0.618) % 1,
        col: aur ? P.aurum : oct ? P.ultraviolet : i % 4 === 0 ? P.aqua : P.chrome, k: aur ? 1.4 : oct ? 1.1 : i % 4 === 0 ? 1.0 : 0.42,
      });
    }
    W.tunnel = createRings(ctx, list, { range: [T.z0 + 200, T.z1 - 50] }); parts.push(W.tunnel);
    const walls = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8, r = T.R * 0.93;
      walls.push({ a: new Vector3(Math.cos(a) * r, T.y + Math.sin(a) * r, T.z0 + 20), b: new Vector3(Math.cos(a) * r, T.y + Math.sin(a) * r, T.z1 - 10), col: k % 2 ? P.aqua : P.chrome, k: k % 2 ? 0.9 : 0.35, width: 0.07, speed: 140, spacing: 90, tail: 30, seed: k * 0.37 });
    }
    W.tunnelWalls = createRibbons(ctx, walls, { range: [T.z0 + 200, T.z1 - 50] }); parts.push(W.tunnelWalls);
    W.tunnelExit = createGlow(ctx, { color: P.aqua.clone().lerp(P.white, 0.6), size: 70, intensity: 0.8, falloff: 4.6, core: 1.0, streak: 0.8 });
    W.tunnelExit.position.set(0, T.y, T.z1 - 30);
    parts.push({ object: W.tunnelExit, range: [T.z0 + 200, T.z1 - 80] });
  }
  if (has('lattice')) { W.lattice = createLattice(ctx, { center: LAYOUT.city, strata: Q.strata, range: [-1000, -1620] }); parts.push(W.lattice); }
  if (has('rails')) {
    const R = LAYOUT.rails, rails = [], gates = [];
    for (let i = 0; i < 22; i++) {                     // 22 corridors
      const x = (i - 10.5) * 3.4;
      const center = Math.abs(x) < 4;
      rails.push({ a: new Vector3(x, 0.04, R.z0), b: new Vector3(x, 0.04, R.z1), flat: true, width: center ? 0.16 : 0.09,
        col: i === 6 ? P.aurum : (i % 5 === 0 ? P.ultraviolet : P.aqua), k: i === 6 ? 0.9 : center ? 1.3 : 0.8, speed: 70 + (i % 4) * 25, spacing: 90 + (i % 3) * 40, tail: 28, seed: (i * 0.371) % 1 });
    }
    for (let g = 0; g < 20; g++) {                     // corridor gates (stop short of the singularity)
      const z = R.z0 - 30 - g * 48, hw = 44, h = 24, c = g % 4 === 0 ? P.aqua : P.chrome, k = g % 4 === 0 ? 0.9 : 0.3;
      gates.push({ a: new Vector3(-hw, 0, z), b: new Vector3(-hw, h, z), col: c, k, width: 0.12, speed: 20, spacing: 400, tail: 6 });
      gates.push({ a: new Vector3(hw, 0, z), b: new Vector3(hw, h, z), col: c, k, width: 0.12, speed: 20, spacing: 400, tail: 6 });
      gates.push({ a: new Vector3(-hw, h, z), b: new Vector3(hw, h, z), col: c, k, width: 0.12, speed: 60, spacing: 180, tail: 20, seed: g * 0.13 });
    }
    W.rails = createRibbons(ctx, rails, { range: [R.z0 + 150, R.z1] }); parts.push(W.rails);
    W.rails.object.layers.set(1);   // lying on the mirror: their reflection would only double them
    W.gates = createRibbons(ctx, gates, { range: [R.z0 + 150, R.z1] }); parts.push(W.gates);
  }
  if (has('core')) { W.core = createCore(ctx, { position: LAYOUT.core, radius: 9, range: [-1500, -2900] }); parts.push(W.core); }
  if (has('mono1')) { W.mono1 = createMonolith(ctx, { position: LAYOUT.mono1, size: [16, 80, 4], opening: true, range: [-1700, -3100] }); parts.push(W.mono1); }

  return { W, parts };
}

// --------------------------------------------------------------------------------------------
const camCurve = new CatmullRomCurve3(CAM.map((c) => new Vector3().fromArray(c[0])), false, 'centripetal');
const lookCurve = new CatmullRomCurve3(CAM.map((c) => new Vector3().fromArray(c[1])), false, 'centripetal');

const _p = new Vector3(), _l = new Vector3();
const lightTunnel = new Vector3(0, LAYOUT.tunnel.y, LAYOUT.tunnel.z1 - 30);

// Returns {pos, look, params} for a scene at time t / progress p.
export function sceneState(sceneName, p, t, out) {
  out = out || { pos: new Vector3(), look: new Vector3(), roll: 0 };
  let params;
  if (sceneName === 'journey') {
    camCurve.getPoint(clamp(p, 0, 1), out.pos);
    lookCurve.getPoint(clamp(p, 0, 1), out.look);
    out.roll = Math.sin(p * Math.PI * 6) * 0.025 + (p > 0.5 && p < 0.667 ? Math.sin((p - 0.5) * 6 * Math.PI) * 0.05 : 0);
    params = sampleKeys(K, p);
  } else if (sceneName === 'summit') {
    params = sampleKeys(K, 0.12);
    const a = Math.sin(t * 0.07);
    out.pos.set(a * 10, 4 + Math.sin(t * 0.05) * 1.2, -12 + Math.cos(t * 0.07) * 4);
    out.look.set(a * 2, 15, -120);
    params.awake = 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(t * 0.32));
    out.roll = 0;
  } else if (sceneName === 'tunnel') {
    params = sampleKeys(K, 0.37);
    const T = LAYOUT.tunnel, loop = T.spacing * 8 * 8;
    const z = T.z0 - 40 - ((t * 16) % loop);
    out.pos.set(Math.sin(t * 0.3) * 2.5, T.y + Math.cos(t * 0.23) * 2.5, z);
    out.look.set(0, T.y, z - 120);
    out.roll = Math.sin(t * 0.15) * 0.12;
    params.warp = 1.4; params.sun = 0.45;
  } else if (sceneName === 'lattice') {
    params = sampleKeys(K, 0.47);
    const c = LAYOUT.city, z = c.z + 60 + Math.sin(t * 0.05) * 150;
    out.pos.set(Math.sin(t * 0.11) * 2.5, 30 + Math.sin(t * 0.07) * 8, z);
    out.look.set(Math.sin(t * 0.09) * 5, 16, z - 160);
    out.roll = Math.sin(t * 0.08) * 0.04;
  } else if (sceneName === 'rails') {
    params = sampleKeys(K, 0.60);
    const z = -1600 - ((t * 22) % (48 * 6));
    out.pos.set(Math.sin(t * 0.2) * 1.5, 4 + Math.sin(t * 0.13) * 0.6, z);
    out.look.set(0, 10, -2500);
    out.roll = Math.sin(t * 0.12) * 0.03;
    params.warp = 0.7;
  } else if (sceneName === 'core') {
    params = sampleKeys(K, 0.74);
    const c = LAYOUT.core, a = t * 0.08;
    out.pos.set(c.x + Math.sin(a) * 78, c.y + 6 + Math.sin(t * 0.11) * 9, c.z + Math.cos(a) * 78);
    out.look.copy(c);
    out.roll = 0;
    const cyc = (t % 14) / 14;                         // overload pulse every 14 s
    const ov = Math.exp(-Math.pow((cyc - 0.82) / 0.035, 2));
    params.ov = 0.2 + ov * 0.8; params.bloom += ov * 0.9; params.exp += ov * 0.2; params.ca += ov * 0.01; params.lens = 0.5 + ov * 0.2;
    params.impactCycle = cyc;
  } else if (sceneName === 'monolith') {
    params = sampleKeys(K, 0.95);
    const m = LAYOUT.mono1;
    const cyc = (t % 18) / 18;
    const o = smooth(clamp((cyc - 0.08) / 0.4, 0, 1)) * (1 - smooth(clamp((cyc - 0.78) / 0.18, 0, 1)));
    params.open = o; params.rays = 0.6 + o * 1.1; params.bloom = 1.0 + o * 0.45;
    out.pos.set(Math.sin(t * 0.05) * 16, 9 + Math.sin(t * 0.07) * 2, m.z + 150 - Math.sin(t * 0.04) * 12);
    out.look.set(0, 37, m.z);
    out.roll = 0;
  } else {
    params = sampleKeys(K, 0);
  }
  out.params = params;
  return out;
}

// world positions of the god-ray sources for the current params
export function lightSources(W, params, cam, sunDir) {
  const list = [];
  if (params.wSun > 0.001 && params.sun > 0.01) list.push([_p.copy(cam.position).addScaledVector(sunDir, 3000).clone(), params.wSun * params.sun]);
  if (params.wTun > 0.001 && W.tunnelExit) list.push([lightTunnel, params.wTun]);
  if (params.wCore > 0.001 && W.core) list.push([W.core.lightPos, params.wCore]);
  if (params.wSlit > 0.001 && W.mono1) list.push([W.mono1.lightPos, params.wSlit]);
  return list;
}

export { lerp };
