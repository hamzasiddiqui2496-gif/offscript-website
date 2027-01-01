// Billboard HDR glow (pin lights, portal exits, slit glow). Additive, depth-tested.
import { Mesh, PlaneGeometry, ShaderMaterial, AdditiveBlending, Color } from 'three';
import { UNI, FOG } from '../glsl.js';

export function createGlow(ctx, { color, size = 10, intensity = 1, core = 1, falloff = 4, streak = 0, fog = true }) {
  const uniforms = Object.assign({}, ctx.G, {
    uCol: { value: color instanceof Color ? color.clone() : new Color(color) },
    uSize: { value: size }, uInt: { value: intensity }, uCore: { value: core }, uFall: { value: falloff }, uStreak: { value: streak },
    uFogOn: { value: fog ? 1 : 0 },
  });
  const mat = new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      uniform float uSize; varying vec2 vUv; varying float vDist;
      void main(){
        vec3 c = (modelMatrix * vec4(0.,0.,0.,1.)).xyz;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 w = c + (right*position.x + up*position.y) * uSize;
        vUv = position.xy * 2.; vDist = length(cameraPosition - c);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: UNI + FOG + /* glsl */`
      uniform vec3 uCol; uniform float uInt; uniform float uCore; uniform float uFall; uniform float uStreak; uniform float uFogOn;
      varying vec2 vUv; varying float vDist;
      void main(){
        float r = length(vUv);
        float g = (exp(-r*uFall) - exp(-uFall)) / (1. - exp(-uFall)) * (1. - smoothstep(0.75, 1., r));
        float c = exp(-r*r*900.) * uCore;
        float s = exp(-abs(vUv.y)*140.) * exp(-abs(vUv.x)*2.2) * uStreak;
        vec3 col = uCol * g + mix(uCol, vec3(1.), 0.7) * (c * 6. + s);
        col *= uInt * (1. - fogAmt(vDist)*uFogOn*0.85);
        gl_FragColor = vec4(col, 1.);
      }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false, depthTest: true,
  });
  const m = new Mesh(new PlaneGeometry(1, 1), mat);
  m.frustumCulled = false;
  m.renderOrder = 20;
  m.userData.u = uniforms;
  return m;
}
