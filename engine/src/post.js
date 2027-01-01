// Custom HDR post stack: scene (MSAA HalfFloat) -> bright pass -> dual-kawase bloom chain,
// radial-blur god-rays, anamorphic flare -> composite (lensing, chromatic aberration, ACES,
// flash, vignette, grain, scanlines, dither). No EffectComposer dependency; one fullscreen tri.
import {
  BufferGeometry, Float32BufferAttribute, Mesh, OrthographicCamera, Scene, ShaderMaterial,
  WebGLRenderTarget, HalfFloatType, LinearFilter, ClampToEdgeWrapping, Vector2, Vector3, Color, NoBlending,
} from 'three';
import { FS_VERT } from './glsl.js';

const BRIGHT = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThr; uniform float uKnee; varying vec2 vUv;
vec3 pre(vec2 uv){ vec3 c = texture2D(tSrc, uv).rgb; return min(c, vec3(64.)); }
void main(){
  vec2 h = uTexel*0.5;
  vec3 c = (pre(vUv+vec2(-h.x,-h.y))+pre(vUv+vec2(h.x,-h.y))+pre(vUv+vec2(-h.x,h.y))+pre(vUv+vec2(h.x,h.y)))*0.25;
  float l = max(c.r, max(c.g, c.b));
  float soft = clamp(l - uThr + uKnee, 0., 2.*uKnee); soft = soft*soft/(4.*uKnee + 1e-4);
  float w = max(soft, l - uThr) / max(l, 1e-4);
  gl_FragColor = vec4(c*max(w,0.), 1.);
}`;

const DOWN = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
void main(){
  vec2 h = uTexel*0.5;
  vec3 s = texture2D(tSrc, vUv).rgb*4.;
  s += texture2D(tSrc, vUv-h).rgb + texture2D(tSrc, vUv+h).rgb;
  s += texture2D(tSrc, vUv+vec2(h.x,-h.y)).rgb + texture2D(tSrc, vUv-vec2(h.x,-h.y)).rgb;
  gl_FragColor = vec4(s/8., 1.);
}`;

const UP = /* glsl */`
uniform sampler2D tSrc; uniform sampler2D tAdd; uniform vec2 uTexel; uniform float uScatter; varying vec2 vUv;
void main(){
  vec2 h = uTexel*0.5;
  vec3 s = texture2D(tSrc, vUv+vec2(-h.x*2.,0.)).rgb + texture2D(tSrc, vUv+vec2(h.x*2.,0.)).rgb
         + texture2D(tSrc, vUv+vec2(0.,h.y*2.)).rgb + texture2D(tSrc, vUv+vec2(0.,-h.y*2.)).rgb;
  s += (texture2D(tSrc, vUv+vec2(-h.x,h.y)).rgb + texture2D(tSrc, vUv+vec2(h.x,h.y)).rgb
      + texture2D(tSrc, vUv+vec2(h.x,-h.y)).rgb + texture2D(tSrc, vUv+vec2(-h.x,-h.y)).rgb)*2.;
  gl_FragColor = vec4(texture2D(tAdd, vUv).rgb + s/12.*uScatter, 1.);
}`;

