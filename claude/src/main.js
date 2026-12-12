// Main loop. One renderer, one world, one camera. "Film" and "game" are only
// two answers to the question: who is holding the camera this frame?
import * as THREE from 'three';
import { World, floorAt, CY } from './world.js';
import { Post } from './post.js';
import { Film, SHOTS, CAPTIONS, DURATION } from './film.js';
import { Game } from './game.js';
import { AudioEngine } from './audio.js';
import { clamp, lerp, smooth } from './noise.js';

const $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const canvas = $('view');
const audio = new AudioEngine();
let renderer, world, post, film, game, camera;
let mode = 'boot', T = 7.2, time = 0, last = 0, hold = false, ended = false, locked = false, dragging = false;
let scale = Number(qs.get('scale')) || 1, fpsAcc = 0, fpsN = 0, lastDown = -99, fadeCur = 0, refreshDt = 1 / 60;
const bootT = {};
const filmVel = new THREE.Vector3(), prevCam = new THREE.Vector3(); let prevShot = -1;
const ret = { t: 0, dur: 1.3, pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 60, cut: false };
const tq = new THREE.Quaternion(), tp = new THREE.Vector3(), te = new THREE.Euler(0, 0, 0, 'YXZ');
const rayCol = new THREE.Color(), corePos = new THREE.Vector3(0, CY, 0);
const fmt = t => { const s = Math.floor(t); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

// shot FOVs are authored for a 16:9 frame; keep the horizontal framing on any window
function filmFov(f) {
  const h = Math.tan(f * Math.PI / 360) * (16 / 9);
  return 2 * Math.atan(h / Math.min(camera.aspect, 2.39)) * 180 / Math.PI;
}

function setFilmCamera(st, dt) {
  const c = st.cam;
  camera.position.set(c.p[0], c.p[1], c.p[2]);
  camera.up.set(0, 1, 0); camera.lookAt(c.l[0], c.l[1], c.l[2]);
  if (c.shake || c.roll) {
    const s = c.shake, t = time;
    te.setFromQuaternion(camera.quaternion, 'YXZ');
    te.x += s * 0.0032 * (Math.sin(t * 1.7) + 0.6 * Math.sin(t * 4.3 + 1) + 0.3 * Math.sin(t * 9.1));
    te.y += s * 0.0032 * (Math.sin(t * 1.3 + 2) + 0.6 * Math.sin(t * 3.7) + 0.3 * Math.sin(t * 8.3 + 0.5));
    te.z += c.roll + s * 0.0018 * Math.sin(t * 2.1);
    camera.quaternion.setFromEuler(te);
    camera.position.y += s * 0.012 * Math.sin(t * 5.1);
  }
  camera.fov = filmFov(c.fov); camera.updateProjectionMatrix();
  if (st.index === prevShot && dt > 0) filmVel.copy(camera.position).sub(prevCam).divideScalar(dt); else filmVel.set(0, 0, 0);
  prevCam.copy(camera.position); prevShot = st.index;
}

// ------------------------------------------------------------ transitions
function lock() { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* sandboxed: drag-to-look still works */ } }

function enterGame(auto) {
  if (mode !== 'film') return;
  mode = 'game'; document.body.dataset.mode = 'game';
  game.enter(filmVel);
  audio.sfx('enter');
  if (!auto) lock();
  $('pause-at').textContent = `电影停在 ${fmt(T)} · 镜头 ${String(film.shotIndexAt(T) + 1).padStart(2, '0')} ${SHOTS[film.shotIndexAt(T)].name}`;
}

function exitGame() {
  if (mode !== 'game') return;
  if (document.pointerLockElement) document.exitPointerLock();
  game.exit(); audio.sfx('exit');
  if (ended) { ended = false; T = 0; }
  audio.seek(T);
  ret.t = 0; ret.pos.copy(camera.position); ret.quat.copy(camera.quaternion); ret.fov = camera.fov;
  const c = film.evaluate(T).cam, d = Math.hypot(camera.position.x - c.p[0], camera.position.y - c.p[1], camera.position.z - c.p[2]);
  ret.cut = d > 320; ret.dur = ret.cut ? 0.9 : clamp(0.9 + d / 280, 0.9, 1.7);
  prevShot = -1;
  mode = 'return'; document.body.dataset.mode = 'film';
}

