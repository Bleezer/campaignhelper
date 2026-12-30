// Apró vektor- és mátrixműveletek. Egy pont három szám: [x, y, z], az y mutat felfelé.
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const kivon = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const skalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const kereszt = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const egyseg = a => { const l = Math.hypot(...a); return a.map(v => v / l); };

// 4x4-es mátrixok szorzása. A WebGL oszloponként tárolja őket.
export function szoroz(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
