// The playable layer: first-person explorer with a thruster suit, simple
// collisions against the megastructures, and things to touch.
import * as THREE from 'three';
import { groundH, floorAt, STELES, STELE_H, LAND, WRECK, CY, WELL_Y, RINGS, SITES, THIRTEEN } from './world.js';
import { clamp, lerp } from './noise.js';

const CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
const LORE = [
  ['潮民', 'THE TIDEFOLK', '没有陆地的世界。他们用洋流书写，一句话要流淌三百年。存续四十一万年。最后一行：“海，终于静了。”'],
  ['织光者', 'THE LIGHTWEAVERS', '他们把恒星的光纺成城市，从未见过夜晚。直到他们的太阳，被自己纺完。'],
  ['沉默议会', 'THE QUIET ASSEMBLY', '一生不曾发出声音。他们的全部历史，是一种延续了九万年的气味。'],
  ['孢群', 'THE NINTH BLOOM', '一个个体，覆盖了三颗行星。它记得每一粒孢子的名字。'],
  ['钟匠', 'THE CLOCKWRIGHTS', '他们以为这座浑仪是自己造的。碑文的最后一段，纠正了这一点。'],
  ['深眠者', 'THE DEEP SLEEPERS', '他们梦见了后来的所有人。包括此刻站在这里的你。'],
  ['火之子嗣', 'CHILDREN OF FIRE', '诞生于恒星表面，寿命以秒计。这一整面碑，只是他们的一个下午。'],
  ['镜族', 'THE MIRRORED', '他们没有自己的文字。碑上刻的，是他们遇见过的每一个他者。'],
  ['无名', 'UNNAMED', '这面碑文被人为抹去了一半。抹去它的工具，和刻下它的，是同一种。'],
  ['远行歌', 'THE LONG SONG', '一首歌。唱了两百万年，中途没有换过气。'],
  ['守碑人', 'THE KEEPERS', '最后一行写着：“我们以为，自己是最后一个。”'],
];
const LIN = {
  calm: ['“你也听见了，对吧？十一下，然后停住。”', '“别碰那些碑。……算了，我也碰过了。”', '“‘长庚’的燃料只够回程一次。我还没决定用不用。”', '“它们排成一圈，像钟面。可是钟，是用来等什么的呢。”'],
  storm: ['“风暴墙在合拢。它不是天气——它在把我们圈进来。”', '“别回头看。往中间走。”'],
  awake: ['“它在写我们。写得很快。”', '“我想知道最后一行是什么。又怕知道。”', '“四十年前我们回了它一句话。原来那就是第一行。”'],
};

export class Game {
  constructor(world, camera, audio) {
    this.world = world; this.camera = camera; this.audio = audio;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.roll = 0; this.fov = 62;
    this.flying = true; this.grounded = false; this.bob = 0; this.stepT = 0;
    this.keys = {}; this.active = false;
    this.ov = { awaken: null, inscribe: 0, lander: null };
    this.linIdx = 0; this.cardT = 0; this.noticeT = 0; this.near = null; this.hudT = 0;
    this._v = new THREE.Vector3(); this._f = new THREE.Vector3(); this._r = new THREE.Vector3(); this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    const $ = id => document.getElementById(id);
    this.el = { prompt: $('prompt'), card: $('card'), cardT: $('card-title'), cardE: $('card-en'), cardB: $('card-body'), loc: $('loc'), locSub: $('loc-sub'),
      stat: $('stat'), notice: $('notice'), way: $('waypoints'), compass: $('compass-strip'), modeTag: $('mode-tag') };
    this.wp = SITES.map(s => {
      const d = document.createElement('div'); d.className = 'wp';
      d.innerHTML = `<i></i><b>${s.name}</b><span></span>`;
      this.el.way.appendChild(d);
      return { s, d, dist: d.querySelector('span'), pos: new THREE.Vector3(s.x, groundH(s.x, s.z) + s.h, s.z) };
    });
    this.buildItems();
  }