function seek(t) {
  T = clamp(t, 0, DURATION - 0.05); audio.seek(T); prevShot = -1; ended = false;
  if (mode === 'game') exitGame();
}
function jump(dir) {
  const i = film.shotIndexAt(T);
  if (dir > 0) { if (i < SHOTS.length - 1) seek(SHOTS[i + 1].t0 + 0.01); }
  else seek((T - SHOTS[i].t0 > 1.2 || i === 0 ? SHOTS[i].t0 : SHOTS[i - 1].t0) + 0.01);
}

function begin() {
  if (mode !== 'boot') return;
  audio.start(); audio.seek(0);
  T = 0; fadeCur = 0; prevShot = -1; mode = 'film';
  document.body.dataset.mode = 'film';
  $('start').classList.add('gone');
}

// --------------------------------------------------------------------- UI
let capEls = [], tlFill, shotNo, shotName, timecode, lastIdx = -1, lastSec = -1;
function buildUI() {
  const caps = $('captions');
  CAPTIONS.forEach(c => {
    const d = document.createElement('div'); d.className = 'cap ' + c.k;
    d.innerHTML = c.k === 'title'
      ? '<div class="t-main">第十二碑</div><div class="t-rule"></div><div class="t-en">THE TWELFTH STELE</div>'
      : `<div class="c-main">${c.text}</div>` + (c.small ? `<div class="c-small">${c.small}</div>` : '');
    caps.appendChild(d); capEls.push({ c, d, o: -1 });
  });
  const ticks = $('tl-ticks');
  SHOTS.forEach((s, i) => {
    const seg = document.createElement('div'); seg.className = 'seg';
    seg.style.left = (s.t0 / DURATION * 100) + '%'; seg.style.width = ((s.t1 - s.t0) / DURATION * 100) + '%';
    seg.dataset.name = `${String(i + 1).padStart(2, '0')} ${s.name}`;
    ticks.appendChild(seg);
  });
  const tl = $('timeline'), tip = $('tl-tip');
  tl.addEventListener('mousemove', e => {
    const f = clamp(e.clientX / window.innerWidth, 0, 1), i = film.shotIndexAt(f * DURATION);
    tip.textContent = `${fmt(f * DURATION)} · ${String(i + 1).padStart(2, '0')} ${SHOTS[i].name}`;
    tip.style.left = clamp(e.clientX, 90, window.innerWidth - 90) + 'px';
  });
  tl.addEventListener('click', e => { if (mode === 'boot') return; seek(clamp(e.clientX / window.innerWidth, 0, 1) * DURATION); });
  const strip = $('compass-strip'), names = { 0: '北', 45: '东北', 90: '东', 135: '东南', 180: '南', 225: '西南', 270: '西', 315: '西北' };
  for (let d = -180; d <= 540; d += 15) {
    const m = document.createElement('span'); const k = ((d % 360) + 360) % 360;
    m.style.left = ((d + 180) * 4) + 'px'; m.className = names[k] ? 'mk big' : 'mk'; m.textContent = names[k] || '';
    strip.appendChild(m);
  }
  tlFill = $('tl-fill'); shotNo = $('shot-no'); shotName = $('shot-name'); timecode = $('timecode');
}

function updateFilmUI(st) {
  const showCaps = mode === 'film' || mode === 'return';
  for (const e of capEls) {
    const c = e.c;
    let o = showCaps ? smooth(c.t[0], c.t[0] + 0.55, T) * (1 - smooth(c.t[1] - 0.55, c.t[1], T)) : 0;
    o = Math.round(o * 100) / 100;
    if (o !== e.o) {
      e.o = o; e.d.style.opacity = o;
      if (c.k === 'card' || c.k === 'title') e.d.style.letterSpacing = '';
    }
    if (o > 0 && (c.k === 'card' || c.k === 'title')) e.d.style.transform = `translateY(-50%) scale(${(1 + 0.045 * (T - c.t[0]) / (c.t[1] - c.t[0])).toFixed(4)})`;
  }
  if (st.index !== lastIdx) { lastIdx = st.index; shotNo.textContent = String(st.index + 1).padStart(2, '0'); shotName.textContent = st.shot.name; }
  const sec = Math.floor(T);
  if (sec !== lastSec) { lastSec = sec; timecode.textContent = `${fmt(T)} / ${fmt(DURATION)}`; }
  tlFill.style.width = (T / DURATION * 100).toFixed(2) + '%';
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const db = renderer.getDrawingBufferSize(new THREE.Vector2());
  post.setSize(db.x * scale, db.y * scale);
  document.documentElement.style.setProperty('--bar', Math.max(0, (h - w / 2.39) / 2).toFixed(1) + 'px');
}