const RAYS = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uLight; uniform float uDensity; uniform float uDecay; uniform int uSamples; uniform float uTime; uniform float uAspect;
varying vec2 vUv;
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
void main(){
  vec2 dir = (vUv - uLight) * uDensity / float(uSamples);
  vec2 uv = vUv - dir * h12(gl_FragCoord.xy + fract(uTime)*91.);
  float illum = 1.; vec3 acc = vec3(0.); float wsum = 0.;
  for (int i = 0; i < 96; i++) {
    if (i >= uSamples) break;
    uv -= dir;
    vec3 s = texture2D(tSrc, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
    acc += s * illum; wsum += illum; illum *= uDecay;
  }
  vec2 d = (vUv - uLight); d.x *= uAspect;
  float fall = 1. / (1. + dot(d,d)*2.5);
  gl_FragColor = vec4(acc / max(wsum, 1e-3) * fall * 1.1, 1.);
}`;

const FLARE = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
void main(){
  vec3 acc = vec3(0.); float ws = 0.;
  for (int i = -24; i <= 24; i++) {
    float fi = float(i); float w = exp(-abs(fi)*0.11);
    vec3 s = texture2D(tSrc, vUv + vec2(fi*uTexel.x*2.6, 0.)).rgb;
    acc += max(s - 1.2, 0.) * w; ws += w;
  }
  gl_FragColor = vec4(acc/ws, 1.);
}`;

const COMPOSITE = /* glsl */`
uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tRays; uniform sampler2D tFlare;
uniform vec2 uRes; uniform float uTime; uniform float uAspect;
uniform float uExposure; uniform float uBloom; uniform float uRaysAmt; uniform float uFlareAmt; uniform vec3 uRayCol; uniform vec3 uFlareCol;
uniform float uCA; uniform float uGrain; uniform float uVig; uniform float uScan; uniform float uFlash; uniform vec3 uFlashCol;
uniform vec2 uLensPos; uniform float uLens; uniform float uLensR; uniform float uSat;
varying vec2 vUv;
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec3 aces(vec3 x){ const float a=2.51, b=.03, c=2.43, d=.59, e=.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e), 0., 1.); }
vec3 hdr(vec2 uv){
  vec3 b = texture2D(tBloom, uv).rgb; b = mix(vec3(dot(b, vec3(0.2126, 0.7152, 0.0722))), b, 0.5);   // halos run white-hot, not aqua fog
  return texture2D(tScene, uv).rgb + b*uBloom*0.2 + texture2D(tRays, uv).rgb*uRayCol*uRaysAmt + texture2D(tFlare, uv).rgb*uFlareCol*uFlareAmt;
}
vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1./2.4)) - 0.055, step(0.0031308, c)); }
void main(){
  vec2 uv = vUv;
  // gravitational lensing around the singularity (screen space)
  if (uLens > 0.0001) {
    vec2 d = uv - uLensPos; d.x *= uAspect; float r = sqrt(max(dot(d, d), 1e-12));
    float k = uLens * uLensR * uLensR / max(r, uLensR*0.7);
    vec2 off = (d / max(r, 1e-4)) * k; off.x /= uAspect;
    uv -= off * smoothstep(uLensR*0.75, uLensR*1.05, r);
  }
  vec2 cc = uv - 0.5; float r2 = dot(cc*vec2(uAspect,1.), cc*vec2(uAspect,1.));
  vec2 ca = cc * uCA * (0.25 + r2);
  vec3 col;
  col.r = hdr(uv + ca).r; col.g = hdr(uv).g; col.b = hdr(uv - ca).b;
  col += uFlashCol * uFlash;
  col *= uExposure;
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSat);
  col = aces(col);
  // vignette
  vec2 v = (vUv - 0.5) * vec2(uAspect, 1.);
  col *= mix(1., smoothstep(1.25, 0.25, length(v)), uVig);
  col = toSRGB(col);
  // scanlines (device px) + grain + dither
  float sl = 0.5 + 0.5*sin(gl_FragCoord.y * 3.14159 / 1.5);
  col *= 1. - uScan * sl;
  float g = h12(gl_FragCoord.xy + fract(uTime*7.13)*317.) - 0.5;
  col += g * uGrain;
  col += (h12(gl_FragCoord.xy*1.37) - 0.5) / 255.;
  gl_FragColor = vec4(col, 1.);
}`;

function rt(w, h, samples) {
  const t = new WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
    type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter,
    wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, depthBuffer: true,
    samples: samples || 0,
  });
  t.texture.generateMipmaps = false;
  return t;
}
function smallRT(w, h) {
  const t = new WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
    type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter,
    wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, depthBuffer: false,
  });
  t.texture.generateMipmaps = false;
  return t;
}

function mat(frag, uniforms) {
  return new ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
}

export class Post {
  constructor(renderer, P) {
    this.r = renderer;
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new Mesh(g); this.quad.frustumCulled = false;
    this.scene = new Scene(); this.scene.add(this.quad);
    this.cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.levels = 5;
    this.m = {
      bright: mat(BRIGHT, { tSrc: { value: null }, uTexel: { value: new Vector2() }, uThr: { value: 1.0 }, uKnee: { value: 0.5 } }),
      down: mat(DOWN, { tSrc: { value: null }, uTexel: { value: new Vector2() } }),
      up: mat(UP, { tSrc: { value: null }, tAdd: { value: null }, uTexel: { value: new Vector2() }, uScatter: { value: 0.85 } }),
      rays: mat(RAYS, { tSrc: { value: null }, uLight: { value: new Vector2(0.5, 0.5) }, uDensity: { value: 0.9 }, uDecay: { value: 0.965 }, uSamples: { value: 48 }, uTime: { value: 0 }, uAspect: { value: 1 } }),
      flare: mat(FLARE, { tSrc: { value: null }, uTexel: { value: new Vector2() } }),
      comp: mat(COMPOSITE, {
        tScene: { value: null }, tBloom: { value: null }, tRays: { value: null }, tFlare: { value: null },
        uRes: { value: new Vector2() }, uTime: { value: 0 }, uAspect: { value: 1 },
        uExposure: { value: 1 }, uBloom: { value: 0.9 }, uRaysAmt: { value: 0.6 }, uFlareAmt: { value: 0.3 },
        uRayCol: { value: P.aqua.clone().lerp(P.white, 0.85) }, uFlareCol: { value: P.white.clone().lerp(P.ultraviolet, 0.45) },
        uCA: { value: 0.004 }, uGrain: { value: 0.035 }, uVig: { value: 0.8 }, uScan: { value: 0.035 }, uFlash: { value: 0 }, uFlashCol: { value: P.white.clone().lerp(P.aqua, 0.12) },
        uLensPos: { value: new Vector2(0.5, 0.5) }, uLens: { value: 0 }, uLensR: { value: 0.1 }, uSat: { value: 1 },
      }),
    };
    this.samples = 0; this.bloomScale = 0.5; this.w = 1; this.h = 1;
    this.targets = null;
  }

