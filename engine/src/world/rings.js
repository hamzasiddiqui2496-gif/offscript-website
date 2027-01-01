// Instanced analytic light rings (circle / octagon / instrument ticks). Pixel-exact AA lines with a
// minimum 1px width (energy-conserving), soft halo, rotating segment gaps and travelling pulses.
import { InstancedMesh, PlaneGeometry, ShaderMaterial, AdditiveBlending, InstancedBufferAttribute, Matrix4, Quaternion, Vector3, DoubleSide } from 'three';
import { UNI, FOG } from '../glsl.js';

export function createRings(ctx, list, { pulse = 1, range } = {}) {
  const n = list.length;
  const geo = new PlaneGeometry(2, 2);
  const aRing = new Float32Array(n * 4), aCol = new Float32Array(n * 3);
  list.forEach((it, i) => {
    aRing.set([it.R, it.th, it.type || 0, it.seed == null ? i / n : it.seed], i * 4);
    aCol.set([it.col.r * (it.k || 1), it.col.g * (it.k || 1), it.col.b * (it.k || 1)], i * 3);
  });
  geo.setAttribute('aRing', new InstancedBufferAttribute(aRing, 4));
  geo.setAttribute('aCol', new InstancedBufferAttribute(aCol, 3));
  const uniforms = Object.assign({}, ctx.G, { uPulse: { value: pulse }, uAmt: { value: 1 }, uSpin: { value: 1 }, uRevealZ: { value: -1e9 } });
  const mat = new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      attribute vec4 aRing; attribute vec3 aCol;
      varying vec2 vP; varying vec4 vRing; varying vec3 vCol; varying vec3 vW;
      void main(){
        float ext = aRing.x * 1.18 + 3.;
        vec3 lp = vec3(position.xy * ext, 0.);
        vP = lp.xy; vRing = aRing; vCol = aCol;
        vec4 w = modelMatrix * instanceMatrix * vec4(lp, 1.);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: UNI + FOG + /* glsl */`
      uniform float uPulse; uniform float uAmt; uniform float uSpin; uniform float uRevealZ;
      varying vec2 vP; varying vec4 vRing; varying vec3 vCol; varying vec3 vW;
      float lineAA(float d, float th){ float fw = max(fwidth(d), 1e-4); float wpx = max(th/fw, 1.); return (1. - smoothstep(wpx*0.5 - 0.6, wpx*0.5 + 0.6, d/fw)) * min(th/fw, 1.); }
      void main(){
        float R = vRing.x, th = vRing.y, type = vRing.z, seed = vRing.w;
        float r = length(vP);
        float ang = atan(vP.y, vP.x) / 6.2831853 + 0.5;
        float d;
        if (type > 0.5 && type < 1.5) {
          vec2 p = abs(vP); vec3 k = vec3(-0.9238795325, 0.3826834323, 0.4142135623);
          p -= 2.0*min(dot(vec2(k.x, k.y), p), 0.0)*vec2(k.x, k.y);
          p -= 2.0*min(dot(vec2(-k.x, k.y), p), 0.0)*vec2(-k.x, k.y);
          p -= vec2(clamp(p.x, -k.z*R, k.z*R), R);
          d = abs(length(p));
        } else d = abs(r - R);
        float line = lineAA(d, th);
        float halo = exp(-d * 0.9) * 0.05 + exp(-d * 0.15) * 0.004;
        // rotating segment gaps
        float g = fract(ang * (type > 1.5 ? 2. : 3.) + seed * 3.7 + uTime * 0.03 * (seed - 0.5) * uSpin);
        float gap = smoothstep(0.0, 0.004, g) * smoothstep(0.93, 0.926, g);
        gap = mix(1., gap, step(0.35, fract(seed*7.1)));
        // instrument ticks just inside the ring
        float tk = 0.;
        if (type > 1.5) {
          float tr = abs(r - (R - 1.1));
          float tw = fract(ang * 180.);
          tk = lineAA(tr, 0.7) * step(tw, 0.18) * 0.55;
          float maj = fract(ang * 18.);
          tk += lineAA(abs(r - (R - 1.6)), 1.6) * step(maj, 0.03) * 0.6;
        }
        float pz = fract(vW.z * 0.0042 + uTime * 0.32 + vW.x*0.001);
        float pulse = exp(-pow(pz - 0.5, 2.) * 160.) * uPulse;
        float dist = length(cameraPosition - vW);
        float near = smoothstep(1.5, 10., dist);
        vec3 col = vCol * ((line * gap + tk) * (1.1 + pulse * 6.) + halo * (1. + pulse * 4.));
        float reveal = smoothstep(uRevealZ - 40., uRevealZ + 10., vW.z);   // rings ignite just ahead of the camera
        col *= near * uAmt * (1. - fogAmt(dist)) * reveal * (1. + 3.*exp(-pow((vW.z - uRevealZ - 14.)/8., 2.)));
        gl_FragColor = vec4(col, 1.);
      }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  });
  const mesh = new InstancedMesh(geo, mat, n);
  const m4 = new Matrix4(), one = new Vector3(1, 1, 1);
  list.forEach((it, i) => { m4.compose(it.pos, it.quat || new Quaternion(), one); mesh.setMatrixAt(i, m4); });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = 25;
  return {
    object: mesh, range, uniforms,
    setPose(i, pos, quat) { m4.compose(pos, quat, one); mesh.setMatrixAt(i, m4); mesh.instanceMatrix.needsUpdate = true; },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