// ------------------------------------------------------------------- loop
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; time += dt;
  if (mode === 'film' && !hold) {
    T += dt;
    if (T >= DURATION - 0.02) { T = DURATION - 0.02; ended = true; enterGame(true); game.notice('电影结束了。世界还在这里。', 7); }
  }
  const st = film.evaluate(T);
  if (mode === 'game') { st.astro.walk = 0; st.astro.phase = undefined; }
  world.apply(st, game.ov, dt, time, mode === 'boot' ? 'film' : mode);

  let fadeT = st.fade, white = st.white;
  if (mode === 'film' || mode === 'boot') setFilmCamera(st, dt);
  else if (mode === 'game') { game.update(dt, st); fadeT = 1; white = 0; }
  else if (mode === 'return') {
    ret.t += dt; const u = clamp(ret.t / ret.dur, 0, 1);
    setFilmCamera(st, dt);
    if (ret.cut) {
      if (u < 0.5) { camera.position.copy(ret.pos); camera.quaternion.copy(ret.quat); camera.fov = ret.fov; camera.updateProjectionMatrix(); }
      fadeT = (u < 0.5 ? 1 : st.fade) * Math.pow(Math.abs(1 - 2 * u), 0.8);
    } else {
      const k = u * u * u * (u * (u * 6 - 15) + 10), f = camera.fov;
      tp.copy(camera.position); tq.copy(camera.quaternion);
      camera.position.lerpVectors(ret.pos, tp, k); camera.quaternion.slerpQuaternions(ret.quat, tq, k);
      camera.fov = lerp(ret.fov, f, k); camera.updateProjectionMatrix();
      fadeT = lerp(1, st.fade, k);
    }
    white *= u;
    if (u >= 1) mode = 'film';
  }
  if (mode === 'boot') { fadeT = 0.5; white = 0; }
  fadeCur = mode === 'game' ? lerp(fadeCur, fadeT, 1 - Math.exp(-dt * 4)) : fadeT;
  camera.updateMatrixWorld();

  const filmCam = mode === 'film' || mode === 'boot' || (mode === 'return' && ret.t / ret.dur > 0.5);
  world.frame(camera, post.h, filmCam ? st.sh.range : 0, filmCam ? st.sh.focus : null);
  updateFilmUI(st);

  audio.update({
    T, playing: mode === 'film' && !hold, mode: mode === 'game' ? 'game' : 'film', storm: st.storm, awaken: world.awaken,
    speed: game.speed || 0, flying: game.flying, distCore: camera.position.distanceTo(corePos),
    alt: camera.position.y - floorAt(camera.position.x, camera.position.z), thunder: world.thunder && mode !== 'boot',
    rise: st.rise13 > 0.001 && T < 118.5 ? 1 : 0,
  });

  rayCol.copy(world.sunColor).multiplyScalar(0.9);
  post.render(world.scene, camera, {
    exposure: world.exposure, fogDensity: world.fogDensity, fogHeight: world.fogHeight, sunDir: world.U.uSunDir.value, sunVis: world.sunVis,
    rayCol, glow: world.U.uPillar.value * 0.55 + world.U.uBeam.value * 0.06, time, fade: fadeCur, white, grain: 0.05,
  });

  // dynamic resolution keeps the frame rate cinematic on weaker GPUs
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 1.5) {
    // compare against the display's own cadence (measured before the world existed), so a 30 Hz
    // display or a throttled tab is not mistaken for a struggling GPU
    const avg = fpsAcc / fpsN, target = Math.max(refreshDt, 1 / 60); fpsAcc = 0; fpsN = 0;
    if (avg > target * 1.3 && scale > 0.5) { scale = Math.max(0.5, scale * 0.85); lastDown = time; resize(); }
    else if (avg < target * 1.1 && scale < 1 && time - lastDown > 14) { scale = Math.min(1, scale * 1.1); resize(); }
  }
}

