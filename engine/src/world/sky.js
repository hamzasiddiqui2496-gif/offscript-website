// Sky dome: analytic horizon + sun glow, faint ultraviolet nebula, twinkling star field.
import { Mesh, SphereGeometry, ShaderMaterial, BackSide } from 'three';
import { UNI, NOISE, SKY } from '../glsl.js';

export function createSky(ctx) {
  const { G } = ctx;
  const uniforms = Object.assign({}, G, {
    uSkyMix: { value: 0.35 },
  });
  const mat = new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: '#define FBM_OCT 4\n' + UNI + NOISE + SKY + /* glsl */`
      uniform sampler2D tSky; uniform float uHasSky; uniform float uSkyMix;
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        vec3 col = skyColor(d);
        vec2 sp = vec2(atan(d.x, -d.z), d.y);
        float up = smoothstep(0.0, 0.45, d.y);
        float neb = fbm(sp*vec2(1.6, 4.2) + vec2(uTime*0.002, 0.));
        float neb2 = fbm(sp*vec2(4.5, 9.) - 3.1);
        col += cUV * pow(neb, 3.2) * 0.07 * up + cAqua * pow(neb2, 5.) * 0.03 * up;
        // stars
        vec3 sc = d * 260.; vec3 ci = floor(sc); vec3 h = hash33(ci);
        vec3 f = fract(sc) - 0.5 - (h - 0.5)*0.6;
        float star = smoothstep(0.2, 0.0, length(f)) * step(0.955, h.x);
        float tw = 0.55 + 0.45*sin(uTime*(0.7 + h.y*2.6) + h.z*40.);
        col += mix(cChrome, cAqua, step(0.85, h.y)*0.7) * star * tw * (0.6 + 2.2*h.z) * smoothstep(-0.01, 0.2, d.y) * uStars;
        if (uHasSky > 0.5) {
          // projected backdrop: the image spans +-90deg around the journey heading, horizon at 30% height
          float az = atan(d.x, -d.z), el = asin(clamp(d.y, -1., 1.));
          vec2 uv = vec2(az / 3.14159 + 0.5, 0.3 + el / 1.1);
          float m = smoothstep(0., 0.12, uv.x) * smoothstep(1., 0.88, uv.x) * smoothstep(0.24, 0.32, uv.y) * smoothstep(1., 0.8, uv.y);
          vec3 t = texture2D(tSky, clamp(uv, 0.001, 0.999)).rgb;
          t = pow(t, vec3(1.8));
          t = mix(vec3(dot(t, vec3(0.2126, 0.7152, 0.0722))) * cChrome, t, 0.45);
          col += t * uSkyMix * m;
        }
        gl_FragColor = vec4(col, 1.);
      }`,
    side: BackSide, depthWrite: false, depthTest: true,
  });
  const mesh = new Mesh(new SphereGeometry(1, 48, 24), mat);
  mesh.scale.setScalar(4000);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  return {
    object: mesh, always: true,
    update(s, cam) { mesh.position.copy(cam.position); },
    dispose() { mesh.geometry.dispose(); mat.dispose(); },
  };
}
