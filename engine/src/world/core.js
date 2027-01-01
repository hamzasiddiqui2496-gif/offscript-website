// Singularity core: event-horizon sphere with dispersive photon rim, Keplerian accretion disk with
// doppler beaming, gyroscopic orbit rings, polar jets. Overload (uImpact) drives everything hot.
import { Group, Mesh, SphereGeometry, RingGeometry, ShaderMaterial, AdditiveBlending, DoubleSide, Vector3, Quaternion, Euler } from 'three';
import { UNI, NOISE, FOG } from '../glsl.js';
import { createRings } from './rings.js';
import { createRibbons } from './ribbons.js';
import { createGlow } from './glow.js';

export function createCore(ctx, { position, radius = 9, range }) {
  const { P } = ctx;
  const group = new Group();
  group.position.copy(position);
  const uniforms = Object.assign({}, ctx.G, { uAmt: { value: 1 } });

  const sphereMat = new ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: UNI + /* glsl */`
      uniform float uAmt; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 V = normalize(cameraPosition - vW); float f = 1. - max(dot(normalize(vN), V), 0.);
        vec3 rim = vec3(pow(f, 7.), pow(f, 9.), pow(f, 12.));
        vec3 col = rim * mix(cAqua, cWhite, 0.6) * (3. + 10.*uImpact) * uAmt;
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const sphere = new Mesh(new SphereGeometry(radius, 64, 32), sphereMat);
  group.add(sphere);

  const diskMat = new ShaderMaterial({
    uniforms: Object.assign({}, uniforms, { uIn: { value: radius * 1.18 }, uOut: { value: radius * 5.2 } }),
    vertexShader: `varying vec3 vL; varying vec3 vW; varying vec3 vT; void main(){ vL = position; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vT = normalize(mat3(modelMatrix) * normalize(vec3(-position.y, position.x, 0.))); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: '#define FBM_OCT 4\n' + UNI + NOISE + FOG + /* glsl */`
      uniform float uAmt; uniform float uIn; uniform float uOut; varying vec3 vL; varying vec3 vW; varying vec3 vT;
      void main(){
        float r = length(vL.xy); float t = (r - uIn) / (uOut - uIn);
        float a = atan(vL.y, vL.x);
        float om = uTime * (0.9 + 2.5*uImpact) * pow(uIn / r, 1.5);
        vec2 pc = vec2(log(r) * 6., (a + om) * 3.);
        float n = fbm(vec2(pc.x, sin(pc.y)*2.) + vec2(0., uTime*0.05)) ;
        float n2 = fbm(vec2(pc.x*2.3, cos(pc.y)*3.) - uTime*0.1);
        float bands = 0.55 + 0.45*sin(r*2.6 - uTime*1.2 + n*6.);
        float dens = pow(n*n2*2.2, 1.4) * bands;
        float prof = smoothstep(0., 0.06, t) * (1. - smoothstep(0.35, 1., t));
        vec3 V = normalize(cameraPosition - vW);
        float dop = 1. + 0.7 * dot(normalize(vT), V);
        vec3 col = mix(cWhite*4., cAqua*2.2, smoothstep(0., 0.25, t));
        col = mix(col, cUV*1.6, smoothstep(0.25, 0.75, t));
        col = mix(col, mix(cWhite*3.2, cUV*2.0, smoothstep(0.15, 0.7, t)), clamp(uImpact, 0., 1.)*0.75);
        col *= dens * prof * dop * (1. + 1.6*uImpact) * uAmt;
        col *= 1. - fogAmt(length(cameraPosition - vW));
        gl_FragColor = vec4(col, 1.);
      }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  });
  const disk = new Mesh(new RingGeometry(radius * 1.18, radius * 5.2, 192, 8), diskMat);
  disk.rotation.set(-Math.PI / 2 + 0.32, 0, 0.18);
  disk.renderOrder = 26;
  group.add(disk);

  // gyroscopic orbit rings
  const ringDefs = [];
  const tilts = [[0.2, 0.0], [1.1, 0.5], [-0.7, 1.2], [1.5, -0.4], [0.5, 2.0], [-1.3, 0.9]];
  tilts.forEach((tl, i) => {
    ringDefs.push({ pos: new Vector3(0, 0, 0), quat: new Quaternion(), R: radius * (1.9 + i * 0.42), th: 0.12 + (i % 2) * 0.06, type: i % 3 === 0 ? 2 : 0, seed: i / 6, col: i === 4 || i === 2 ? P.ultraviolet : (i % 2 ? P.chrome : P.aqua), k: i % 2 ? 0.7 : 1.0 });
  });
  const rings = createRings(ctx, ringDefs, { pulse: 0.6 });
  group.add(rings.object);

  const jets = createRibbons(ctx, [
    { a: new Vector3(0, radius * 0.9, 0), b: new Vector3(0, radius * 14, 0), col: P.aqua.clone().lerp(P.white, 0.5), width: 0.9, speed: 60, spacing: 22, tail: 9, k: 1.6 },
    { a: new Vector3(0, -radius * 0.9, 0), b: new Vector3(0, -radius * 3.6, 0), col: P.aqua.clone().lerp(P.white, 0.5), width: 0.9, speed: 60, spacing: 22, tail: 9, k: 1.2 },
  ]);
  group.add(jets.object);

  const halo = createGlow(ctx, { color: P.white.clone().lerp(P.ultraviolet, 0.45), size: radius * 9, intensity: 0.35, falloff: 3.6, core: 0, streak: 0.6, fog: false });
  group.add(halo);

  const e = new Euler(), qq = new Quaternion(), zero = new Vector3();
  return {
    object: group, range, radius,
    lightPos: position.clone(),
    set(s, time) {
      const ov = ctx.G.uImpact.value;
      for (let i = 0; i < tilts.length; i++) {
        const sp = (0.08 + i * 0.035) * (1 + ov * 4) * (i % 2 ? -1 : 1);
        e.set(tilts[i][0] + time * sp * 0.3, tilts[i][1] + time * sp, 0); qq.setFromEuler(e);
        rings.setPose(i, zero, qq);
      }
      halo.userData.u.uInt.value = 0.3 + ov * 1.6;
      group.visible = (s.core == null ? 1 : s.core) > 0.001;
    },
    dispose() { group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); },
  };
}