// ------------------------------------------------------------------- boot
async function boot() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    if (!renderer.capabilities.isWebGL2) throw new Error('webgl2');
  } catch (e) { $('start-status').textContent = '此设备不支持 WebGL2，无法放映。'; return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  camera = new THREE.PerspectiveCamera(40, 1, 0.4, 90000);
  let tb = performance.now(); const lap = k => { const t = performance.now(); bootT[k] = Math.round(t - tb); tb = t; };
  world = new World(renderer); lap('world');
  post = new Post(renderer, world.U);
  film = new Film(); film.init(world);
  game = new Game(world, camera, audio);
  buildUI(); resize();
  world.apply(film.evaluate(T), game.ov, 0, 0, 'film'); world.updateEnv(0, true); lap('setup');
  // Shader compilation is the slow part of a first visit (seconds on a cold driver cache). Kick it off
  // on the driver's worker threads and wait without blocking, so the page stays alive meanwhile.
  $('start-status').textContent = '正在编译着色器 · 首次打开需要几秒';
  try {
    if (renderer.compileAsync) await Promise.race([renderer.compileAsync(world.scene, camera), new Promise(r => setTimeout(r, 30000))]);
    else renderer.compile(world.scene, camera);
  } catch (e) { /* compiled lazily instead */ }
  lap('compile');

  window.addEventListener('resize', resize);
  window.addEventListener('keydown', e => {
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault(); if (e.repeat) return;
      if (mode === 'boot') { if (e.code === 'Enter') begin(); }
      else if (e.code === 'Space') { if (mode === 'film') enterGame(false); else if (mode === 'game') exitGame(); }
      return;
    }
    if (e.code === 'KeyM' && !e.repeat) { audio.setMuted(!audio.muted); document.body.classList.toggle('muted', audio.muted); }
    if (mode === 'game') { if (e.code.startsWith('Arrow')) e.preventDefault(); if (!e.repeat) game.key(e.code, true); }
    else if (mode === 'film' && !e.repeat) { if (e.code === 'ArrowRight') jump(1); else if (e.code === 'ArrowLeft') jump(-1); }
  });
  window.addEventListener('keyup', e => { if (mode === 'game') game.key(e.code, false); });
  window.addEventListener('blur', () => { if (game) game.keys = {}; });
  canvas.addEventListener('mousedown', () => { dragging = true; });
  window.addEventListener('mouseup', () => { dragging = false; });
  canvas.addEventListener('click', () => { if (mode === 'game' && !locked) lock(); });
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; document.body.classList.toggle('locked', locked); });
  window.addEventListener('mousemove', e => { if (mode !== 'game') return; if (locked) game.look(e.movementX, e.movementY); else if (dragging) game.look(-e.movementX * 1.4, -e.movementY * 1.4); });
  $('btn-start').addEventListener('click', begin);
  $('hint-film').addEventListener('click', () => enterGame(false));
  $('hint-game').addEventListener('click', exitGame);

  $('start').classList.add('ready');
  $('start-status').textContent = '';
  window.__film = { seek, enter: enterGame, exit: exitGame, begin, jump, setHold: v => { hold = v; }, get T() { return T; }, get mode() { return mode; }, get scale() { return scale; }, get refreshDt() { return refreshDt; }, bootT, world, game, camera, SHOTS };
  if (qs.get('autostart')) { $('start').style.transition = 'none'; begin(); if (qs.get('t')) { seek(Number(qs.get('t'))); hold = qs.get('hold') === '1'; } }
  last = performance.now();
  requestAnimationFrame(tick);
}

// Measure the display cadence on an empty page first, then build the world.
(function probe() {
  const d = []; let prev = 0, done = false;
  const go = () => { if (done) return; done = true; if (d.length > 5) { d.sort((a, b) => a - b); refreshDt = clamp(d[d.length >> 1] / 1000, 1 / 240, 1 / 20); } setTimeout(boot, 30); };
  const f = now => { if (done) return; if (prev) d.push(now - prev); prev = now; if (d.length < 14) requestAnimationFrame(f); else go(); };
  requestAnimationFrame(f); setTimeout(go, 1500);
})();
