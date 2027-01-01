// Engine instance: renderer, loop, quality ladder, visibility/pause, events, texture slots.
// Contract: never throws; any failure -> 'error' event + nothing rendered (page shows CSS fallback).
import { WebGLRenderer, Scene, PerspectiveCamera, Vector3, Vector2, Texture, SRGBColorSpace, NoToneMapping, LinearSRGBColorSpace } from 'three';
import { makePalette } from './palette.js';
import { makeGlobals } from './glsl.js';
import { Post } from './post.js';
import { buildWorld, sceneState, lightSources, chapterOf, SCENES, LAYOUT } from './journey.js';
import { Emitter, clamp, damp, smooth } from './util.js';

const TIERS = {
  low: { name: 'low', dpr: 1, particles: 32000, reflScale: 0, samples: 0, bloomScale: 0.25, raySamples: 28 },
  med: { name: 'med', dpr: 1.5, particles: 100000, reflScale: 0.33, samples: 0, bloomScale: 0.5, raySamples: 44 },
  high: { name: 'high', dpr: 2, particles: 150000, reflScale: 0.5, samples: 4, bloomScale: 0.5, raySamples: 64 },
};
const ORDER = ['low', 'med', 'high'];
const BUILD = {
  low: { cloudLayers: 4, cloudOct: 3, strata: 4 },
  med: { cloudLayers: 6, cloudOct: 4, strata: 8 },
  high: { cloudLayers: 8, cloudOct: 5, strata: 8 },
};
const DEFAULT_SLOTS = { sky: 'ub-01.jpg', portal: 'ub-02.jpg', monolith: 'ub-03.jpg' };

function isTouch() {
  try { return (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent); } catch (e) { return false; }
}

