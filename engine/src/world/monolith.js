// The monolith: glossy obsidian slab, chrome knife edges, sun rim light, scanning pulse,
// flickering data cells. `opening` builds it as two halves that part around a slab of Ion light.
import { Group, Mesh, BoxGeometry, PlaneGeometry, ShaderMaterial, AdditiveBlending, Vector3, DoubleSide } from 'three';
import { UNI, NOISE, FOG, SKY } from '../glsl.js';
import { createGlow } from './glow.js';

function monoMaterial(ctx, half, side) {
  const uniforms = Object.assign({}, ctx.G, {
    uHalf: { value: new Vector3(half[0], half[1], half[2]) }, uScanAmt: { value: 1 }, uEdgeAmt: { value: 1 },
    uSeam: { value: 0 }, uSide: { value: side }, uAwake: { value: 1 },
  });
  return new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      varying vec3 vL; varying vec3 vN; varying vec3 vW; varying vec3 vNL;
      void main(){ vL = position; vNL = normal; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: '#define FBM_OCT 3\n' + UNI + NOISE + FOG + SKY + /* glsl */`
      uniform vec3 uHalf; uniform float uScanAmt; uniform float uEdgeAmt; uniform float uSeam; uniform float uSide; uniform float uAwake;
      uniform sampler2D tSurf; uniform float uHasSurf;
      varying vec3 vL; varying vec3 vN; varying vec3 vW; varying vec3 vNL;
      void main(){
        vec3 N = normalize(vN); vec3 toC = cameraPosition - vW; float dist = length(toC); vec3 V = toC / dist;
        float ndv = max(dot(N, V), 0.);
        float fres = 0.04 + 0.96 * pow(1. - ndv, 5.);
        // faint polished micro-relief bends the reflection
        vec2 fp = abs(vNL.z) > 0.5 ? vL.xy : (abs(vNL.x) > 0.5 ? vL.zy : vL.xz);
        float rel = vnoise(fp*vec2(0.6, 0.12)) - 0.5;
        vec3 R = reflect(-V, normalize(N + vec3(rel*0.03, 0., 0.)));
        vec3 env = skyColor(R);
        vec3 col = cObsidian * 0.22 + env * fres * 1.25;
        if (uHasSurf > 0.5) { vec2 tuv = (fp / (2.*uHalf.xy) + 0.5); col += texture2D(tSurf, tuv).rgb * 0.05 * (0.4 + fres); }
        // knife edges
        vec3 e = uHalf - abs(vL);
        float m1 = min(e.x, min(e.y, e.z)); float m3 = max(e.x, max(e.y, e.z)); float ed = e.x + e.y + e.z - m1 - m3;
        float fw = max(fwidth(ed), 1e-4);
        float edge = 1. - smoothstep(0.015, 0.015 + fw*1.6, ed);
        col += cChrome * edge * 0.55 * uEdgeAmt * (0.35 + 0.65*uAwake) + mix(cAqua, cChrome, 0.4) * exp(-ed*2.5) * 0.035 * uEdgeAmt;
        // backlit rim from the portal-sun
        float back = pow(max(dot(-V, uSunDir), 0.), 3.);
        col += uSunCol * pow(1. - ndv, 2.5) * back * uSunAmt * 1.1;
        // scan pulse sweeping up the broad faces
        float broad = step(0.5, abs(vNL.z));
        float y01 = (vL.y + uHalf.y) / (2. * uHalf.y);
        float sy = fract(uTime * 0.055 + uSide*0.0);
        float scan = exp(-abs(y01 - sy) * 220.) + exp(-abs(y01 - sy) * 18.) * 0.06;
        col += cAqua * scan * 2.2 * uScanAmt * broad * uAwake;
        // data cells
        vec2 g = vL.xy * vec2(1.7, 3.2); vec2 cell = floor(g); vec2 fc = fract(g);
        float hc = hash12(cell + floor(uTime * 1.3 + hash12(cell) * 7.));
        float cellOn = step(0.988, hc) * step(abs(fc.x - 0.5), 0.34) * step(abs(fc.y - 0.5), 0.1);
        col += mix(cAqua, cWhite, 0.25) * cellOn * 0.9 * uScanAmt * broad * uAwake;
        // inner faces of the opening halves blaze with the light between them
        if (abs(uSide) > 0.5) {
          float inner = step(0.5, -vNL.x * uSide);
          float yy = smoothstep(0., 0.05, y01) * smoothstep(1., 0.94, y01);
          col += mix(cAqua, cWhite, 0.55) * inner * uSeam * 5. * yy;
          // a hairline of light licking the front edge at the seam
          col += mix(cAqua, cWhite, 0.4) * broad * uSeam * exp(-abs(vL.x + uSide*uHalf.x) * 9.) * 0.5 * yy;
        }
        col = fogMix(col, dist);
        gl_FragColor = vec4(col, 1.);
      }`,
  });
}

