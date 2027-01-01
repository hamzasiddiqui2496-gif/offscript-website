// Data lattice / hologram city of the stack: instanced obsidian towers with knife-edge light,
// floor bands, flickering data windows and a radial scanning pulse; 8 holographic strata
// (the 8 layers of the stack) as AA grid planes carrying data packets.
import { Group, InstancedMesh, BoxGeometry, PlaneGeometry, Mesh, ShaderMaterial, AdditiveBlending, InstancedBufferAttribute, Matrix4, Vector3, Quaternion, DoubleSide } from 'three';
import { UNI, NOISE, FOG, SKY } from '../glsl.js';
import { rng } from '../util.js';

export function createLattice(ctx, { center = new Vector3(0, 0, -1320), extent = [460, 470], range, strata = 8, avenue = 15 }) {
  const group = new Group();
  const R = rng(4242);
  const spacing = 13;
  const items = [];
  const nx = Math.floor(extent[0] / spacing), nz = Math.floor(extent[1] / spacing);
  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const x = center.x - extent[0] / 2 + (ix + 0.5) * spacing + (R() - 0.5) * 3;
      const z = center.z - extent[1] / 2 + (iz + 0.5) * spacing + (R() - 0.5) * 3;
      if (R() < 0.22) continue;
      const dx = Math.abs(x - center.x) / (extent[0] / 2), dz = Math.abs(z - center.z) / (extent[1] / 2);
      const core = Math.max(0, 1 - Math.hypot(dx * 1.2, dz));
      const h = 6 + Math.pow(R(), 2.2) * 50 + core * core * 70 + (R() < 0.04 ? 40 : 0);
      const w = 4 + R() * 6, d = 4 + R() * 6;
      if (Math.abs(x - center.x) - w / 2 < avenue) continue;   // keep the avenue clear: no face closer than 15 to the flight axis
      items.push({ x, z, w, h, d, k: R() });
    }
  }
  const n = items.length;
  const geo = new BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const aT = new Float32Array(n * 2);
  const mesh = new InstancedMesh(geo, null, n);
  const m4 = new Matrix4(), q = new Quaternion(), sc = new Vector3(), p = new Vector3();
  items.forEach((it, i) => {
    sc.set(it.w, it.h, it.d); p.set(it.x, 0, it.z); m4.compose(p, q, sc); mesh.setMatrixAt(i, m4);
    // accent: 1 aurum spire, ~6% ultraviolet, rest aqua/chrome
    const type = it.k > 0.995 ? 3 : it.k > 0.93 ? 2 : it.k > 0.6 ? 1 : 0;
    aT.set([type, it.k], i * 2);
  });
  geo.setAttribute('aT', new InstancedBufferAttribute(aT, 2));
  const uniforms = Object.assign({}, ctx.G, { uCenter: { value: center }, uAmt: { value: 1 }, uScanR: { value: 0 } });
  const mat = new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      attribute vec2 aT; varying vec3 vL; varying vec3 vS; varying vec3 vW; varying vec3 vN; varying vec2 vT; varying vec3 vNL;
      void main(){
        vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vL = position * vS; vT = aT; vNL = normal;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: '#define FBM_OCT 2\n' + UNI + NOISE + FOG + SKY + /* glsl */`
      uniform vec3 uCenter; uniform float uAmt; uniform float uScanR;
      varying vec3 vL; varying vec3 vS; varying vec3 vW; varying vec3 vN; varying vec2 vT; varying vec3 vNL;
      void main(){
        vec3 N = normalize(vN); vec3 toC = cameraPosition - vW; float dist = length(toC); vec3 V = toC/dist;
        float ndv = max(dot(N, V), 0.); float fres = 0.04 + 0.96*pow(1.-ndv, 5.);
        vec3 col = cObsidian*0.12 + skyColor(reflect(-V, N)) * fres * 0.45;
        vec3 hs = vS*0.5; vec3 lc = vec3(vL.x, vL.y - hs.y, vL.z);
        vec3 e = hs - abs(lc);
        float m1 = min(e.x, min(e.y, e.z)); float m3 = max(e.x, max(e.y, e.z)); float ed = e.x+e.y+e.z - m1 - m3;
        float fw = max(fwidth(ed), 1e-4);
        float edge = (1. - smoothstep(0.5, 1.6, ed/fw)) * min(0.06/fw, 1.);
        vec3 acc = vT.x > 2.5 ? cAurum*1.4 : vT.x > 1.5 ? cUV*1.2 : vT.x > 0.5 ? cAqua : cChrome*0.7;
        // radial scan pulse
        float rr = length(vW.xz - uCenter.xz);
        float sr = mod(uTime * 70., 420.);
        float scan = exp(-pow((rr - sr)/6., 2.)) + exp(-pow((rr - uScanR)/10., 2.))*0.0;
        float vert = 1. - step(0.5, abs(vNL.y));
        // floor bands + data windows on vertical faces
        float band = (1. - smoothstep(0.4, 1.4, abs(fract(vL.y/3.2) - 0.5)*3.2/max(fwidth(vL.y), 1e-4))) * 0.0;
        vec2 wp = vec2(abs(vNL.x) > 0.5 ? vL.z : vL.x, vL.y) * vec2(0.9, 0.6);
        vec2 wc = floor(wp); vec2 wf = fract(wp);
        float wh = hash12(wc + vT.y*91. + floor(uTime*0.6 + hash12(wc)*5.));
        float win = step(0.93, wh) * step(abs(wf.x-0.5), 0.3) * step(abs(wf.y-0.5), 0.12) * vert;
        float lines = (1. - smoothstep(0.3, 1.2, abs(fract(vL.y/2.4) - 0.5) * 2.4 / max(fwidth(vL.y), 1e-4))) * vert * 0.06;
        col += acc * (edge * (0.55 + scan * 3.5) + win * 0.45 + lines * (1. + scan*6.));
        col += acc * scan * 0.05 * vert;
        // top cap glow line for tall towers
        float top = step(0.5, vNL.y) * (1. - smoothstep(0., 0.6, min(e.x, e.z))) ;
        col += acc * top * 0.6;
        col = fogMix(col * uAmt, dist);
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  mesh.material = mat;
  mesh.frustumCulled = false;
  group.add(mesh);

  // strata
  const smats = [];
  const sgeo = new PlaneGeometry(extent[0] * 1.15, extent[1] * 1.15);
  for (let i = 0; i < strata; i++) {
    const su = Object.assign({}, ctx.G, { uK: { value: i / Math.max(1, strata - 1) }, uCenter: { value: center }, uHalf: { value: [extent[0] * 0.575, extent[1] * 0.575] }, uAmt: { value: 1 } });
    const sm = new ShaderMaterial({
      uniforms: su,
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: UNI + NOISE + FOG + /* glsl */`
        uniform float uK; uniform vec3 uCenter; uniform vec2 uHalf; uniform float uAmt; varying vec3 vW;
        float gl1(float v, float w){ float fw = max(fwidth(v), 1e-4); float d = abs(fract(v - 0.5) - 0.5)/fw; return (1. - smoothstep(w*0.5, w*0.5 + 1., d)) * (1. - smoothstep(0.2, 0.7, fw)); }
        void main(){
          vec2 p = (vW.xz - uCenter.xz);
          float cell = 16.;
          vec2 g = p / cell;
          float lx = gl1(g.x, 0.8), lz = gl1(g.y, 0.8);
          float l = max(lx, lz);
          // data packets running along the lines
          float rowId = floor(g.y + 0.5), colId = floor(g.x + 0.5);
          float sp = 0.6 + hash11(rowId + uK*13.) * 1.8;
          float pkx = fract(g.x * 0.12 - uTime * sp * 0.25 + hash11(rowId*1.7 + uK));
          float pkz = fract(g.y * 0.12 + uTime * (0.4 + hash11(colId + uK*7.)) * 0.25 + hash11(colId*2.3));
          float pk = lz * smoothstep(0.9, 1., pkx) * step(0.6, hash11(rowId + uK*3.1)) + lx * smoothstep(0.9, 1., pkz) * step(0.7, hash11(colId*1.3 + uK));
          // sweep line across the stratum
          float sw = exp(-pow((p.y + uHalf.y - mod(uTime*40. + uK*170., uHalf.y*2.)) / 3., 2.));
          vec2 rr = abs(p) / uHalf; float edgeF = (1. - smoothstep(0.6, 1., rr.x)) * (1. - smoothstep(0.6, 1., rr.y));
          float dist = length(cameraPosition - vW);
          float near = smoothstep(0.8, 6., abs(cameraPosition.y - vW.y));
          vec3 lc = mix(cAqua, cUV, step(0.75, fract(uK*3.)));
          vec3 col = lc * (l * (0.022 + sw * 0.35) + pk * 1.2) + cChrome * l * 0.006;
          col *= edgeF * near * uAmt * (1. - fogAmt(dist));
          gl_FragColor = vec4(col, 1.);
        }`,
      transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
    });
    const s = new Mesh(sgeo, sm);
    s.rotation.x = -Math.PI / 2;
    s.position.set(center.x, 14 + i * 11, center.z);
    s.renderOrder = 22;
    group.add(s);
    smats.push(sm);
  }
  return {
    object: group, range,
    set(s) { const a = s.lattice == null ? 1 : s.lattice; uniforms.uAmt.value = a; smats.forEach((m) => { m.uniforms.uAmt.value = a; }); },
    dispose() { geo.dispose(); mat.dispose(); sgeo.dispose(); smats.forEach((m) => m.dispose()); },
  };
}
