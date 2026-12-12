// The trailer: 120 seconds, 26 shots. A shot is only a camera path plus a slice
// of world state, both pure functions of film time T — which is why any frame
// of it can be handed to the player.
import * as THREE from 'three';
import { groundH, LAND, WRECK, CY, WELL_Y } from './world.js';
import { clamp, lerp, smooth } from './noise.js';

export const DURATION = 120;

const gp = (x, z, h) => [x, groundH(x, z) + h, z];
const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const ez = u => u * u * (3 - 2 * u);
const eo = u => 1 - (1 - u) * (1 - u);
const key = (T, ks) => {
  if (T <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (T <= ks[i][0]) { const a = ks[i - 1], b = ks[i]; return lerp(a[1], b[1], (T - a[0]) / Math.max(1e-6, b[0] - a[0])); }
  return ks[ks.length - 1][1];
};
const head = (dx, dz) => Math.atan2(dx, dz);
const N = Math.PI;                                   // heading: facing north

const wAlong = [Math.sin(WRECK.rot), Math.cos(WRECK.rot)];
const KEYSTONE = { x: 1.6, z: 34 };
const AT12 = { x: 0, z: -930 };

// ------------------------------------------------------------------ shots
export const SHOTS = [
  { id: 'cold', name: '信号', site: 'landing', t0: 0, t1: 3.5, sun: [5, -2.6], fov: [40, 40], sh: [220],
    cam: () => ({ p: gp(LAND.x + 16, LAND.z + 53, 1.0), l: [0, 235, 0] }),
    astro: () => ({ x: LAND.x - 1, z: LAND.z - 17, head: N, visible: false }) },

  { id: 'dawn', name: '着陆场 · 拂晓', site: 'landing', t0: 3.5, t1: 10.5, sun: [5, -2.4, 5, -1.2], fov: [40, 39], sh: [240], shake: 0.25,
    cam: u => ({ p: mix3(gp(LAND.x + 16, LAND.z + 53, 1.0), gp(LAND.x + 14.5, LAND.z + 46, 1.25), ez(u)), l: [0, 235, 0] }),
    astro: () => ({ x: LAND.x - 1, z: LAND.z - 17, head: N, visible: false }) },

  { id: 'step', name: '第一步', site: 'landing', t0: 10.5, t1: 15.5, sun: [9, 1.6, 9, 2.6], fov: [45, 44], sh: [200], shake: 0.35,
    cam: u => ({ p: mix3(gp(LAND.x + 3.4, LAND.z - 11.8, 1.02), gp(LAND.x + 1.7, LAND.z - 12.4, 1.14), ez(u)), l: [LAND.x - 8, groundH(LAND.x, LAND.z) + 9.5, LAND.z - 80] }),
    astro: () => ({ x: LAND.x - 1, z: LAND.z - 17, head: N }) },

  { id: 'crane', name: '盐原', site: 'landing', t0: 15.5, t1: 21, sun: [42, 8.5, 42, 9.5], fov: [38, 38], sh: [1700, 60, 0, 1150],
    cam: u => { const y0 = groundH(200, 1610) + 24; return { p: mix3([200, y0, 1610], [238, y0 + 78, 1686], ez(u)), l: mix3([60, groundH(60, 1495) + 1, 1495], [0, 150, 560], ez(u)) }; },
    astro: u => ({ x: 60 - u * 1.2, z: 1500 - u * 8, head: N, walk: 1 }) },

  { id: 'stele', name: '第六碑', site: 'steles', t0: 21, t1: 27, sun: [66, 16, 66, 17], fov: [52, 50], sh: [420, 0, 0, 950], shake: 0.2,
    cam: u => { const g = groundH(0, 950); return { p: mix3(gp(-34, 992, 1.5), gp(-30, 986, 1.9), ez(u)), l: mix3([0, g + 16, 950], [0, g + 126, 950], ez(u)) }; },
    astro: () => ({ x: 13, z: 979, head: head(-13, -29) }) },

  { id: 'flyby', name: '碑林', site: 'steles', t0: 27, t1: 32, sun: [80, 21], fov: [40, 40], sh: [1500, 600, 0, 700],
    cam: u => {
      const a = lerp(100, 128, u) * Math.PI / 180, r = lerp(1095, 1062, u), x = r * Math.sin(a), z = -r * Math.cos(a);
      const b = a + 0.40, lx = 950 * Math.sin(b), lz = -950 * Math.cos(b);
      return { p: [x, groundH(x, z) + lerp(60, 44, u), z], l: [lx, groundH(lx, lz) + 74, lz] };
    },
    astro: () => ({ x: 13, z: 979, head: N, visible: false }) },

  { id: 'wreck', name: '沉船', site: 'wreck', t0: 32, t1: 37, sun: [104, 27], fov: [40, 40], sh: [520, WRECK.x, 0, WRECK.z], shake: 0.2,
    cam: u => ({ p: mix3(gp(1372, 725, 5), gp(1386, 692, 7), ez(u)), l: [WRECK.x, groundH(WRECK.x, WRECK.z) + 30, WRECK.z] }),
    astro: () => ({ x: 1502, z: 662, head: head(58, -42) }) },

  { id: 'reveal', name: '浑仪', site: 'armillary', t0: 37, t1: 43, sun: [150, 40], fov: [58, 58], sh: [1700, 0, 0, 150],
    cam: u => { const y0 = groundH(40, 792); return { p: mix3([40, y0 + 2.2, 792], [36, y0 + 96, 742], ez(u)), l: mix3([0, 330, 0], [0, 210, 0], ez(u)) }; },
    astro: () => ({ x: 44, z: 716, head: N }) },

  { id: 'eclipse', name: '环蚀', site: 'armillary', t0: 43, t1: 48, sun: [200, 55], fov: [50, 50], sh: [900, 0, 0, 200], shake: 0.3, eclipse: true,
    cam: (u, T, self) => { const c = gp(-150, 250, 2.0), t = self.target || [0, CY + 300, 0]; return { p: mix3(c, [c[0] + 1.5, c[1] + 0.3, c[2] - 1], u), l: mix3([t[0] - 26, t[1] - 16, t[2]], [t[0] + 10, t[1] + 8, t[2]], ez(u)) }; },
    astro: () => ({ x: 44, z: 716, head: N, visible: false }) },

  { id: 'blank', name: '第十二碑', site: 'twelfth', t0: 48, t1: 53, sun: [235, 30], fov: [36, 35], sh: [420, 0, 0, -940],
    cam: u => { const g = groundH(0, -950); return { p: mix3(gp(26, -846, 1.5), gp(20, -870, 1.6), ez(u)), l: mix3([0, g + 40, -950], [0, g + 52, -950], u) }; },
    astro: u => ({ x: 4 - u, z: -888 - u * 7.5, head: N, walk: 1 }) },

  { id: 'well', name: '心井', site: 'well', t0: 53, t1: 57, sun: [252, 24], fov: [46, 46], sh: [560, 0, WELL_Y, 0],
    cam: u => ({ p: mix3([-150, WELL_Y + 150, 260], [-74, WELL_Y + 36, 132], ez(u)), l: mix3([0, WELL_Y + 44, 0], [0, WELL_Y + 8, 0], ez(u)) }),
    astro: () => ({ x: 9, z: 47, head: N }) },

  { id: 'core', name: '核', site: 'well', t0: 57, t1: 61, sun: [268, 13], fov: [34, 34], sh: [800, 0, CY, 0],
    cam: u => { const a = lerp(205, 232, u) * Math.PI / 180, r = lerp(150, 128, u); return { p: [r * Math.cos(a), CY + lerp(18, 6, u), r * Math.sin(a)], l: [0, CY, 0] }; },
    astro: () => ({ x: 9, z: 47, head: N }) },

  { id: 'storm', name: '风暴墙', site: 'landing', t0: 61, t1: 64.5, sun: [281, 12], fov: [60, 60], sh: [900], shake: 0.3,
    cam: u => ({ p: mix3(gp(330, 1470, 44), gp(318, 1488, 52), u), l: [-2600, 520, 5200] }),
    astro: () => ({ x: 9, z: 47, head: N, visible: false }) },

  { id: 'gale', name: '着陆器 · 风暴中', site: 'landing', t0: 64.5, t1: 67.5, sun: [283, 8], fov: [44, 44], sh: [160], shake: 1.3,
    cam: u => ({ p: mix3(gp(LAND.x - 15, LAND.z - 13, 1.3), gp(LAND.x - 13.5, LAND.z - 14, 1.5), u), l: [LAND.x, groundH(LAND.x, LAND.z) + 5.5, LAND.z] }),
    astro: () => ({ x: 9, z: 47, head: N, visible: false }) },

  { id: 'run', name: '奔跑', site: 'steles', t0: 67.5, t1: 70.5, sun: [286, 6], fov: [24, 24], sh: [260], shake: 1.0,
    cam: u => { const ax = -420 + 9.6 * u, az = 1380 - 31.6 * u; return { p: mix3(gp(-398, 1326, 1.5), gp(-392, 1302, 1.5), u), l: [ax, groundH(ax, az) + 1.25, az] }; },
    astro: u => ({ x: -420 + 9.6 * u, z: 1380 - 31.6 * u, head: head(9.6, -31.6), walk: 2 }) },

  { id: 'ignite', name: '点名', site: 'steles', t0: 70.5, t1: 73.5, sun: [292, 3], fov: [56, 56], sh: [3700, 0, 0, 0],
    cam: u => ({ p: mix3([0, 2500, 900], [0, 2700, 700], u), l: [0, 0, -40] }),
    astro: () => ({ x: KEYSTONE.x, z: KEYSTONE.z, head: N, visible: false }) },

  { id: 'spin', name: '加速', site: 'armillary', t0: 73.5, t1: 76.5, sun: [296, -1], fov: [55, 55], sh: [900, 0, CY, 0], shake: 0.5,
    cam: u => ({ p: mix3([470, CY + 62, 150], [330, CY + 30, 60], u), l: [0, CY, 0] }),
    astro: () => ({ x: KEYSTONE.x, z: KEYSTONE.z, head: N }) },

  { id: 'beam', name: '心井 · 点燃', site: 'well', t0: 76.5, t1: 79.5, sun: [298, -5], fov: [62, 62], sh: [300, 0, WELL_Y, 0], shake: 0.6,
    cam: u => ({ p: mix3([22, WELL_Y + 4.4, 50], [18, WELL_Y + 4.9, 44], u), l: mix3([0, WELL_Y + 40, 0], [0, CY, 0], ez(u)) }),
    astro: () => ({ x: KEYSTONE.x, z: KEYSTONE.z, head: N }) },

  { id: 'wake', name: '觉醒', site: 'armillary', t0: 79.5, t1: 83, sun: [300, -14], fov: [50, 50], sh: [1700, 0, 0, 0], shake: 0.8,
    cam: u => ({ p: mix3(gp(540, 540, 40), gp(566, 566, 72), eo(u)), l: [0, CY + 60, 0] }),
    astro: () => ({ x: KEYSTONE.x, z: KEYSTONE.z, head: N }) },

  { id: 'pillar', name: '光柱', site: 'armillary', t0: 83, t1: 87, sun: [300, -16], fov: [32, 32], sh: [3000, 0, 0, 0],
    cam: u => ({ p: mix3([2500, 760, 2700], [2440, 800, 2640], u), l: [0, 520, 0] }),
    astro: () => ({ x: KEYSTONE.x, z: KEYSTONE.z, head: N }) },

  { id: 'write', name: '书写', site: 'twelfth', t0: 87, t1: 92, sun: [300, -16], fov: [44, 44], sh: [300, 0, 0, -940], shake: 0.25,
    cam: u => { const g = groundH(0, -950); return { p: mix3(gp(3.5, -914, 1.5), gp(2.5, -919, 1.7), ez(u)), l: mix3([0, g + 9, -950], [0, g + 50, -950], ez(u)) }; },
    astro: () => ({ x: AT12.x, z: AT12.z, head: N }) },

  { id: 'm1', name: '熄灭', site: 'landing', t0: 92, t1: 93, sun: [300, -16], fov: [40, 40], sh: [160], shake: 0.6,
    cam: u => ({ p: gp(LAND.x + 9 - u, LAND.z - 16, 1.2), l: [LAND.x, groundH(LAND.x, LAND.z) + 6, LAND.z] }),
    astro: () => ({ x: AT12.x, z: AT12.z, head: N }) },
  { id: 'm2', name: '碑文', site: 'steles', t0: 93, t1: 94, sun: [300, -16], fov: [30, 30], sh: [200, 0, 0, 950], shake: 0.4,
    cam: u => { const g = groundH(0, 950); return { p: [-17, g + 8 + u * 2.5, 971], l: [-4, g + 13 + u * 2.5, 953] }; },
    astro: () => ({ x: AT12.x, z: AT12.z, head: N }) },
  { id: 'm3', name: '飞旋', site: 'well', t0: 94, t1: 95, sun: [300, -16], fov: [72, 72], sh: [300, 0, WELL_Y, 0], shake: 1.0,
    cam: u => ({ p: [10, WELL_Y + 5, 20 - u * 2], l: [0, CY, 0], roll: u * 0.25 }),
    astro: () => ({ x: AT12.x, z: AT12.z, head: N }) },
  { id: 'm4', name: '骸骨', site: 'wreck', t0: 95, t1: 96, sun: [300, -16], fov: [50, 50], sh: [500, WRECK.x, 0, WRECK.z], shake: 0.4,
    cam: u => { const x = WRECK.x - wAlong[0] * (70 - u * 8), z = WRECK.z - wAlong[1] * (70 - u * 8); return { p: gp(x, z, 7), l: [WRECK.x + wAlong[0] * 120, groundH(WRECK.x, WRECK.z) + 34, WRECK.z + wAlong[1] * 120] }; },
    astro: () => ({ x: AT12.x, z: AT12.z, head: N }) },
  { id: 'm5', name: '白', site: 'well', t0: 96, t1: 97, sun: [300, -16], fov: [40, 36], sh: [600, 0, CY, 0], shake: 1.4,
    cam: u => ({ p: [78 - u * 10, CY + 10, 66 - u * 8], l: [0, CY, 0] }),
    astro: () => ({ x: AT12.x, z: AT12.z, head: N }) },

  { id: 'title', name: '第十二碑', site: 'armillary', t0: 97, t1: 109, sun: [300, -16], fov: [42, 42], sh: [1800, 0, 0, 300],
    cam: (u, T) => { const k = eo(clamp((T - 97) / 8, 0, 1)); return { p: mix3([0, 300, 1050], [0, 380, 1650], k), l: mix3([0, 330, 0], [0, 360, 0], k) }; },
    astro: () => ({ x: AT12.x, z: AT12.z, head: N }) },

  { id: 'thirteen', name: '第十三座', site: 'landing', t0: 109, t1: 120, sun: [20, 1.4, 20, 2.4], fov: [42, 41], sh: [300], shake: 0.5,
    cam: u => { const g = groundH(LAND.x, LAND.z); return { p: mix3(gp(LAND.x + 34, LAND.z + 30, 1.1), gp(LAND.x + 31, LAND.z + 27, 1.3), ez(u)), l: mix3([LAND.x - 20, g + 6, LAND.z - 12], [LAND.x - 44, g + 34, LAND.z - 28], ez(clamp(u * 1.25, 0, 1))) }; },
    astro: () => ({ x: AT12.x, z: AT12.z, head: N }) },
];

export const CAPTIONS = [
  { t: [0.4, 3.2], k: 'card', text: '四十年来，同一段信号<br>每十一小时，重复一次', small: 'FOR FORTY YEARS · ONE SIGNAL · EVERY ELEVEN HOURS' },
  { t: [4.8, 9.8], k: 'loc', text: 'TESSERA-9', small: '距地球 41 光年 · 单人勘测任务 · 第 1 日' },
  { t: [11.0, 15.0], k: 'sub', text: '他们说，这只是一颗死去的星球。' },
  { t: [16.2, 20.4], k: 'sub', text: '可死去的东西，不会数数。' },
  { t: [22.4, 26.4], k: 'card', text: '十一座碑', small: 'ELEVEN STELES' },
  { t: [27.6, 31.6], k: 'sub', text: '每一座，都刻着一个文明的一生。' },
  { t: [32.8, 36.4], k: 'card', text: '十一个文明', small: 'ELEVEN CIVILIZATIONS' },
  { t: [38.8, 42.4], k: 'sub', text: '他们都来过这里。' },
  { t: [43.8, 47.4], k: 'sub', text: '然后，一个接一个地沉默。' },
  { t: [49.2, 52.6], k: 'card', text: '第十二座，是空的', small: 'THE TWELFTH IS BLANK' },
  { t: [53.6, 56.6], k: 'sub', text: '那段信号不是求救。' },
  { t: [57.9, 60.6], k: 'sub', text: '是点名。' },
  { t: [64.9, 67.3], k: 'sub', text: '<i>〔通讯〕</i>林，风暴墙正在合拢——立刻返回着陆器！' },
  { t: [68.0, 70.3], k: 'sub', text: '来不及了。它已经开始了。' },
  { t: [83.6, 86.7], k: 'card', text: '每一个文明<br>终将被写下', small: 'EVERY CIVILIZATION IS WRITTEN DOWN' },
  { t: [88.2, 91.6], k: 'sub', text: '它开始写我们了。' },
  { t: [99.2, 103.0], k: 'title' },
  { t: [104.8, 108.6], k: 'card', text: '走进这部电影', small: '任意镜头 · 按下空格 · PRESS SPACE IN ANY SHOT' },
  { t: [113.0, 117.4], k: 'sub', text: '……那第十三座，是留给谁的？' },
];

const STORM = [[0, 0], [60.99, 0], [61, 0.26], [64.49, 0.40], [64.5, 1], [67.49, 1], [67.5, 0.72], [70.49, 0.72], [70.5, 0.6], [108.99, 0.6], [109, 0]];
const AWAKEN = [[0, 0], [76.5, 0], [79.5, 0.42], [80.15, 0.5], [80.6, 1], [120, 1]];
const INSCRIBE = [[0, 0], [87.3, 0], [92, 0.36], [97, 0.5], [104, 0.62], [109, 0.7], [120, 0.82]];
const RISE = [[0, 0], [110.4, 0], [118.5, 0.62], [120, 0.66]];
const FADE = [[0, 0], [3.4, 0], [4.9, 1], [102.6, 1], [104, 0], [109, 0], [110.0, 1], [118.4, 1], [118.5, 0], [120, 0]];
const WHITE = [[0, 0], [80.12, 0], [80.22, 1], [81.3, 0], [92.98, 0], [93, 0.3], [93.25, 0], [93.98, 0], [94, 0.3], [94.25, 0], [94.98, 0], [95, 0.3], [95.25, 0], [95.98, 0], [96, 0.3], [96.3, 0.05], [96.9, 0.35], [97.0, 1], [98.3, 0]];

export class Film {
  constructor() {
    this.state = { T: 0, steleGlow: new Float32Array(12), cam: {}, astro: {}, sh: {} };
    this.last = -1;
  }

  // line the sun up behind the mid ring so it eclipses mid-shot
  init(world) {
    const s = SHOTS.find(x => x.eclipse);
    const tm = (s.t0 + s.t1) / 2, c = gp(-150, 250, 2.0), v = new THREE.Vector3();
    let best = null;
    for (let a = 0; a < Math.PI * 2; a += 0.01) {
      world.midRingPoint(tm, a, v);
      const dx = v.x - c[0], dy = v.y - c[1], dz = v.z - c[2], L = Math.hypot(dx, dy, dz), el = Math.asin(dy / L);
      const speed = Math.abs(Math.sin(a));                       // far from the pivot axis = fast sweep
      const score = speed * 1.2 - Math.abs(el - 0.85);
      if (el > 0.3 && el < 1.3 && (!best || score > best.score)) best = { score, p: [v.x, v.y, v.z], az: Math.atan2(dx, -dz) * 180 / Math.PI, el: el * 180 / Math.PI };
    }
    if (best) { s.target = best.p; s.sun = [best.az, best.el]; }
  }

  shotIndexAt(T) {
    for (let i = SHOTS.length - 1; i >= 0; i--) if (T >= SHOTS[i].t0) return i;
    return 0;
  }

  evaluate(T) {
    T = clamp(T, 0, DURATION - 0.0001);
    const st = this.state, i = this.shotIndexAt(T), s = SHOTS[i];
    const u = clamp((T - s.t0) / (s.t1 - s.t0), 0, 1);
    st.T = T; st.index = i; st.shot = s; st.u = u;
    const c = s.cam(u, T, s);
    st.cam.p = c.p; st.cam.l = c.l; st.cam.roll = c.roll || 0; st.cam.fov = lerp(s.fov[0], s.fov[1], u); st.cam.shake = s.shake || 0;
    st.sunAz = s.sun.length > 2 ? lerp(s.sun[0], s.sun[2], u) : s.sun[0];
    st.sunEl = s.sun.length > 2 ? lerp(s.sun[1], s.sun[3], u) : s.sun[1];
    st.storm = key(T, STORM);
    st.awaken = key(T, AWAKEN);
    st.inscribe = key(T, INSCRIBE);
    st.rise13 = key(T, RISE);
    st.fade = key(T, FADE);
    st.white = key(T, WHITE);
    st.exp = s.exp || 1; st.fogMul = s.fogMul || 1;
    st.sh.range = s.sh ? s.sh[0] : 0; st.sh.focus = s.sh && s.sh.length > 1 ? [s.sh[1], s.sh[2], s.sh[3]] : null;
    for (let k = 0; k < 11; k++) {
      const tI = 70.7 + k * 0.24;
      let g = 0.22 + 1.35 * smooth(tI, tI + 0.35, T) + (T > tI ? 2.2 * Math.exp(-(T - tI) * 3) : 0);
      if (k === 5) g += 0.9 * smooth(22.6, 24.6, T) * (T < 27 ? 1 : 0);
      if (T >= 27 && T < 32) g += 0.35 * Math.max(0, Math.sin(T * 2.2 - k * 0.9));
      st.steleGlow[k] = g;
    }
    st.steleGlow[11] = st.inscribe > 0 ? 1.7 : 0;
    st.lander = T < 92.55 ? 1 : 0;
    if (T >= 109) st.lander = 0;
    st.landerFlicker = (T >= 64.5 && T < 67.5) || (T >= 92 && T < 92.55);
    const a = s.astro(u);
    st.astro.x = a.x; st.astro.z = a.z; st.astro.head = a.head; st.astro.walk = a.walk || 0; st.astro.visible = a.visible !== false;
    st.astro.phase = a.walk ? (T - s.t0) * (a.walk === 2 ? 11 : 6.2) : undefined;
    return st;
  }
}
