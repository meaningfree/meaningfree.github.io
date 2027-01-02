// 音はすべて Web Audio で合成。BGM は 16 分音符のシーケンサーで、戦況に応じて層が重なる
import { save, clamp, rand } from './core.js';
const mtof = m => 440 * 2 ** ((m - 69) / 12);
const N = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
const chord = s => { const m = /^([A-G]b?)(m?)(7?)$/.exec(s), r = N[m[1]]; return { r, t: [0, m[2] ? 3 : 4, 7, m[3] ? 10 : 12] }; };
// メロディは "音名+オクターブ:16分の長さ"、R は休符
const mel = s => s.trim().split(/\s+/).map(x => { const [n, l] = x.split(':'); const m = /^([A-G]b?)(\d)$/.exec(n); return [m ? N[m[1]] + 12 * (+m[2] + 1) : 0, +l]; });
const SONGS = {
  title: { bpm: 76, ch: 'F G Em Am F G C C', lead: mel('A4:4 C5:4 E5:6 D5:2 D5:8 B4:8 B4:4 D5:4 G4:8 A4:12 R:4 A4:4 C5:4 F5:6 E5:2 D5:8 G5:8 E5:16 R:16'), koto: 1, soft: 1 },
  dawn: { bpm: 152, ch: 'F G Em Am F G Am Am F G Em Am Dm G C C', lead: mel('A4:4 C5:4 E5:6 D5:2 D5:6 B4:2 G4:4 B4:4 E5:6 D5:2 B4:4 G4:4 A4:12 B4:2 C5:2 F5:6 E5:2 C5:4 A4:4 G5:6 D5:2 B4:4 D5:4 E5:16 R:16 C5:6 C5:2 F5:4 A5:4 G5:6 F5:2 D5:4 B4:4 G5:6 E5:2 B4:4 E5:4 C5:12 B4:4 A4:6 D5:2 F5:4 A5:4 B5:6 A5:2 G5:4 D5:4 E5:16 R:16'), drum: 'drive' },
  storm: { bpm: 138, ch: 'Dm Dm Bb C Dm F Gm A', lead: mel('D5:10 E5:2 F5:4 A5:6 G5:2 F5:4 E5:4 D5:10 C5:2 Bb4:4 C5:8 E5:8 F5:10 E5:2 D5:4 C5:6 A4:2 C5:8 Bb4:6 D5:2 G5:4 F5:4 E5:8 A4:8'), drum: 'taiko' },
  orbit: { bpm: 168, ch: 'Em C D Bm Em C Am B', lead: mel('E5:6 G5:6 B5:4 C6:6 B5:6 G5:4 A5:6 Gb5:6 D5:4 D5:12 E5:2 Gb5:2 G5:6 Gb5:6 E5:4 G5:6 E5:6 C5:4 E5:6 C5:6 A4:4 B4:8 Eb5:8'), drum: 'drive' },
  boss: { bpm: 174, ch: 'Cm Cm Ab Bb Cm Db Fm G', lead: mel('C5:3 C5:3 Eb5:2 G5:8 F5:3 Eb5:3 D5:2 Eb5:8 Ab5:6 G5:2 Eb5:8 F5:6 D5:2 Bb4:8 G5:3 G5:3 Ab5:2 C6:8 Db6:6 C6:2 Ab5:8 Ab5:3 G5:3 F5:2 C5:8 B4:8 D5:8'), drum: 'taiko' },
  final: { bpm: 160, ch: 'Am F G Em Am F G E Am F G Em Dm F G E', lead: mel('A5:6 E5:2 C5:4 E5:4 F5:6 C5:2 A4:4 C5:4 D5:6 G5:2 B5:4 A5:4 G5:8 E5:8 A5:6 B5:2 C6:4 B5:4 A5:6 F5:2 C5:4 A5:4 G5:6 D5:2 G5:4 B5:4 Ab5:8 B5:8 C6:6 B5:2 A5:4 E5:4 A5:6 G5:2 F5:4 C5:4 B5:6 A5:2 G5:4 D5:4 E5:16 F5:6 E5:2 D5:4 F5:4 A5:6 G5:2 F5:4 A5:4 B5:8 D6:8 B5:8 Ab5:8'), drum: 'drive' },
  clear: { bpm: 96, ch: 'F G Am Am F G C C', lead: mel('A4:4 C5:4 F5:8 D5:4 G5:4 B5:8 C6:12 B5:4 A5:16 F5:4 A5:4 C6:8 B5:4 G5:4 D5:8 E5:16 R:16'), koto: 1, soft: 1 },
};
for (const k in SONGS) SONGS[k].ch = SONGS[k].ch.split(' ').map(chord);

