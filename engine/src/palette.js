// Brand tokens (sRGB hex). THREE.Color converts them to linear for shading.
import { Color } from 'three';

export const TOKENS = {
  void: '#04050A',
  obsidian: '#0A0C14',
  chrome: '#E8EEF2',
  aqua: '#37ECD7',        // Plasma Aqua: primary light
  ultraviolet: '#7B61FF', // secondary glow
  aurum: '#C8A24A',       // rare foil accent
  white: '#FFFFFF',       // Ion White: flash / core
};

export function makePalette(over) {
  const src = Object.assign({}, TOKENS, over || {});
  const P = {};
  for (const k in TOKENS) {
    let c;
    try { c = new Color(src[k]); } catch (e) { c = new Color(TOKENS[k]); }
    P[k] = c;
  }
  return P;
}
