export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const smoother = (t) => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
export const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));
export const expoOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t, 0, 1)));

// deterministic PRNG (mulberry32) so every load builds the identical world
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// tiny event emitter; 'ready' and 'error' are sticky (late listeners still fire)
export class Emitter {
  constructor() { this._h = {}; this._sticky = {}; }
  on(name, fn) {
    if (typeof fn !== 'function') return this;
    (this._h[name] || (this._h[name] = [])).push(fn);
    if (name in this._sticky) { const v = this._sticky[name]; setTimeout(() => { try { fn(v); } catch (e) { /* listener error is not ours */ } }, 0); }
    return this;
  }
  off(name, fn) { const a = this._h[name]; if (a) { const i = a.indexOf(fn); if (i > -1) a.splice(i, 1); } return this; }
  emit(name, data, sticky) {
    if (sticky) this._sticky[name] = data;
    const a = this._h[name]; if (!a) return;
    a.slice().forEach((fn) => { try { fn(data); } catch (e) { /* ignore listener errors */ } });
  }
}

// interpolate a keyframe table [{p, ...numbers}] at p with smoothstep easing between keys
export function sampleKeys(keys, p) {
  if (p <= keys[0].p) return Object.assign({}, keys[0]);
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i];
    if (p <= b.p) {
      const a = keys[i - 1];
      const t = smooth((p - a.p) / Math.max(1e-6, b.p - a.p));
      const o = {};
      for (const k in b) o[k] = (typeof b[k] === 'number' && typeof a[k] === 'number') ? lerp(a[k], b[k], t) : b[k];
      return o;
    }
  }
  return Object.assign({}, keys[keys.length - 1]);
}
