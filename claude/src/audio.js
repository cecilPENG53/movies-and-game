// Everything you hear is synthesised live with WebAudio: the trailer score is a
// cue sheet locked to film time, and the same drone/pad simply holds as an
// ambient bed when the film hands over to the game.
const A4 = 440, n = s => A4 * Math.pow(2, s / 12);   // semitones from A4
const D1 = n(-43), D2 = n(-31);

export class AudioEngine {
  constructor() { this.ctx = null; this.muted = false; this.schedT = 0; this.gridT = 0; this.cues = []; this.buildCues(); }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    let ctx; try { ctx = this.ctx = new C(); } catch (e) { return; }
    const g = (v, to) => { const x = ctx.createGain(); x.gain.value = v; if (to) x.connect(to); return x; };
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -13; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.28;
    comp.connect(ctx.destination);
    this.master = g(this.muted ? 0 : 0.85, comp);
    this.rev = ctx.createConvolver(); this.rev.buffer = this.impulse(4.5); this.rev.connect(g(0.5, this.master));
    this.scoreLP = ctx.createBiquadFilter(); this.scoreLP.type = 'lowpass'; this.scoreLP.frequency.value = 18000; this.scoreLP.connect(this.master);
    this.score = g(1, this.scoreLP); this.score.connect(g(0.32, this.rev));
    this.world = g(1, this.master); this.world.connect(g(0.12, this.rev));
    this.noise = this.noiseBuf(2, false); this.brown = this.noiseBuf(5, true);
    const loop = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };
    const filt = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; return b; };
    const osc = (type, f, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };
    // wind
    this.windF = filt('bandpass', 420, 0.5); this.windG = g(0, this.world); loop(this.brown).connect(this.windF); this.windF.connect(this.windG);
    this.whF = filt('bandpass', 1700, 3); this.whG = g(0, this.world); loop(this.noise).connect(this.whF); this.whF.connect(this.whG);
    // drone
    const dl = filt('lowpass', 150, 0.8); this.droneG = g(0, this.score); dl.connect(this.droneG);
    this.droneO = [osc('sawtooth', D2, dl), osc('sawtooth', D2 * 1.006, dl), osc('sine', D1, dl)];
    // pad
    this.padF = filt('lowpass', 600, 0.6); this.padG = g(0, this.score); this.padF.connect(this.padG);
    this.padO = []; for (let i = 0; i < 4; i++) { this.padO.push(osc('sawtooth', 220, this.padF), osc('sawtooth', 221, this.padF)); }
    this.chord = -1;
    // armillary hum
    this.humG = g(0, this.world); const hl = filt('lowpass', 260, 1); hl.connect(this.humG);
    this.humO = [osc('sine', 41, hl), osc('triangle', 82.4, hl), osc('sine', 123.3, hl)];
    // thruster + rumble
    this.thrF = filt('bandpass', 700, 0.8); this.thrG = g(0, this.world); loop(this.noise).connect(this.thrF); this.thrF.connect(this.thrG);
    const rl = filt('lowpass', 70, 0.7); this.rumG = g(0, this.world); loop(this.brown).connect(rl); rl.connect(this.rumG);
    this.shaper = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; this.shaper[i] = Math.tanh(x * 2.6); }
  }

  noiseBuf(sec, brown) {
    const c = this.ctx, b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return b;
  }
  impulse(sec) {
    const c = this.ctx, b = c.createBuffer(2, c.sampleRate * sec, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6); }
    return b;
  }
  setMuted(m) { this.muted = m; if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.05); }

  // ------------------------------------------------------------ one-shots
  env(gain, t, a, peak, d) { gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(peak, t + a); gain.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  braam(t, f, dur, gain) {
    const c = this.ctx, out = c.createGain(), ws = c.createWaveShaper(), lp = c.createBiquadFilter();
    ws.curve = this.shaper; lp.type = 'lowpass'; lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(160, t); lp.frequency.exponentialRampToValueAtTime(1500, t + 0.12); lp.frequency.exponentialRampToValueAtTime(240, t + dur);
    const pre = c.createGain(); pre.gain.value = 0.5; pre.connect(ws); ws.connect(lp); lp.connect(out); out.connect(this.score);
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(gain, t + 0.05); out.gain.setValueAtTime(gain, t + dur * 0.35); out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const [m, ty] of [[1, 'sawtooth'], [2.003, 'sawtooth'], [2.996, 'sawtooth'], [4.01, 'sawtooth'], [0.5, 'square'], [1.498, 'sawtooth']]) {
      const o = c.createOscillator(); o.type = ty; o.frequency.setValueAtTime(f * m * 0.94, t); o.frequency.exponentialRampToValueAtTime(f * m, t + 0.09);
      o.connect(pre); o.start(t); o.stop(t + dur + 0.1);
    }
  }
  hit(t, gain) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.4);
    this.env(g, t, 0.004, gain, 1.3); o.connect(g); g.connect(this.score); o.start(t); o.stop(t + 1.5);
    const s = c.createBufferSource(), lp = c.createBiquadFilter(), g2 = c.createGain();
    s.buffer = this.noise; lp.type = 'lowpass'; lp.frequency.value = 700; this.env(g2, t, 0.002, gain * 0.5, 0.35);
    s.connect(lp); lp.connect(g2); g2.connect(this.score); s.start(t); s.stop(t + 0.5);
  }
  riser(t, dur, gain) {
    const c = this.ctx, s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(250, t); bp.frequency.exponentialRampToValueAtTime(7000, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + dur); g.gain.setValueAtTime(0.0001, t + dur + 0.01);
    s.connect(bp); bp.connect(g); g.connect(this.score); s.start(t); s.stop(t + dur + 0.05);
    const o = c.createOscillator(), g2 = c.createGain(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(D2, t); o.frequency.exponentialRampToValueAtTime(D2 * 4, t + dur);
    g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(gain * 0.22, t + dur); g2.gain.setValueAtTime(0.0001, t + dur + 0.01);
    o.connect(g2); g2.connect(this.score); o.start(t); o.stop(t + dur + 0.05);
  }
  beep(t, f, gain) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.value = f;
    this.env(g, t, 0.005, gain, 0.13); o.connect(g); g.connect(this.score); o.start(t); o.stop(t + 0.2);
  }
  piano(t, f, gain) {
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    this.env(g, t, 0.006, gain, 3.0); lp.connect(g); g.connect(this.score);
    for (const [m, ty, v] of [[1, 'triangle', 1], [2, 'sine', 0.35], [0.5, 'sine', 0.5]]) { const o = c.createOscillator(), og = c.createGain(); o.type = ty; o.frequency.value = f * m; og.gain.value = v; o.connect(og); og.connect(lp); o.start(t); o.stop(t + 3.2); }
  }
  pulse(t, f, gain, cut) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = f; o2.frequency.value = f * 0.5;
    lp.type = 'lowpass'; lp.Q.value = 5; lp.frequency.setValueAtTime(cut, t); lp.frequency.exponentialRampToValueAtTime(140, t + 0.13);
    this.env(g, t, 0.003, gain, 0.16); o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.score);
    o.start(t); o2.start(t); o.stop(t + 0.2); o2.stop(t + 0.2);
  }
  bell(t, f, gain, dest) {
    const c = this.ctx, car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain();
    car.frequency.value = f; mod.frequency.value = f * 2.76;
    mg.gain.setValueAtTime(f * 2.2, t); mg.gain.exponentialRampToValueAtTime(1, t + 2.5);
    mod.connect(mg); mg.connect(car.frequency); this.env(g, t, 0.004, gain, 4.5);
    car.connect(g); g.connect(dest || this.world); g.connect(this.rev); car.start(t); mod.start(t); car.stop(t + 4.8); mod.stop(t + 4.8);
  }
  thunder(gain) {
    const c = this.ctx, t = c.currentTime + 0.05 + Math.random() * 0.4, s = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.brown; s.loop = true; lp.type = 'lowpass'; lp.frequency.setValueAtTime(260, t); lp.frequency.exponentialRampToValueAtTime(50, t + 3);
    this.env(g, t, 0.03, gain, 3.2); s.connect(lp); lp.connect(g); g.connect(this.world); s.start(t, Math.random() * 3); s.stop(t + 3.4);
  }
  sweep(t, f0, f1, dur, gain) {
    const c = this.ctx, s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; bp.type = 'bandpass'; bp.Q.value = 2; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, dur * 0.4, gain, dur * 0.6); s.connect(bp); bp.connect(g); g.connect(this.world); s.start(t); s.stop(t + dur + 0.1);
  }
  sfx(name, arg) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01, penta = [-24, -21, -19, -17, -14, -12, -9, -7, -5, -2, 0, 3, -29];
    if (name === 'stele') { this.bell(t, n(penta[arg % 13]), 0.22); this.bell(t + 0.02, n(penta[arg % 13] - 12), 0.14); }
    else if (name === 'blip') { this.beep(t, 990, 0.08); this.beep(t + 0.07, 1320, 0.07); }
    else if (name === 'scan') { this.sweep(t, 400, 3200, 0.9, 0.12); this.beep(t + 0.9, 1568, 0.07); }
    else if (name === 'step') { const c = this.ctx, s = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; lp.type = 'lowpass'; lp.frequency.value = 420 + Math.random() * 200; this.env(g, t, 0.004, 0.09, 0.09); s.connect(lp); lp.connect(g); g.connect(this.world); s.start(t, Math.random()); s.stop(t + 0.14); }
    else if (name === 'wake') { this.braam(t, D1, 5, 0.7); this.hit(t, 0.9); this.riser(t, 3, 0.2); }
    else if (name === 'sleep') { this.sweep(t, 2400, 120, 2.2, 0.2); this.hit(t, 0.4); }
    else if (name === 'enter') { this.sweep(t, 300, 2600, 0.5, 0.10); this.hit(t, 0.35); }
    else if (name === 'exit') { this.sweep(t, 2600, 300, 0.6, 0.10); }
  }

  // ------------------------------------------------------------ cue sheet
  buildCues() {
    const q = (t, f) => this.cues.push({ t, f });
    for (let k = 0; k < 11; k++) q(0.5 + k * 0.24, (a, t) => a.beep(t, 1318.5, 0.2));
    q(3.5, (a, t) => a.hit(t, 0.5));
    const mel = [[5, 0], [7, 8], [9, 7], [11, 5], [13, 0], [15, 3], [17, 1], [19, 0], [21, 5], [23, 8], [25, 7], [28, 0], [30, 3], [33, 1], [35, 0], [39.5, 12], [41.5, 8], [45, 7], [50, 5], [55, 3]];
    for (const [t, s] of mel) q(t, (a, tt) => a.piano(tt, n(s), 0.16));
    q(21, (a, t) => a.hit(t, 0.45)); q(27, (a, t) => a.hit(t, 0.4)); q(32, (a, t) => a.hit(t, 0.5));
    q(34, (a, t) => a.riser(t, 3, 0.22));
    q(37, (a, t) => { a.braam(t, D1, 4.6, 0.8); a.hit(t, 1.0); });
    q(43, (a, t) => a.hit(t, 0.7));
    q(48, (a, t) => { a.hit(t, 0.7); a.braam(t, D1, 3.2, 0.42); });
    q(53, (a, t) => a.hit(t, 0.6));
    q(57, (a, t) => a.riser(t, 3.5, 0.32));
    q(61, (a, t) => { a.hit(t, 1.1); a.braam(t, D1, 3.4, 0.9); });
    q(64.5, (a, t) => a.hit(t, 0.95)); q(67.5, (a, t) => a.hit(t, 0.95));
    q(70.5, (a, t) => { a.hit(t, 1.0); a.braam(t, D1 * 1.189, 3, 0.8); });
    const asc = [-24, -21, -19, -17, -14, -12, -9, -7, -5, -2, 0];
    for (let k = 0; k < 11; k++) q(70.7 + k * 0.24, (a, t) => a.bell(t, n(asc[k]), 0.16, a.score));
    q(73.5, (a, t) => a.hit(t, 1.0));
    q(76.5, (a, t) => { a.hit(t, 1.0); a.braam(t, D1 * 1.335, 3, 0.85); a.riser(t, 3, 0.5); });
    q(80.2, (a, t) => { a.braam(t, D1, 6.5, 1.25); a.hit(t, 1.3); a.bell(t, n(-12), 0.2, a.score); });
    q(83, (a, t) => a.hit(t, 0.9));
    q(87, (a, t) => { a.hit(t, 0.8); a.braam(t, D1 * 0.891, 4, 0.6); });
    q(92, (a, t) => a.riser(t, 5, 0.6));
    for (let k = 0; k < 5; k++) q(92 + k, (a, t) => a.hit(t, 0.7 + k * 0.08));
    q(97, (a, t) => { a.braam(t, D1, 7.5, 1.3); a.hit(t, 1.3); });
    q(99.2, (a, t) => { a.hit(t, 0.9); a.piano(t, n(5), 0.22); a.piano(t, n(-7), 0.18); });
    q(101.2, (a, t) => a.piano(t, n(0), 0.16));
    for (let k = 0; k < 11; k++) q(105 + k * 0.24, (a, t) => a.beep(t, 1318.5, 0.16));
    q(105 + 11 * 0.24 + 0.24, (a, t) => { a.beep(t, 987.8, 0.3); a.hit(t, 0.5); });
    for (let k = 0; k < 12; k++) q(111.6 + k * 0.24, (a, t) => a.beep(t, 1318.5, 0.07));
    q(111.6 + 12 * 0.24 + 0.3, (a, t) => a.beep(t, 740, 0.2));
    q(110.4, (a, t) => a.braam(t, D1 * 0.749, 8, 0.4));
    q(118.5, (a, t) => a.hit(t, 0.8));
    this.cues.sort((a, b) => a.t - b.t);
  }
  seek(T) { this.schedT = T; this.gridT = Math.ceil(T * 8) / 8; }

  // ------------------------------------------------------- per-frame mix
  // o: { T, playing, mode, storm, awaken, speed, flying, distCore, alt, thunder, rise }
  update(o) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const now = c.currentTime, T = o.T, set = (p, v, tc = 0.12) => p.setTargetAtTime(v, now, tc);
    const film = o.mode === 'film';
    if (film && o.playing) {
      const ahead = T + 0.09;
      for (const cue of this.cues) if (cue.t > this.schedT && cue.t <= ahead) cue.f(this, now + Math.max(0, cue.t - T));
      // pulse ostinato on a 1/8 s grid
      while (this.gridT <= ahead) {
        const g = this.gridT, i = Math.round(g * 8);
        if (g > this.schedT - 1e-6) {
          const at = now + Math.max(0, g - T);
          if (g >= 37 && g < 60.5 && i % 2 === 0) { const acc = i % 8 === 0; this.pulse(at, D2 * (i % 16 === 12 ? 1.189 : 1), acc ? 0.11 : 0.06, acc ? 900 : 500); }
          else if (g >= 61 && g < 79.5) { const acc = i % 4 === 0, r = g < 70.5 ? 1 : g < 76.5 ? 1.189 : 1.335; this.pulse(at, D2 * r * (i % 8 === 6 ? 2 : 1), acc ? 0.15 : 0.075, acc ? 1700 : 800); }
          else if (g >= 80.2 && g < 97) { const acc = i % 4 === 0, r = g < 87 ? 1 : g < 92 ? 0.891 : 1; this.pulse(at, D2 * r * (i % 8 === 6 ? 2 : i % 8 === 3 ? 1.5 : 1), acc ? 0.17 : 0.09, acc ? 2400 : 1100); }
        }
        this.gridT += 0.125;
      }
      this.schedT = ahead;
    }
    // score beds as functions of (possibly frozen) film time
    const duck = (T > 60.5 && T < 61) || (T > 79.5 && T < 80.2) ? 0 : 1;
    let dr = T < 3.5 ? 0.05 * T / 3.5 + 0.02 : T < 37 ? 0.13 : T < 61 ? 0.17 : T < 97 ? 0.21 : T < 104 ? 0.21 * (1 - (T - 97) / 7) + 0.03 : T < 109 ? 0.03 : T < 118.5 ? 0.17 : 0;
    let pd = T < 3.5 ? 0 : T < 37 ? 0.035 + 0.02 * (T - 3.5) / 33.5 : T < 61 ? 0.075 : T < 97 ? 0.095 : T < 104 ? 0.12 * (1 - (T - 97) / 7) : T < 109 ? 0 : T < 118.5 ? 0.04 : 0;
    const cut = T < 37 ? 520 : T < 61 ? 1100 : T < 80.2 ? 1900 : T < 104 ? 3000 : 600;
    const ch = T < 37 ? 0 : T < 53 ? 1 : T < 61 ? 2 : T < 70.5 ? 0 : T < 76.5 ? 3 : T < 80.2 ? 4 : T < 87 ? 0 : T < 92 ? 2 : T < 109 ? 0 : 5;
    if (ch !== this.chord) {
      this.chord = ch;
      const chords = [[-19, -12, -4, 3], [-23, -16, -9, -4], [-21, -14, -9, -2], [-16, -9, -4, 3], [-14, -7, -2, 5], [-19, -12, -5, 2]];
      chords[ch].forEach((s, i) => { set(this.padO[i * 2].frequency, n(s), 0.4); set(this.padO[i * 2 + 1].frequency, n(s) * 1.007, 0.4); });
    }
    set(this.droneG.gain, dr * duck, 0.06); set(this.padG.gain, pd * duck, 0.08); set(this.padF.frequency, cut, 0.5);
    set(this.score.gain, film ? 1 : 0.55, 0.5); set(this.scoreLP.frequency, film ? 18000 : 1400, 0.4);
    // world
    const hi = Math.min(1, Math.max(0, o.alt / 300));
    set(this.windG.gain, 0.05 + 0.34 * o.storm + (film ? 0 : 0.05 + 0.08 * hi), 0.3);
    set(this.windF.frequency, 380 + 500 * o.storm + 120 * Math.sin(now * 0.31) + 80 * Math.sin(now * 0.83), 0.3);
    set(this.whG.gain, 0.006 + 0.05 * o.storm * (0.6 + 0.4 * Math.sin(now * 1.7)), 0.3);
    const prox = Math.min(1, 380 / Math.max(120, o.distCore));
    set(this.humG.gain, (0.05 + 0.2 * o.awaken) * prox * prox, 0.3);
    set(this.humO[0].frequency, 41 * (1 + 0.5 * o.awaken), 0.6); set(this.humO[1].frequency, 82.4 * (1 + 0.5 * o.awaken), 0.6); set(this.humO[2].frequency, 123.3 * (1 + 0.5 * o.awaken), 0.6);
    const thr = !film && o.flying ? Math.min(1, o.speed / 120) : 0;
    set(this.thrG.gain, 0.012 * (!film && o.flying ? 1 : 0) + 0.12 * thr, 0.15); set(this.thrF.frequency, 500 + 1500 * thr, 0.2);
    set(this.rumG.gain, 0.25 * o.storm + 0.5 * o.rise + 0.25 * o.awaken * prox, 0.4);
    if (o.thunder) this.thunder(0.25 + 0.45 * o.storm);
  }
}
