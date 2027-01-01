// Portal-sun: a layered event-horizon disc at infinity. Dormant = black portal with a dispersive
// photon ring; awake = cold plasma disc (Ion White -> Plasma Aqua) with the Variant-A scanline cuts,
// streaked corona and anamorphic line. Premultiplied, drawn after the sky and before the floor.
import { Mesh, PlaneGeometry, ShaderMaterial, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, AddEquation } from 'three';
import { UNI, NOISE } from '../glsl.js';

export function createSun(ctx) {
  const uniforms = Object.assign({}, ctx.G, {
    uAwake: { value: 0 }, uHalf: { value: 900 }, uR: { value: 0.34 },
  });
  const mat = new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      uniform float uHalf; varying vec2 vUv;
      void main(){
        vec3 c = (modelMatrix * vec4(0.,0.,0.,1.)).xyz;
        vec3 f = normalize(cameraPosition - c);
        vec3 r = normalize(cross(vec3(0.,1.,0.), f));
        vec3 u = cross(f, r);
        vUv = position.xy * 2.;
        gl_Position = projectionMatrix * viewMatrix * vec4(c + (r*position.x + u*position.y) * uHalf * 2., 1.);
      }`,
    fragmentShader: '#define FBM_OCT 4\n' + UNI + NOISE + /* glsl */`
      uniform float uAwake; uniform float uR; uniform sampler2D tPortal; uniform float uHasPortal;
      varying vec2 vUv;
      void main(){
        vec2 p = vUv; float r = length(p); float a = atan(p.y, p.x);
        float x = r / uR; vec2 q = p / uR;
        float fw = max(fwidth(x), 1e-4);
        float inside = 1. - smoothstep(1. - fw, 1. + fw, x);
        // plasma
        float pl = fbm(q*2.6 + vec2(uTime*0.035, -uTime*0.06));
        float pl2 = fbm(q*6.5 - vec2(uTime*0.09, uTime*0.02) + pl);
        // portal interior: deep void at the centre, plasma climbing to a white-hot limb
        float limb = pow(x, 2.6);
        vec3 hot = mix(cVoid*0.4 + cUV*0.10, cAqua*0.95, limb);
        float fil = pow(fbm(vec2(a*11.0 + pl*1.5, log(max(x, 0.04))*2.0 + uTime*0.18)), 3.0);
        hot += mix(cAqua, cWhite, 0.3) * fil * (0.05 + 1.3*limb*limb);
        hot += cWhite * pow(x, 18.)*2.2;
        hot += cUV * 0.25 * pow(pl2, 3.) * (1. - limb);
        hot *= 0.8 + 0.4*pl;
        if (uHasPortal > 0.5) { vec3 pt = texture2D(tPortal, q*0.5+0.5).rgb; hot = mix(hot, mix(vec3(dot(pt, vec3(0.3, 0.6, 0.1))) * cAqua * 1.8, pt * 1.4, 0.4), 0.35); }
        float aw = clamp(uAwake, 0., 1.);
        float front = 1.05 - aw * 1.25;                // awakening ignites at the limb and floods inward
        float lit = smoothstep(front, front + 0.22, x);
        vec3 dormant = cVoid*0.15 + cUV*0.10*pow(pl, 3.)*x + cAqua*0.03*pow(pl2,4.);
        vec3 disc = mix(dormant, hot, lit);
        // Variant-A scanline cuts on the lower disc
        float yb = -q.y + 0.08; float cuts = 1.;
        if (yb > 0.0) {
          float band = fract(yb * 7.0 + 0.5);
          float th = mix(0.035, 0.5, smoothstep(0.0, 1.25, yb));
          float bw = max(fwidth(yb*7.0), 1e-4);
          cuts = smoothstep(th - bw, th + bw, band);
        }
        float a_in = inside * cuts;
        vec3 col = disc * a_in;
        // dispersive photon ring
        float w = 0.010 + 0.018*aw;
        vec3 ring = vec3(exp(-pow((x - 1.016)/w, 2.)), exp(-pow((x - 1.0)/w, 2.)), exp(-pow((x - 0.984)/w, 2.)));
        col += ring * (1.0 + 4.*aw);
        // corona + streaks
        float o = max(x - 1., 0.);
        float cor = exp(-o * 3.) * (1. - inside*cuts);
        float st = pow(fbm(vec2(a*7., o*1.2 - uTime*0.04)), 2.6);
        col += mix(cAqua, cUV, smoothstep(0., 1.6, o)) * cor * (0.08 + 0.9*st) * (0.25 + 0.75*aw);
        col += cUV * exp(-o*0.9) * 0.05 * aw;
        // anamorphic horizon line
        col += mix(cAqua, cWhite, 0.5) * exp(-abs(p.y)*260.) * exp(-abs(p.x)*1.6) * (0.4 + 2.*aw);
        float edge = 1. - smoothstep(0.72, 1., r);
        col *= edge * uSunAmt; float alpha = a_in * uSunAmt;
        gl_FragColor = vec4(col, alpha);
      }`,
    transparent: false, depthWrite: false, depthTest: false,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendEquation: AddEquation,
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -90;
  const DIST = 3000;
  return {
    object: mesh, always: true, uniforms,
    update(s, cam) {
      const d = ctx.G.uSunDir.value;
      mesh.position.copy(cam.position).addScaledVector(d, DIST);
      const ang = (s.sunSize || 7) * Math.PI / 180;
      uniforms.uHalf.value = DIST * Math.tan(ang) / uniforms.uR.value * 0.5;
      uniforms.uAwake.value = s.awake;
      mesh.visible = ctx.G.uSunAmt.value > 0.002;
    },
    dispose() { mesh.geometry.dispose(); mat.dispose(); },
  };
}
