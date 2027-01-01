// God-ray cloud-sea: stacked domain-warped fbm layers, forward-scattered portal light on their
// sun side, soft near-camera fade so the camera can rise straight through them.
import { Group, Mesh, PlaneGeometry, ShaderMaterial, DoubleSide } from 'three';
import { UNI, NOISE, FOG } from '../glsl.js';

export function createClouds(ctx, { y0 = 34, y1 = 60, layers = 8, center = [0, -480], size = [2200, 1100], range }) {
  const group = new Group();
  const mats = [];
  const geo = new PlaneGeometry(size[0], size[1]);
  for (let i = 0; i < layers; i++) {
    const t = layers === 1 ? 0 : i / (layers - 1);
    const uniforms = Object.assign({}, ctx.G, {
      uLayer: { value: t }, uOpacity: { value: 0.6 }, uCenter: { value: center }, uSize: { value: size }, uAmt: { value: 1 },
    });
    const m = new ShaderMaterial({
      uniforms,
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: '#define FBM_OCT ' + (ctx.Q.cloudOct || 5) + '\n' + UNI + NOISE + FOG + /* glsl */`
        uniform float uLayer; uniform float uOpacity; uniform vec2 uCenter; uniform vec2 uSize; uniform float uAmt;
        varying vec3 vW;
        void main(){
          vec2 q = vW.xz * 0.0028 + vec2(uTime*0.005, uLayer*5.3);
          vec2 wq = q + (fbm(q*1.7 + 3.1) - 0.5) * vec2(0.9, -0.7);
          float n = fbm(wq);
          vec2 sd = normalize(uSunDir.xz + vec2(1e-4));
          float n2 = fbm(wq + sd * 0.07);
          float th = 0.46 + abs(uLayer - 0.5)*0.12;
          float d = smoothstep(th, th + 0.15, n);
          float edgeLit = clamp((n - n2) * 9., 0., 1.);
          // region fade (soft bank edges)
          vec2 rr = abs(vW.xz - uCenter) / (uSize*0.5);
          float region = (1. - smoothstep(0.55, 1., rr.x)) * (1. - smoothstep(0.45, 1., rr.y));
          vec3 toP = vW - cameraPosition; float dist = length(toP); vec3 V = toP / dist;
          float fs = pow(max(dot(V, uSunDir), 0.), 6.);
          float fs2 = pow(max(dot(V, uSunDir), 0.), 40.);
          float dens = d;
          vec3 base = mix(cObsidian*0.6, cObsidian*1.5 + cUV*0.006, smoothstep(0.3, 1., n));
          vec3 lit = uSunCol * uSunAmt * (edgeLit * (0.05 + 0.9*fs) * 0.5 + fs2 * 0.35 * (1. - d*0.6));
          vec3 col = base + lit;
          float near = smoothstep(3., 60., dist) * smoothstep(1.5, 9., abs(cameraPosition.y - vW.y));
          float a = dens * uOpacity * region * near * uAmt;
          col = fogMix(col, dist * 0.8);
          gl_FragColor = vec4(col, a);
        }`,
      transparent: true, depthWrite: false, side: DoubleSide,
    });
    const mesh = new Mesh(geo, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(center[0], y0 + (y1 - y0) * t, center[1]);
    mesh.renderOrder = 10;
    group.add(mesh);
    mats.push(m);
  }
  return {
    object: group, range,
    set(s) { mats.forEach((m) => { m.uniforms.uAmt.value = s.clouds == null ? 1 : s.clouds; }); group.visible = (s.clouds == null ? 1 : s.clouds) > 0.001; },
    dispose() { geo.dispose(); mats.forEach((m) => m.dispose()); },
  };
}