  buildItems() {
    const w = this.world;
    this.items = [];
    STELES.forEach((s, i) => this.items.push({
      id: 'stele' + i, x: s.x, y: groundH(s.x, s.z) + 2, z: s.z, r: 48, flat: true,
      label: () => i < 11 ? `聆听 · 第${CN[i]}碑` : '触碰 · 第十二碑',
      act: () => {
        w.stelePulse[i] = 1; this.audio.sfx('stele', i);
        if (i < 11) this.card(`第${CN[i]}碑 · ${LORE[i][0]}`, LORE[i][1], LORE[i][2]);
        else if (w.steles[11].uni.uInscribe.value > 0.01) this.card('第十二碑', 'THE TWELFTH', '文字正在浮现。第一行，是四十年前地球发出的那一声回应。它还在往上写。');
        else this.card('第十二碑', 'THE TWELFTH · BLANK', '碑面光滑如镜，没有一个字。它映出你的脸，像在等你先开口。');
      },
    }));
    this.items.push({ id: 'lander', x: LAND.x, y: groundH(LAND.x, LAND.z) + 3, z: LAND.z, r: 17, flat: true,
      label: () => `着陆器“长庚” · ${w.landerLights > 0.5 ? '关闭' : '打开'}探照灯`,
      act: () => { this.ov.lander = w.landerLights > 0.5 ? 0 : 1; this.audio.sfx('blip'); this.card('着陆器 · 长庚', 'LANDER · CHANGGENG', '单人勘测着陆器。返程燃料：一次。舱内的通讯灯还在闪，没有人接。'); } });
    this.items.push({ id: 'lin', dyn: () => w.astro.group.position, r: 5, yo: 1.2, vis: () => w.astro.group.visible,
      label: () => '与林望舒交谈',
      act: () => {
        const st = this.lastSt, set = w.awaken > 0.5 ? LIN.awake : st && st.storm > 0.5 ? LIN.storm : LIN.calm;
        this.card('林望舒', 'SURVEYOR LIN', set[this.linIdx++ % set.length]); this.audio.sfx('blip');
      } });
    this.items.push({ id: 'wreck', x: WRECK.x, y: groundH(WRECK.x, WRECK.z) + 10, z: WRECK.z, r: 95, flat: true,
      label: () => '扫描残骸',
      act: () => { this.audio.sfx('scan'); this.card('沉船', 'THE WRECK · UNKNOWN MAKE', '沉没约 6,200 年。肋骨状龙骨是生物矿化结构。船上没有驾驶舱——这艘船，本身就是乘客。它属于第十一座碑。'); } });
    this.items.push({ id: 'keystone', x: 0, y: WELL_Y + 5.2, z: 30, r: 7,
      label: () => w.awaken > 0.5 ? '让浑仪沉睡' : '唤醒浑仪',
      act: () => {
        if (w.awaken > 0.5) { this.ov.awaken = 0; this.audio.sfx('sleep'); this.card('心井 · 钥石', 'THE KEYSTONE', '光柱收回地底。碑文停在半句。'); }
        else { this.ov.inscribe = Math.max(this.ov.inscribe, w.steles[11].uni.uInscribe.value); this.ov.awaken = 1; this.audio.sfx('wake'); this.card('心井 · 钥石', 'THE KEYSTONE', '三重环开始加速。抬头——它在点名。'); }
      } });
    this.items.push({ id: 'thirteen', x: THIRTEEN.x, y: groundH(THIRTEEN.x, THIRTEEN.z) + 2, z: THIRTEEN.z, r: 40, flat: true, vis: () => w.thirteen.mesh.visible,
      label: () => '触碰 · 第十三座',
      act: () => { this.audio.sfx('stele', 12); this.card('第十三座', 'THE THIRTEENTH', '它还在从沙里往上长。碑面是热的。上面还没有名字。'); } });
  }

  // take the camera over from the film, keeping pose and momentum
  enter(vel) {
    const c = this.camera;
    this.pos.copy(c.position);
    this._e.setFromQuaternion(c.quaternion, 'YXZ');
    this.pitch = this._e.x; this.yaw = this._e.y; this.roll = this._e.z; this.fov = c.fov;
    this.vel.copy(vel || this._v.set(0, 0, 0)); if (this.vel.length() > 80) this.vel.setLength(80);
    const alt = this.pos.y - floorAt(this.pos.x, this.pos.z);
    this.flying = alt > 2.6; this.grounded = false; this.active = true; this.keys = {};
    this.el.prompt.classList.remove('on'); this.near = null;
  }
  exit() { this.active = false; this.ov.awaken = null; this.ov.lander = null; this.keys = {}; this.el.prompt.classList.remove('on'); this.el.card.classList.remove('on'); }

  look(dx, dy) {
    const k = 0.0021 * (this.fov / 62);
    this.yaw -= dx * k; this.pitch = clamp(this.pitch - dy * k, -1.5, 1.5);
  }
  key(code, down) {
    this.keys[code] = down;
    if (!down) return;
    if (code === 'KeyF') { this.flying = !this.flying; this.audio.sfx('blip'); if (this.flying && this.grounded) this.vel.y = 6; this.notice(this.flying ? '推进器 · 开' : '推进器 · 关'); }
    if (code === 'KeyE') this.interact();
  }
  interact() { if (this.near) this.near.act(); }

  card(t, e, b) { const el = this.el; el.cardT.textContent = t; el.cardE.textContent = e; el.cardB.textContent = b; el.card.classList.add('on'); this.cardT = 9; }
  notice(t, dur = 2.2) { this.el.notice.textContent = t; this.el.notice.classList.add('on'); this.noticeT = dur; }

