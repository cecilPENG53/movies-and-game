// Shared GLSL: noise, procedural glyphs, and the analytic sky model.
// The sky function is reused by the sky dome, the environment probe and the
// post-process fog, so haze always matches the sky behind it.

export const NOISE_GLSL = /* glsl */`
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash12(i), hash12(i+vec2(1.0,0.0)), u.x), mix(hash12(i+vec2(0.0,1.0)), hash12(i+vec2(1.0,1.0)), u.x), u.y); }
float fbm(vec2 p){ float a = 0.5; float s = 0.0; for(int i=0;i<5;i++){ s += a*vnoise(p); p = p*2.03 + vec2(17.13, 3.71); a *= 0.5; } return s; }
float fbm3(vec2 p){ float a = 0.5; float s = 0.0; for(int i=0;i<3;i++){ s += a*vnoise(p); p = p*2.03 + vec2(17.13, 3.71); a *= 0.5; } return s; }
`;

export const GLYPH_GLSL = /* glsl */`
float glyph(vec2 p, float seed){
  vec2 c = floor(p); vec2 f = fract(p);
  float h = hash12(c + seed*17.3);
  vec2 g = (f - vec2(0.16, 0.12)) / vec2(0.68, 0.76);
  if (g.x < 0.0 || g.x > 1.0 || g.y < 0.0 || g.y > 1.0) return 0.0;
  vec2 q = g * vec2(3.0, 4.0); vec2 qi = floor(q); vec2 qf = fract(q);
  float on = step(0.48, hash12(c*3.17 + qi*1.31 + seed));
  // strokes: some cells are thin bars, some are blocks
  float thin = step(0.55, hash12(c*1.91 + qi*5.7 + seed*2.0));
  float wx = mix(0.16, 0.36, thin);
  float inner = smoothstep(0.0, wx, qf.x) * smoothstep(1.0, 1.0-wx, qf.x) * smoothstep(0.0, 0.2, qf.y) * smoothstep(1.0, 0.8, qf.y);
  return on * inner * step(0.16, h);
}
`;

export const SKY_GLSL = /* glsl */`
uniform vec3 uSunDir;
uniform float uStorm;
uniform float uFlash;
vec3 sunTint(float e){ return mix(vec3(1.0,0.36,0.10), vec3(1.0,0.94,0.86), smoothstep(-0.03, 0.38, e)); }
float sunFade(float e){ return smoothstep(-0.16, 0.03, e); }
vec3 skyBase(vec3 d){
  d = normalize(d);
  float e = uSunDir.y;
  float h = max(d.y, 0.0);
  float day = smoothstep(-0.08, 0.26, e);
  float tw = exp(-(e*e)/0.045);
  float mu = dot(d, uSunDir);
  float side = pow(clamp(mu*0.5+0.5, 0.0, 1.0), 3.0);
  vec3 zen = mix(vec3(0.0035,0.005,0.013), vec3(0.085,0.20,0.44), day);
  vec3 hor = mix(vec3(0.010,0.014,0.028), vec3(0.58,0.57,0.55), day);
  zen = mix(zen, vec3(0.035,0.05,0.17), tw*0.75);
  hor = mix(hor, mix(vec3(0.16,0.10,0.20), vec3(1.7,0.58,0.17), side), tw*0.92);
  float g = exp(-h*5.5);
  vec3 col = mix(zen, hor, g);
  vec3 sc = sunTint(e) * sunFade(e);
  float m = max(mu, 0.0);
  col += sc * (pow(m, 6.0)*0.06 + pow(m, 48.0)*0.22 + pow(m, 600.0)*1.4) * (0.35 + 0.65*g);
  float lum = dot(col, vec3(0.3,0.55,0.15));
  col = mix(col, vec3(0.52,0.33,0.18)*(lum*0.85+0.004), uStorm*0.9);
  col += vec3(0.55,0.62,0.95)*uFlash*(0.15 + 0.6*g);
  return col;
}
`;