function slabMaterial(ctx) {
  const uniforms = Object.assign({}, ctx.G, { uOpen: { value: 0 } });
  return new ShaderMaterial({
    uniforms,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: UNI + /* glsl */`
      uniform float uOpen; varying vec2 vUv;
      void main(){
        float x = abs(vUv.x - 0.5) * 2.; float y = vUv.y;
        float core = exp(-x*x*10.);
        float hf = smoothstep(0., 0.03, y) * smoothstep(1., 0.93, y);
        float flick = 0.94 + 0.06*sin(uTime*23. + y*40.);
        vec3 col = mix(cAqua*1.1, cWhite, core) * (1.2 + 7.*core) * uOpen * hf * flick;
        gl_FragColor = vec4(col, 1.);
      }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  });
}

function spillMaterial(ctx) {
  const uniforms = Object.assign({}, ctx.G, { uOpen: { value: 0 } });
  return new ShaderMaterial({
    uniforms,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: UNI + /* glsl */`
      uniform float uOpen; varying vec2 vUv;
      void main(){
        float along = 1. - vUv.y;                // 0 at the slit, 1 toward the viewer
        float w = 0.04 + along * 0.55;
        float x = abs(vUv.x - 0.5) * 2.;
        float a = exp(-pow(x / w, 2.) * 2.) * exp(-along * 2.4);
        vec3 col = mix(cWhite, cAqua, smoothstep(0., 0.6, along)) * a * 1.4 * uOpen;
        gl_FragColor = vec4(col, 1.);
      }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false,
  });
}

export function createMonolith(ctx, { position, size, opening = false, pin = true, range }) {
  const group = new Group();
  group.position.copy(position);
  const [W, H, D] = size;
  const mats = [];
  let left = null, right = null, slab = null, spill = null, slabGlow = null;
  if (!opening) {
    const m = monoMaterial(ctx, [W / 2, H / 2, D / 2], 0); mats.push(m);
    const mesh = new Mesh(new BoxGeometry(W, H, D), m);
    mesh.position.y = H / 2; group.add(mesh);
  } else {
    const hw = W / 2;
    const mL = monoMaterial(ctx, [hw / 2, H / 2, D / 2], -1), mR = monoMaterial(ctx, [hw / 2, H / 2, D / 2], 1);
    mats.push(mL, mR);
    left = new Mesh(new BoxGeometry(hw, H, D), mL); right = new Mesh(new BoxGeometry(hw, H, D), mR);
    left.position.set(-hw / 2, H / 2, 0); right.position.set(hw / 2, H / 2, 0);
    group.add(left, right);
    const sm = slabMaterial(ctx); mats.push(sm);
    slab = new Mesh(new PlaneGeometry(1, H * 0.985), sm);
    slab.position.set(0, H / 2, 0); slab.renderOrder = 15; group.add(slab);
    const sp = spillMaterial(ctx); mats.push(sp);
    spill = new Mesh(new PlaneGeometry(70, 160), sp);
    spill.rotation.x = -Math.PI / 2; spill.position.set(0, 0.05, 80 + D / 2); spill.renderOrder = 14; group.add(spill);
    // the light lives BEHIND the slab: the halves read as a black door, light pours round and through
    slabGlow = createGlow(ctx, { color: ctx.P.aqua.clone().lerp(ctx.P.white, 0.72), size: H * 3.2, intensity: 0, falloff: 7.0, core: 0, streak: 0.25, fog: false });
    slabGlow.position.set(0, H * 0.55, -D * 3); group.add(slabGlow);
  }
  let pinGlow = null;
  if (pin) {
    pinGlow = createGlow(ctx, { color: ctx.P.aqua, size: 7, intensity: 1.2, falloff: 6, core: 1.4, streak: 0.5 });
    pinGlow.position.set(opening ? 0 : -W * 0.5, H + 0.25, D * 0.5);
    group.add(pinGlow);
  }

  const api = {
    object: group, range, mats,
    lightPos: new Vector3(position.x, position.y + H * 0.5, position.z + D),
    set(s) {
      const awake = s.awake == null ? 1 : s.awake;
      mats.forEach((m) => { if (m.uniforms.uAwake) m.uniforms.uAwake.value = awake; if (m.uniforms.uScanAmt) m.uniforms.uScanAmt.value = s.scan == null ? 1 : s.scan; });
      if (pinGlow) pinGlow.userData.u.uInt.value = (s.pin == null ? 1 : s.pin) * (0.6 + 0.4 * awake);
      if (opening) {
        const o = s.open || 0, hw = W / 2, gap = o * W * 0.75;
        left.position.x = -hw / 2 - gap / 2; right.position.x = hw / 2 + gap / 2;
        slab.scale.x = Math.max(0.001, gap * 0.98);
        slab.material.uniforms.uOpen.value = Math.min(1, o * 4);
        spill.material.uniforms.uOpen.value = Math.min(1, o * 3);
        mats[0].uniforms.uSeam.value = mats[1].uniforms.uSeam.value = Math.min(1, o * 5);
        slabGlow.userData.u.uInt.value = Math.min(1, o * 3) * (0.35 + o * 0.9);
        slabGlow.visible = o > 0.001; slab.visible = o > 0.001; spill.visible = o > 0.001;
      }
    },
    dispose() { group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); },
  };
  api.set({});
  return api;
}