// 無音の WAV。iPhone の消音モードでも鳴らすために <audio> で再生する
function silentWav() {
  const n = 40000, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), w = (o, s) => [...s].forEach((c, i) => b[o + i] = c.charCodeAt(0));
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
  let s = ''; for (const x of b) s += String.fromCharCode(x); return 'data:audio/wav;base64,' + btoa(s);
}
const MUS = 1.05;
class Audio {
  _session() {
    // 片方だけでは効かない環境（アプリ内ブラウザなど）があるので、両方行う
    try { if (navigator.audioSession) { navigator.audioSession.type = 'playback'; } } catch { }
    if (!/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) || !navigator.maxTouchPoints) return;
    if (!this.el) { this.el = document.createElement('audio'); this.el.src = silentWav(); this.el.loop = true; this.el.preload = 'auto'; this.el.setAttribute('playsinline', ''); this.el.setAttribute('x-webkit-airplay', 'deny'); this.el.disableRemotePlayback = true; } if (this.el.paused) this.el.play().catch(() => { });
  }
  // 操作のたびに呼ぶ。ブラウザが音を止めていたら復帰させる
  unlock() { if (!this.held) this.start(); }
  // 音のオン・オフ。オフの間は端末の音声を一切つかまない（他アプリの曲を止めない）
  toggle(on, paused) { save.sound = on; if (on) { this.start(); if (paused) this.suspend(true); } else { this.suspend(true); try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { } } }
  start() {
    if (!save.sound) return; this._session(); if (this.ctx) { this.held = false; if (this.ctx.state !== 'running') this.ctx.resume().catch(() => { }); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC(); const g = v => { const n = c.createGain(); n.gain.value = v; return n; };
    this.out = g(save.vol); const cp = c.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 5; cp.release.value = .18; this.out.connect(cp); cp.connect(c.destination);
    this.mus = g(save.music * MUS); this.mlp = c.createBiquadFilter(); this.mlp.type = 'lowpass'; this.mlp.frequency.value = 18000; this.mus.connect(this.mlp); this.mlp.connect(this.out);
    this.sfx = g(1.3); this.sfx.connect(this.out);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate); for (let k = 0; k < 2; k++) { const b = ir.getChannelData(k); let l = 0; for (let i = 0; i < b.length; i++) { const t = i / b.length; l += ((Math.random() * 2 - 1) - l) * (1 - t * .8); b[i] = l * (1 - t) ** 2.6; } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = g(.5); this.rev.connect(rg); rg.connect(this.out);
    this.sendM = g(.32); this.mlp.connect(this.sendM); this.sendM.connect(this.rev); this.sendS = g(.3); this.sfx.connect(this.sendS); this.sendS.connect(this.rev);
    this.echo = c.createDelay(1); this.echo.delayTime.value = .3; const fb = g(.34); this.echo.connect(fb); fb.connect(this.echo); this.echo.connect(this.mus);
    this.lay = {}; for (const k of ['pad', 'bass', 'arp', 'drum', 'lead']) { this.lay[k] = g(0); this.lay[k].connect(this.mus); }
    this.level = this.level ?? 1; this.last = {}; this.timer = setInterval(() => this._tick(), 25);
    if (this.want) this.play(this.want, this.level);
  }
  volumes() { if (!this.ctx) return; this.out.gain.setTargetAtTime(save.vol, this.ctx.currentTime, .05); this.mus.gain.setTargetAtTime(save.music * MUS, this.ctx.currentTime, .05); }
  suspend(b) { if (!b && !save.sound) return; this.held = b; if (this.el) b ? this.el.pause() : this.el.play().catch(() => { }); if (this.ctx) b ? this.ctx.suspend() : this.ctx.resume(); }
  muffle(b) { this.ctx && this.mlp.frequency.setTargetAtTime(b ? 500 : 18000, this.ctx.currentTime, .12); }
  play(name, level = 1) {
    this.want = name; this.level = level; if (!this.ctx) return;
    this.song = name && SONGS[name]; this.step = 0; this.next = this.ctx.currentTime + .08; this.li = 0; this.lt = 0;
    if (this.song) this.echo.delayTime.value = 60 / this.song.bpm * .75; this.intensity(level);
  }
  intensity(l) { this.level = l; if (!this.ctx || !this.song) return; const t = this.ctx.currentTime, s = this.song.soft, set = (k, v) => this.lay[k].gain.setTargetAtTime(v, t, .5); set('pad', s ? 1.3 : .6); set('bass', l > 0 ? .7 : .0); set('arp', s ? 1.6 : l > 0 ? .5 : .28); set('drum', l > 0 ? (l > 1 ? 1 : .8) : 0); set('lead', s ? 1 : l > 1 ? .62 : l > 0 ? .3 : 0); }
  _tick() {
    const c = this.ctx; if (!this.song || c.state !== 'running') return; const s = this.song, d = 60 / s.bpm / 4; if (this.next < c.currentTime - .3) this.next = c.currentTime + .05;
    while (this.next < c.currentTime + .14) { this._step(s, this.step, this.next, d); this.step++; this.next += d; }
  }
  _osc(type, f, t, len, v, dest, { a = .004, lp, det = 0, q = 1, to, lpTo } = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t + len); o.detune.value = det;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, len * .25)); g.gain.exponentialRampToValueAtTime(.0008, t + len); let n = o;
    if (lp) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = q; b.frequency.setValueAtTime(lp, t); if (lpTo) b.frequency.exponentialRampToValueAtTime(lpTo, t + len); o.connect(b); n = b; }
    n.connect(g); g.connect(dest); o.start(t); o.stop(t + len + .03); return g;
  }
  _noi(t, len, v, dest, { type = 'lowpass', f = 1000, to, q = .7, a = .002 } = {}) {
    const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(b); b.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + len + .03);
  }
  _step(s, i, t, d) {
    const bar = i >> 4, st = i & 15, ch = s.ch[bar % s.ch.length], L = this.lay, root = 36 + ch.r - (ch.r > 7 ? 12 : 0);
    if (st === 0) for (const [k, n] of ch.t.entries()) for (const dt of [-9, 8]) this._osc('sawtooth', mtof(60 + ((ch.r + n) % 12) - (k ? 0 : 12)), t, d * 17, .05, L.pad, { a: d * 2, lp: s.soft ? 900 : 1500, det: dt });
    if (this.level > 0 && !s.soft) { const on = [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1][st]; if (on) this._osc('sawtooth', mtof(root + (st === 7 || st === 14 ? 12 : 0)), t, d * .95, .2, L.bass, { lp: 900, lpTo: 180, q: 5 }), this._osc('sine', mtof(root), t, d * .9, .22, L.bass); }
    else if (s.soft && st % 8 === 0) this._osc('sine', mtof(root), t, d * 8, .3, L.pad);
    if (s.koto) { if ([0, 3, 6, 8, 10, 13].includes(st)) { const n = mtof(72 + ((ch.r + ch.t[(st * 3 + bar) % 4]) % 12) - (st % 3 ? 0 : 12)); this._osc('triangle', n, t, .9, .13, L.arp); this._osc('sawtooth', n * 2.003, t, .12, .03, L.arp, { lp: 4000 }); const e = this._osc('sine', n, t, .5, .06, L.arp); e.connect(this.echo); } }
    else { const n = mtof(60 + ((ch.r + ch.t[[0, 2, 1, 2, 3, 2, 1, 2][st & 7]]) % 12) + (st & 8 ? 12 : 0)); this._osc('sawtooth', n, t, d * 1.1, .085 * (st % 4 ? .7 : 1), L.arp, { lp: 2600 + this.level * 900, lpTo: 600, q: 2 }); }
    if (!s.soft && this.level > 0) {
      const D = L.drum, kick = v => { this._osc('sine', 150, t, .22, .75 * v, D, { to: 42 }); this._noi(t, .02, .2 * v, D, { f: 3000 }); }, tai = (f, v) => { this._osc('sine', f * 1.7, t, .5, .65 * v, D, { to: f }); this._osc('triangle', f * 2.6, t, .1, .2 * v, D, { to: f }); this._noi(t, .09, .28 * v, D, { f: 700 }); };
      if (s.drum === 'drive') { if (st % 4 === 0) kick(1); if (st === 4 || st === 12) { this._noi(t, .17, .38, D, { type: 'bandpass', f: 1900, q: .6 }); this._osc('triangle', 230, t, .1, .25, D, { to: 140 }); } if (st % 2) this._noi(t, .035, .09, D, { type: 'highpass', f: 8500 }); else if (st % 4 === 2) this._noi(t, .1, .11, D, { type: 'highpass', f: 7500 }); if (bar % 4 === 3 && st > 9) tai(90 - st * 1.5, .5); }
      else { if ([0, 3, 6, 8, 11, 14].includes(st)) tai(st % 8 ? 78 : 56, st % 8 ? .55 : 1); if (st === 4 || st === 12) this._noi(t, .14, .3, D, { type: 'bandpass', f: 1600, q: .6 }); if (this.level > 1 && st % 2 === 0) this._noi(t, .03, .08, D, { type: 'highpass', f: 9000 }); if (bar % 2 && st > 11) tai(100, .4); }
      if (bar % 8 === 0 && st === 0) this._noi(t, 1.6, .2, D, { type: 'highpass', f: 5000 });
    }
    if (i === 0) { this.li = 0; this.lt = 0; }
    while (this.lt <= i) { const [n, l] = s.lead[this.li]; if (n) { const f = mtof(n), len = l * d * 1.02; for (const dt of [-6, 6]) { const g = this._osc(s.soft ? 'triangle' : 'sawtooth', f, t, len, .1, L.lead, { a: .015, lp: 3600, lpTo: 1600, det: dt }); if (dt > 0) g.connect(this.echo); } if (!s.soft) this._osc('square', f / 2, t, len, .045, L.lead, { lp: 1800 }); } this.lt += l; this.li = (this.li + 1) % s.lead.length; }
  }
  ok(k, gap) { if (!this.ctx || this.ctx.state !== 'running') return 0; const t = this.ctx.currentTime; if (t - (this.last[k] ?? -9) < gap) return 0; this.last[k] = t; return t + .001; }
  // ---- 効果音 ----
  shot(k = -1) {
    if (k === 1) { const t = this.ok('shot', .1); if (t) { this._osc('sawtooth', 900, t, .2, .1, this.sfx, { to: 110, lp: 3200 }); this._osc('sine', 190, t, .16, .2, this.sfx, { to: 60 }); } return; }
    if (k === 2) { const t = this.ok('shot', .06); if (t) { this._osc('square', rand(1900, 2500), t, .05, .035, this.sfx, { to: 500 }); this._noi(t, .05, .08, this.sfx, { type: 'bandpass', f: 5200, q: 2 }); } return; } const t = this.ok('shot', .05); if (!t) return; this._osc('square', rand(1250, 1400), t, .07, .055, this.sfx, { to: 320, lp: 5000 }); this._noi(t, .04, .07, this.sfx, { type: 'bandpass', f: 3800 }); }
  bless() { const t = this.ok('bless', .3); if (!t) return; [62, 69, 74, 77, 81].forEach((n, i) => { this._osc('triangle', mtof(n), t + i * .07, .8, .15, this.sfx); this._osc('sine', mtof(n + 12), t + i * .07, .5, .06, this.sfx); }); this._noi(t, .9, .12, this.sfx, { type: 'highpass', f: 5000, a: .2 }); }
  hit() { const t = this.ok('hit', .05); if (!t) return; this._noi(t, .05, .12, this.sfx, { type: 'bandpass', f: rand(2400, 3600), q: 3 }); }
  lock(n) { const t = this.ok('lock', .03); if (!t) return; const f = mtof(76 + [0, 2, 4, 7, 9, 12, 14, 16][clamp(n - 1, 0, 7)]); this._osc('triangle', f, t, .16, .2, this.sfx); this._osc('sine', f * 2, t, .1, .08, this.sfx); }
  launch(n) { const t = this.ok('launch', .05); if (!t) return; this._osc('sawtooth', 300, t, .38, .2, this.sfx, { to: 1700, lp: 3500 }); this._noi(t, .5, .2 + n * .02, this.sfx, { type: 'bandpass', f: 700, to: 5200, q: 1.3 }); }
  boom(s = 1) { const t = this.ok('boom' + (s > 1.5), s > 1.5 ? .12 : .06); if (!t) return; const v = clamp(.32 + s * .2, 0, .95); this._noi(t, .35 + s * .55, v, this.sfx, { f: 2600 / (1 + s * .3), to: 70 }); this._osc('sine', 120, t, .3 + s * .35, v * .8, this.sfx, { to: 28 }); this._noi(t, .07, v * .5, this.sfx, { type: 'highpass', f: 2200 }); }
  hurt() { const t = this.ok('hurt', .1); if (!t) return; this._osc('sawtooth', 220, t, .4, .4, this.sfx, { to: 45, lp: 1600 }); this._noi(t, .3, .5, this.sfx, { f: 3200, to: 200 }); }
  graze() { const t = this.ok('graze', .05); if (!t) return; this._osc('sine', rand(2400, 2900), t, .08, .09, this.sfx, { to: 3700 }); }
  roll() { const t = this.ok('roll', .1); if (!t) return; this._noi(t, .5, .4, this.sfx, { type: 'bandpass', f: 500, to: 2600, q: 1.4, a: .1 }); }
  eshot() { const t = this.ok('eshot', .07); if (!t) return; this._osc('sine', 640, t, .16, .11, this.sfx, { to: 210 }); }
  charge() { const t = this.ok('charge', .3); if (!t) return; this._osc('sawtooth', 70, t, 1.1, .25, this.sfx, { to: 900, lp: 500, lpTo: 6000, a: .5 }); }
  burst(len = 3) { const t = this.ok('burst', .3); if (!t) return; for (const f of [55, 82.5, 110.6]) this._osc('sawtooth', f, t, len, .22, this.sfx, { lp: 2400, a: .05 }); this._noi(t, len, .45, this.sfx, { type: 'bandpass', f: 1400, to: 500, q: .5, a: .04 }); this.boom(2.5); }
  alarm() { const t = this.ok('alarm', .3); if (!t) return; for (let i = 0; i < 4; i++) { this._osc('square', 440, t + i * .5, .22, .1, this.sfx, { lp: 1800 }); this._osc('square', 587, t + i * .5 + .23, .22, .1, this.sfx, { lp: 1800 }); } }
  low() { const t = this.ok('low', .9); if (t) this._osc('square', 880, t, .1, .05, this.sfx, { lp: 2000 }); }
  thunder() { const t = this.ok('thunder', 1); if (!t) return; this._noi(t + .25, 2.6, .5, this.sfx, { f: 900, to: 50, a: .05 }); }
  splash() { const t = this.ok('splash', .2); if (t) this._noi(t, 1.1, .5, this.sfx, { type: 'bandpass', f: 900, to: 350, q: .4, a: .03 }); }
  ui(k = 0) { const t = this.ok('ui', .03); if (!t) return; this._osc('triangle', k ? 880 : 590, t, .12, .16, this.sfx); if (k) this._osc('triangle', 1318, t + .07, .25, .14, this.sfx); }
  heal() { const t = this.ok('heal', .1); if (t) [72, 76, 79, 84].forEach((n, i) => this._osc('triangle', mtof(n), t + i * .06, .3, .14, this.sfx)); }
  radio() { const t = this.ok('radio', .2); if (t) { this._noi(t, .06, .07, this.sfx, { type: 'bandpass', f: 2200, q: 2 }); this._osc('sine', 1560, t, .05, .05, this.sfx); } }
  roar() { const t = this.ok('roar', .8); if (!t) return; this._osc('sawtooth', 95, t, 1.9, .5, this.sfx, { to: 42, lp: 900, lpTo: 200, q: 6, a: .12 }); this._osc('sawtooth', 143, t, 1.6, .3, this.sfx, { to: 60, lp: 1400, lpTo: 250, q: 7, a: .2 }); }
}
export const audio = new Audio();
