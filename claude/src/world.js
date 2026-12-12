// The world of TESSERA-9. Everything here is driven by one state object, so the
// film (camera on rails) and the game (camera in your hands) see the same place.
import * as THREE from 'three';
import { noise2, fbm2, ridged2, mulberry, clamp, lerp, smooth } from './noise.js';
import { NOISE_GLSL, GLYPH_GLSL, SKY_GLSL } from './shaders.js';

export const CY = 255;               // height of the armillary's centre
export const CRATER_DEPTH = 250;
export const LAND = { x: 140, z: 1780 };
export const WRECK = { x: 1560, z: 620, rot: 0.6 };
export const STELE_R = 950, STELE_H = 150;
export const STELES = Array.from({ length: 12 }, (_, i) => {
  const a = (i + 1) * Math.PI / 6;
  return { n: i + 1, x: STELE_R * Math.sin(a), z: -STELE_R * Math.cos(a) };
});
export const THIRTEEN = { x: LAND.x - 64, z: LAND.z - 38 };
export const RINGS = [{ R: 520, w: 40, t: 16 }, { R: 440, w: 30, t: 12 }, { R: 360, w: 24, t: 10 }];

export function dirFromAzEl(azDeg, elDeg, out = new THREE.Vector3()) {
  const a = azDeg * Math.PI / 180, e = elDeg * Math.PI / 180;
  return out.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
}
export const PLANET_DIR = dirFromAzEl(312, 31);

// ---------------------------------------------------------------- terrain
export function groundH(x, z) {
  const r = Math.hypot(x, z);
  const wx = x * 0.8 + z * 0.6, wz = -x * 0.6 + z * 0.8;
  let d1 = 1 - Math.abs(noise2(wx * 0.0017, wz * 0.0008)); d1 *= d1;
  let d2 = 1 - Math.abs(noise2(wx * 0.0046 + 31.7, wz * 0.0023 + 9.1)); d2 *= d2;
  const dune = d1 * 44 + d2 * 12 + fbm2(x * 0.011, z * 0.011, 3) * 3.0;
  let amp = (0.12 + 0.88 * smooth(560, 900, r)) * smooth(60, 300, r);
  const dl = Math.hypot(x - LAND.x, z - LAND.z);
  amp *= 0.05 + 0.95 * smooth(80, 420, dl);
  if (r > 790 && r < 1110) {
    for (let i = 0; i < 12; i++) {
      const ds = Math.hypot(x - STELES[i].x, z - STELES[i].z);
      if (ds < 160) amp *= 0.15 + 0.85 * smooth(25, 160, ds);
    }
  }
  let h = dune * amp;
  h += fbm2(x * 0.00045 + 5.3, z * 0.00045 - 2.1, 3) * 70 * smooth(900, 2800, r);
  h -= CRATER_DEPTH * (1 - smooth(70, 640, r));
  h += 38 * Math.exp(-(((r - 700) / 120) ** 2)) * (0.65 + 0.35 * noise2(x * 0.004, z * 0.004));
  if (r < 700 && r > 60) {
    const a = Math.atan2(z, x);
    h += Math.sin(a * 30 + noise2(r * 0.012, a * 2.0) * 2.5) * 3.5 * smooth(80, 260, r) * (1 - smooth(480, 680, r));
  }
  if (r > 1900) {
    const mm = fbm2(x * 0.00042 + 11.3, z * 0.00042 + 4.7, 4);
    let mask = smooth(2100, 2900, r) * (1 - smooth(6000, 8000, r));
    if (z > 500) mask *= smooth(600, 1500, Math.abs(x));      // keep the southern approach open
    h += (smooth(0.16, 0.23, mm) * 180 + smooth(0.30, 0.36, mm) * 110) * mask;
  }
  if (r > 4200) {
    const m = ridged2(x * 0.00017 + 3.3, z * 0.00017 + 7.7, 3);
    h += m * m * 3200 * smooth(4800, 13000, r);
  }
  return h;
}

export const WELL_Y = groundH(0, 0);
export function floorAt(x, z) {
  const g = groundH(x, z);
  return (x * x + z * z < 62 * 62) ? Math.max(g, WELL_Y + 3) : g;
}

export const SITES = [
  { id: 'landing', name: '着陆场', en: 'LANDING SITE', x: LAND.x, z: LAND.z, h: 16 },
  { id: 'steles', name: '碑林 · 第六碑', en: 'THE STELES', x: 0, z: 950, h: 160 },
  { id: 'wreck', name: '沉船', en: 'THE WRECK', x: WRECK.x, z: WRECK.z, h: 80 },
  { id: 'armillary', name: '浑仪', en: 'THE ARMILLARY', x: 0, z: 705, h: 20 },
  { id: 'well', name: '心井', en: 'THE WELL', x: 0, z: 0, h: 14 },
  { id: 'twelfth', name: '第十二碑', en: 'THE TWELFTH', x: 0, z: -950, h: 160 },
];

