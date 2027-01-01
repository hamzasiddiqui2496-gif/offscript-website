// Rails of light: instanced ribbons from A to B. Flat (lying on the floor) or camera-facing,
// constant world width with a 1px minimum (energy-conserving), streaming light packets.
import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, Mesh, ShaderMaterial, AdditiveBlending, DoubleSide } from 'three';
import { UNI, FOG } from '../glsl.js';

const SEG = 48;

export function createRibbons(ctx, list, { range, packets = 1 } = {}) {
  const n = list.length;
  const geo = new InstancedBufferGeometry();
  const pos = new Float32Array((SEG + 1) * 2 * 3);
  const idx = [];
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG;
    pos.set([t, -1, 0, t, 1, 0], i * 6);
    if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const A = new Float32Array(n * 3), B = new Float32Array(n * 3), C = new Float32Array(n * 3), Pm = new Float32Array(n * 4), F = new Float32Array(n * 2);
  list.forEach((l, i) => {
    A.set([l.a.x, l.a.y, l.a.z], i * 3); B.set([l.b.x, l.b.y, l.b.z], i * 3);
    const k = l.k || 1; C.set([l.col.r * k, l.col.g * k, l.col.b * k], i * 3);
    Pm.set([l.width || 0.1, l.speed == null ? 30 : l.speed, l.spacing || 60, l.seed == null ? i * 0.618 : l.seed], i * 4);
    F.set([l.flat ? 1 : 0, l.tail || 12], i * 2);
  });
  geo.setAttribute('aA', new InstancedBufferAttribute(A, 3));
  geo.setAttribute('aB', new InstancedBufferAttribute(B, 3));
  geo.setAttribute('aCol', new InstancedBufferAttribute(C, 3));
  geo.setAttribute('aP', new InstancedBufferAttribute(Pm, 4));
  geo.setAttribute('aF', new InstancedBufferAttribute(F, 2));
  geo.instanceCount = n;
  const uniforms = Object.assign({}, ctx.G, { uPackets: { value: packets }, uAmt: { value: 1 }, uBase: { value: 0.35 }, uRevealZ: { value: -1e9 } });
  const mat = new ShaderMaterial({
    uniforms,
    vertexShader: UNI + /* glsl */`
      attribute vec3 aA; attribute vec3 aB; attribute vec3 aCol; attribute vec4 aP; attribute vec2 aF;
      varying vec3 vCol; varying vec4 vP; varying float vAlong; varying float vAcross; varying float vCov; varying float vDist; varying float vTail; varying float vZ;
      void main(){
        vec3 P = mix(aA, aB, position.x);
        vZ = (modelMatrix * vec4(P, 1.)).z;
        vec3 dir = normalize(aB - aA);
        vec3 toC = cameraPosition - P; float dist = length(toC);
        vec3 side = aF.x > 0.5 ? normalize(cross(dir, vec3(0., 1., 0.))) : normalize(cross(dir, toC / dist));
        float px = dist * uPxScale;
        float hw = max(aP.x * 0.5, px * 0.8);
        P += side * hw * position.y * 2.2;       // extra room for the glow skirt
        vCov = (aP.x * 0.5) / hw;
        vAlong = position.x * length(aB - aA);
        vAcross = position.y * 2.2;
        vCol = aCol; vP = aP; vDist = dist; vTail = aF.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.);
      }`,
    fragmentShader: UNI + FOG + /* glsl */`
      uniform float uPackets; uniform float uAmt; uniform float uBase; uniform float uRevealZ;
      varying vec3 vCol; varying vec4 vP; varying float vAlong; varying float vAcross; varying float vCov; varying float vDist; varying float vTail; varying float vZ;
      void main(){
        float x = abs(vAcross);
        float core = (1. - smoothstep(0.75, 1.05, x)) * vCov;
        float glow = exp(-x * 1.6) * 0.22 * vCov;
        float spacing = vP.z; float speed = vP.y;
        float ph = fract((vAlong - uTime * speed) / spacing + vP.w);
        float head = smoothstep(0.985, 1.0, ph) * (1. - smoothstep(0.999, 1.0, ph));
        float tail = exp(-(1. - ph) * spacing / vTail) * step(0.0, ph);
        float pk = (tail * 1.6 + head * 6.) * uPackets;
        vec3 col = vCol * (core * (uBase + pk * 3.) + glow * (uBase + pk));
        col *= uAmt * (1. - fogAmt(vDist)) * smoothstep(0.5, 4., vDist) * smoothstep(uRevealZ - 40., uRevealZ + 10., vZ);
        gl_FragColor = vec4(col, 1.);
      }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  });
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 24;
  return { object: mesh, range, uniforms, dispose() { geo.dispose(); mat.dispose(); } };
}
