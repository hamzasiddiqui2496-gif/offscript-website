// 100k+ GPU-driven particle / light-streak field. Stateless: every position is a pure function of
// (seed, time, camera). The field wraps around the camera (infinite), drifts, swirls into the
// singularity, and stretches into screen-space streaks along the relative velocity (warp).
import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, Mesh, ShaderMaterial, AdditiveBlending, Vector3, DoubleSide } from 'three';
import { UNI, FOG } from '../glsl.js';
import { rng } from '../util.js';

export function createParticles(ctx, maxCount) {
  const geo = new InstancedBufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const R = rng(1337);
  const seeds = new Float32Array(maxCount * 4);
  for (let i = 0; i < maxCount * 4; i++) seeds[i] = R();
  geo.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4));
  geo.instanceCount = maxCount;

  const uniforms = Object.assign({}, ctx.G, {
    uBox: { value: 260 }, uVel: { value: new Vector3() }, uStreak: { value: 0.05 }, uSize: { value: 1.6 },
    uRes: { value: 900 }, uBright: { value: 1 }, uVortexC: { value: new Vector3(0, 34, -2560) }, uVortex: { value: 0 },
    uDrift: { value: 1 }, uAspect: { value: 1.6 },
  });
  const mat = new ShaderMaterial({
    uniforms,
    vertexShader: UNI + FOG + /* glsl */`
      attribute vec4 aSeed;
      uniform float uBox; uniform vec3 uVel; uniform float uStreak; uniform float uSize; uniform float uRes; uniform float uAspect;
      uniform vec3 uVortexC; uniform float uVortex; uniform float uDrift;
      varying vec2 vQ; varying vec3 vCol; varying float vA;
      void main(){
        vec3 s = aSeed.xyz;
        // drift: slow rising cold dust
        vec3 drift = vec3(sin(uTime*0.05 + aSeed.w*6.28)*2., uTime*(0.6 + aSeed.w*1.2), cos(uTime*0.04 + s.x*6.28)*2.) * uDrift;
        vec3 p = s * uBox + drift;
        p = cameraPosition + mod(p - cameraPosition, uBox) - uBox*0.5;   // wrap around the camera
        // singularity vortex
        if (uVortex > 0.001) {
          vec3 rel = p - uVortexC; float rr = length(rel.xz) + 0.001;
          float ang = uVortex * (uTime*(0.25 + 6./rr) + 18./rr);
          float c = cos(ang), sn = sin(ang);
          rel.xz = mat2(c, -sn, sn, c) * rel.xz;
          rel.y *= mix(1., 0.18, uVortex * smoothstep(90., 10., rr));
          p = uVortexC + rel;
        }
        vec4 pv = viewMatrix * vec4(p, 1.);
        vec3 vv = (viewMatrix * vec4(-uVel, 0.)).xyz;           // relative velocity in view space
        vec4 c0 = projectionMatrix * pv;
        vec4 c1 = projectionMatrix * vec4(pv.xyz - vv * uStreak, 1.);
        float dist = -pv.z;
        if (c0.w < 0.3 || c1.w < 0.3) { gl_Position = vec4(2., 2., 2., 1.); return; }
        vec2 s0 = c0.xy / c0.w, s1 = c1.xy / c1.w;
        vec2 d = (s1 - s0) * vec2(uAspect, 1.);
        float dd = dot(d, d);
        float len = 0.; vec2 dir = vec2(0., 1.);
        if (dd > 1e-10) { len = sqrt(dd); dir = d / len; len = min(len, 0.12); }   // explicit branch: D3D may evaluate both arms of ?:/mix
        vec2 nrm = vec2(-dir.y, dir.x);
        float sizePx = uSize * (0.6 + aSeed.w*1.4) * (1. + 0.6*step(0.985, aSeed.y));
        float w = sizePx / uRes;                                  // half width in NDC-y units
        float along = -w + (len + 2.*w) * position.y;
        vec2 off = nrm * position.x * w + dir * along;
        off.x /= uAspect;
        gl_Position = vec4((s0 + off) * c0.w, c0.z, c0.w);
        vQ = vec2(position.x, (along) / max(len + 2.*w, 1e-5));
        // palette mix: chrome dust, aqua 9%, ultraviolet 4%, aurum 0.6%
        float k = aSeed.y;
        vec3 col = cChrome * 0.32;
        if (k > 0.91) col = cAqua * 1.1; if (k > 0.955) col = cUV * 1.2; if (k > 0.994) col = cAurum * 1.4;
        float near = smoothstep(0.6, 6., dist), far = 1. - smoothstep(uBox*0.3, uBox*0.5, dist);
        float energy = w / (len + w);                             // streaks keep total energy
        float tw = 0.65 + 0.35*sin(uTime*(1.5 + aSeed.x*3.) + aSeed.z*50.);
        vA = near * far * (0.35 + 0.65*energy) * tw * (1. - fogAmt(dist)*0.7);
        vCol = col;
      }`,
    fragmentShader: UNI + /* glsl */`
      uniform float uBright; varying vec2 vQ; varying vec3 vCol; varying float vA;
      void main(){
        float across = exp(-vQ.x*vQ.x*3.5);
        float tail = smoothstep(-0.02, 0.12, vQ.y) * (1. - 0.75*vQ.y) * smoothstep(1.02, 0.8, vQ.y);
        float a = across * tail * vA * uBright;
        gl_FragColor = vec4(vCol * a, 1.);
      }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false, depthTest: true, side: DoubleSide,   // streak quads can flip winding
  });
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 30;
  mesh.layers.set(1);   // excluded from the floor reflection
  return {
    object: mesh, always: true, uniforms,
    setCount(n) { geo.instanceCount = Math.max(0, Math.min(maxCount, n | 0)); },
    max: maxCount,
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
