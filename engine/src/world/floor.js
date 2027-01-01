// Glossy obsidian floor: true planar reflection (virtual camera + oblique clip) blurred into
// anamorphic wet-stone streaks, precision grid, fresnel. Low tier: analytic sky reflection.
import {
  Mesh, PlaneGeometry, ShaderMaterial, PerspectiveCamera, WebGLRenderTarget, HalfFloatType, LinearFilter,
  Matrix4, Vector3, Vector4, Plane,
} from 'three';
import { UNI, NOISE, FOG, SKY } from '../glsl.js';

export function createFloor(ctx) {
  const { G } = ctx;
  const uniforms = Object.assign({}, G, {
    tRefl: { value: null }, uReflVP: { value: new Matrix4() }, uReflOn: { value: 0 }, uReflAmt: { value: 1 },
    uGrid: { value: 1 }, uBlur: { value: 0.0011 },
  });
  const mat = new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      uniform mat4 uReflVP; varying vec3 vW; varying vec4 vR;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vR = uReflVP * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: '#define FBM_OCT 3\n' + UNI + NOISE + FOG + SKY + /* glsl */`
      uniform sampler2D tRefl; uniform float uReflOn; uniform float uReflAmt; uniform float uGrid; uniform float uBlur;
      varying vec3 vW; varying vec4 vR;
      float gridLine(vec2 p, float w){ vec2 fw = max(fwidth(p), vec2(1e-4)); vec2 g = abs(fract(p - 0.5) - 0.5) / fw; float l = 1. - min(min(g.x, g.y) / w, 1.); float fade = 1. - smoothstep(0.15, 0.6, max(fw.x, fw.y)); return l * fade; }
      void main(){
        vec3 toC = cameraPosition - vW; float dist = length(toC); vec3 V = toC / dist;
        float ndv = clamp(V.y, 0., 1.);
        float fres = 0.035 + 0.965 * pow(1. - ndv, 5.);
        vec2 n = (vec2(vnoise(vW.xz*0.05), vnoise(vW.xz*0.05 + 17.3)) - 0.5) * 0.0016 + (vec2(vnoise(vW.xz*1.7), vnoise(vW.xz*1.7+5.)) - 0.5) * 0.0007;
        vec3 refl;
        if (uReflOn > 0.5) {
          vec2 ruv = vR.xy / vR.w + n;
          refl = vec3(0.); float ws = 0.;
          for (int i = -4; i <= 4; i++) { float fi = float(i); float w = exp(-fi*fi*0.12); refl += texture2D(tRefl, ruv + vec2(fi*uBlur*0.15, fi*uBlur)).rgb * w; ws += w; }
          refl /= ws;
        } else {
          vec3 R = reflect(-V, normalize(vec3(n.x*4., 1., n.y*4.)));
          refl = skyColor(R);
        }
        vec3 col = cObsidian * 0.18 + refl * mix(0.18, 1.0, fres) * uReflAmt;
        // precision grid: fine chrome + major aqua, fades with distance
        float gf = exp(-dist*0.0035) * uGrid;
        float fine = gridLine(vW.xz / 4., 1.0);
        float major = gridLine(vW.xz / 40., 1.2);
        col += cChrome * fine * 0.010 * gf + cAqua * major * 0.05 * gf;
        col = fogMix(col, dist);
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(9000, 9000, 1);
  mesh.frustumCulled = false;
  mesh.renderOrder = -50;

  // ---- planar reflection (adapted from three's Reflector math)
  const vcam = new PerspectiveCamera();
  let target = null, scale = 0.5;
  const normal = new Vector3(0, 1, 0), rpos = new Vector3(), cpos = new Vector3(), view = new Vector3(), look = new Vector3(), tgt = new Vector3();
  const rot = new Matrix4(), plane = new Plane(), clip = new Vector4(), q = new Vector4();
  const bias = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  function ensureTarget(w, h) {
    const tw = Math.max(2, Math.round(w * scale)), th = Math.max(2, Math.round(h * scale));
    if (target && target.width === tw && target.height === th) return;
    if (target) target.dispose();
    target = new WebGLRenderTarget(tw, th, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: true });
    target.texture.generateMipmaps = false;
    uniforms.tRefl.value = target.texture;
  }

  return {
    object: mesh, always: true, uniforms,
    setQuality(q) { scale = q.reflScale; uniforms.uReflOn.value = q.reflScale > 0 ? 1 : 0; if (!q.reflScale && target) { target.dispose(); target = null; uniforms.tRefl.value = null; } },
    update(s, cam) { mesh.position.set(cam.position.x, 0, cam.position.z); },
    // render the mirrored world (called before the main pass)
    prepare(renderer, scene, cam, w, h, layersMask) {
      if (!(scale > 0)) return;
      ensureTarget(w, h);
      rpos.set(0, 0, 0); cpos.setFromMatrixPosition(cam.matrixWorld);
      view.subVectors(rpos, cpos);
      if (cpos.y <= 0.01) return;
      view.reflect(normal).negate(); view.x = cpos.x; view.z = cpos.z; view.y = -cpos.y;
      rot.extractRotation(cam.matrixWorld);
      look.set(0, 0, -1).applyMatrix4(rot).add(cpos);
      tgt.copy(look); tgt.y = -look.y;
      vcam.position.copy(view);
      vcam.up.set(0, 1, 0).applyMatrix4(rot).reflect(normal);
      vcam.lookAt(tgt);
      vcam.near = cam.near; vcam.far = cam.far; vcam.fov = cam.fov; vcam.aspect = cam.aspect;
      vcam.updateMatrixWorld(); vcam.projectionMatrix.copy(cam.projectionMatrix);
      vcam.layers.mask = layersMask;
      uniforms.uReflVP.value.copy(bias).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);
      // oblique near plane = the floor
      plane.setFromNormalAndCoplanarPoint(normal, rpos); plane.applyMatrix4(vcam.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const pm = vcam.projectionMatrix.elements;
      q.x = (Math.sign(clip.x) + pm[8]) / pm[0]; q.y = (Math.sign(clip.y) + pm[9]) / pm[5]; q.z = -1; q.w = (1 + pm[10]) / pm[14];
      clip.multiplyScalar(2 / clip.dot(q));
      pm[2] = clip.x; pm[6] = clip.y; pm[10] = clip.z + 1 - 0.003; pm[14] = clip.w;
      mesh.visible = false;
      const stars = G.uStars.value; G.uStars.value = stars * 0.25;
      renderer.setRenderTarget(target);
      renderer.clear(true, true, false);
      renderer.render(scene, vcam);
      G.uStars.value = stars;
      mesh.visible = true;
      // the camera's own projection is untouched; the reflected sky/sun use the same globals
    },
    dispose() { mesh.geometry.dispose(); mat.dispose(); if (target) target.dispose(); },
  };
}
