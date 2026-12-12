// Deterministic CPU noise. The terrain height is a pure function of (x, z),
// so the mesh, the collision and the film camera all agree on the ground.

const P = new Uint8Array(512);
(() => {
  let s = 20261212;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
})();

const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
function grad(h, x, y) {
  switch (h & 7) {
    case 0: return x + y; case 1: return x - y; case 2: return -x + y; case 3: return -x - y;
    case 4: return x; case 5: return -x; case 6: return y; default: return -y;
  }
}

export function noise2(x, y) {
  const X = Math.floor(x), Y = Math.floor(y);
  const xf = x - X, yf = y - Y, xi = X & 255, yi = Y & 255;
  const u = fade(xf), v = fade(yf);
  const aa = P[P[xi] + yi], ab = P[P[xi] + yi + 1], ba = P[P[xi + 1] + yi], bb = P[P[xi + 1] + yi + 1];
  const g1 = grad(aa, xf, yf), g2 = grad(ba, xf - 1, yf), g3 = grad(ab, xf, yf - 1), g4 = grad(bb, xf - 1, yf - 1);
  const x1 = g1 + u * (g2 - g1), x2 = g3 + u * (g4 - g3);
  return x1 + v * (x2 - x1);
}

export function fbm2(x, y, oct) {
  let a = 0.5, s = 0, f = 1;
  for (let i = 0; i < oct; i++) { s += a * noise2(x * f, y * f); f *= 2.02; a *= 0.5; }
  return s;
}

export function ridged2(x, y, oct) {
  let a = 0.5, s = 0, f = 1;
  for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(noise2(x * f, y * f)); s += a * n * n; f *= 2.05; a *= 0.5; }
  return s;
}

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
