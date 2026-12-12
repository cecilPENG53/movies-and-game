// HDR post pipeline: scene -> depth fog -> god rays -> bloom + anamorphic streak
// -> ACES grade -> FXAA / lens / grain. Film and game share every pass.
import * as THREE from 'three';
import { SKY_GLSL } from './shaders.js';

const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const mk = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });

const FOG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform mat4 uProjInv; uniform mat4 uCamWorld; uniform vec3 uCamPos;
uniform float uFogDensity; uniform float uFogHeight;
uniform float uGlow; uniform float uGlowBase;
${SKY_GLSL}
void main(){
  vec4 c = texture2D(tColor, vUv);
  float z = texture2D(tDepth, vUv).x;
  vec4 v = uProjInv * vec4(vUv*2.0-1.0, z*2.0-1.0, 1.0); v.xyz /= v.w;
  vec3 rel = (uCamWorld * vec4(v.xyz, 0.0)).xyz;
  float L = length(rel); vec3 d = rel / max(L, 1e-4);
  if (z < 0.9999995) {
    float k = d.y / uFogHeight;
    float base = uFogDensity * exp(-uCamPos.y / uFogHeight);
    float od = abs(k*L) < 1e-3 ? base*L : base * (1.0 - exp(-k*L)) / k;
    float f = 1.0 - exp(-min(od, 30.0));
    vec3 fd = normalize(vec3(d.x, max(d.y, 0.0)*0.4 + 0.02, d.z));
    c.rgb = mix(c.rgb, skyBase(fd), f);
  }
  // soft luminous column around the awakened core axis (x = z = 0)
  if (uGlow > 0.001) {
    vec2 o = uCamPos.xz; vec2 dh = d.xz;
    float dd = max(dot(dh, dh), 1e-5);
    float t = clamp(-dot(o, dh)/dd, 0.0, L);
    vec3 pt = uCamPos + d*t;
    float dist = length(pt.xz);
    float up = smoothstep(uGlowBase - 60.0, uGlowBase + 40.0, pt.y);
    float g = (1.0/(1.0 + dist*dist/2600.0)) * 0.55 + (1.0/(1.0 + dist*dist/90000.0)) * 0.05;
    c.rgb += vec3(0.42, 0.78, 1.0) * g * uGlow * (0.35 + 0.65*up);
  }
  gl_FragColor = c;
}`;

const RAYS = /* glsl */`
varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 uSunUV; uniform float uAspect;
void main(){
  vec2 dir = uSunUV - vUv;
  float n = fract(sin(dot(vUv, vec2(12.9898,78.233)))*43758.5453);
  vec2 stp = dir / 28.0; vec2 uv = vUv + stp*n;
  float acc = 0.0; float w = 1.0;
  for (int i=0;i<28;i++){
    float z = texture2D(tDepth, uv).x;
    vec3 c = texture2D(tColor, uv).rgb;
    vec2 q = (uv - uSunUV)*vec2(uAspect, 1.0);
    acc += step(0.9999995, z) * exp(-dot(q,q)*12.0) * min(dot(c, vec3(0.333)), 6.0) * w;
    w *= 0.97; uv += stp;
  }
  gl_FragColor = vec4(vec3(acc/28.0), 1.0);
}`;

const DOWN = /* glsl */`
varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThresh;
void main(){
  vec2 o = uTexel;
  vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
  c += texture2D(tSrc, vUv + vec2(-o.x,-o.y)).rgb; c += texture2D(tSrc, vUv + vec2(o.x,-o.y)).rgb;
  c += texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb; c += texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb;
  c /= 8.0;
  if (uThresh > 0.0) { float l = max(c.r, max(c.g, c.b)); c = min(c, vec3(40.0)) * smoothstep(uThresh, uThresh*2.6, l); }
  gl_FragColor = vec4(c, 1.0);
}`;

const UP = /* glsl */`
varying vec2 vUv; uniform sampler2D tSrc; uniform sampler2D tAdd; uniform vec2 uTexel;
void main(){
  vec2 o = uTexel;
  vec3 c = texture2D(tSrc, vUv + vec2(-o.x*2.0, 0.0)).rgb + texture2D(tSrc, vUv + vec2(o.x*2.0, 0.0)).rgb
         + texture2D(tSrc, vUv + vec2(0.0, o.y*2.0)).rgb + texture2D(tSrc, vUv + vec2(0.0, -o.y*2.0)).rgb;
  c += (texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb
      + texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb) * 2.0;
  gl_FragColor = vec4(c/12.0 * 0.9 + texture2D(tAdd, vUv).rgb, 1.0);
}`;

const STREAK = /* glsl */`
varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uDir;
void main(){
  vec3 c = vec3(0.0); float ws = 0.0;
  for (int i=-8;i<=8;i++){ float w = exp(-float(i*i)/20.0); c += texture2D(tSrc, vUv + uDir*float(i)).rgb * w; ws += w; }
  gl_FragColor = vec4(c/ws, 1.0);
}`;

const COMPOSITE = /* glsl */`
varying vec2 vUv;
uniform sampler2D tLit; uniform sampler2D tBloom; uniform sampler2D tStreak; uniform sampler2D tRays;
uniform float uExposure; uniform float uBloom; uniform float uStreak; uniform float uRays; uniform vec3 uRayCol;
uniform float uSat; uniform float uContrast;
const mat3 ACESIn = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
const mat3 ACESOut = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
vec3 rrt(vec3 v){ vec3 a = v*(v + 0.0245786) - 0.000090537; vec3 b = v*(0.983729*v + 0.4329510) + 0.238081; return a/b; }
void main(){
  vec3 c = texture2D(tLit, vUv).rgb;
  c += texture2D(tBloom, vUv).rgb * uBloom;
  c += texture2D(tStreak, vUv).rgb * uStreak * vec3(0.42, 0.68, 1.25);
  c += uRayCol * texture2D(tRays, vUv).r * uRays;
  c *= uExposure;
  c = clamp(ACESOut * rrt(ACESIn * c), 0.0, 1.0);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c += vec3(-0.010, 0.004, 0.016) * (1.0 - l) * (1.0 - l);          // cool shadows
  c *= mix(vec3(1.0), vec3(1.035, 1.0, 0.955), smoothstep(0.35, 1.0, l)); // warm highlights
  c = mix(vec3(l), c, uSat);
  c = mix(c, c*c*(3.0 - 2.0*c), uContrast);
  gl_FragColor = vec4(pow(max(c, 0.0), vec3(1.0/2.2)), 1.0);
}`;

const FINAL = /* glsl */`
varying vec2 vUv;
uniform sampler2D tLDR; uniform vec2 uTexel; uniform float uTime; uniform float uGrain; uniform float uVig; uniform float uCA;
uniform float uFade; uniform float uWhite;
float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 fxaa(vec2 uv){
  vec3 cNW = texture2D(tLDR, uv + vec2(-1.0,-1.0)*uTexel).rgb, cNE = texture2D(tLDR, uv + vec2(1.0,-1.0)*uTexel).rgb;
  vec3 cSW = texture2D(tLDR, uv + vec2(-1.0, 1.0)*uTexel).rgb, cSE = texture2D(tLDR, uv + vec2(1.0, 1.0)*uTexel).rgb;
  vec3 cM = texture2D(tLDR, uv).rgb;
  float lNW = luma(cNW), lNE = luma(cNE), lSW = luma(cSW), lSE = luma(cSE), lM = luma(cM);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
  float red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + red), vec2(-8.0), vec2(8.0)) * uTexel;
  vec3 A = 0.5 * (texture2D(tLDR, uv + dir*(1.0/3.0 - 0.5)).rgb + texture2D(tLDR, uv + dir*(2.0/3.0 - 0.5)).rgb);
  vec3 B = A*0.5 + 0.25 * (texture2D(tLDR, uv - dir*0.5).rgb + texture2D(tLDR, uv + dir*0.5).rgb);
  float lB = luma(B);
  return (lB < lMin || lB > lMax) ? A : B;
}
void main(){
  vec2 q = vUv - 0.5; float r2 = dot(q, q);
  vec3 c = fxaa(vUv);
  vec2 off = q * r2 * uCA;
  c.r = mix(c.r, texture2D(tLDR, vUv + off).r, 0.85);
  c.b = mix(c.b, texture2D(tLDR, vUv - off).b, 0.85);
  c *= 1.0 - uVig * smoothstep(0.10, 0.80, r2*1.7);
  float n = hash(gl_FragCoord.xy + fract(uTime)*vec2(113.1, 71.7)) - 0.5;
  c += n * uGrain * (1.0 - 0.55*luma(c));
  gl_FragColor = vec4(c*uFade + uWhite, 1.0);
}`;

export class Post {
  constructor(renderer, skyUniforms) {
    this.r = renderer;
    this.scene = new THREE.Scene();
    this.cam = new THREE.Camera();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(g, null); this.quad.frustumCulled = false; this.scene.add(this.quad);

    const t = { value: null };
    this.mFog = mk(FOG, { tColor: { value: null }, tDepth: { value: null }, uProjInv: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() },
      uCamPos: { value: new THREE.Vector3() }, uFogDensity: { value: 6e-5 }, uFogHeight: { value: 420 }, uGlow: { value: 0 }, uGlowBase: { value: 255 },
      uSunDir: skyUniforms.uSunDir, uStorm: skyUniforms.uStorm, uFlash: skyUniforms.uFlash });
    this.mRays = mk(RAYS, { tColor: { value: null }, tDepth: { value: null }, uSunUV: { value: new THREE.Vector2() }, uAspect: { value: 1 } });
    this.mDown = mk(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThresh: { value: 0 } });
    this.mUp = mk(UP, { tSrc: { value: null }, tAdd: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.mStreak = mk(STREAK, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.mComp = mk(COMPOSITE, { tLit: { value: null }, tBloom: { value: null }, tStreak: { value: null }, tRays: { value: null },
      uExposure: { value: 1 }, uBloom: { value: 0.07 }, uStreak: { value: 0.05 }, uRays: { value: 0 }, uRayCol: { value: new THREE.Color(1, 0.8, 0.6) },
      uSat: { value: 1.06 }, uContrast: { value: 0.28 } });
    this.mFinal = mk(FINAL, { tLDR: { value: null }, uTexel: { value: new THREE.Vector2() }, uTime: { value: 0 }, uGrain: { value: 0.05 },
      uVig: { value: 0.42 }, uCA: { value: 0.012 }, uFade: { value: 1 }, uWhite: { value: 0 } });
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.rts = [];
    this._v = new THREE.Vector3(); this._f = new THREE.Vector3();
    void t;
  }

  setSize(w, h) {
    w = Math.max(8, w | 0); h = Math.max(8, h | 0);
    if (this.w === w && this.h === h) return;
    this.w = w; this.h = h;
    for (const rt of this.rts) { if (rt.depthTexture) rt.depthTexture.dispose(); rt.dispose(); }
    this.rts = [];
    const mkrt = (rw, rh, type, depth) => {
      const rt = new THREE.WebGLRenderTarget(Math.max(2, rw | 0), Math.max(2, rh | 0), { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: !!depth });
      if (depth) rt.depthTexture = new THREE.DepthTexture(rw | 0, rh | 0);
      this.rts.push(rt); return rt;
    };
    const HF = THREE.HalfFloatType;
    this.rtScene = mkrt(w, h, HF, true);
    this.rtLit = mkrt(w, h, HF);
    this.rtRays = mkrt(w / 4, h / 4, HF);
    this.down = []; this.up = [];
    let bw = w / 2, bh = h / 2;
    for (let i = 0; i < 6; i++) { this.down.push(mkrt(bw, bh, HF)); this.up.push(mkrt(bw, bh, HF)); bw /= 2; bh /= 2; }
    this.rtS0 = mkrt(w / 4, h / 4, HF); this.rtS1 = mkrt(w / 4, h / 4, HF);
    this.rtLDR = mkrt(w, h, THREE.UnsignedByteType);
  }

  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }

  // o: { exposure, fogDensity, fogHeight, sunDir, sunVis, rayCol, glow, time, fade, white, grain }
  render(scene, camera, o) {
    const r = this.r;
    r.setRenderTarget(this.rtScene); r.render(scene, camera);

    const f = this.mFog.uniforms;
    f.tColor.value = this.rtScene.texture; f.tDepth.value = this.rtScene.depthTexture;
    f.uProjInv.value.copy(camera.projectionMatrixInverse); f.uCamWorld.value.copy(camera.matrixWorld);
    f.uCamPos.value.copy(camera.position); f.uFogDensity.value = o.fogDensity; f.uFogHeight.value = o.fogHeight; f.uGlow.value = o.glow;
    this.pass(this.mFog, this.rtLit);

    // god rays (only when the sun is in front of the lens)
    let rays = 0;
    camera.getWorldDirection(this._f);
    const facing = this._f.dot(o.sunDir);
    if (o.sunVis > 0.01 && facing > 0.1) {
      this._v.copy(camera.position).addScaledVector(o.sunDir, 1000).project(camera);
      const ax = Math.abs(this._v.x), ay = Math.abs(this._v.y);
      if (ax < 1.7 && ay < 1.7) {
        rays = o.sunVis * Math.min(1, (facing - 0.1) * 4) * (1 - Math.max(0, Math.max(ax, ay) - 1) / 0.7);
        const u = this.mRays.uniforms;
        u.tColor.value = this.rtScene.texture; u.tDepth.value = this.rtScene.depthTexture;
        u.uSunUV.value.set(this._v.x * 0.5 + 0.5, this._v.y * 0.5 + 0.5); u.uAspect.value = this.w / this.h;
        this.pass(this.mRays, this.rtRays);
      }
    }

    // bloom chain
    const d = this.mDown.uniforms;
    let src = this.rtLit;
    for (let i = 0; i < this.down.length; i++) {
      d.tSrc.value = src.texture; d.uTexel.value.set(1 / src.width, 1 / src.height); d.uThresh.value = i === 0 ? 1.15 : 0;
      this.pass(this.mDown, this.down[i]); src = this.down[i];
    }
    const u = this.mUp.uniforms;
    let low = this.down[this.down.length - 1];
    for (let i = this.down.length - 2; i >= 0; i--) {
      u.tSrc.value = low.texture; u.tAdd.value = this.down[i].texture; u.uTexel.value.set(1 / low.width, 1 / low.height);
      this.pass(this.mUp, this.up[i]); low = this.up[i];
    }
    // anamorphic streak from the quarter-res bright buffer
    const s = this.mStreak.uniforms;
    s.tSrc.value = this.down[1].texture; s.uDir.value.set(2.0 / this.rtS0.width, 0); this.pass(this.mStreak, this.rtS0);
    s.tSrc.value = this.rtS0.texture; s.uDir.value.set(6.5 / this.rtS0.width, 0); this.pass(this.mStreak, this.rtS1);

    const c = this.mComp.uniforms;
    c.tLit.value = this.rtLit.texture; c.tBloom.value = this.up[0].texture; c.tStreak.value = this.rtS1.texture;
    c.tRays.value = rays > 0 ? this.rtRays.texture : this.black; c.uRays.value = rays * 0.9; c.uRayCol.value.copy(o.rayCol);
    c.uExposure.value = o.exposure;
    this.pass(this.mComp, this.rtLDR);

    const fi = this.mFinal.uniforms;
    fi.tLDR.value = this.rtLDR.texture; fi.uTexel.value.set(1 / this.w, 1 / this.h); fi.uTime.value = o.time;
    fi.uFade.value = o.fade; fi.uWhite.value = o.white; fi.uGrain.value = o.grain;
    this.pass(this.mFinal, null);
  }
}