  collide() {
    const p = this.pos, w = this.world;
    const cyl = (x, z, r, top) => { if (p.y > top) return; const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < r && d > 1e-4) { p.x = x + dx / d * r; p.z = z + dz / d * r; } };
    for (let i = 0; i < 12; i++) {
      const s = STELES[i], base = groundH(s.x, s.z) - 10;
      cyl(s.x, s.z, lerp(20, 7, clamp((p.y - base) / STELE_H, 0, 1)) * 0.74 + 1.2, base + STELE_H + 2);
    }
    if (w.thirteen.mesh.visible) { const top = w.thirteen.mesh.position.y + STELE_H * 0.72; cyl(THIRTEEN.x, THIRTEEN.z, 9, top + 2); }
    cyl(LAND.x, LAND.z, 5.4, groundH(LAND.x, LAND.z) + 11);
    cyl(0, 30, 1.9, WELL_Y + 6.5);
    if (w.astro.group.visible) cyl(w.astro.group.position.x, w.astro.group.position.z, 0.7, w.astro.group.position.y + 2.2);
    // core
    const v = this._v.set(p.x, p.y - CY, p.z), d = v.length();
    if (d < 29) { v.setLength(29); p.set(v.x, v.y + CY, v.z); }
    // the three rings (they move, so they can push you)
    const groups = [w.arm.tilt, w.arm.mid, w.arm.inner];
    for (let i = 0; i < 3; i++) {
      const g = groups[i], R = RINGS[i].R, hw = RINGS[i].w / 2 + 1.6, ht = RINGS[i].t / 2 + 1.6;
      const l = g.worldToLocal(v.copy(p)), rad = Math.hypot(l.x, l.z);
      let dr = rad - R, dy = l.y;
      if (Math.abs(dr) < hw && Math.abs(dy) < ht && rad > 1) {
        if (hw - Math.abs(dr) < ht - Math.abs(dy)) dr = Math.sign(dr || 1) * hw; else dy = Math.sign(dy || 1) * ht;
        l.set(l.x / rad * (R + dr), dy, l.z / rad * (R + dr));
        p.copy(g.localToWorld(l));
      }
    }
  }

  update(dt, st) {
    this.lastSt = st;
    const k = this.keys, p = this.pos, c = this.camera;
    const mf = ((k.KeyW || k.ArrowUp) ? 1 : 0) - ((k.KeyS || k.ArrowDown) ? 1 : 0);
    const ms = ((k.KeyD || k.ArrowRight) ? 1 : 0) - ((k.KeyA || k.ArrowLeft) ? 1 : 0);
    const mv = (k.KeyR ? 1 : 0) - (k.KeyC ? 1 : 0);
    const boost = k.ShiftLeft || k.ShiftRight;
    const cp = Math.cos(this.pitch), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const fwd = this._f, right = this._r.set(cy, 0, -sy), t = this._v;
    let speed = 0;
    if (this.flying) {
      fwd.set(-sy * cp, Math.sin(this.pitch), -cy * cp);
      t.set(0, 0, 0).addScaledVector(fwd, mf).addScaledVector(right, ms); t.y += mv;
      if (t.lengthSq() > 1) t.normalize();
      t.multiplyScalar(boost ? 200 : 46);
      this.vel.lerp(t, 1 - Math.exp(-dt * 2.3));
      p.addScaledVector(this.vel, dt);
      const fl = floorAt(p.x, p.z) + 1.3;
      if (p.y < fl) { p.y = fl; if (this.vel.y < 0) this.vel.y = 0; }
      this.grounded = false;
      speed = this.vel.length();
    } else {
      fwd.set(-sy, 0, -cy);
      t.set(0, 0, 0).addScaledVector(fwd, mf).addScaledVector(right, ms);
      if (t.lengthSq() > 1) t.normalize();
      t.multiplyScalar(boost ? 11.5 : 5.2);
      const a = 1 - Math.exp(-dt * (this.grounded ? 9 : 1.5));
      this.vel.x += (t.x - this.vel.x) * a; this.vel.z += (t.z - this.vel.z) * a;
      this.vel.y -= 16 * dt;
      p.addScaledVector(this.vel, dt);
      const fl = floorAt(p.x, p.z) + 1.72;
      if (p.y <= fl || (this.grounded && p.y - fl < 0.5)) { p.y = fl; this.vel.y = 0; this.grounded = true; } else this.grounded = false;
      speed = Math.hypot(this.vel.x, this.vel.z);
      if (this.grounded && speed > 0.6) {
        this.bob += dt * speed * 1.35; this.stepT -= dt * speed;
        if (this.stepT <= 0) { this.stepT = 1.9; this.audio.sfx('step'); }
      }
    }
    this.collide();
    const rr = Math.hypot(p.x, p.z);
    if (rr > 9000) { p.x *= 9000 / rr; p.z *= 9000 / rr; this.notice('信号衰减 · 已到达勘测边界'); }
    if (p.y > 5200) { p.y = 5200; this.vel.y = Math.min(0, this.vel.y); }

    const tf = this.flying ? 62 + clamp(speed / 200, 0, 1) * 16 : 62 + (boost && speed > 6 ? 4 : 0);
    this.fov += (tf - this.fov) * (1 - Math.exp(-dt * 2.2));
    this.roll *= Math.exp(-dt * 3);
    const bobY = this.flying ? 0 : Math.sin(this.bob * 2) * 0.035 * clamp(speed / 5, 0, 1.4);
    c.position.set(p.x, p.y + bobY, p.z);
    c.rotation.set(this.pitch, this.yaw, this.roll + (this.flying ? clamp(-ms * speed / 200, -1, 1) * 0.06 : 0), 'YXZ');
    c.fov = this.fov; c.updateProjectionMatrix();
    this.speed = speed;

    // player-driven awakening keeps writing the twelfth stele
    if (this.ov.awaken === 1) this.ov.inscribe = Math.min(1, this.ov.inscribe + dt * 0.02);
    else if (this.ov.awaken === 0) this.ov.inscribe = this.world.steles[11].uni.uInscribe.value;

    this.updateHud(dt);
  }

  updateHud(dt) {
    const p = this.pos, c = this.camera, el = this.el, w = this.world;
    // nearest interactable
    let best = null, bd = 1e9;
    for (const it of this.items) {
      if (it.vis && !it.vis()) continue;
      let x = it.x, y = it.y, z = it.z;
      if (it.dyn) { const q = it.dyn(); x = q.x; y = q.y + (it.yo || 0); z = q.z; }
      const dh = Math.hypot(p.x - x, p.z - z), dy = Math.abs(p.y - y);
      const d = it.flat ? (dy < 70 ? dh : 1e9) : Math.hypot(dh, dy);
      if (d < it.r && d < bd) { bd = d; best = it; }
    }
    if (best !== this.near) { this.near = best; el.prompt.classList.toggle('on', !!best); }
    if (best) el.prompt.innerHTML = `<kbd>E</kbd>${best.label()}`;
    if (this.cardT > 0) { this.cardT -= dt; if (this.cardT <= 0) el.card.classList.remove('on'); }
    if (this.noticeT > 0) { this.noticeT -= dt; if (this.noticeT <= 0) el.notice.classList.remove('on'); }

    // waypoints
    const W = window.innerWidth, H = window.innerHeight, v = this._v;
    for (const wp of this.wp) {
      const dist = Math.hypot(p.x - wp.pos.x, p.y - wp.pos.y, p.z - wp.pos.z);
      v.copy(wp.pos).project(c);
      const behind = v.z > 1;
      let x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
      if (behind) { x = W - x; y = H - 40; }
      const m = 46, cx = clamp(x, m, W - m), cyy = clamp(y, m + 30, H - m - 30), off = behind || cx !== x || cyy !== y;
      wp.d.style.transform = `translate(${cx.toFixed(0)}px,${cyy.toFixed(0)}px)`;
      wp.d.style.opacity = dist < 70 ? 0 : off ? 0.45 : 0.9;
      wp.d.classList.toggle('off', off);
    }
    this.hudT -= dt;
    if (this.hudT <= 0) {
      this.hudT = 0.12;
      for (const wp of this.wp) { const d = Math.hypot(p.x - wp.pos.x, p.y - wp.pos.y, p.z - wp.pos.z); wp.dist.textContent = d > 1000 ? (d / 1000).toFixed(1) + ' km' : d.toFixed(0) + ' m'; }
      let near = null, nd = 1e9;
      for (const s of SITES) { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < nd) { nd = d; near = s; } }
      const inside = nd < (near.id === 'armillary' ? 260 : near.id === 'well' ? 420 : 300);
      el.loc.textContent = inside ? near.name : 'TESSERA-9 · 荒原';
      el.locSub.textContent = inside ? near.en : `距 ${near.name} ${(nd).toFixed(0)} m`;
      const alt = p.y - floorAt(p.x, p.z);
      el.stat.innerHTML = `<span>${this.flying ? '推进器' : '步行'}</span><span>${(this.speed * 3.6).toFixed(0)} km/h</span><span>高度 ${Math.max(0, alt - 1.7).toFixed(0)} m</span><span>X ${p.x.toFixed(0)} · Z ${p.z.toFixed(0)}</span>`;
      el.modeTag.textContent = this.flying ? '推进器' : '步行';
    }
    // compass: heading 0 = north (-z)
    const hd = ((-this.yaw * 180 / Math.PI) % 360 + 360) % 360;
    el.compass.style.transform = `translateX(${(-hd * 4).toFixed(1)}px)`;
  }
}
