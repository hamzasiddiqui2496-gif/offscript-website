// Shared GLSL chunks + the global uniform block every world material references (same objects).
import { Color, Vector3 } from 'three';

export function makeGlobals(P) {
  return {
    uTime: { value: 0 },
    uFogColor: { value: new Color(0x060810) },
    uFogDensity: { value: 0.0012 },
    uSunDir: { value: new Vector3(0, 0.06, -1).normalize() },
    uSunAmt: { value: 1 },
    uSunCol: { value: P.aqua.clone().lerp(P.white, 0.7) },
    uSkyZenith: { value: P.void.clone() },
    uSkyHorizon: { value: P.obsidian.clone() },
    uPxScale: { value: 0.001 },   // world size of one pixel at distance 1
    uImpact: { value: 0 },        // overload 0..1
    uStars: { value: 1 },
    tSky: { value: null }, uHasSky: { value: 0 }, tPortal: { value: null }, uHasPortal: { value: 0 }, tSurf: { value: null }, uHasSurf: { value: 0 },
    cAqua: { value: P.aqua }, cUV: { value: P.ultraviolet }, cAurum: { value: P.aurum },
    cChrome: { value: P.chrome }, cWhite: { value: P.white }, cObsidian: { value: P.obsidian }, cVoid: { value: P.void },
  };
}

export const UNI = /* glsl */`
uniform float uTime; uniform vec3 uFogColor; uniform float uFogDensity;
uniform vec3 uSunDir; uniform float uSunAmt; uniform vec3 uSunCol;
uniform vec3 uSkyZenith; uniform vec3 uSkyHorizon; uniform float uPxScale; uniform float uImpact; uniform float uStars;
uniform vec3 cAqua; uniform vec3 cUV; uniform vec3 cAurum; uniform vec3 cChrome; uniform vec3 cWhite; uniform vec3 cObsidian; uniform vec3 cVoid;
`;

export const NOISE = /* glsl */`
float hash11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3 += dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
vec3 hash33(vec3 p3){ p3 = fract(p3*vec3(.1031,.1030,.0973)); p3 += dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1.,0.)),u.x), mix(hash12(i+vec2(0.,1.)),hash12(i+vec2(1.,1.)),u.x),u.y); }
#ifndef FBM_OCT
#define FBM_OCT 5
#endif
float fbm(vec2 p){ float a=.5, s=0.; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<FBM_OCT;i++){ s+=a*vnoise(p); p=m*p; a*=.5; } return s; }
`;

export const FOG = /* glsl */`
float fogAmt(float d){ float k = uFogDensity*d; return clamp(1. - exp(-k*k), 0., 1.); }
vec3 fogMix(vec3 c, float d){ return mix(c, uFogColor, fogAmt(d)); }
`;

// analytic sky radiance (no stars) used by the dome, floor fallback reflection and monolith env
export const SKY = /* glsl */`
vec3 skyColor(vec3 d){
  float h = d.y;
  vec3 col = mix(uFogColor, uSkyZenith, smoothstep(0.0, 0.55, h));
  col = mix(col, uSkyZenith*0.6, smoothstep(0.0, -0.25, h));
  float s = max(dot(d, uSunDir), 0.);
  col += uSunCol * uSunAmt * (pow(s, 900.)*3. + pow(s, 60.)*0.10 + pow(s, 7.)*0.012);
  // thin cold horizon band
  col += mix(cAqua, cUV, 0.5) * exp(-abs(h)*90.) * 0.02 * (0.4 + uSunAmt);
  return col;
}
`;

export const FS_VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0., 1.); }
`;