export function createInstance(canvas, opts) {
  opts = opts || {};
  const em = new Emitter();
  let failed = false, disposed = false, ready = false;
  let renderer = null, post = null, world = null, scene = null, camera = null, G = null, P = null;
  let raf = 0, userPaused = opts.autoStart === false, onScreen = true, docHidden = false;
  let io = null, ro = null;
  const sceneName = SCENES.indexOf(opts.scene) > -1 ? opts.scene : 'journey';
  const RM = !!opts.reducedMotion;
  const touch = isTouch();
  const qOpt = opts.quality === 'low' || opts.quality === 'high' ? opts.quality : 'auto';
  let tierName = qOpt === 'auto' ? (touch ? 'low' : 'med') : qOpt;
  if (qOpt === 'auto' && !touch && opts.scene && opts.scene !== 'journey') tierName = 'med';
  const dprCap = typeof opts.dprCap === 'number' && opts.dprCap > 0 ? opts.dprCap : 2;
  let renderScale = 1;   // last ladder rung below 'low'

  const inst = {
    capabilities: { renderer: 'none', quality: tierName },
    scene: sceneName,
    on(name, fn) { em.on(name, fn); return inst; },
    off(name, fn) { em.off(name, fn); return inst; },
    setProgress(p) { p = Number(p); if (!isFinite(p)) return; pTarget = clamp(p, 0, 1); if (RM) { pCur = pTarget; renderStatic(); } },
    setPointer(nx, ny) { nx = Number(nx); ny = Number(ny); if (!isFinite(nx) || !isFinite(ny)) return; ptr.set(clamp(nx, -1, 1), clamp(ny, -1, 1)); },
    setChapter(i) { i = Math.round(Number(i)); if (!isFinite(i)) return; inst.setProgress(clamp(i, 0, 5) / 6 + 1 / 12); },
    resize() { safe(() => { resize(); if (RM) renderStatic(); }); },
    start() { userPaused = false; safe(updateLoop); if (RM) safe(renderStatic); },
    pause() { userPaused = true; safe(updateLoop); },
    dispose() { dispose(); },
    getState() { return { progress: pCur, target: pTarget, chapter: chapterOf(pCur), quality: tierName, dpr: renderer ? renderer.getPixelRatio() : 0, running: !!raf, fps: lastFps }; },
    _internals() { return { scene, world, camera, G, renderer }; },
  };

  let pTarget = 0, pCur = 0, time = RM ? 9.0 : 0, last = 0, prevP = 0;
  const ptr = new Vector2(), ptrCur = new Vector2();
  const vel = new Vector3(), prevPos = new Vector3(), tmpV = new Vector3(), fwd = new Vector3(), right = new Vector3(), up = new Vector3();
  let st = null, havePrev = false, shake = 0, flash = 0, lastChapter = -1, prevCycle = 0;
  let frames = 0, fpsT0 = 0, lastFps = 0, ladderFrames = 0, ladderT0 = 0, goodWindows = 0, badWindows = 0, downgraded = false, upgraded = false, warm = 0;
  const dts = [];
  let zeroSize = false;
  const lightUV = new Vector2(0.5, 0.5), lensUV = new Vector2(0.5, 0.5);
  const fx = { threshold: 1, knee: 0.5, rays: 0, rayDensity: 0.9, rayDecay: 0.96, lightUV, flare: 0, exposure: 1, bloom: 1, ca: 0, grain: 0.035, vignette: 0.85, scan: 0.03, flash: 0, sat: 1, lens: 0, lensR: 0.1, lensUV, time: 0 };

  function safe(fn) { if (failed || disposed) return; try { fn(); } catch (e) { fail(e); } }

  function fail(e) {
    if (failed || disposed) return;
    failed = true;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    try { if (renderer) { renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 0); renderer.clear(); } } catch (x) { /* ignore */ }
    teardown(true);
    inst.capabilities.renderer = 'none';
    const msg = (e && e.message) || String(e || 'unknown');
    em.emit('error', { message: msg, error: e }, true);
  }

  // ---------------------------------------------------------------- init
  try {
    if (!canvas || typeof canvas.getContext !== 'function') throw new Error('UberEngine: a <canvas> element is required');
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false });
    if (!gl) throw new Error('WebGL2 unavailable');
    renderer = new WebGLRenderer({ canvas, context: gl, antialias: false, alpha: true });
    renderer.debug.checkShaderErrors = true;
    renderer.debug.onShaderError = function (glc, program, vs, fs) {
      let log = '';
      try { log = (glc.getShaderInfoLog(vs) || '') + (glc.getShaderInfoLog(fs) || '') + (glc.getProgramInfoLog(program) || ''); } catch (x) { /* ignore */ }
      setTimeout(() => fail(new Error('shader compile failed: ' + log.slice(0, 400))), 0);
    };
    renderer.toneMapping = NoToneMapping;
    renderer.outputColorSpace = LinearSRGBColorSpace;   // the composite pass writes sRGB itself
    renderer.autoClear = false;
    renderer.setClearColor(0x000000, 1);
    inst.capabilities.renderer = 'webgl2';
    canvas.addEventListener('webglcontextlost', onLost, false);

    P = makePalette(opts.palette);
    G = makeGlobals(P);
    const tier = TIERS[tierName];
    const Q = Object.assign({}, BUILD[tierName], { maxParticles: touch ? 48000 : 200000 });
    const ctx = { G, P, Q };
    scene = new Scene();
    world = buildWorld(ctx, sceneName);
    world.parts.forEach((pt) => { if (pt.object) scene.add(pt.object); });
    if (world.W.clouds) world.W.clouds.object.traverse((o) => o.layers.set(2));
    camera = new PerspectiveCamera(50, 1, 0.3, 6000);
    camera.layers.enable(1); camera.layers.enable(2);
    post = new Post(renderer, P);
    applyTier(tier);
    resize();
    st = sceneState(sceneName, 0, time);
    loadSlots();
    observe();
    // compile (parallel where supported), then the first frame -> 'ready'
    const go = () => safe(() => {
      step(0.016, true);
      renderFrame();
      ready = true;
      em.emit('ready', { renderer: 'webgl2', quality: tierName, scene: sceneName }, true);
      updateLoop();
    });
    let compiled = false;
    const done = () => { if (compiled) return; compiled = true; go(); };
    try {
      step(0.016, true);
      scene.traverse((o) => { o.visible = true; });   // precompile every program, not just what p=0 shows
      const pr = renderer.compileAsync ? renderer.compileAsync(scene, camera) : null;
      if (pr && pr.then) { pr.then(done, (e) => fail(e)); setTimeout(done, 2500); } else done();
    } catch (e) { done(); }
  } catch (e) {
    fail(e);
  }

  function onLost(ev) { try { ev.preventDefault(); } catch (x) { /* ignore */ } fail(new Error('WebGL context lost')); }

  // ---------------------------------------------------------------- quality
  function applyTier(t) {
    tierName = t.name;
    inst.capabilities.quality = tierName;
    world.W.particles.setCount(t.particles);
    world.W.floor.setQuality(t);
    post.configure({ samples: t.samples, bloomScale: t.bloomScale, raySamples: t.raySamples });
    world.W.particles.uniforms.uBright.value = t.particles ? Math.min(2.2, Math.sqrt(180000 / t.particles)) : 1;   // keep field energy across tiers
  }
  function pixelRatio() {
    const d = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    return Math.max(0.5, Math.min(d, dprCap, TIERS[tierName].dpr) * renderScale);
  }
  function ladder(fps) {
    if (qOpt !== 'auto') return;
    if (fps < 43) {
      goodWindows = 0;
      if (++badWindows < 2) return;
      badWindows = 0;
      const i = ORDER.indexOf(tierName);
      if (i > 0) { applyTier(TIERS[ORDER[i - 1]]); downgraded = true; resize(); }
      else if (renderScale > 0.7) { renderScale = Math.max(0.7, renderScale - 0.15); downgraded = true; resize(); }
    } else if (fps >= 57 && !downgraded && !upgraded && tierName === 'med' && !touch) {
      if (++goodWindows >= 3) { upgraded = true; applyTier(TIERS.high); resize(); }
    } else { goodWindows = 0; badWindows = 0; }
    if (fps >= 43) badWindows = 0;
  }

  // ---------------------------------------------------------------- sizing / observers
  function resize() {
    if (!renderer) return;
    const w = Math.round(canvas.clientWidth || canvas.width || 1), h = Math.round(canvas.clientHeight || canvas.height || 1);
    zeroSize = !(w > 1 && h > 1);
    if (zeroSize) return;
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(w, h, false);
    const bw = renderer.domElement.width, bh = renderer.domElement.height;
    post.setSize(bw, bh);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    world.W.particles.uniforms.uRes.value = bh;
    world.W.particles.uniforms.uAspect.value = w / h;
    world.W.particles.uniforms.uSize.value = 1.6 * renderer.getPixelRatio();
  }
  function observe() {
    try {
      if (typeof IntersectionObserver !== 'undefined') {
        io = new IntersectionObserver((en) => { onScreen = en.some((e) => e.isIntersecting); safe(updateLoop); }, { threshold: 0 });
        io.observe(canvas);
      }
    } catch (e) { io = null; }
    try {
      if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(() => safe(() => { resize(); if (RM) renderStatic(); })); ro.observe(canvas); }
    } catch (e) { ro = null; }
    docHidden = !!document.hidden;
    document.addEventListener('visibilitychange', onVis);
  }
  function onVis() { docHidden = !!document.hidden; safe(updateLoop); }

  function shouldRun() { return ready && !failed && !disposed && !userPaused && onScreen && !docHidden && !RM; }
  function updateLoop() {
    if (shouldRun()) {
      if (!raf) { last = performance.now(); fpsT0 = ladderT0 = last; frames = ladderFrames = 0; warm = 0; dts.length = 0; raf = requestAnimationFrame(tick); }
    } else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  function tick(now) {
    raf = 0;
    if (!shouldRun()) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0.0005, (now - last) / 1000));
    last = now;
    try {
      step(dt, false);
      renderFrame();
    } catch (e) { fail(e); return; }
    frames++; ladderFrames++;
    dts.push(dt);
    if (now - fpsT0 >= 1000) {
      lastFps = Math.round((frames * 1000) / (now - fpsT0));
      em.emit('fps', { fps: lastFps, quality: tierName, dpr: Math.round(renderer.getPixelRatio() * 100) / 100, renderScale });
      frames = 0; fpsT0 = now;
    }
    warm += dt;
    if (warm > 2 && now - ladderT0 >= 1500) {
      // median frame time: ignores one-off hitches (GC, screenshots, compile) that are not sustained load
      const s = dts.slice().sort((a, b) => a - b), med = s[s.length >> 1] || 0.016;
      ladder(1 / Math.max(med, 1e-3));
      ladderFrames = 0; ladderT0 = now; dts.length = 0;
    }
  }

  function renderStatic() {
    if (!ready || failed || disposed) return;
    step(0.016, true);
    renderFrame();
  }

  // ---------------------------------------------------------------- simulation
  function trigger(k) { if (RM) return; shake = Math.max(shake, k); flash = Math.max(flash, k * 0.85); }

  function step(dt, snap) {
    if (!RM) time += dt;
    if (snap || RM) { pCur = pTarget; ptrCur.copy(RM ? ptrCur.set(0, 0) : ptr); }
    else {
      pCur = damp(pCur, pTarget, 2.4, dt);
      if (Math.abs(pCur - pTarget) < 1e-5) pCur = pTarget;
      ptrCur.x = damp(ptrCur.x, ptr.x, 2.5, dt); ptrCur.y = damp(ptrCur.y, ptr.y, 2.5, dt);
    }
    st = sceneState(sceneName, pCur, time, st);
    const p = st.params;
    const W = world.W;

    // impact moments
    if (sceneName === 'journey' && !snap) {
      if (prevP < 0.78 && pCur >= 0.78) trigger(1);
      if (prevP < 0.975 && pCur >= 0.975) trigger(0.45);
    }
    if (sceneName === 'core' && p.impactCycle != null) { if (prevCycle < 0.82 && p.impactCycle >= 0.82) trigger(0.8); prevCycle = p.impactCycle; }
    prevP = pCur;
    shake *= Math.exp(-dt * 2.0); flash *= Math.exp(-dt * 3.2);
    if (shake < 0.002) shake = 0; if (flash < 0.002) flash = 0;

    const ch = chapterOf(pCur);
    if (sceneName === 'journey' && ch !== lastChapter) { lastChapter = ch; em.emit('chapter', { index: ch }); }

    // globals
    G.uTime.value = time;
    G.uFogDensity.value = p.fog;
    { const fc = G.uFogColor.value, o = P.obsidian, u = P.ultraviolet, a = P.aqua; fc.setRGB(o.r * 1.35 + u.r * p.fu * 0.05 + a.r * p.fa * 0.05, o.g * 1.35 + u.g * p.fu * 0.05 + a.g * p.fa * 0.05, o.b * 1.35 + u.b * p.fu * 0.05 + a.b * p.fa * 0.05); }
    G.uSkyHorizon.value.copy(G.uFogColor.value);
    G.uSunDir.value.set(0, p.sunY, -1).normalize();
    G.uSunAmt.value = p.sun;
    G.uStars.value = p.stars;
    G.uImpact.value = clamp(p.ov + shake * 0.35, 0, 1.4);

    // camera rig: spline pose + pointer parallax + impact shake + roll
    const pos = tmpV.copy(st.pos);
    camera.position.copy(pos); camera.up.set(0, 1, 0); camera.lookAt(st.look);
    camera.matrixWorld.extractBasis(right, up, fwd);
    const par = RM ? 0 : 1;
    camera.position.addScaledVector(right, ptrCur.x * 1.8 * par).addScaledVector(up, ptrCur.y * 1.0 * par);
    const look = st.look.clone().addScaledVector(right, ptrCur.x * 0.6 * par).addScaledVector(up, ptrCur.y * 0.35 * par);
    if (shake > 0) {
      const s = shake * shake, t = time * 31;
      camera.position.addScaledVector(right, Math.sin(t * 1.3) * Math.cos(t * 0.7) * 0.9 * s).addScaledVector(up, Math.sin(t * 1.7 + 1.3) * 0.7 * s);
      look.addScaledVector(right, Math.sin(t * 0.9 + 2.1) * 1.6 * s).addScaledVector(up, Math.cos(t * 1.1) * 1.2 * s);
    }
    camera.lookAt(look);
    camera.rotateZ((st.roll || 0) + (shake > 0 ? Math.sin(time * 27) * 0.02 * shake : 0));
    const aspect = camera.aspect;
    let fov = p.fov || 50;
    if (aspect < 1) fov = 2 * Math.atan(Math.tan((fov * Math.PI) / 360) * Math.pow(1 / aspect, 0.55)) * (180 / Math.PI);
    camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    G.uPxScale.value = (2 * Math.tan((fov * Math.PI) / 360)) / Math.max(1, renderer.domElement.height);

    // velocity -> streaks
    if (havePrev && !snap) {
      tmpV.subVectors(camera.position, prevPos).divideScalar(dt);
      if (tmpV.length() > 900) tmpV.set(0, 0, 0);
      vel.lerp(tmpV, 1 - Math.exp(-dt * 8));
    } else vel.set(0, 0, 0);
    prevPos.copy(camera.position); havePrev = true;
    camera.matrixWorld.extractBasis(right, up, fwd); fwd.negate();
    const pu = W.particles.uniforms;
    pu.uVel.value.copy(vel).addScaledVector(fwd, (p.warp || 0) * 60);
    pu.uStreak.value = RM ? 0.0 : 0.05;
    pu.uVortex.value = W.core ? p.vortex * (p.core > 0 ? 1 : 0) : 0;
    pu.uDrift.value = RM ? 0 : 1;

    // components
    if (W.mono0) W.mono0.set({ awake: p.awake, scan: 1, pin: 1 });
    if (W.mono1) W.mono1.set({ open: p.open, awake: 1, scan: 0.6, pin: 1 });
    if (W.clouds) W.clouds.set({ clouds: p.clouds });
    if (W.lattice) W.lattice.set({ lattice: sceneName === 'journey' ? p.lattice : 1 });
    if (W.core) { W.core.set({ core: p.core }, time); W.core.object.traverse((o) => { if (o.material && o.material.uniforms && o.material.uniforms.uAmt) o.material.uniforms.uAmt.value = p.core; }); }
    world.parts.forEach((pt) => { if (pt.update) pt.update(p, camera); });
    if (W.tunnel) {
      const rz = camera.position.z - 300;
      W.tunnel.uniforms.uRevealZ.value = rz; W.tunnelWalls.uniforms.uRevealZ.value = rz;
      W.tunnelExit.userData.u.uInt.value = 0.8 * smooth((-camera.position.z - 450) / 200);
    }

    // distance culling along the journey (things far behind / far ahead are switched off)
    if (sceneName === 'journey') {
      const cz = camera.position.z;
      world.parts.forEach((pt) => {
        if (!pt.range || !pt.object) return;
        let on = cz < pt.range[0] + 400 && cz > pt.range[1] - 60;
        if (pt === W.core) on = on && p.core > 0.001;
        if (pt === W.clouds) on = on && p.clouds > 0.001;
        pt.object.visible = on;
      });
    }

    // post parameters
    fx.time = time;
    fx.exposure = p.exp; fx.bloom = p.bloom; fx.threshold = p.thr; fx.knee = 0.6;
    fx.flare = p.flare; fx.ca = RM ? p.ca * 0.5 : p.ca + flash * 0.01; fx.flash = flash * 0.9;
    fx.scan = p.scan; fx.sat = p.sat; fx.grain = RM ? 0.014 : 0.022; fx.vignette = 0.85;
    fx.rayDensity = p.rDen; fx.rayDecay = p.rDec;
    // god-ray light: weighted screen position of the active sources
    const srcs = lightSources(W, p, camera, G.uSunDir.value);
    let sx = 0, sy = 0, sw = 0, wsum = 0;
    for (let i = 0; i < srcs.length; i++) {
      const [wp, w] = srcs[i];
      tmpV.copy(wp).sub(camera.position);
      if (tmpV.dot(fwd) <= 0) { wsum += w; continue; }
      tmpV.copy(wp).project(camera);
      const vis = 1 - smooth((Math.max(Math.abs(tmpV.x), Math.abs(tmpV.y)) - 1.0) / 0.9);
      sx += (tmpV.x * 0.5 + 0.5) * w * vis; sy += (tmpV.y * 0.5 + 0.5) * w * vis; sw += w * vis; wsum += w;
    }
    if (sw > 1e-4) lightUV.set(sx / sw, sy / sw);
    fx.rays = sw > 1e-4 ? p.rays * (sw / Math.max(wsum, 1e-4)) : 0;
    // singularity lensing
    fx.lens = 0;
    if (W.core && p.lens > 0.001 && p.core > 0.01) {
      tmpV.copy(LAYOUT.core).sub(camera.position);
      const dist = tmpV.length();
      if (tmpV.dot(fwd) > 0) {
        tmpV.copy(LAYOUT.core).project(camera);
        lensUV.set(tmpV.x * 0.5 + 0.5, tmpV.y * 0.5 + 0.5);
        fx.lensR = (W.core.radius / (dist * Math.tan((fov * Math.PI) / 360))) * 0.5;
        fx.lens = p.lens * Math.min(1, p.core * 1.5);
      }
    }
  }

  function renderFrame() {
    if (zeroSize) return;
    const W = world.W;
    W.floor.prepare(renderer, scene, camera, renderer.domElement.width, renderer.domElement.height, 1);
    post.render(scene, camera, fx);
  }

  // ---------------------------------------------------------------- texture slots
  function loadSlots() {
    let gen = null;
    try { gen = window.UB_GEN; } catch (e) { gen = null; }
    if (!Array.isArray(gen) || !gen.length) return;
    const base = typeof opts.assetBase === 'string' ? opts.assetBase : '../assets/gen/';
    const slots = Object.assign({}, DEFAULT_SLOTS, opts.textures || {});
    const map = { sky: ['tSky', 'uHasSky'], portal: ['tPortal', 'uHasPortal'], monolith: ['tSurf', 'uHasSurf'] };
    Object.keys(map).forEach((slot) => {
      const file = slots[slot];
      if (!file || gen.indexOf(file) < 0) return;
      try {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => safe(() => {
          // file:// images are cross-origin for WebGL in Chromium: probe before uploading
          try { const c = document.createElement('canvas'); c.width = c.height = 2; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 2, 2); x.getImageData(0, 0, 1, 1); } catch (e) { return; }
          const t = new Texture(img); t.colorSpace = SRGBColorSpace; t.needsUpdate = true;
          G[map[slot][0]].value = t; G[map[slot][1]].value = 1;
          if (RM) renderStatic();
        });
        img.onerror = () => {};
        img.src = base + file;
      } catch (e) { /* optional slot */ }
    });
  }

  // ---------------------------------------------------------------- teardown
  function teardown(loseContext) {
    try { if (io) io.disconnect(); if (ro) ro.disconnect(); document.removeEventListener('visibilitychange', onVis); } catch (e) { /* ignore */ }
    io = ro = null;
    try { canvas && canvas.removeEventListener && canvas.removeEventListener('webglcontextlost', onLost, false); } catch (e) { /* ignore */ }
    try { if (world) world.parts.forEach((pt) => pt.dispose && pt.dispose()); } catch (e) { /* ignore */ }
    try { if (post) post.dispose(); } catch (e) { /* ignore */ }
    try { if (renderer) { renderer.dispose(); if (loseContext) renderer.forceContextLoss(); } } catch (e) { /* ignore */ }
    world = post = null;
  }
  function dispose() {
    if (disposed) return;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    disposed = true;
    teardown(true);
    renderer = null;
  }

  return inst;
}
