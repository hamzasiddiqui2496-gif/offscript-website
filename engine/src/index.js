// UBERMENSCH v2 engine entry. Bundled to dist/ub-engine.js as a classic IIFE -> window.UberEngine.
import { REVISION } from 'three';
import { createInstance } from './engine.js';
import { SCENES, CHAPTERS } from './journey.js';
import { TOKENS } from './palette.js';

let _supported = null;
function supported() {
  if (_supported !== null) return _supported;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    _supported = !!gl;
    if (gl) { const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); }
  } catch (e) { _supported = false; }
  return _supported;
}

function create(canvas, opts) {
  try { return createInstance(canvas, opts); } catch (e) {
    // last-resort guard: still honour the never-throw contract
    const h = {};
    const stub = {
      capabilities: { renderer: 'none', quality: 'low' },
      on(n, fn) { if (n === 'error' && typeof fn === 'function') setTimeout(() => fn({ message: String(e && e.message || e), error: e }), 0); return stub; },
      off() { return stub; }, setProgress() {}, setPointer() {}, setChapter() {}, resize() {}, start() {}, pause() {}, dispose() {},
      getState() { return { running: false }; },
    };
    return stub;
  }
}

const UberEngine = {
  version: '2.0.0',
  three: REVISION,
  scenes: SCENES.slice(),
  chapters: CHAPTERS.slice(),
  tokens: Object.assign({}, TOKENS),
  supported,
  create,
};

if (typeof window !== 'undefined') window.UberEngine = UberEngine;
export default UberEngine;