// ------------------------------------------------- material patch helper
function patch(mat, o) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, o.uniforms || {});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vNrmW; varying vec3 vLocal; varying vec3 vNrmL;\n' + (o.vDecl || ''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wp4 = vec4(transformed, 1.0); vec3 wn3 = normal;
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4; wn3 = mat3(instanceMatrix) * wn3;
        #endif
        vWPos = (modelMatrix * wp4).xyz; vNrmW = normalize(mat3(modelMatrix) * wn3); vLocal = position; vNrmL = normal;
        ` + (o.vMain || ''));
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vNrmW; varying vec3 vLocal; varying vec3 vNrmL;\n' + NOISE_GLSL + (o.fDecl || ''));
    if (o.fColor) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.fColor);
    if (o.fRough) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + o.fRough);
    if (o.fNormal) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.fNormal);
    if (o.fEmis) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + o.fEmis);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => o.key;
  return mat;
}

function strut(p0, p1, r, mat, r2 = r) {
  const d = new THREE.Vector3().subVectors(p1, p0);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, d.length(), 8), mat);
  m.position.copy(p0).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

function bandRing(R, w, t, seg = 256) {
  const hw = w / 2, ht = t / 2, b = Math.min(hw, ht) * 0.4;
  const pts = [[R + hw, -ht + b], [R + hw, ht - b], [R + hw - b, ht], [R - hw + b, ht], [R - hw, ht - b], [R - hw, -ht + b], [R - hw + b, -ht], [R + hw - b, -ht], [R + hw, -ht + b]]
    .map(p => new THREE.Vector2(p[0], p[1]));
  return new THREE.LatheGeometry(pts, seg);
}

const sunTintJS = (e, out) => { const k = smooth(-0.03, 0.38, e); return out.setRGB(1.0, lerp(0.36, 0.94, k), lerp(0.10, 0.86, k)); };

// ====================================================================== World
export class World {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.U = {
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uStorm: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 },
      uPlanetDir: { value: PLANET_DIR.clone() }, uRingGlow: { value: 0.1 }, uGlowCol: { value: new THREE.Color(0.40, 0.80, 1.0) },
      uCore: { value: 0 }, uVein: { value: 0 }, uPillar: { value: 0 }, uBeam: { value: 0 }, uSunI: { value: 10 },
      uSteleP: { value: Array.from({ length: 13 }, () => new THREE.Vector3(0, 0, 0)) }, uSteleC: { value: Array.from({ length: 13 }, () => new THREE.Color(0, 0, 0)) },
    };
    this.keyDir = new THREE.Vector3(0, 1, 0);
    this.sunColor = new THREE.Color(1, 1, 1);
    this.dustColor = new THREE.Color(0.5, 0.4, 0.3);
    this.exposure = 1; this.fogDensity = 6e-5; this.fogHeight = 420; this.sunVis = 0;
    this.ringOff = 0; this.stelePulse = new Float32Array(13); this.awaken = 0; this.landerLights = 1;
    this.flash = 0; this.flashT = 0; this.thunder = false;
    this._envKey = ''; this._envT = -10; this._envRT = null;
    this._v = new THREE.Vector3(); this._c = new THREE.Color();

    this.buildLights();
    this.buildSky();
    this.buildTerrain();
    this.buildArmillary();
    this.buildSteles();
    this.buildWell();
    this.buildLander();
    this.buildAstronaut();
    this.buildWreck();
    this.buildRocks();
    this.buildParticles();
    this.buildStormWall();
  }

  // ------------------------------------------------------------- lights
  buildLights() {
    const key = this.key = new THREE.DirectionalLight(0xffffff, 10);
    key.castShadow = true; key.shadow.mapSize.set(4096, 4096);
    key.shadow.bias = -0.00006;
    this.scene.add(key, key.target);
    this.flashLight = new THREE.DirectionalLight(0xaec4ff, 0); this.flashLight.position.set(-0.4, 1, 0.5);
    this.scene.add(this.flashLight);
    this.coreLight = new THREE.PointLight(0x9fdcff, 0, 0, 2); this.coreLight.position.set(0, CY, 0);
    this.scene.add(this.coreLight);
    this.fill = new THREE.HemisphereLight(0xffffff, 0x554433, 0.0);
    this.scene.add(this.fill);
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
  }

  // ---------------------------------------------------------------- sky
  buildSky() {
    const U = this.U;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uSunDir: U.uSunDir, uStorm: U.uStorm, uFlash: U.uFlash, uTime: U.uTime, uPlanetDir: U.uPlanetDir },
      side: THREE.BackSide, depthWrite: false,
      vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4(position*100.0 + cameraPosition, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: /* glsl */`
        varying vec3 vDir; uniform float uTime; uniform vec3 uPlanetDir;
        ${NOISE_GLSL}
        ${SKY_GLSL}
        float stars(vec3 d){
          vec3 p = d*190.0; vec3 i = floor(p); vec3 f = fract(p) - 0.5;
          float h = hash13(i);
          vec3 o = (vec3(hash13(i+11.1), hash13(i+23.7), hash13(i+37.3)) - 0.5) * 0.7;
          float r = length(f - o);
          return smoothstep(0.972, 1.0, h) * smoothstep(0.17, 0.0, r) * (0.6 + 2.4*fract(h*917.3));
        }
        void main(){
          vec3 d = normalize(vDir);
          float e = uSunDir.y; float mu = dot(d, uSunDir);
          vec3 col = skyBase(d);
          float day = smoothstep(-0.08, 0.26, e);
          float night = 1.0 - smoothstep(-0.14, 0.08, e);
          float tw = exp(-(e*e)/0.045);
          float clear = 1.0 - uStorm;
          float up = smoothstep(-0.01, 0.10, d.y);
          // gas giant + rings
          vec3 pc = uPlanetDir; float R = 0.105;
          float b = dot(d, pc); float disc = b*b - (1.0 - R*R);
          float pm = 0.0; vec3 pcol = vec3(0.0); float tS = 1e9;
          vec3 ax = normalize(vec3(0.38, 0.90, 0.20));
          float pdim = mix(0.22, 1.0, day);
          if (disc > 0.0 && b > 0.0) {
            tS = b - sqrt(disc);
            vec3 n = normalize(d*tS - pc);
            float lat = dot(n, ax);
            float lon = dot(n, normalize(cross(ax, pc)));
            float bands = 0.5 + 0.5*sin(lat*26.0 + fbm3(vec2(lat*9.0, lon*2.0))*3.5);
            bands = mix(bands, fbm3(vec2(lat*30.0, lon*3.0 + 1.7)), 0.4);
            vec3 base = mix(vec3(0.50,0.36,0.26), vec3(0.86,0.78,0.64), bands);
            base = mix(base, vec3(0.62,0.30,0.20), smoothstep(0.035, 0.0, length(vec2(lat+0.22, lon-0.3)*vec2(1.0,0.45))));
            float lam = max(dot(n, uSunDir)*0.9 + 0.1, 0.0);
            float rim = pow(1.0 - max(dot(n, -d), 0.0), 3.0);
            pcol = (base*lam*0.62 + vec3(0.30,0.45,0.70)*rim*lam*0.3 + base*0.004) * pdim;
            pm = smoothstep(0.0, 0.0005, disc);
          }
          float dn = dot(d, ax); float ringA = 0.0; vec3 rcol = vec3(0.0);
          if (abs(dn) > 1e-4) {
            float tR = dot(pc, ax)/dn;
            if (tR > 0.0) {
              vec3 q = d*tR - pc; float rr = length(q)/R;
              if (rr > 1.32 && rr < 2.45 && !(tR > tS && pm > 0.5)) {
                float s = fbm3(vec2(rr*22.0, 1.7));
                float a = smoothstep(1.32, 1.40, rr) * smoothstep(2.45, 2.30, rr) * (0.30 + 0.70*s);
                a *= 1.0 - 0.85*smoothstep(0.05, 0.0, abs(rr - 1.92));
                // planet shadow on the ring
                float sh = 1.0; vec3 toS = uSunDir; float bb = dot(q, toS); float cc = dot(q,q) - R*R;
                if (bb < 0.0 && bb*bb - cc > 0.0) sh = 0.15;
                ringA = a*0.75; rcol = vec3(0.82,0.74,0.62) * (0.20 + 0.50*abs(dot(uSunDir, ax))) * sh * pdim;
              }
            }
          }
          if (night > 0.0 && d.y > -0.02) {
            float s = stars(d); float tint = hash13(floor(d*190.0) + 5.0);
            col += mix(vec3(0.72,0.84,1.0), vec3(1.0,0.84,0.68), tint) * s * night * up * clear * 1.8 * (1.0 - pm) * (1.0 - ringA);
            // faint galactic band
            float band = exp(-pow(dot(d, normalize(vec3(0.3,0.5,-0.8)))*3.2, 2.0));
            col += vec3(0.010,0.012,0.020) * band * fbm(d.xz*6.0 + d.y*4.0) * night * up * clear * (1.0 - pm);
          }
          col = mix(col, pcol + col*day*0.55, pm*up);
          col = mix(col, rcol + col*(0.35 + 0.3*day), ringA*up);
          // high cirrus
          if (d.y > 0.0) {
            vec2 cp = d.xz / (d.y + 0.13) * vec2(0.55, 1.5);
            cp += vec2(uTime*0.0035, uTime*0.0012);
            float c = fbm(cp*0.9 + vec2(fbm3(cp*0.4 + 3.1)*1.7, 0.0));
            c = smoothstep(0.46, 0.80, c) * smoothstep(0.0, 0.10, d.y) * clear;
            vec3 sc = sunTint(e)*sunFade(e);
            vec3 cc = sc*(0.22 + 1.5*pow(max(mu, 0.0), 5.0))*(0.45 + 0.55*tw) + skyBase(vec3(0.0,1.0,0.0))*1.3 + vec3(0.006,0.007,0.011);
            col = mix(col, cc, c*0.62);
          }
          // sun disk
          float disk = smoothstep(0.99990, 0.99996, mu);
          col += sunTint(e) * smoothstep(-0.03, 0.02, e) * disk * 70.0 * (1.0 - uStorm*0.985);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat);
    sky.frustumCulled = false; sky.renderOrder = -10;
    this.scene.add(sky);

    // tiny scene used only to bake the image-based lighting probe
    this.envScene = new THREE.Scene();
    const envMat = new THREE.ShaderMaterial({
      uniforms: { uSunDir: U.uSunDir, uStorm: U.uStorm, uFlash: U.uFlash, uSunI: U.uSunI, uCore: U.uCore },
      side: THREE.BackSide,
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        varying vec3 vDir; uniform float uSunI; uniform float uCore;
        ${SKY_GLSL}
        void main(){
          vec3 d = normalize(vDir);
          vec3 sk = skyBase(vec3(d.x, abs(d.y), d.z));
          vec3 e3 = sunTint(uSunDir.y) * max(uSunDir.y, 0.0) * uSunI * 0.318;
          vec3 grd = vec3(0.42,0.29,0.18) * (e3 + skyBase(vec3(0.0,1.0,0.0))*0.9 + skyBase(vec3(d.x,0.06,d.z))*0.25);
          grd += vec3(0.05,0.10,0.14) * uCore;
          gl_FragColor = vec4(mix(grd, sk, smoothstep(-0.07, 0.04, d.y)), 1.0);
        }`,
    });
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), envMat));
  }

  updateEnv(time, force) {
    const U = this.U;
    const key = [U.uSunDir.value.x.toFixed(2), U.uSunDir.value.y.toFixed(2), U.uSunDir.value.z.toFixed(2), U.uStorm.value.toFixed(1), U.uCore.value.toFixed(1), U.uSunI.value.toFixed(0)].join(',');
    if (!force && (key === this._envKey || time - this._envT < 0.3)) return;
    this._envKey = key; this._envT = time;
    const f = U.uFlash.value; U.uFlash.value = 0;
    const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 20);
    U.uFlash.value = f;
    this.scene.environment = rt.texture;
    if (this._envRT) this._envRT.dispose();
    this._envRT = rt;
  }

  // ------------------------------------------------------------ terrain
  buildTerrain() {
    const N = 720, V = N + 1;
    const warp = u => 2700 * u + 26000 * Math.pow(u, 7);
    const xs = new Float32Array(V);
    for (let i = 0; i < V; i++) xs[i] = warp(i / N * 2 - 1);
    const pos = new Float32Array(V * V * 3), mask = new Float32Array(V * V * 3);
    let p = 0;
    for (let j = 0; j < V; j++) {
      const z = xs[j];
      for (let i = 0; i < V; i++) {
        const x = xs[i];
        pos[p] = x; pos[p + 1] = groundH(x, z); pos[p + 2] = z;
        const r = Math.hypot(x, z);
        mask[p] = 1 - smooth(540, 730, r);
        mask[p + 1] = 1 - smooth(70, 300, Math.hypot(x - LAND.x, z - LAND.z));
        mask[p + 2] = 0;
        p += 3;
      }
    }
    const idx = new Uint32Array(N * N * 6);
    let q = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * V + i, b = a + V, c = a + 1, d = b + 1;
      idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = b; idx[q++] = d; idx[q++] = c;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aMask', new THREE.BufferAttribute(mask, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60000);

    const mat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0 }), {
      key: 'terrain', uniforms: { uSteleP: this.U.uSteleP, uSteleC: this.U.uSteleC },
      vDecl: 'attribute vec3 aMask; varying vec3 vMask;', vMain: 'vMask = aMask;',
      fDecl: 'varying vec3 vMask; uniform vec3 uSteleP[13]; uniform vec3 uSteleC[13];',
      fEmis: /* glsl */`
        vec3 sgl = vec3(0.0);
        for (int i = 0; i < 13; i++) { vec2 dd = vWPos.xz - uSteleP[i].xy; sgl += uSteleC[i] * (uSteleP[i].z / (1.0 + dot(dd, dd)*0.0007)); }
        totalEmissiveRadiance += sgl * (diffuseColor.rgb*0.6 + 0.02);`,
      fColor: /* glsl */`
        vec3 wp = vWPos; float cdist = length(cameraPosition - wp);
        vec3 gN = normalize(vNrmW);
        float slope = 1.0 - gN.y;
        float n1 = fbm(wp.xz*0.0035); float n2 = fbm(wp.xz*0.045 + 7.0); float n3 = vnoise(wp.xz*0.9);
        vec3 sand = mix(vec3(0.40,0.245,0.135), vec3(0.60,0.42,0.26), n1) * (0.84 + 0.30*n2) * (0.94 + 0.12*n3);
        float strata = fbm(vec2(wp.y*0.11 + n2*1.5, n1*4.0));
        vec3 rock = mix(vec3(0.17,0.115,0.085), vec3(0.36,0.25,0.17), strata);
        float rockF = smoothstep(0.10, 0.28, slope + (n2 - 0.5)*0.14);
        vec3 alb = mix(sand, rock, rockF);
        vec3 glass = mix(vec3(0.035,0.032,0.036), vec3(0.12,0.095,0.08), n2*n2*1.6);
        float crF = vMask.x * (0.8 + 0.2*n1);
        alb = mix(alb, glass, crF);
        float crk = smoothstep(0.035, 0.0, abs(vnoise(wp.xz*0.42) - 0.5)) * (1.0 - smoothstep(30.0, 140.0, cdist));
        vec3 salt = vec3(0.60,0.54,0.46) * (0.82 + 0.25*n2) * (1.0 - 0.55*crk);
        alb = mix(alb, salt, vMask.y);
        diffuseColor.rgb = alb;`,
      fRough: `roughnessFactor = mix(0.94, mix(0.78, 0.26, smoothstep(0.35, 0.7, n2)), crF);`,
      fNormal: /* glsl */`
        float nf = 1.0 - smoothstep(10.0, 70.0, cdist);
        float warpv = fbm3(wp.xz*0.07)*7.0;
        float rph = dot(wp.xz, vec2(0.8,0.6))*5.2 + warpv*3.0;
        float sandF = (1.0 - rockF)*(1.0 - crF)*(1.0 - vMask.y);
        vec2 g1 = vec2(0.8,0.6) * cos(rph) * 0.20 * nf * sandF;
        float e1 = 0.4;
        float b0 = fbm3(wp.xz*0.33), bx = fbm3((wp.xz + vec2(e1,0.0))*0.33), bz = fbm3((wp.xz + vec2(0.0,e1))*0.33);
        float mf = 1.0 - smoothstep(80.0, 500.0, cdist);
        vec2 g2 = vec2(bx - b0, bz - b0)/e1 * mf * (0.5 + rockF*2.2 + crF*1.2);
        float e2 = 6.0;
        float c0 = fbm3(wp.xz*0.02), cx = fbm3((wp.xz + vec2(e2,0.0))*0.02), cz = fbm3((wp.xz + vec2(0.0,e2))*0.02);
        vec2 g3 = vec2(cx - c0, cz - c0)/e2 * 6.0 * (0.4 + rockF);
        vec3 nW = normalize(gN + vec3(-(g1.x + g2.x + g3.x), 0.0, -(g1.y + g2.y + g3.y)));
        normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.terrain = mesh;
  }

  // ---------------------------------------------------------- armillary
  buildArmillary() {
    const U = this.U;
    const root = new THREE.Group(); root.position.set(0, CY, 0);
    const tilt = new THREE.Group(); tilt.rotation.x = THREE.MathUtils.degToRad(60);
    root.add(tilt);
    const mk = (i) => {
      const { R, w, t } = RINGS[i];
      const m = patch(new THREE.MeshStandardMaterial({ color: 0x8c7862, metalness: 0.92, roughness: 0.45 }), {
        key: 'ring',
        uniforms: { uGlow: U.uRingGlow, uGlowCol: U.uGlowCol, uRR: { value: R }, uRW: { value: w }, uPanels: { value: Math.round(R * 0.22) }, uTime: U.uTime },
        fDecl: 'uniform float uGlow; uniform vec3 uGlowCol; uniform float uRR; uniform float uRW; uniform float uPanels; uniform float uTime;\n' + GLYPH_GLSL,
        fColor: /* glsl */`
          float ang = atan(vLocal.z, vLocal.x); float rad = length(vLocal.xz);
          float pc = ang / 6.2831853 * uPanels; float pid = floor(pc); float pf = fract(pc);
          float ph = hash12(vec2(pid, uRR));
          float seam = smoothstep(0.0, 0.025, pf) * smoothstep(1.0, 0.975, pf);
          float rr = (rad - uRR) / (uRW*0.5);
          float groove = smoothstep(0.05, 0.0, abs(abs(rr) - 0.66));
          float wear = fbm(vec2(ang*46.0, rad*0.13 + vLocal.y*0.3));
          float face = step(0.5, abs(vNrmL.y));
          diffuseColor.rgb *= mix(0.5, 1.12, ph) * mix(0.4, 1.0, seam) * (1.0 - groove*0.55) * (0.62 + 0.7*wear);
          float gaa = clamp(1.0 - fwidth(pc)*14.0, 0.0, 1.0);
          float gl = glyph(vec2(pc*5.0, rr*1.6 + 2.0), uRR) * step(abs(rr), 0.55) * face * gaa;
          diffuseColor.rgb *= 1.0 - 0.5*gl;`,
        fRough: `roughnessFactor = clamp(0.26 + 0.45*wear + 0.2*ph, 0.18, 0.95);`,
        fEmis: /* glsl */`
          float dash = step(0.3, fract(pc*3.0 + ph*3.0));
          float trk = smoothstep(0.045, 0.0, abs(abs(rr) - 0.66)) * face;
          float run = 0.6 + 0.4*sin(ang*24.0 - uTime*1.6);
          totalEmissiveRadiance += uGlowCol * uGlow * (trk*dash*5.0*run + gl*2.2);`,
      });
      const mesh = new THREE.Mesh(bandRing(R, w, t), m);
      mesh.castShadow = true; mesh.receiveShadow = true;
      return mesh;
    };
    const metal = new THREE.MeshStandardMaterial({ color: 0x6b5a48, metalness: 0.9, roughness: 0.5 });
    const outer = mk(0); tilt.add(outer);
    // hour teeth on the outer ring
    const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(9, 14, 4), metal, 144);
    const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), sc = new THREE.Vector3(), pp = new THREE.Vector3();
    for (let i = 0; i < 144; i++) {
      const a = i / 144 * Math.PI * 2, big = i % 12 === 0;
      pp.set(Math.cos(a) * (RINGS[0].R + 22), 0, Math.sin(a) * (RINGS[0].R + 22));
      qq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a);
      sc.set(big ? 3.2 : 1, big ? 2.2 : 1, big ? 2.4 : 1);
      teeth.setMatrixAt(i, m4.compose(pp, qq, sc));
    }
    teeth.castShadow = true; tilt.add(teeth);
    // gimbal: mid ring pivots on the outer ring's X diameter, inner ring on the mid ring's Z diameter
    const mid = new THREE.Group(); tilt.add(mid);
    mid.add(mk(1));
    const inner = new THREE.Group(); mid.add(inner);
    inner.add(mk(2));
    for (const s of [-1, 1]) {
      tilt.add(strut(new THREE.Vector3(s * 425, 0, 0), new THREE.Vector3(s * 535, 0, 0), 7, metal));
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(26, 30, 46), metal); c1.position.set(s * 520, 0, 0); c1.castShadow = true; tilt.add(c1);
      mid.add(strut(new THREE.Vector3(0, 0, s * 348), new THREE.Vector3(0, 0, s * 452), 5.5, metal));
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(34, 22, 20), metal); c2.position.set(0, 0, s * 440); c2.castShadow = true; mid.add(c2);
      inner.add(strut(new THREE.Vector3(s * 72, 0, 0), new THREE.Vector3(s * 350, 0, 0), 1.6, metal));
    }
    const cage = new THREE.Group(); inner.add(cage);
    const cageRing = new THREE.Mesh(bandRing(70, 6, 4, 96), metal); cageRing.castShadow = true; cage.add(cageRing);
    const cage2 = new THREE.Mesh(bandRing(54, 4, 3, 96), metal); cage2.rotation.x = Math.PI / 2; cage.add(cage2);
    const coreMat = patch(new THREE.MeshStandardMaterial({ color: 0x15171c, metalness: 0.7, roughness: 0.28 }), {
      key: 'core', uniforms: { uCore: U.uCore, uGlowCol: U.uGlowCol, uTime: U.uTime },
      fDecl: 'uniform float uCore; uniform vec3 uGlowCol; uniform float uTime;',
      fEmis: /* glsl */`
        vec3 lp = normalize(vLocal);
        float cr = smoothstep(0.035, 0.0, abs(fbm(lp.xy*5.0 + lp.z*3.0) - 0.5));
        float beat = 0.55 + 0.45*pow(0.5 + 0.5*sin(uTime*3.14159), 6.0);
        totalEmissiveRadiance += uGlowCol * (cr*0.9*beat + uCore*uCore*46.0) + vec3(1.0)*uCore*uCore*uCore*30.0;`,
    });
    const core = new THREE.Mesh(new THREE.SphereGeometry(26, 48, 32), coreMat);
    inner.add(core);
    this.scene.add(root);
    this.arm = { root, tilt, mid, inner, cage, core };

    // pillar of light + lower beam from the Well to the core
    const beamMat = (uni, k) => new THREE.ShaderMaterial({
      uniforms: { uA: uni, uTime: U.uTime, uCol: { value: new THREE.Color(0.38, 0.74, 1.0).multiplyScalar(k) } },
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`
        varying vec3 vN; varying vec3 vV; varying vec3 vP; uniform float uA; uniform float uTime; uniform vec3 uCol;
        ${NOISE_GLSL}
        void main(){
          float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
          float a = atan(vP.z, vP.x);
          float st = 0.55 + 0.45*vnoise(vec2(a*5.0, vP.y*0.006 - uTime*2.2));
          gl_FragColor = vec4(uCol * f * st * uA, 1.0);
        }`,
    });
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(70, 20, 30000, 40, 1, true), beamMat(U.uPillar, 5.0));
    pillar.position.set(0, CY + 15000, 0); pillar.frustumCulled = false; this.scene.add(pillar);
    const halo = new THREE.Mesh(new THREE.CylinderGeometry(260, 80, 30000, 40, 1, true), beamMat(U.uPillar, 0.5));
    halo.position.copy(pillar.position); halo.frustumCulled = false; this.scene.add(halo);
    const bh = CY - (WELL_Y + 3);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(7, 3.2, bh, 24, 1, true), beamMat(U.uBeam, 9.0));
    beam.position.set(0, WELL_Y + 3 + bh / 2, 0); this.scene.add(beam);
  }

  ringAngles(T) {
    const Tc = Math.min(T, 97);
    const th = (w, a) => { let v = w * Tc; if (Tc > 73.5) v += 0.5 * a * (Tc - 73.5) ** 2; return v; };
    let m = th(0.05, 0.0149) + 0.9 + this.ringOff;
    let i = th(-0.083, -0.022) + 2.1 - this.ringOff * 1.6;
    if (T > 97) {
      const u = clamp((T - 97) / 3.6, 0, 1), k = 1 - (1 - u) ** 3;
      const tm = Math.ceil(m / Math.PI + 1) * Math.PI, ti = Math.floor(i / Math.PI - 1) * Math.PI;
      m += (tm - m) * k; i += (ti - i) * k;
    }
    return [m, i];
  }
  setRings(T, time) {
    const [m, i] = this.ringAngles(T);
    this.arm.mid.rotation.x = m; this.arm.inner.rotation.z = i;
    this.arm.cage.rotation.x = time * 0.4 + this.ringOff * 3;
  }
  // world position of a point on the mid ring at film time T (used to line the sun up for the eclipse shot)
  midRingPoint(T, ang, out) {
    const off = this.ringOff; this.ringOff = 0;
    this.setRings(T, 0); this.ringOff = off;
    this.arm.root.updateMatrixWorld(true);
    return this.arm.mid.localToWorld(out.set(Math.cos(ang) * RINGS[1].R, 0, Math.sin(ang) * RINGS[1].R));
  }

  // -------------------------------------------------------------- steles
  buildSteles() {
    const U = this.U;
    const geo = new THREE.CylinderGeometry(7, 20, STELE_H, 3, 10, false).toNonIndexed();
    geo.translate(0, STELE_H / 2, 0); geo.computeVertexNormals();
    const hues = [0.52, 0.09, 0.58, 0.30, 0.12, 0.47, 0.02, 0.62, 0.78, 0.15, 0.55, 0.53, 0.0];
    this.steles = [];
    const make = (i, x, z) => {
      const twelfth = i === 11;
      const uni = {
        uSeed: { value: 3.7 + i * 5.13 }, uGlowS: { value: 0.2 }, uInscribe: { value: twelfth ? 0 : 1 }, uSmooth: { value: twelfth ? 1 : 0 },
        uColS: { value: new THREE.Color().setHSL(hues[i], i === 12 ? 0.0 : 0.75, 0.6) }, uTime: U.uTime,
        uSunDir: U.uSunDir, uStorm: U.uStorm, uFlash: U.uFlash, uSunI: U.uSunI,
      };
      if (twelfth) uni.uColS.value.setRGB(1.0, 0.86, 0.62);
      if (i === 12) uni.uColS.value.setRGB(1.0, 0.25, 0.16);
      const mat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: twelfth ? 0.9 : 0.25, roughness: 0.6 }), {
        key: 'stele', uniforms: uni,
        fDecl: 'uniform float uSeed; uniform float uGlowS; uniform float uInscribe; uniform float uSmooth; uniform vec3 uColS; uniform float uTime; uniform float uSunI;\n' + GLYPH_GLSL + SKY_GLSL,
        fColor: /* glsl */`
          vec3 tng = normalize(cross(vec3(0.0,1.0,0.0), vNrmL));
          float gu = dot(vLocal, tng);
          vec2 gp = vec2(gu/1.7, vLocal.y/3.4);
          float gaa = clamp(1.0 - fwidth(gp.x)*2.4, 0.0, 1.0);
          float hw = mix(20.0, 7.0, vLocal.y/150.0)*0.866;
          float fm = smoothstep(hw - 0.8, hw - 3.2, abs(gu)) * step(0.3, abs(vNrmL.y) < 0.9 ? 1.0 : 0.0);
          float rowOn = step(0.5, mod(floor(gp.y), 7.0));
          float ins = step(vLocal.y, uInscribe*150.0);
          float gly = glyph(gp, uSeed) * fm * rowOn * gaa * ins;
          float dyI = abs(vLocal.y - uInscribe*150.0);
          float front = (smoothstep(0.55, 0.0, dyI) + 0.03*smoothstep(3.5, 0.0, dyI)) * step(0.002, uInscribe) * step(uInscribe, 0.998) * fm;
          float sv = fbm(vec2(gu*0.12 + uSeed, vLocal.y*0.05));
          vec3 stone = mix(vec3(0.075,0.075,0.082), vec3(0.17,0.155,0.14), sv);
          stone = mix(stone, vec3(0.040,0.044,0.052), uSmooth);
          diffuseColor.rgb = stone * (1.0 - 0.65*gly);`,
        fRough: `roughnessFactor = mix(mix(0.48, 0.80, sv), 0.07 + 0.25*gly, uSmooth);`,
        fEmis: /* glsl */`
          float pulse = 0.72 + 0.28*sin(uTime*1.3 + vLocal.y*0.07 + uSeed);
          totalEmissiveRadiance += uColS * (gly * uGlowS * pulse * 3.4 + front * 7.0);
          if (uSmooth > 0.5) {
            // a true mirror: evaluate the same analytic sky the dome uses, along the reflected ray
            vec3 Vw = normalize(vWPos - cameraPosition); vec3 Nw = normalize(vNrmW); vec3 Rw = reflect(Vw, Nw);
            float hz = smoothstep(-0.02, 0.02, Rw.y + (fbm(vec2(atan(Rw.z, Rw.x)*7.0, 1.7)) - 0.5)*0.07);
            vec3 skyR = skyBase(vec3(Rw.x, max(Rw.y, 0.0), Rw.z));
            vec3 gndR = vec3(0.50,0.38,0.26) * (uSunI*max(uSunDir.y, 0.0)*0.28 + skyBase(vec3(0.0,1.0,0.0))*1.1 + 0.003);
            float fres = 0.60 + 0.40*pow(1.0 - max(dot(-Vw, Nw), 0.0), 5.0);
            float pol = 0.90 + 0.10*fbm(vec2(gu*2.6, vLocal.y*0.12));
            totalEmissiveRadiance += mix(gndR, skyR, hz) * fres * pol * (1.0 - 0.85*gly);
          }`,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, groundH(x, z) - 10, z);
      mesh.rotation.y = Math.atan2(x, z);
      mesh.castShadow = true; mesh.receiveShadow = true;
      this.scene.add(mesh);
      U.uSteleP.value[i].set(x, z, 0); U.uSteleC.value[i].copy(uni.uColS.value);
      return { mesh, uni };
    };
    for (let i = 0; i < 12; i++) this.steles.push(make(i, STELES[i].x, STELES[i].z));
    const t13 = make(12, THIRTEEN.x, THIRTEEN.z);
    t13.mesh.scale.setScalar(0.72); t13.mesh.rotation.y = 0.5; t13.mesh.visible = false;
    this.thirteen = t13; this.thirteenY = groundH(THIRTEEN.x, THIRTEEN.z);
  }

  // ---------------------------------------------------------------- well
  buildWell() {
    const U = this.U;
    const g = new THREE.Group(); g.position.set(0, WELL_Y, 0);
    const daisMat = patch(new THREE.MeshStandardMaterial({ color: 0x4a4038, metalness: 0.9, roughness: 0.4 }), {
      key: 'dais', uniforms: { uGlow: U.uRingGlow, uGlowCol: U.uGlowCol, uTime: U.uTime },
      fDecl: 'uniform float uGlow; uniform vec3 uGlowCol; uniform float uTime;',
      fColor: /* glsl */`
        float rad = length(vLocal.xz); float ang = atan(vLocal.z, vLocal.x);
        float rings = smoothstep(0.08, 0.0, abs(fract(rad/6.0) - 0.5) - 0.42);
        float spokes = smoothstep(0.012, 0.0, abs(fract(ang/6.2831853*12.0) - 0.5) - 0.485) * step(18.0, rad);
        float wv = fbm(vec2(ang*20.0, rad*0.4));
        diffuseColor.rgb *= (0.55 + 0.7*wv) * (1.0 - 0.5*rings);`,
      fRough: `roughnessFactor = 0.25 + 0.5*wv;`,
      fEmis: `totalEmissiveRadiance += uGlowCol * uGlow * (rings*0.0 + spokes*3.0 + smoothstep(0.1, 0.0, abs(rad - 18.0))*4.0 + smoothstep(0.12, 0.0, abs(rad - 58.0))*3.0) * step(0.5, vNrmL.y);`,
    });
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(62, 67, 3, 96), daisMat); dais.position.y = 1.5; dais.receiveShadow = true; dais.castShadow = true; g.add(dais);
    const lensMat = patch(new THREE.MeshStandardMaterial({ color: 0x0c0e12, metalness: 0.4, roughness: 0.1 }), {
      key: 'lens', uniforms: { uBeam: U.uBeam, uGlowCol: U.uGlowCol }, fDecl: 'uniform float uBeam; uniform vec3 uGlowCol;',
      fEmis: `totalEmissiveRadiance += uGlowCol * (0.04 + uBeam*22.0) * smoothstep(16.0, 2.0, length(vLocal.xz));`,
    });
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 0.5, 64), lensMat); lens.position.y = 3.2; g.add(lens);
    const pyMat = new THREE.MeshStandardMaterial({ color: 0x3c342d, metalness: 0.9, roughness: 0.45 });
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + Math.PI / 12;
      const py = new THREE.Mesh(new THREE.BoxGeometry(2.4, 12, 2.4), pyMat);
      py.position.set(Math.cos(a) * 54, 9, Math.sin(a) * 54); py.rotation.y = -a; py.castShadow = true; g.add(py);
    }
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.3, 1.5, 6), pyMat); ped.position.set(0, 3.75, 30); ped.castShadow = true; g.add(ped);
    this.keystoneMat = new THREE.MeshStandardMaterial({ color: 0x0a1418, emissive: 0x7fdcff, emissiveIntensity: 1.2, roughness: 0.15, metalness: 0.2 });
    const key = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), this.keystoneMat); key.position.set(0, 5.5, 30); g.add(key);
    this.keystone = key;
    this.scene.add(g);
  }

  // -------------------------------------------------------------- lander
  buildLander() {
    const g = new THREE.Group();
    const white = new THREE.MeshStandardMaterial({ color: 0xc4c7c9, roughness: 0.5, metalness: 0.3 });
    const foil = new THREE.MeshStandardMaterial({ color: 0xb07c22, roughness: 0.36, metalness: 1.0 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.55, metalness: 0.85, side: THREE.DoubleSide });
    const glow = new THREE.MeshStandardMaterial({ color: 0x110c08, emissive: 0xffc27a, emissiveIntensity: 3 });
    const flood = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xe6f0ff, emissiveIntensity: 30 });
    const beacon = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a1a, emissiveIntensity: 8 });
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
      m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
    };
    const o8 = Math.PI / 8;
    add(new THREE.CylinderGeometry(4.3, 4.3, 1.7, 8), foil, 0, 2.25, 0, 0, o8);
    add(new THREE.CylinderGeometry(3.1, 3.7, 4.0, 8), white, 0, 5.1, 0, 0, o8);
    add(new THREE.CylinderGeometry(3.75, 3.75, 0.25, 8), dark, 0, 3.15, 0, 0, o8);
    add(new THREE.CylinderGeometry(1.9, 3.1, 2.0, 8), white, 0, 8.1, 0, 0, o8);
    add(new THREE.CylinderGeometry(1.1, 1.9, 0.7, 8), dark, 0, 9.45, 0, 0, o8);
    add(new THREE.CylinderGeometry(0.7, 1.6, 1.7, 20, 1, true), dark, 0, 0.95, 0);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2, cx = Math.cos(a), cz = Math.sin(a);
      g.add(strut(new THREE.Vector3(cx * 3.0, 3.0, cz * 3.0), new THREE.Vector3(cx * 6.4, 0.3, cz * 6.4), 0.17, white));
      g.add(strut(new THREE.Vector3(cx * 3.4, 5.6, cz * 3.4), new THREE.Vector3(cx * 5.3, 1.25, cz * 5.3), 0.1, dark));
      const ax = Math.cos(a + 0.5), az = Math.sin(a + 0.5), bx = Math.cos(a - 0.5), bz = Math.sin(a - 0.5);
      g.add(strut(new THREE.Vector3(ax * 4.2, 1.7, az * 4.2), new THREE.Vector3(cx * 6.0, 0.6, cz * 6.0), 0.07, dark));
      g.add(strut(new THREE.Vector3(bx * 4.2, 1.7, bz * 4.2), new THREE.Vector3(cx * 6.0, 0.6, cz * 6.0), 0.07, dark));
      add(new THREE.CylinderGeometry(0.85, 0.95, 0.2, 14), dark, cx * 6.4, 0.12, cz * 6.4);
      add(new THREE.BoxGeometry(0.7, 0.5, 0.7), white, Math.cos(a) * 3.6, 6.6, Math.sin(a) * 3.6, 0, -a);
    }
    add(new THREE.BoxGeometry(1.5, 0.75, 0.12), glow, 0, 8.15, 2.5, -0.5, 0, 0);
    add(new THREE.BoxGeometry(1.0, 0.7, 0.12), glow, 1.85, 8.15, 1.75, -0.5, 0.8, 0);
    add(new THREE.BoxGeometry(1.0, 0.7, 0.12), glow, -1.85, 8.15, 1.75, -0.5, -0.8, 0);
    add(new THREE.BoxGeometry(1.5, 2.1, 0.16), dark, 0, 4.45, 3.4);
    add(new THREE.BoxGeometry(1.7, 0.12, 6.2), dark, 0, 1.72, 6.05, 0.55, 0, 0);
    for (const s of [-1, 1]) {
      g.add(strut(new THREE.Vector3(s * 0.85, 4.1, 3.5), new THREE.Vector3(s * 0.85, 1.0, 8.6), 0.035, white));
      add(new THREE.BoxGeometry(0.08, 2.6, 3.4), dark, s * 4.7, 6.3, -0.4);
      g.add(strut(new THREE.Vector3(s * 3.2, 6.3, -0.4), new THREE.Vector3(s * 4.7, 6.3, -0.4), 0.06, dark));
      add(new THREE.BoxGeometry(0.5, 0.3, 0.22), flood, s * 1.9, 6.75, 3.25);
      add(new THREE.SphereGeometry(0.7, 14, 10), foil, s * 2.2, 2.6, -3.5);
    }
    g.add(strut(new THREE.Vector3(1.0, 9.6, -0.6), new THREE.Vector3(1.0, 12.6, -0.6), 0.045, dark));
    const dish = add(new THREE.SphereGeometry(1.15, 24, 10, 0, Math.PI * 2, 0, 0.9), new THREE.MeshStandardMaterial({ color: 0xd2d2cf, roughness: 0.45, metalness: 0.4, side: THREE.DoubleSide }), -1.3, 9.6, -0.9, 2.3, 0, 0.5);
    dish.scale.set(1, 0.55, 1);
    add(new THREE.SphereGeometry(0.15, 10, 8), beacon, 1.0, 12.7, -0.6);
    const spot = new THREE.SpotLight(0xdde9ff, 1400, 220, 0.62, 0.7, 2);
    spot.position.set(0, 6.8, 3.4); spot.target.position.set(0, 0, 34); g.add(spot, spot.target);
    const y = groundH(LAND.x, LAND.z);
    g.position.set(LAND.x, y + 0.05, LAND.z); g.rotation.y = Math.PI;
    this.scene.add(g);
    this.lander = { group: g, flood, glow, beacon, spot };
  }

  // ----------------------------------------------------------- astronaut
  buildAstronaut() {
    const g = new THREE.Group();
    // worn pressure-suit fabric: mesh-local noise (so it travels with the limb) for weave, grime and dust
    const suit = patch(new THREE.MeshStandardMaterial({ color: 0xbdb8ad, roughness: 0.86 }), {
      key: 'suit',
      fColor: `float sd = fbm(vLocal.xy*13.0 + vLocal.z*9.0); float sw = vnoise(vLocal.xy*90.0 + vLocal.z*70.0);
        diffuseColor.rgb *= (0.66 + 0.34*sd) * (0.93 + 0.07*sw);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.40,0.29,0.20), 0.38*smoothstep(0.50, 0.80, sd));`,
    });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.6, metalness: 0.4 });
    const visor = new THREE.MeshStandardMaterial({ color: 0xc8922e, metalness: 1, roughness: 0.1 });
    const orange = new THREE.MeshStandardMaterial({ color: 0xd4541a, roughness: 0.7 });
    const lampM = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xfff0d0, emissiveIntensity: 20 });
    const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
    const body = new THREE.Group(); g.add(body);
    add(body, new THREE.CapsuleGeometry(0.24, 0.42, 4, 12), suit, 0, 1.24, 0);
    add(body, new THREE.CapsuleGeometry(0.21, 0.1, 4, 12), suit, 0, 0.96, 0);
    add(body, new THREE.BoxGeometry(0.46, 0.66, 0.24), suit, 0, 1.32, -0.27);
    add(body, new THREE.BoxGeometry(0.3, 0.18, 0.1), dark, 0, 1.3, 0.24);
    add(body, new THREE.CylinderGeometry(0.07, 0.07, 0.6, 10), dark, -0.14, 1.34, -0.42);
    add(body, new THREE.CylinderGeometry(0.07, 0.07, 0.6, 10), dark, 0.14, 1.34, -0.42);
    add(body, new THREE.SphereGeometry(0.235, 24, 18), suit, 0, 1.76, 0);
    const v = add(body, new THREE.SphereGeometry(0.205, 24, 18), visor, 0, 1.765, 0.055); v.scale.set(1, 0.82, 1);
    const neck = add(body, new THREE.TorusGeometry(0.2, 0.035, 8, 24), dark, 0, 1.57, 0); neck.rotation.x = Math.PI / 2;
    const belt = add(body, new THREE.TorusGeometry(0.228, 0.028, 8, 24), dark, 0, 1.03, 0); belt.rotation.x = Math.PI / 2;
    add(body, new THREE.BoxGeometry(0.47, 0.045, 0.245), orange, 0, 1.55, -0.27);
    add(body, new THREE.BoxGeometry(0.34, 0.12, 0.06), dark, 0, 1.12, -0.38);
    add(body, new THREE.CylinderGeometry(0.006, 0.006, 0.52, 5), dark, 0.19, 1.9, -0.3);
    add(body, new THREE.BoxGeometry(0.1, 0.07, 0.03), orange, -0.09, 1.34, 0.29);
    add(body, new THREE.BoxGeometry(0.06, 0.05, 0.08), lampM, 0.2, 1.86, 0.1);
    const lamp = new THREE.PointLight(0xfff0d8, 30, 26, 2); lamp.position.set(0.25, 1.9, 0.5); body.add(lamp);
    const limb = (x, y, upR, lowR, len, isLeg) => {
      const up = new THREE.Group(); up.position.set(x, y, 0); body.add(up);
      add(up, new THREE.CapsuleGeometry(upR, len, 4, 10), suit, 0, -len / 2 - upR * 0.4, 0);
      const low = new THREE.Group(); low.position.set(0, -len - upR * 1.2, 0); up.add(low);
      add(up, new THREE.SphereGeometry(upR * 1.22, 12, 10), dark, 0, 0, 0);
      add(low, new THREE.SphereGeometry(lowR * 1.2, 12, 10), dark, 0, 0.02, 0);
      add(low, new THREE.CapsuleGeometry(lowR, len, 4, 10), suit, 0, -len / 2 - lowR * 0.2, 0);
      if (isLeg) add(low, new THREE.BoxGeometry(0.17, 0.13, 0.31), dark, 0, -len - 0.1, 0.05);
      else { add(low, new THREE.SphereGeometry(0.085, 10, 8), dark, 0, -len - 0.1, 0); add(up, new THREE.CylinderGeometry(upR + 0.012, upR + 0.012, 0.07, 12), orange, 0, -0.16, 0); }
      return { up, low };
    };
    this.astro = {
      group: g, body, lamp, lampM,
      legL: limb(-0.12, 0.93, 0.105, 0.09, 0.32, true), legR: limb(0.12, 0.93, 0.105, 0.09, 0.32, true),
      armL: limb(-0.33, 1.5, 0.075, 0.068, 0.25, false), armR: limb(0.33, 1.5, 0.075, 0.068, 0.25, false),
      phase: 0,
    };
    this.astro.armL.up.rotation.z = -0.12; this.astro.armR.up.rotation.z = 0.12;
    this.scene.add(g);
  }
  poseAstronaut(a, dt) {
    const A = this.astro;
    A.group.visible = a.visible !== false;
    const y = floorAt(a.x, a.z);
    A.group.position.set(a.x, y, a.z);
    A.group.rotation.y = a.head;
    const w = a.walk || 0;           // 0 idle, 1 walk, 2 run
    A.phase = a.phase !== undefined ? a.phase : A.phase + dt * (w === 2 ? 11 : 6.2) * (w ? 1 : 0);
    const s = Math.sin(A.phase), amp = w === 2 ? 0.95 : w === 1 ? 0.5 : 0;
    A.legL.up.rotation.x = -s * amp; A.legR.up.rotation.x = s * amp;
    A.legL.low.rotation.x = Math.max(0, s) * amp * 1.2 + (w === 2 ? 0.25 : 0); A.legR.low.rotation.x = Math.max(0, -s) * amp * 1.2 + (w === 2 ? 0.25 : 0);
    A.armL.up.rotation.x = s * amp * 0.8; A.armR.up.rotation.x = -s * amp * 0.8;
    A.armL.low.rotation.x = -(w === 2 ? 1.1 : 0.15 + amp * 0.3); A.armR.low.rotation.x = -(w === 2 ? 1.1 : 0.15 + amp * 0.3);
    A.body.position.y = Math.abs(Math.cos(A.phase)) * 0.04 * amp + Math.sin(this.U.uTime.value * 1.1) * 0.004;
    A.body.rotation.x = w === 2 ? 0.22 : w === 1 ? 0.06 : 0;
  }

  // --------------------------------------------------------------- wreck
  buildWreck() {
    const U = this.U;
    const g = new THREE.Group();
    const hull = patch(new THREE.MeshStandardMaterial({ color: 0x565c57, metalness: 0.88, roughness: 0.4, side: THREE.DoubleSide }), {
      key: 'wreck', uniforms: { uVein: U.uVein, uTime: U.uTime }, fDecl: 'uniform float uVein; uniform float uTime;',
      fColor: /* glsl */`
        float wn = fbm(vLocal.xy*0.09 + vLocal.z*0.06);
        diffuseColor.rgb *= 0.35 + 0.9*wn;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.23,0.12,0.06), smoothstep(0.50, 0.72, fbm(vWPos.xz*0.06 + vWPos.y*0.09)));`,
      fRough: `roughnessFactor = 0.28 + 0.55*wn;`,
      fEmis: /* glsl */`
        float vn = smoothstep(0.03, 0.0, abs(fbm(vLocal.xy*0.14 + vLocal.z*0.08) - 0.5));
        totalEmissiveRadiance += vec3(0.15,0.9,0.7) * vn * uVein * (0.6 + 0.4*sin(uTime*2.0 + vLocal.z*0.1)) * 2.5;`,
    });
    const n = 15, tops = [];
    const rnd = mulberry(77);
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1), z = lerp(-150, 150, s);
      const R = 16 + 50 * Math.pow(Math.sin(Math.PI * (0.1 + 0.82 * s)), 0.8);
      const broken = i === 3 || i === 9 || i === 12;
      const arc = broken ? Math.PI * (0.5 + rnd() * 0.25) : Math.PI * 1.3;
      const rib = new THREE.Mesh(new THREE.TorusGeometry(R, 1.6 + R * 0.028, 8, 56, arc), hull);
      rib.rotation.z = broken ? -0.15 * Math.PI : (Math.PI - arc) / 2;
      rib.position.set(0, -R * 0.28, z);
      if (broken) { rib.rotation.y = (rnd() - 0.5) * 0.3; }
      rib.castShadow = true; rib.receiveShadow = true; g.add(rib);
      tops.push(new THREE.Vector3(0, -R * 0.28 + R, z));
      if (i > 0 && !(i === 9 || i === 10)) g.add(strut(tops[i - 1], tops[i], 3.2, hull, 2.6));
      if (i > 0 && (i % 4 === 1 || i === 6)) {
        const s0 = (i - 1) / (n - 1), R0 = 16 + 50 * Math.pow(Math.sin(Math.PI * (0.1 + 0.82 * s0)), 0.8);
        const dz = 300 / (n - 1);
        const th0 = Math.PI * (0.55 + rnd() * 0.25), thl = Math.PI * (0.35 + rnd() * 0.3);
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.8, R0 + 0.8, dz, 20, 1, true, th0, thl), hull);
        plate.rotation.x = Math.PI / 2; plate.position.set(0, -((R + R0) / 2) * 0.28, z - dz / 2);
        plate.castShadow = true; plate.receiveShadow = true; g.add(plate);
      }
    }
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(15, 24, 46, 20, 1, true), hull);
    eng.rotation.x = Math.PI / 2; eng.position.set(0, 6, 172); eng.castShadow = true; g.add(eng);
    const eng2 = new THREE.Mesh(new THREE.CylinderGeometry(7, 12, 30, 16, 1, true), hull);
    eng2.rotation.set(Math.PI / 2, 0, 0.3); eng2.position.set(26, 2, 168); g.add(eng2);
    g.position.set(WRECK.x, groundH(WRECK.x, WRECK.z) + 4, WRECK.z);
    g.rotation.set(0.05, WRECK.rot, 0.13);
    this.scene.add(g);
    this.wreck = g;
  }

  // --------------------------------------------------------------- rocks
  buildRocks() {
    const rnd = mulberry(4242);
    const mat = patch(new THREE.MeshStandardMaterial({ color: 0x8a6a4e, roughness: 0.93, metalness: 0 }), {
      key: 'rock',
      fColor: `float rn = fbm(vWPos.xz*1.1 + vWPos.y*0.8); float rs = fbm(vec2(vWPos.y*2.2 + rn, 0.3)); diffuseColor.rgb *= (0.45 + 0.75*rn) * (0.75 + 0.5*rs);`,
    });
    const geos = [0, 1, 2].map(k => {
      const geo = new THREE.SphereGeometry(1, 18, 12);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const d = 1 + 0.42 * noise2(x * 1.4 + k * 9.1, y * 1.4 + z * 1.1) + 0.2 * noise2(x * 3.3 + z * 2.1, y * 3.1 + k * 4.0);
        p.setXYZ(i, x * d, y * d * 0.72, z * d);
      }
      geo.computeVertexNormals();
      return geo;
    });
    const items = [[], [], []];
    const put = (x, z, s) => {
      if (x * x + z * z < 75 * 75) return;
      if (Math.hypot(x - LAND.x, z - LAND.z) < 11) return;
      items[(rnd() * 3) | 0].push({ x, z, s, r: rnd() * 6.28, t: (rnd() - 0.5) * 0.5, sy: 0.7 + rnd() * 0.6 });
    };
    const size = (a, b, pw) => a + (b - a) * Math.pow(rnd(), pw);
    for (let i = 0; i < 300; i++) { const a = rnd() * 6.28, d = 14 + 260 * Math.pow(rnd(), 1.5); put(LAND.x + Math.cos(a) * d, LAND.z + Math.sin(a) * d, size(0.12, 1.5, 3)); }
    for (let i = 0; i < 10; i++) { const a = rnd() * 6.28, d = 40 + 200 * rnd(); put(LAND.x + Math.cos(a) * d, LAND.z + Math.sin(a) * d, size(2, 5, 1.5)); }
    for (let i = 0; i < 360; i++) { const a = rnd() * 6.28, d = 600 + 220 * rnd(); put(Math.cos(a) * d, Math.sin(a) * d, size(0.6, 8, 2.5)); }
    for (let i = 0; i < 240; i++) { const a = rnd() * 6.28, d = 90 + 480 * rnd(); put(Math.cos(a) * d, Math.sin(a) * d, size(0.5, 5, 2.5)); }
    for (const s of STELES) for (let i = 0; i < 14; i++) { const a = rnd() * 6.28, d = 20 + 70 * rnd(); put(s.x + Math.cos(a) * d, s.z + Math.sin(a) * d, size(0.3, 3.2, 2.5)); }
    for (let i = 0; i < 150; i++) { const a = rnd() * 6.28, d = 20 + 240 * rnd(); put(WRECK.x + Math.cos(a) * d, WRECK.z + Math.sin(a) * d, size(0.4, 5, 2.5)); }
    for (let i = 0; i < 520; i++) { const a = rnd() * 6.28, d = 850 + 1900 * rnd(); put(Math.cos(a) * d, Math.sin(a) * d, size(0.4, 6, 3)); }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pp = new THREE.Vector3(), col = new THREE.Color();
    items.forEach((list, k) => {
      const im = new THREE.InstancedMesh(geos[k], mat, list.length);
      list.forEach((it, i) => {
        pp.set(it.x, groundH(it.x, it.z) - it.s * 0.22, it.z);
        e.set(it.t, it.r, it.t * 0.6); q.setFromEuler(e); sc.set(it.s, it.s * it.sy, it.s);
        im.setMatrixAt(i, m4.compose(pp, q, sc));
        const c = 0.7 + rnd() * 0.5; im.setColorAt(i, col.setRGB(c, c * (0.92 + rnd() * 0.1), c * (0.85 + rnd() * 0.12)));
      });
      im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
      this.scene.add(im);
    });
  }

  // ----------------------------------------------------------- particles
  buildParticles() {
    const U = this.U;
    const mkPoints = (count, uniforms, vs, fs, blending) => {
      const geo = new THREE.BufferGeometry();
      const seed = new Float32Array(count * 3); const rnd = mulberry(count);
      for (let i = 0; i < seed.length; i++) seed[i] = rnd();
      geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
      const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending }));
      pts.frustumCulled = false; this.scene.add(pts); return pts;
    };
    this.dustU = { uTime: U.uTime, uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3(3, 0.1, 1.5) }, uBox: { value: 70 }, uSize: { value: 0.03 }, uPx: { value: 1000 }, uCol: { value: this.dustColor }, uOpacity: { value: 0.5 } };
    this.dust = mkPoints(7000, this.dustU, /* glsl */`
      uniform float uTime; uniform vec3 uCam; uniform vec3 uWind; uniform float uBox; uniform float uSize; uniform float uPx; varying float vA;
      void main(){
        vec3 p = position*uBox + uWind*uTime*(0.5 + position.x*0.9);
        p.y += sin(uTime*0.6 + position.z*40.0)*0.5;
        p = mod(p - uCam + uBox*0.5, uBox) - uBox*0.5;
        vec4 mv = viewMatrix * vec4(uCam + p, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = length(p);
        float ps = uSize * (0.5 + position.y*1.2) * uPx / max(-mv.z, 0.1);
        vA = smoothstep(uBox*0.5, uBox*0.32, d) * smoothstep(0.4, 2.5, d) * min(1.0, ps);
        gl_PointSize = clamp(ps, 1.0, 64.0);
      }`, `uniform vec3 uCol; uniform float uOpacity; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uCol, smoothstep(0.5, 0.05, d) * vA * uOpacity); }`, THREE.NormalBlending);
    this.emberU = { uTime: U.uTime, uA: { value: 0 }, uPx: this.dustU.uPx };
    this.embers = mkPoints(3500, this.emberU, /* glsl */`
      uniform float uTime; uniform float uA; uniform float uPx; varying float vA;
      void main(){
        float a = position.x*6.2831853 + uTime*0.05*(position.z - 0.5); float r = 12.0 + 420.0*position.y*position.y;
        float h = mod(position.z*900.0 + uTime*(14.0 + 40.0*position.x), 900.0);
        vec3 p = vec3(cos(a)*r, ${(WELL_Y + 4).toFixed(1)} + h, sin(a)*r);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float ps = (0.5 + 1.6*position.y) * uPx / max(-mv.z, 0.1);
        vA = uA * smoothstep(0.0, 40.0, h) * smoothstep(900.0, 600.0, h) * min(1.0, ps*0.7);
        gl_PointSize = clamp(ps, 1.0, 40.0);
      }`, `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.45,0.85,1.0)*3.0, smoothstep(0.5, 0.0, d) * vA); }`, THREE.AdditiveBlending);
  }

  // ---------------------------------------------------------- storm wall
  buildStormWall() {
    const U = this.U;
    const dir = dirFromAzEl(215, 0); this.stormDir = new THREE.Vector2(dir.x, dir.z);
    const th0 = Math.atan2(-dir.x, -dir.z);
    const geo = new THREE.CylinderGeometry(1, 1, 1, 128, 12, true, th0 - 0.62, 1.24);
    this.wallU = { uTime: U.uTime, uFlash: U.uFlash, uCol: { value: new THREE.Color() }, uAlpha: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.wallU, transparent: true, depthWrite: true,
      vertexShader: `varying vec3 vL; varying vec2 vUv; void main(){ vL = position; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        varying vec3 vL; varying vec2 vUv; uniform float uTime; uniform float uFlash; uniform vec3 uCol; uniform float uAlpha;
        ${NOISE_GLSL}
        void main(){
          float hf = vUv.y; vec2 q = vec2(vUv.x*46.0, hf*7.0);
          float n = fbm(q*0.6 + vec2(uTime*0.012, -uTime*0.03));
          float bil = fbm(q*2.2 + vec2(n*3.0, -uTime*0.06));
          float fine = fbm(q*6.5 + vec2(bil*2.0, -uTime*0.10));
          float crest = 0.60 + (n - 0.5)*0.42 + (bil - 0.5)*0.20 + (fine - 0.5)*0.07;
          float top = smoothstep(crest + 0.035, crest - 0.035, hf);
          top = max(top, 0.35*smoothstep(crest + 0.30, crest, hf)*smoothstep(0.35, 0.75, bil));
          float side = smoothstep(0.0, 0.10, vUv.x) * smoothstep(1.0, 0.90, vUv.x);
          float lobe = smoothstep(0.30, 0.75, bil);
          vec3 c = uCol * (0.30 + 0.75*lobe + 0.30*fine) * mix(0.28, 1.0, smoothstep(0.0, 0.7, hf));
          c += uCol * 0.55 * smoothstep(crest - 0.16, crest, hf);
          c += vec3(0.75,0.80,1.0) * uFlash * smoothstep(0.50, 0.78, fbm(q*0.35 + floor(uTime*3.0)*7.3)) * 5.0;
          gl_FragColor = vec4(c, top * side * uAlpha);
          if (gl_FragColor.a < 0.02) discard;
        }`,
    });
    this.wall = new THREE.Mesh(geo, mat); this.wall.frustumCulled = false; this.wall.renderOrder = 5;
    this.scene.add(this.wall);
  }

  // ====================================================== per-frame state
  // st: film state (pure function of film time). ov: game-layer overrides.
  apply(st, ov, dt, time, mode) {
    const U = this.U;
    U.uTime.value = time;
    const sd = dirFromAzEl(st.sunAz, st.sunEl, U.uSunDir.value);
    const e = sd.y;
    const stormSky = smooth(0.45, 1.0, st.storm);
    U.uStorm.value = stormSky;

    // awakening (film value, or eased toward the player's override)
    if (ov.awaken === null) this.awaken = mode === 'film' ? st.awaken : lerp(this.awaken, st.awaken, 1 - Math.exp(-dt * (mode === 'return' ? 7 : 2)));
    else this.awaken = lerp(this.awaken, ov.awaken, 1 - Math.exp(-dt * 0.9));
    const aw = this.awaken;

    // key light: the sun, or planet-shine once the sun is gone
    const sunI = 11 * smooth(-0.035, 0.12, e) * (1 - 0.93 * stormSky);
    U.uSunI.value = sunI;
    if (sunI > 0.03) {
      this.keyDir.copy(sd); if (this.keyDir.y < 0.012) { this.keyDir.y = 0.012; this.keyDir.normalize(); }
      sunTintJS(e, this.sunColor); this.key.color.copy(this.sunColor); this.key.intensity = sunI;
    } else {
      this.keyDir.copy(PLANET_DIR); this.key.color.setRGB(0.5, 0.62, 1.0);
      this.key.intensity = 0.3 * smooth(-0.04, -0.16, e) * (1 - 0.8 * stormSky);
      sunTintJS(e, this.sunColor);
    }
    this.sunVis = smooth(-0.04, 0.03, e) * (1 - stormSky * 0.9);

    // lightning
    this.thunder = false;
    if (st.storm > 0.3) {
      this.flashT -= dt;
      if (this.flashT <= 0) { this.flash = 0.6 + Math.random() * 0.6; this.flashT = 0.5 + Math.random() * (3.2 - 2.2 * st.storm); this.thunder = true; }
    }
    this.flash *= Math.exp(-dt * 9);
    if (this.flash > 0.2 && Math.random() < 0.3) this.flash *= 0.5;
    U.uFlash.value = this.flash;
    this.flashLight.intensity = this.flash * 5;

    // atmosphere + exposure
    const day = smooth(-0.12, 0.22, e);
    this.fogDensity = lerp(lerp(4.5e-5, 7e-5, day), 3.4e-3, smooth(0.62, 1.0, st.storm)) * (st.fogMul || 1);
    this.fogHeight = lerp(430, 900, stormSky);
    let ex = lerp(3.0, 0.80, day);
    ex = lerp(ex, Math.min(ex, 1.25), smooth(0.3, 1, aw));
    ex *= 1 + 0.5 * stormSky;
    this.exposure = ex * (st.exp || 1);
    const tw = Math.exp(-(e * e) / 0.045);
    this.dustColor.setRGB(0.55, 0.42, 0.30).multiplyScalar(0.02 + 0.33 * day + 0.2 * tw * smooth(-0.1, 0, e)).lerp(this._c.setRGB(0.9, 0.6, 0.35).multiplyScalar(sunI * 0.06), 0.5);
    if (aw > 0.2) this.dustColor.lerp(this._c.setRGB(0.3, 0.6, 0.8), 0.3 * aw);

    // armillary
    this.ringOff += mode === 'film' ? 0 : dt * ((0.05 + 0.0149 * clamp(st.T - 73.5, 0, 23.5)) * (st.T >= 97 ? 0 : 1) + 0.3 * Math.max(0, aw - st.awaken));
    this.setRings(st.T, time);
    U.uRingGlow.value = 0.10 + 1.7 * aw + 0.05 * Math.sin(time * 1.2);
    U.uCore.value = smooth(0.42, 1.0, aw);
    U.uBeam.value = smooth(0.02, 0.4, aw);
    U.uPillar.value = smooth(0.5, 1.0, aw);
    U.uVein.value = aw;
    this.coreLight.intensity = 2.4e6 * U.uCore.value;
    this.emberU.uA.value = smooth(0.3, 1.0, aw);
    this.keystone.rotation.y = time * 0.8; this.keystone.position.y = 5.5 + Math.sin(time * 1.4) * 0.12;
    this.keystoneMat.emissiveIntensity = 1.2 + 6 * aw;

    // steles
    for (let i = 0; i < 12; i++) {
      this.stelePulse[i] *= Math.exp(-dt * 0.5);
      let g = st.steleGlow[i];
      if (ov.awaken !== null) g = Math.max(g * 0.0 + (i < 11 ? lerp(0.22, 1.6, aw) : 1.6 * smooth(0.5, 1, aw)), 0);
      this.steles[i].uni.uGlowS.value = g + this.stelePulse[i] * 2.4;
      U.uSteleP.value[i].z = Math.min(3.2, this.steles[i].uni.uGlowS.value);
    }
    let ins = st.inscribe;
    if (ov.awaken !== null) ins = Math.max(0, Math.min(1, (ov.inscribe || 0)));
    this.steles[11].uni.uInscribe.value = ins;
    const rise = st.rise13;
    this.thirteen.mesh.visible = rise > 0.001;
    this.thirteen.mesh.position.y = this.thirteenY - 6 - STELE_H * 0.72 * (1 - rise);
    this.thirteen.uni.uGlowS.value = 1.4;
    U.uSteleP.value[11].z *= smooth(0.0, 0.25, ins);
    U.uSteleP.value[12].set(THIRTEEN.x, THIRTEEN.z, 1.4 * rise);

    // lander
    let L = ov.lander === null ? st.lander : ov.lander;
    if (st.landerFlicker) L *= (Math.sin(time * 37) + Math.sin(time * 23.3) > 0.2 ? 1 : 0.08);
    this.landerLights = L;
    this.lander.flood.emissiveIntensity = 30 * L; this.lander.spot.intensity = 1400 * L;
    this.lander.glow.emissiveIntensity = 0.3 + 2.7 * L;
    this.lander.beacon.emissiveIntensity = L > 0.05 && (time % 1.6) < 0.12 ? 14 : 0.15;

    // astronaut
    this.poseAstronaut(st.astro, dt);
    this.astro.lamp.intensity = 30 * (1 - day * 0.8);

    // storm wall
    const D = lerp(9500, 1300, smooth(0.0, 1.0, st.storm));
    const Rw = 16000;
    this.wall.visible = st.storm > 0.02 && st.storm < 0.97;
    this.wall.position.set(this.stormDir.x * (D + Rw), 1300, this.stormDir.y * (D + Rw));
    this.wall.scale.set(Rw, 3600, Rw);
    this.wallU.uAlpha.value = smooth(0.02, 0.2, st.storm) * (1 - smooth(0.86, 0.97, st.storm));
    this.wallU.uCol.value.setRGB(0.50, 0.35, 0.22).multiplyScalar(0.035 + sunI * 0.085 + 0.25 * day * (1 - stormSky));

    // dust
    const sdust = smooth(0.55, 1.0, st.storm);
    this.dustU.uWind.value.set(lerp(2.5, -34 * this.stormDir.x, sdust), 0.1, lerp(1.2, -34 * this.stormDir.y, sdust));
    this.dustU.uSize.value = lerp(0.022, 0.16, sdust);
    this.dustU.uOpacity.value = lerp(0.55, 0.5, sdust);

    this.updateEnv(time, false);
  }

  // camera-dependent updates: sky follows, shadow frustum fits the view
  frame(camera, pxHeight, shadowRange, shadowFocus) {
    this.dustU.uCam.value.copy(camera.position);
    this.dustU.uPx.value = pxHeight / (2 * Math.tan(camera.fov * Math.PI / 360));
    const alt = camera.position.y - groundH(camera.position.x, camera.position.z);
    const range = shadowRange || clamp(140 + alt * 2.4, 160, 3200);
    const f = this._v;
    if (shadowFocus) f.set(shadowFocus[0], shadowFocus[1], shadowFocus[2]);
    else { camera.getWorldDirection(f); f.multiplyScalar(range * 0.6).add(camera.position); f.y = Math.max(f.y, groundH(f.x, f.z)); if (alt < 400) f.y = groundH(f.x, f.z); }
    const k = this.key, sc = k.shadow.camera;
    k.target.position.copy(f);
    k.position.copy(f).addScaledVector(this.keyDir, 9000);
    if (sc.right !== range) { sc.left = -range; sc.right = range; sc.top = range; sc.bottom = -range; sc.near = 50; sc.far = 18000; sc.updateProjectionMatrix(); }
    k.shadow.normalBias = range / 4096 * 2 * 1.8;
  }
}