  configure({ samples, bloomScale, raySamples }) {
    const changed = samples !== this.samples || bloomScale !== this.bloomScale;
    this.samples = samples; this.bloomScale = bloomScale;
    this.m.rays.uniforms.uSamples.value = raySamples;
    if (changed && this.targets) this.setSize(this.w, this.h, true);
  }

  setSize(w, h, force) {
    if (!force && w === this.w && h === this.h && this.targets) return;
    this.w = w; this.h = h;
    this.disposeTargets();
    const T = {};
    T.scene = rt(w, h, this.samples);
    const bw = Math.max(2, Math.round(w * this.bloomScale)), bh = Math.max(2, Math.round(h * this.bloomScale));
    T.D = [smallRT(bw, bh)];
    for (let i = 1; i <= this.levels; i++) T.D.push(smallRT(Math.max(1, bw >> i), Math.max(1, bh >> i)));
    T.U = [];
    for (let i = 0; i < this.levels; i++) T.U.push(smallRT(T.D[i].width, T.D[i].height));
    T.rays = smallRT(Math.max(1, bw >> 1), Math.max(1, bh >> 1));
    T.flare = smallRT(T.D[2].width, T.D[2].height);
    this.targets = T;
    const c = this.m.comp.uniforms;
    c.uRes.value.set(w, h); c.uAspect.value = w / h; this.m.rays.uniforms.uAspect.value = w / h;
  }

  pass(material, target) {
    this.quad.material = material;
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }

  render(scene, camera, fx) {
    const r = this.r, T = this.targets, m = this.m;
    r.setRenderTarget(T.scene);
    r.clear(true, true, false);
    r.render(scene, camera);

    // bright pass
    m.bright.uniforms.tSrc.value = T.scene.texture;
    m.bright.uniforms.uTexel.value.set(1 / T.scene.width, 1 / T.scene.height);
    m.bright.uniforms.uThr.value = fx.threshold; m.bright.uniforms.uKnee.value = fx.knee;
    this.pass(m.bright, T.D[0]);
    // down chain
    for (let i = 1; i <= this.levels; i++) {
      const src = T.D[i - 1];
      m.down.uniforms.tSrc.value = src.texture; m.down.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      this.pass(m.down, T.D[i]);
    }
    // up chain
    for (let i = this.levels - 1; i >= 0; i--) {
      const src = i === this.levels - 1 ? T.D[this.levels] : T.U[i + 1];
      m.up.uniforms.tSrc.value = src.texture; m.up.uniforms.tAdd.value = T.D[i].texture;
      m.up.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      this.pass(m.up, T.U[i]);
    }
    // god-rays
    const ru = m.rays.uniforms;
    if (fx.rays > 0.001) {
      ru.tSrc.value = T.D[1].texture; ru.uLight.value.copy(fx.lightUV); ru.uDensity.value = fx.rayDensity; ru.uDecay.value = fx.rayDecay; ru.uTime.value = fx.time;
      this.pass(m.rays, T.rays);
    }
    // anamorphic flare
    if (fx.flare > 0.001) {
      m.flare.uniforms.tSrc.value = T.D[2].texture; m.flare.uniforms.uTexel.value.set(1 / T.D[2].width, 1 / T.D[2].height);
      this.pass(m.flare, T.flare);
    }
    const c = m.comp.uniforms;
    c.tScene.value = T.scene.texture; c.tBloom.value = T.U[0].texture; c.tRays.value = T.rays.texture; c.tFlare.value = T.flare.texture;
    c.uTime.value = fx.time; c.uExposure.value = fx.exposure; c.uBloom.value = fx.bloom; c.uRaysAmt.value = fx.rays; c.uFlareAmt.value = fx.flare;
    c.uCA.value = fx.ca; c.uGrain.value = fx.grain; c.uVig.value = fx.vignette; c.uScan.value = fx.scan; c.uFlash.value = fx.flash; c.uSat.value = fx.sat;
    c.uLens.value = fx.lens; c.uLensR.value = fx.lensR; c.uLensPos.value.copy(fx.lensUV);
    this.pass(m.comp, null);
  }

  disposeTargets() {
    const T = this.targets; if (!T) return;
    T.scene.dispose(); T.rays.dispose(); T.flare.dispose();
    T.D.forEach((t) => t.dispose()); T.U.forEach((t) => t.dispose());
    this.targets = null;
  }
  dispose() {
    this.disposeTargets();
    for (const k in this.m) this.m[k].dispose();
    this.quad.geometry.dispose();
  }
}

export { Vector2, Vector3, Color };
