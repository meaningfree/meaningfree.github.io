// ゲーム本体: 自機・照準・弾・ロックオン・敵・演出
import * as THREE from 'three';
import { V, C, clamp, lerp, damp, smooth, rand, pick, TAU, keyPath, segDist, save } from './core.js';
import { cloudNoise, noise2D, panelTex } from './noise.js';
import { Sky, LOOKS } from './sky.js';
import { Post } from './post.js';
import { World } from './world.js';
import { Particles, Bolts, Ribbons, Beam } from './fx.js';
import { hullMaterial, shared } from './hull.js';
import * as M from './models.js';
import { audio } from './audio.js';
import { STAGES } from './stages.js';

const COL = { shot: C(0x8fe4ff), laser: C(0x9fe8ff).multiplyScalar(1.3), enemy: C(0xff2f8e), enemy2: C(0xa45bff), spark: C(0xffc070).multiplyScalar(4), fire: C(0xffffff), flash: C(0xffd9a0).multiplyScalar(5), red: C(0xff4a30).multiplyScalar(4), blue: C(0x66ccff).multiplyScalar(3), white: C(0xffffff), gold: C(0xffcf7a).multiplyScalar(3) };
const TYPES = {
  dart: { geo: M.dart, hp: 3, r: 3.6, score: 100, s: 1.25, boom: 1 }, frigate: { geo: () => M.warship(150), hp: 210, r: 8.5, score: 2000, s: .36, boom: 3.4, yaw: 1 }, manta: { geo: M.manta, hp: 58, r: 5, score: 500, s: 1, boom: 1.9 },
  sentry: { geo: M.sentry, hp: 28, r: 4.2, score: 300, s: 1.2, boom: 1.4, spin: 1 }, missile: { geo: M.missile, hp: 2, r: 2, score: 50, s: 1, boom: .7 },
};
export const DIFF = [{ n: 'やさしい', dmg: .55, rate: 1.6, spd: .8, hp: .8 }, { n: 'ふつう', dmg: 1, rate: 1, spd: 1, hp: 1 }, { n: 'むずかしい', dmg: 1.35, rate: .68, spd: 1.2, hp: 1.2 }];
// 鳥居の加護: くぐると主砲が変わる。同じものを重ねると強くなる（最大3）
export const BLESS = [{ n: '散華', ch: '散', d: '広く散らす', css: '#ffc46a', c: 0xffa63a }, { n: '貫光', ch: '貫', d: '敵を貫く', css: '#ff9db8', c: 0xff5a86 }, { n: '雷鎖', ch: '雷', d: '次の敵へ連鎖', css: '#c9b4ff', c: 0x9a78ff }];
for (const b of BLESS) b.col = C(b.c).multiplyScalar(1.3);
const _a = V(), _b = V(), _c = V(), Z = V(0, 0, 0), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();

export class Game {
  constructor(canvas, ev) {
    this.ev = ev; this.canvas = canvas; this.touch = matchMedia('(pointer:coarse)').matches;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = true; r.setClearColor(0, 1);
    this.q = { tier: 2, scale: 1 }; this.pickQuality();
    this.scene = new THREE.Scene(); this.rig = new THREE.Group(); this.scene.add(this.rig);
    this.cam = new THREE.PerspectiveCamera(60, 1, .5, 5200); this.rig.add(this.cam);
    this.n2 = noise2D(); shared.uPanel.value = panelTex();
    this.sky = new Sky(r, cloudNoise(), this.n2); this.scene.add(this.sky.backdrop); this.post = new Post(r);
    this.world = new World(this.scene, this.rig, this.sky, this.q);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.scene.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); this.scene.add(this.hemi);
    if (this.q.tier > 1) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(2048, 2048); const c = s.camera; c.left = c.bottom = -95; c.right = c.top = 95; c.near = 10; c.far = 520; s.bias = -.0006; s.normalBias = .12; }
    this.lights = [0, 1].map(() => { const l = new THREE.PointLight(0xffb070, 0, 260, 1.4); this.rig.add(l); return l; }); this.li = 0;
    this.fx = new Particles(this.n2, this.q.tier ? 2600 : 1500); this.bolts = new Bolts(260, 0); this.ebul = new Bolts(420, 1); this.rib = new Ribbons(30, 22); this.beam = new Beam(this.n2, 0x59c8ff);
    this.rig.add(this.fx.mesh, this.bolts.mesh, this.ebul.mesh, this.rib.mesh, this.beam.mesh); this.beams = [];
    this.geo = {}; this.pool = {}; this.mats = [];
    this.pl = new THREE.Group(); this.plm = this.hull(this.g('player', M.player)); this.pl.add(this.plm); this.rig.add(this.pl);
    this.t = 0; this.real = 0; this.slow = 1; this.slowT = 0; this.state = 'boot'; this.in = { x: 0, y: 0, fire: false, roll: false, burst: false };
    this.reset(); this.resize(); addEventListener('resize', () => this.resize());
  }
  g(k, f) { return this.geo[k] ||= f(); }
  hull(geo, opt = {}) { const m = hullMaterial(this.sky.air, opt); m.envMap = this.env || null; this.mats.push(m); const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = this.q.tier > 1; o.frustumCulled = false; return o; }
  pickQuality() { const s = save.quality, auto = this.touch ? 1 : 2; this.q.tier = s === 'low' ? 0 : s === 'mid' ? 1 : s === 'high' ? 2 : auto; this.q.auto = s === 'auto'; this.q.scale = 1; }
  resize() {
    const w = innerWidth, h = innerHeight, d = devicePixelRatio || 1, t = this.q.tier; this.W = w; this.H = h;
    const pr = Math.min(d, [1, 1.6, 2][t]) * this.q.scale, px = Math.min(1, Math.sqrt([.9e6, 1.9e6, 3.7e6][t] / (w * h * pr * pr)));
    this.pr = pr * px; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); const W = Math.max(2, Math.floor(w * this.pr)), H = Math.max(2, Math.floor(h * this.pr));
    this.post.setSize(W, H, t > 0 ? 4 : 0); this.sky.resize(W, H, [.26, .32, .42][t] * (this.q.sky || 1), [30, 42, 64][t]);
    const a = this.cam.aspect = w / h; this.port = a < .8; this.fov = this.port ? 76 : a < 1.3 ? 66 : 58; this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); this.camD = this.port ? 19 : 14.5;
    this.th = Math.tan(this.fov * Math.PI / 360); this.hh = this.th * this.camD; this.hw = this.hh * a; this.ev.resize?.();
  }
  // 画面比率によらない配置: u,v は画面端が ±1、d は自機からの奥行き
  uv(u, v, d, out = V()) { const k = this.th * (d + this.camD); return out.set(u * k * this.cam.aspect, v * k + 1, -d); }
  ndc(p, out = V()) { return out.copy(p).applyMatrix4(this.r2c); }

  reset() {
    for (const e of this.targets || []) e.free?.(); this.closeGates(); this.arcs = []; this.boss?.dispose(); this.boss = null;
    this.targets = []; this.bul = []; this.shots = []; this.lasers = []; this.items = []; this.locks = []; this.rib?.clear(); for (const b of this.beams) b.mesh.visible = false;
    Object.assign(this, { fireT: 0, lockT: 0, held: false, rollT: 0, rollCd: 0, burstT: 0, shake: 0, cine: null, script: null, wait: null, shocks: [], trails: null, dead: false, over: false, hurtFx: 0, white: 0, queue: [], flashT: 0, aimEnemy: null, threats: [], popups: [] });
    this.p = { pos: V(0, -2, 0), vel: V(), hp: 100, burst: 0, inv: 0, roll: 0, bank: 0, pitch: 0 }; this.ret = { x: 0, y: 0 }; this.stat = { score: 0, kills: 0, spawn: 0, hits: 0, maxLock: 0, graze: 0 }; this.pl.visible = true; this.post.u.uFade.value = 1; this.fade = 1; this.fadeTo = 0;
  }
  // ---- 鳥居の加護 ----
  _gates() {
    if (this.gm) return this.gm; return this.gm = BLESS.map((b, i) => {
      const o = this.hull(this.g('gate' + i, () => M.gate(b.c))), cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); x.font = '800 190px "Shippori Mincho","Hiragino Mincho ProN",serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(0,0,0,.62)'; x.beginPath(); x.arc(128, 128, 122, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.fillText(b.ch, 128, 134);
      const t = new THREE.CanvasTexture(cv), m = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 3.7), new THREE.MeshBasicMaterial({ map: t, color: C(b.c).lerp(C(0xffffff), .25).multiplyScalar(2.6), transparent: true, depthWrite: false, fog: false })); m.position.y = -.5; m.renderOrder = 19; o.add(m); this.rig.add(o); o.visible = false; return o;
    });
  }
  // 3つの鳥居を流す。戻り値は通過を待つ条件
  openGates() {
    const P = this.port ? [[-.47, .12], [.47, .12], [0, -.5]] : [[-.5, -.14], [0, -.14], [.5, -.14]], s = this.port ? .8 : 1.1, ord = [0, 1, 2].sort(() => Math.random() - .5);
    this.gates = this._gates().map((mesh, k) => { const [x, y] = P[ord[k]]; mesh.scale.setScalar(s); mesh.visible = true; mesh.quaternion.identity(); return { k, mesh, pos: V(x * this.hw, y * this.hh, -230) }; }); this.dropLocks(); this.cancel(); audio.ui(1);
    return () => !this.gates;
  }
  tickGates(dt) {
    if (!this.gates) return; let best = null, bd = 1e9; const p = this.p.pos;
    for (const g of this.gates) { g.pos.z += 62 * dt; g.mesh.position.copy(g.pos); g.mesh.position.y += Math.sin(this.t * 2 + g.k * 2) * .15; const d = Math.hypot(g.pos.x - p.x, (g.pos.y - p.y) * .8); if (d < bd) { bd = d; best = g; } if (Math.random() < dt * 22) this.fx.add(0, _a.copy(g.pos).add(_b.set(rand(-2.6, 2.6), rand(-3, 2.5), 0)), _c.set(0, rand(1, 4), 30), .7, BLESS[g.k].col, .35, .05); }
    this.gateNear = bd < (this.port ? 4.6 : 5.6) ? best : null;
    if (!this.gateDone && best.pos.z > 0) { this.gateDone = 1; if (this.gateNear && !this.dead) this.takeBless(best.k); }
    if (best.pos.z > 24) this.closeGates();
  }
  closeGates() { for (const o of this.gm || []) o.visible = false; this.gates = null; this.gateDone = 0; this.gateNear = null; }
  takeBless(k) {
    const b = this.bless, B = BLESS[k], p = this.p; let extra = ''; if (b.k === k && b.lv >= 3) { p.hp = Math.min(100, p.hp + 25); p.burst = Math.min(100, p.burst + 40); extra = '機体を修復'; } else if (b.k === k) b.lv++; else { b.k = k; b.lv = Math.max(1, b.lv); }
    audio.bless(); this.white = Math.max(this.white, .3); this.shock(p.pos, .9); for (let i = 0; i < 3; i++) this.fx.add(3, p.pos, Z, .5 + i * .15, B.col, 1, 7 + i * 5, 1, i * .07); for (let i = 0; i < 26; i++) this.fx.add(2, p.pos, V(rand(-26, 26), rand(-20, 26), rand(-10, 20)), .7, B.col, .2, .03, 1.5); this.ev.bless?.(B, b.lv, extra);
  }
  // 主砲。加護ごとに撃ち方が違う
  fireMain() {
    const { k, lv } = this.bless, muz = s => V(s * .36, -.24, -2.2).applyMatrix4(this.pl.matrix), col = k < 0 ? COL.shot : BLESS[k].col; audio.shot(k);
    const add = (o, d, x) => this.shots.push({ p: o, d, t: 0, c: col, dmg: 1, w: .24, len: 2.9, life: .9, ...x }); const flash = o => this.fx.add(0, o, V(0, 0, -20), .05, k < 0 ? COL.blue : col, .55, .3);
    if (k === 0) { const o = V(0, -.2, -2.4).applyMatrix4(this.pl.matrix), d = V().subVectors(this.aimP, o).normalize(), n = 3 + lv * 2; for (let i = 0; i < n; i++) { const a = i - (n - 1) / 2; add(o.clone(), d.clone().add(V(a * .042, (i % 2 ? .016 : -.016) * (a ? 1 : 0), 0)).normalize(), { dmg: .8, w: .2, len: 2, life: .5 }); } flash(o); return .1; }
    if (k === 1) { const o = V(0, -.1, -3).applyMatrix4(this.pl.matrix); add(o, V().subVectors(this.aimP, o).normalize(), { dmg: 4.5 + lv * 2, w: .5 + lv * .12, len: 7, life: 1, hits: new Set() }); flash(o); this.fx.add(3, o, Z, .2, col, .3, 2); return .25; }
    for (const s of [1, -1]) { const o = muz(s); add(o, V().subVectors(this.aimP, o).normalize(), k === 2 ? { dmg: .9, chain: lv } : {}); flash(o); } return k === 2 ? .088 : .078;
  }
  arcTo(from, n) { // 当たった敵から近い敵へ、稲妻が伝わる
    const seen = new Set([from]); let a = from; for (let i = 0; i <= n; i++) { let b = null, bd = 46; for (const e of this.targets) if (e.alive && e.t >= 0 && !e.noHit && !seen.has(e) && e.pos.z < -8) { const d = e.pos.distanceTo(a.pos); if (d < bd) { bd = d; b = e; } } if (!b) return; seen.add(b); this.arcs.push({ a: a.pos.clone(), b: b.pos.clone(), t: .09 }); this.hitT(b, .8, 'shot'); this.fx.add(0, b.pos, Z, .12, BLESS[2].col, 2, .5); a = b; }
  }
  setLook(key) {
    const l = LOOKS[key]; this.sky.setLook(l); this.env?.dispose?.(); this.env = this.sky.makeEnv(); for (const m of this.mats) m.envMap = this.env, m.envMapIntensity = l.env;
    this.sun.intensity = l.light; this.sun.color.set(l.lightCol); this.hemi.color.set(l.hemi[0]); this.hemi.groundColor.set(l.hemi[1]); this.hemi.intensity = l.hemi[2];
    const u = this.post.u; u.uExp.value = l.exposure; u.uSat.value = l.sat; u.uTint.value.set(...l.tint); u.uLift.value.set(...l.lift); this.look = l; shared.uWet.value = key === 'storm' ? 1 : 0;
    this.fx.u.uLit.value.copy(l.sunCol).multiplyScalar(key === 'storm' ? 1.3 : .8); this.fx.u.uDim.value.copy(l.amb).multiplyScalar(1).addScalar(.06);
    this.world.load(key, this.env);
  }
  title() { this.reset(); this.state = 'title'; this.setLook('dawn'); this.world.s = 120; this.world.speed = 52; audio.play('title', 1); this.pl.position.set(0, 0, 0); }
  start(i, cp = 0, score = 0, bless = null) {
    this.reset(); this.bless = bless ? { ...bless } : { k: -1, lv: 0 }; this.cpBless = { ...this.bless }; if (!cp) this.startBless = { ...this.bless }; this.stage = i; this.cp = cp; this.cpScore = score; this.stat.score = score; const S = STAGES[i]; this.S = S; this.setLook(S.look); this.state = 'play'; this.diff = DIFF[save.diff]; this.script = S.run(this, cp); this.wait = 0; if (cp) this.p.burst = 60;
    this.warm(); this.ev.stage?.(i);
  }
  warm() { // 途中でカクつかないよう、使う形とシェーダーを先に一度描く
    const es = Object.keys(TYPES).map(k => this._mesh(k)); es.forEach((m, i) => { m.position.set((i - 2) * 6, 0, -60); m.visible = true; }); this.boss = this.S.boss(this); this.boss.group.visible = true; this.boss.group.position.set(0, 0, -200);
    const gs = this._gates(); gs.forEach((o, i) => { o.visible = true; o.position.set(i * 9 - 9, 8, -50); });
    for (let i = 0; i < 6; i++) this.fx.add(i, V(0, 0, -30), Z, .05, COL.white, 1, 1); this.bolts.begin(); this.bolts.put(V(0, 0, -30), .1, V(0, 0, -1), 1, COL.shot); this.ebul.begin(); this.ebul.put(V(0, 0, -30), .1, Z, 0, COL.enemy);
    this.view(0); this.render(); for (const o of gs) o.visible = false; es.forEach((m, i) => { m.visible = false; this.pool[Object.keys(TYPES)[i]].push(m); }); this.boss.group.visible = false;
  }
  checkpoint(n) { this.cp = n; this.cpScore = this.stat.score; this.cpBless = { ...this.bless }; }

  // ---- 敵 ----
  _mesh(type) { const p = this.pool[type] ||= []; let m = p.pop(); if (!m) { m = this.hull(this.g(type, TYPES[type].geo)); this.rig.add(m); } const u = m.material.userData.u; u.uFlashHit.value = 0; u.uHeat.value = 0; m.visible = true; return m; }
  spawn(type, o = {}) {
    const T = TYPES[type], m = this._mesh(type), hp = T.hp * (type === 'dart' || type === 'missile' ? 1 : this.diff.hp) * (o.hpK || 1);
    const e = { type, mesh: m, pos: V(), vel: V(), prev: null, hp, max: hp, r: T.r, score: T.score, boom: T.boom, t: -(o.delay || 0), alive: true, lock: true, locked: 0, flash: 0, spin: rand(TAU), item: o.item, keys: o.keys, fire: o.fire && { ...o.fire, next: o.fire.at ?? 1 }, count: type !== 'missile', ...o.ext };
    e.free = () => { m.visible = false; this.pool[type].push(m); }; m.scale.setScalar(T.s * (o.s || 1)); m.visible = e.t >= 0; if (e.count) this.stat.spawn++; if (o.pos) { e.pos.copy(o.pos); e.vel.copy(o.vel || Z); } e.update = o.update || this._path; this.targets.push(e); return e;
  }
  _path(e, dt) {
    if (e.t < 0) return; const ks = e.keys; keyPath(ks, e.t, _a); this.uv(_a.x, _a.y, _a.z, _b); if (!e.prev) { e.prev = _b.clone(); e.pos.copy(_b); } e.vel.lerp(_a.subVectors(_b, e.prev).divideScalar(Math.max(dt, .001)), .2); e.prev.copy(_b); e.pos.copy(_b);
    if (e.t > ks[ks.length - 1][0]) { e.alive = false; e.gone = true; return; }
    const m = e.mesh; m.position.copy(e.pos); // 速いときは進む向き、遅いときは自機を向く
    if (e.type === 'frigate') { const s = e.pos.x < 0 ? -1 : 1; m.rotation.set(.1, s * 1.15 + Math.sin(e.t * .4) * .2, -e.vel.x * .006, 'YXZ'); if (e.hp < e.max * .6 && Math.random() < dt * 9) this.fx.add(1, _a.copy(e.pos).add(_c.set(rand(-9, 9), rand(0, 4), rand(-3, 3))), _c.set(0, 3, 14), 1, COL.fire, .8, 3, .8); } else if (e.type === 'sentry') { _m.lookAt(e.pos, this.p.pos, V(0, 1, 0)); _q.setFromRotationMatrix(_m); _q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), e.t * 1.4)); m.quaternion.copy(_q); }
    else { const sp = e.vel.length(), k = smooth(16, 42, sp); _c.subVectors(this.p.pos, e.pos).normalize().lerp(_a.copy(e.vel).normalize(), k); _m.lookAt(e.pos, _b.copy(e.pos).sub(_c), V(0, 1, 0)); _m.lookAt(Z, _c, V(0, 1, 0)); _q.setFromRotationMatrix(_m).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), clamp(-e.vel.x * .022, -1.1, 1.1) * (_c.z > 0 ? -1 : 1))); m.quaternion.slerp(_q, 1 - Math.exp(-9 * dt)); }
  }
  // 敵弾
  shoot(p, v, { r = .95, c = COL.enemy, dmg = 13 } = {}) { if (this.bul.length < 400) this.bul.push({ p: p.clone(), v: v.clone(), r, c, dmg, t: 0, seed: Math.random() }); }
  aimed(p, spd, { n = 1, spread = .12, lead = .35, ...o } = {}) {
    spd *= this.diff.spd; _a.copy(this.p.pos).addScaledVector(this.p.vel, lead * p.distanceTo(this.p.pos) / spd).sub(p).normalize(); const d = _a.clone(), R = _b.crossVectors(d, V(0, 1, 0)).normalize().clone();
    for (let i = 0; i < n; i++) this.shoot(p, _c.copy(d).addScaledVector(R, (i - (n - 1) / 2) * spread).normalize().multiplyScalar(spd), o); audio.eshot(); this.fx.add(0, p, Z, .18, C(0xff5aa0).multiplyScalar(4), 3, 1.5);
  }
  ring(p, spd, n, rad = .3, { rot = 0, ...o } = {}) { spd *= this.diff.spd; const d = _a.copy(this.p.pos).sub(p).normalize().clone(), R = V().crossVectors(d, V(0, 1, 0)).normalize(), U = V().crossVectors(R, d); for (let i = 0; i < n; i++) { const a = i / n * TAU + rot; this.shoot(p, _c.copy(d).addScaledVector(R, Math.cos(a) * rad).addScaledVector(U, Math.sin(a) * rad).normalize().multiplyScalar(spd), o); } audio.eshot(); }
  missile(p, v) {
    this.spawn('missile', { pos: p, vel: v, update: (e, dt) => {
      const k = smooth(.25, 1.1, e.t), to = _a.copy(this.p.pos).sub(e.pos), d = to.length(); to.normalize().multiplyScalar(44 * this.diff.spd); if (e.t < 3.6) e.vel.lerp(to, 1 - Math.exp(-(k * 2.1) * dt)); e.pos.addScaledVector(e.vel, dt); e.mesh.position.copy(e.pos); _m.lookAt(Z, e.vel, V(0, 1, 0)); e.mesh.quaternion.setFromRotationMatrix(_m);
      e.sm = (e.sm || 0) - dt; if (e.sm < 0) { e.sm = .035; this.fx.add(1, e.pos, _b.copy(e.vel).multiplyScalar(-.1), .55, COL.fire, .4, 1.3, 1); }
      if (d < 2.4 && this.p.inv <= 0 && !(this.rollT > 0)) { this.hurt(14); this.kill(e, 0); } else if (d < 4 && this.rollT > 0) this.kill(e, 1); else if (e.pos.z > 16 || e.t > 7) { e.alive = false; e.gone = true; }
    } });
  }
  _fire(e, dt) {
    const f = e.fire; if (!f || e.t < f.next || e.pos.z > -22 || this.cine?.hold) return; f.next = e.t + (f.every || 1.6) * this.diff.rate * rand(.9, 1.1); if (f.max && (f.cnt = (f.cnt || 0) + 1) > f.max) return;
    if (f.type === 'ring') this.ring(e.pos, f.spd || 34, f.n || 8, f.rad || .22, { rot: e.t }); else if (f.type === 'missile') { for (let i = 0; i < (f.n || 2); i++) this.missile(e.pos, V((i % 2 ? 1 : -1) * 26, 14, -6)); } else this.aimed(e.pos, f.spd || 46, { n: f.n || 1, spread: f.spread || .1 });
  }
  hitT(e, dmg, src) {
    if (!e.alive) return; if (e.armor?.(src)) { this.fx.add(2, e.pos, V(rand(-20, 20), rand(-20, 20), 20), .2, COL.spark, .2, .1); return; }
    e.hp -= dmg; e.flash = 1; if (src === 'shot') audio.hit(); e.onHit?.(dmg, src); if (e.hp <= 0) this.kill(e, 1, src);
  }
  kill(e, scored, order) {
    if (!e.alive) return; e.alive = false; const s = e.boom || 1;
    if (scored) { const mul = typeof order === 'number' ? order : 1, pt = (e.score || 0) * mul; this.stat.score += pt; if (e.count) this.stat.kills++; this.p.burst = Math.min(100, this.p.burst + 1.1 + s * 1.3); if (pt) this.popups.push({ p: e.pos.clone(), t: 0, s: pt, m: mul }); }
    if (e.onDie) e.onDie(); else this.boom(e.pos, s, e.vel); if (e.item) this.items.push({ p: e.pos.clone(), t: 0 });
  }
  // ---- 爆発 ----
  boom(p, s = 1, v = Z, quiet = 0) {
    const f = this.fx, n = Math.round((5 + s * 4) * (this.q.tier ? 1 : .6)), vv = _c.copy(v).multiplyScalar(.35).clone(), R = s * 2.6;
    f.add(0, p, vv, .28, COL.flash, R * 3.4, R * 1.5); f.add(5, p, vv, .22 + s * .05, COL.flash, R * 2.6, R * 4);
    for (let i = 0; i < n; i++) { const d = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), k = rand(.3, 1); f.add(1, _a.copy(p).addScaledVector(d, R * .35 * k), _b.copy(d).multiplyScalar(R * 2.6 * k).add(vv), rand(.55, 1.05) * (.75 + s * .28), COL.fire, R * .35, R * rand(.8, 1.35), 2.4, rand(0, .07 * s)); }
    for (let i = 0; i < n * 2; i++) { _b.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(14, 46) * (.7 + s * .3)).add(vv); f.add(2, p, _b, rand(.35, .9), COL.spark, .28 * Math.sqrt(s), .04, 1.6); }
    if (s >= 1.3) { f.add(3, p, vv, .5 + s * .08, C(0xffc890).multiplyScalar(2), R * .6, R * 4.4); this.shock(p, .5 + s * .18); }
    const l = this.lights[this.li = (this.li + 1) % 2]; l.position.copy(p); l.intensity = 900 * s * s; l.color.set(0xffa860); this.shake = Math.max(this.shake, clamp(s * .17 * (60 / Math.max(25, this.p.pos.distanceTo(p))), 0, 1)); if (!quiet) audio.boom(s);
  }
  shock(p, k) { this.ndc(p, _a); if (_a.z < 1 && this.shocks.length < 2) this.shocks.push({ x: _a.x * .5 + .5, y: _a.y * .5 + .5, k, t: 0 }); }
  hitstop(t, k = .08) { this.slow = k; this.slowT = t; }
  cancel(gain = 0) { for (const b of this.bul) { this.fx.add(0, b.p, Z, .4, COL.gold, 1.6, .2); if (gain) this.stat.score += gain; } this.bul.length = 0; }

  hurt(d) {
    const p = this.p; if (p.inv > 0 || this.rollT > 0 || this.burstT > 0 || this.dead || this.cine?.hold || this.over) return; p.hp -= d * this.diff.dmg; p.inv = 1.25; this.stat.hits++; this.hurtFx = 1; this.shake = Math.max(this.shake, .8); this.hitstop(.1, .15); audio.hurt(); navigator.vibrate?.(60);
    for (let i = 0; i < 14; i++) this.fx.add(2, p.pos, V(rand(-30, 30), rand(-20, 30), rand(0, 30)), .5, COL.spark, .2, .04, 1.5); this.fx.add(1, p.pos, V(0, 2, 8), .7, COL.fire, .6, 2, 2);
    if (p.hp <= 0) this.die();
  }
  die() { const p = this.p; p.hp = 0; this.dead = true; this.dropLocks(); this.burstT = 0; this.boom(p.pos, 2.2); this.pl.visible = false; this.hitstop(1.1, .22); audio.boom(3); audio.muffle(true); audio.intensity(0); this.ev.dead?.(); }
  say(who, text, d) { this.ev.say?.(who, text, d); }
  dropLocks() { for (const e of this.locks) e.locked = 0; this.locks.length = 0; this.held = false; }

  // ---- 毎フレーム ----
  tick(dtReal) {
    this.real += dtReal; if (this.slowT > 0) { this.slowT -= dtReal; if (this.slowT <= 0) this.slow = 1; } const dt = dtReal * this.slow; this.t += dt; shared.uFxTime.value = this.t;
    this.world.follow(dt); this.rig.updateMatrixWorld(true);
    if (this.state === 'title') this.titleTick(dt); else { this.runScript(dt); this.player(dt); this.enemies(dt); this.boss?.active && this.boss.update(dt); this.weapons(dt); this.tickGates(dt); this.bullets(dt); this.pickups(dt); }
    this.view(dtReal); this.vfx(dt, dtReal);
  }
  titleTick(dt) { const a = this.t * .13; this.pl.position.set(Math.sin(this.t * .5) * .6, Math.sin(this.t * .7) * .4, 0); this.pl.rotation.set(Math.sin(this.t * .7 + 1) * .05, 0, Math.sin(this.t * .5) * .16); this.engine(dt); this.titleA = a; }
  runScript(dt) {
    if (!this.script || this.dead) return; for (let i = 0; i < 8; i++) { const w = this.wait; if (typeof w === 'number') { if ((this.wait -= dt) > 0) return; } else if (typeof w === 'function' && !w(dt)) return; const n = this.script.next(); if (n.done) { this.script = null; return; } this.wait = n.value ?? 0; }
  }
  // 敵が片づくか時間切れまで待つ
  cleared(max = 8) { let t = 0; return dt => (t += dt) > max || (t > .4 && !this.targets.some(e => e.alive && e.type !== 'missile')); }
  player(dt) {
    const p = this.p, i = this.in, r = this.ret; if (this.dead) return; const free = !this.over && !this.cine?.hold;
    if (!this.over) { r.x = damp(r.x, clamp(i.x, -1, 1), 22, dt); r.y = damp(r.y, clamp(i.y, -1, 1), 22, dt); }
    const tx = r.x * this.hw * .7, ty = r.y * this.hh * .6 - this.hh * .2, ox = p.pos.x, oy = p.pos.y; p.pos.x = damp(ox, this.over ? 0 : tx, this.over ? 1.5 : 7.5, dt); p.pos.y = damp(oy, this.over ? 0 : ty, this.over ? 1.5 : 7.5, dt); p.vel.lerp(_a.set((p.pos.x - ox) / Math.max(dt, .001), (p.pos.y - oy) / Math.max(dt, .001), 0), 1 - Math.exp(-14 * dt));
    p.bank = damp(p.bank, clamp(-p.vel.x * .042 - this.world.bank * 2.2, -1.15, 1.15), 9, dt); p.pitch = damp(p.pitch, clamp(p.vel.y * .024, -.55, .55), 9, dt);
    p.inv -= dt; this.rollCd -= dt; if (this.rollT > 0) { this.rollT -= dt; p.roll = this.rollDir * TAU * (1 - smooth(0, .55, this.rollT)) * 1; if (this.rollT <= 0) p.roll = 0; }
    if (i.roll) { i.roll = false; if (free && this.rollCd <= 0) { this.rollT = .55; this.rollCd = .95; this.rollDir = p.vel.x > 0 ? -1 : 1; audio.roll(); this.fx.add(3, p.pos, Z, .4, COL.blue, 1, 7); } }
    if (i.burst) { i.burst = false; if (free && p.burst >= 100 && this.burstT <= 0) this.fireBurst(); }
    const g = this.pl; g.position.copy(p.pos); g.rotation.set(p.pitch, clamp(-p.vel.x * .018, -.4, .4), p.bank + p.roll, 'YXZ'); g.visible = !(p.inv > 0 && p.inv < 1.2 && (this.real * 18 | 0) % 2 && !this.cine); this.engine(dt); if (p.hp < 30 && !this.over) audio.low();
  }
  engine(dt) {
    this.pl.updateMatrixWorld(true); this.nz = [1, -1].map(s => V(s * .62, -.02, 2.2).applyMatrix4(this.pl.matrix)); this.tips = [1, -1].map(s => V(s * 2.74, .34, -.5).applyMatrix4(this.pl.matrix));
    this.trails ||= this.tips.map(t => this.rib.spawn(t, .05, C(0xdfeaff).multiplyScalar(.5), .55)); this.ribA = (this.ribA || 0) + dt; if (this.ribA > 1 / 60) { this.ribT = true; this.ribA = Math.min(this.ribA - 1 / 60, .016); }
    if (this.ribT) this.tips.forEach((t, i) => this.trails[i] && this.rib.push(this.trails[i], t, .95));
  }
  get holding() { return this.in.fire && !this.dead && !this.over && !this.cine?.hold; }
  weapons(dt) {
    const p = this.p; this.updateCamMat(); const asp = this.cam.aspect, mu = asp > 1 ? asp : 1, mv = asp > 1 ? 1 : 1 / asp; // 短辺基準の距離
    let best = null, bd = .15; const cand = [];
    for (const e of this.targets) { if (!e.alive || e.t < 0 || e.pos.z > -8) { e.nd = 9; continue; } const n = this.ndc(e.pos, e.n ||= V()); if (n.z > 1 || Math.abs(n.x) > 1.05 || Math.abs(n.y) > 1.05) { e.nd = 9; continue; } const d = Math.hypot((n.x - this.ret.x) * mu, (n.y - this.ret.y) * mv); const ang = e.r / (this.th * (this.camD - e.pos.z)); e.nd = Math.max(0, d - ang * .7); if (e.nd < bd && !e.noAim) { bd = e.nd; best = e; } if (e.nd < .12 && e.lock) cand.push(e); }
    _a.set(this.ret.x, this.ret.y, .5).applyMatrix4(this.c2r).sub(this.cam.position).normalize(); const aim = this.aimDir = _a.clone(); this.aimP = this.cam.position.clone().addScaledVector(aim, best ? best.pos.distanceTo(this.cam.position) : 110);
    if (best) { const t = best.pos.distanceTo(p.pos) / 330; this.aimP.lerp(_b.copy(best.pos).addScaledVector(best.vel || Z, t), .92); } this.aimEnemy = best;
    const hold = this.holding;
    if (hold && this.burstT <= 0) {
      this.fireT -= dt; if (this.fireT <= 0) { this.fireT = Math.max(this.fireT + this.fireMain(), 0); }
      this.lockT -= dt; if (this.lockT <= 0 && this.locks.length < 8) { cand.sort((a, b) => a.locked - b.locked || a.nd - b.nd); const e = cand.find(e => e.locked < Math.min(8, Math.ceil(e.hp / 12))); if (e) { e.locked++; this.locks.push(e); e.lockAt = this.real; this.lockT = .1; audio.lock(this.locks.length); this.stat.maxLock = Math.max(this.stat.maxLock, this.locks.length); } }
    }
    for (let i = this.locks.length - 1; i >= 0; i--) { const e = this.locks[i]; if (!e.alive || !this.targets.includes(e) && !e.keep) { this.locks.splice(i, 1); } }
    if (this.held && !this.in.fire && this.locks.length) this.launch(); this.held = hold;
    // 自機の弾
    this.bolts.begin(); for (const s of this.shots) { const sp = 330 * dt; s.t += dt; _a.copy(s.p); s.p.addScaledVector(s.d, sp); for (const e of this.targets) if (e.alive && e.t >= 0 && !e.noHit && !s.hits?.has(e) && segDist(e.pos, _a, s.p) < e.r + .25 + s.w) { s.hits ? s.hits.add(e) : s.t = 9; this.hitT(e, s.dmg, 'shot'); if (s.chain) this.arcTo(e, s.chain); this.fx.add(0, _b.copy(s.p).lerp(e.pos, .3), Z, .12, COL.blue, 1.5, .5); this.fx.add(2, _b, V(rand(-22, 22), rand(-22, 22), rand(8, 30)), .22, COL.spark, .16, .03); if (!s.hits) break; } if (s.t < s.life) this.bolts.put(s.p, s.w, s.d, s.len, s.c); } this.shots = this.shots.filter(s => s.t < s.life);
    for (const q of this.arcs) { q.t -= dt; let u = q.a; for (let i = 1; i < 5; i++) { const v = q.a.clone().lerp(q.b, i / 4); if (i < 4) v.add(V(rand(-2.4, 2.4), rand(-2.4, 2.4), 0)); const d = v.clone().sub(u), l = d.length(); this.bolts.put(u.clone().addScaledVector(d, .5), .3, d.normalize(), l * .58, BLESS[2].col, 1.6); u = v; } } this.arcs = this.arcs.filter(q => q.t > 0);
    if (this.nz && this.pl.visible) { const k = 1 + (this.burstT > 0 ? .5 : 0) + (this.rollT > 0 ? .7 : 0), b = _b.set(0, 0, 1); for (const n of this.nz) { const l = (1.5 + Math.random() * .45) * k; this.bolts.put(_a.copy(n).addScaledVector(b, l * .75), .34, b, l, C(0x4fb4ff), 1.3); } }
    this.bolts.end(this.t); this.homing(dt); this.burstTick(dt);
  }
  launch() {
    const n = this.locks.length; this.locks.forEach((e, i) => { const a = (i / n) * TAU + .4, o = V(rand(-.4, .4), .2, .4).applyMatrix4(this.pl.matrix), v = V(Math.cos(a) * 46, Math.sin(a) * 34 + 12, 16); this.lasers.push({ e, p: o, v, t: -i * .025, dmg: 12, n: i + 1, rb: null }); e.locked = 0; }); this.locks.length = 0; audio.launch(n); if (n >= 8) { this.shake = Math.max(this.shake, .3); }
  }
  homing(dt) {
    for (const l of this.lasers) {
      l.t += dt; if (l.t < 0) { l.p.copy(this.p.pos); continue; } l.rb ||= this.rib.spawn(l.p, .24, COL.laser); if (!l.e || !l.e.alive) { l.e = l.re ? null : this.targets.filter(e => e.alive && e.lock && e.t > 0 && e.pos.z < -10).sort((a, b) => a.pos.distanceToSquared(l.p) - b.pos.distanceToSquared(l.p))[0] || null; l.re = 1; }
      const k = smooth(.1, .55, l.t); if (l.e) { const to = _a.copy(l.e.pos).sub(l.p), d = to.length(); to.multiplyScalar(lerp(60, 230, k) / (d || 1)); l.v.lerp(to, 1 - Math.exp(-(2 + k * 16) * dt)); if (d < l.e.r + l.v.length() * dt + .8 || l.t > 2) { this.hitT(l.e, l.dmg, l.n); this.fx.add(0, l.p, Z, .25, COL.blue, 4, 1); this.fx.add(3, l.p, Z, .3, COL.blue, .5, 4.5); for (let i = 0; i < 5; i++) this.fx.add(2, l.p, V(rand(-34, 34), rand(-34, 34), rand(0, 34)), .35, COL.blue, .18, .03, 2); l.done = 1; } } else if (l.t > 1) l.done = 1;
      l.p.addScaledVector(l.v, dt); if (l.rb) { if (this.ribT) this.rib.push(l.rb, l.p); else l.rb.h.set([l.p.x, l.p.y, l.p.z], 0); if (l.done) l.rb.fade = 1; }
    }
    this.lasers = this.lasers.filter(l => !l.done);
  }
  fireBurst() { this.p.burst = 0; this.burstT = 3.3; this.cancel(20); audio.burst(3.1); this.hitstop(.35, .2); this.white = .7; this.shock(this.p.pos, 1.4); this.ev.burst?.(); this.fx.add(3, this.p.pos, Z, .7, COL.blue, 1, 26); this.dropLocks(); }
  burstTick(dt) {
    if (this.burstT <= 0) { this.beam.mesh.visible = false; return; } this.burstT -= dt; const on = smooth(3.3, 3.1, this.burstT) * smooth(0, .3, this.burstT), a = V(0, -.1, -3.2).applyMatrix4(this.pl.matrix), d = _a.subVectors(this.aimP, a).normalize().clone(), b = a.clone().addScaledVector(d, 420); this.beam.set(a, b, 1.9 * on, on, this.t); this.shake = Math.max(this.shake, .28);
    if (this.burstT < 3.05) { for (const e of this.targets) if (e.alive && e.t >= 0 && !e.noHit && segDist(e.pos, a, b) < e.r + 5) { this.hitT(e, 85 * dt, 'burst'); if (Math.random() < .4) this.fx.add(1, e.pos, V(rand(-20, 20), rand(-20, 20), 10), .6, COL.fire, 1, 3.5, 2); } for (const q of this.bul) if (segDist(q.p, a, b) < 9) q.t = 99; }
    this.fx.add(2, _b.copy(a).addScaledVector(d, rand(2, 50)), V(rand(-20, 20), rand(-20, 20), -60), .4, COL.blue, .25, .05);
  }
  enemies(dt) {
    for (const e of this.targets) { e.t += dt; if (e.t >= 0 && e.mesh && !e.mesh.visible && e.alive) e.mesh.visible = true; if (e.alive) { e.update?.call(this, e, dt); if (e.alive) this._fire(e, dt); } if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 9); if (e.mesh && e.type) { const u = e.mesh.material.userData.u; u.uFlashHit.value = e.flash * .7; u.uHeat.value = e.max > 10 ? clamp(1 - e.hp / e.max) * .6 : 0; } }
    if (this.targets.some(e => !e.alive)) this.targets = this.targets.filter(e => { if (!e.alive) e.free?.(); return e.alive; });
  }
  bullets(dt) {
    const p = this.p; this.ebul.begin();
    for (const b of this.bul) {
      b.t += dt; _a.copy(b.p); b.p.addScaledVector(b.v, dt); const d = segDist(p.pos, _a, b.p);
      if (!this.dead && !this.over) { if (this.rollT > 0 && d < 5) { b.t = 99; p.burst = Math.min(100, p.burst + 1.5); this.stat.score += 30; if (this.lasers.length < 20) { const e = pick(this.targets.filter(e => e.alive && e.lock && e.t > 0)); if (e) this.lasers.push({ e, p: b.p.clone(), v: V(rand(-30, 30), rand(-10, 30), -20), t: 0, dmg: 5, n: 1, rb: null }); } } else if (d < .85 + b.r * .35 && p.inv <= 0) { b.t = 99; this.hurt(b.dmg); } else if (d < 3.4 && !b.gz && p.inv <= 0) { b.gz = 1; this.stat.graze++; this.stat.score += 50; p.burst = Math.min(100, p.burst + 1.6); audio.graze(); for (let i = 0; i < 3; i++) this.fx.add(2, p.pos, V(rand(-16, 16), rand(-16, 16), 20), .25, COL.blue, .12, .02); } }
      if (b.p.z > 5 || b.t > 9) b.t = 99; else this.ebul.put(b.p, b.r * 1.55 * smooth(0, .12, b.t) * (1 - smooth(.5, 5, b.p.z)) * (b.hit > 0 && b.hit < .45 ? 1.25 : 1), Z, 0, b.c, b.hit === 0 ? -1 : b.hit < .45 ? 2 : b.seed);
    }
    this.bul = this.bul.filter(b => b.t < 90); this.ebul.end(this.t); this.findThreats();
  }
  // 自機に当たりそうな弾を「あと何秒で・どこに」で求める（弾の色と回避ボタンの点灯に使う）
  findThreats() {
    const p = this.p.pos, L = this.threats = []; if (this.dead || this.over) return;
    const see = (q, v, r) => { if (v.z < 4) return 9; const t = (p.z - q.z) / v.z; if (t < 0 || t > 1.15) return 9; const x = q.x + v.x * t, y = q.y + v.y * t, d = Math.hypot(x - p.x, y - p.y); if (d < r) { L.push({ t, x, y }); return Math.max(t, .001); } return d > r + 1.6 ? 0 : 9; };
    for (const b of this.bul) if (b.t < 90) b.hit = see(b.p, b.v, 2.3); for (const e of this.targets) if (e.alive && e.type === 'missile') see(e.pos, e.vel, 5); L.sort((a, b) => a.t - b.t); L.length = Math.min(L.length, 4);
  }
  pickups(dt) { for (const o of this.items) { o.t += dt; const k = smooth(.4, 1.6, o.t); o.p.addScaledVector(_a.copy(this.p.pos).sub(o.p), 1 - Math.exp(-k * 5 * dt)); this.fx.add(0, o.p, V(rand(-3, 3), rand(-3, 3), 0), .3, C(0x7affb0).multiplyScalar(2.4), 1.3, .3); if (Math.random() < .3) this.fx.add(5, o.p, Z, .3, C(0x9affc8).multiplyScalar(2), 2, 3); if (o.p.distanceTo(this.p.pos) < 1.6 && !this.dead) { o.t = 99; this.p.hp = Math.min(100, this.p.hp + 22); audio.heal(); this.ev.heal?.(); this.fx.add(3, this.p.pos, Z, .5, C(0x7affb0).multiplyScalar(2), 1, 6); } } this.items = this.items.filter(o => o.t < 90); }

  // ---- カメラ ----
  updateCamMat() { this.cam.updateMatrix(); this.c2r = new THREE.Matrix4().multiplyMatrices(this.cam.matrix, this.cam.projectionMatrixInverse); this.r2c = this.c2r.clone().invert(); }
  play(c) { this.cine = { t: 0, ...c }; this.ev.cine?.(true); }
  view(dt) {
    const c = this.cam, p = this.p; let fov = this.fov; const look = _b;
    if (this.state === 'title') { const a = 2.55 + Math.sin(this.t * .07) * .5, d = this.port ? 13 : 9.5; c.position.set(Math.sin(a) * d, 1.1 + Math.sin(this.t * .11) * .8, -Math.cos(a) * d * .9); look.set(this.port ? 0 : -1.6, this.port ? .6 : .2, 0); c.up.set(Math.sin(this.t * .13) * .06, 1, 0); c.lookAt(this.rig.localToWorld(look.clone())); }
    else {
      const pos = _a.set(p.pos.x * .52, p.pos.y * .5 + 1.7, this.camD); look.set(p.pos.x * .3, p.pos.y * .34 + .9, -60); if (this.burstT > 0) fov += 7 * smooth(3.3, 2.9, this.burstT) * smooth(0, .4, this.burstT); if (this.rollT > 0) fov += 3;
      let roll = p.bank * .12 + this.world.bank * .5;
      if (this.cine) { const q = this.cine; q.t += dt * (this.slow < 1 ? .5 : 1); const k = clamp(q.t / q.dur), w = q.out === 0 ? 1 : 1 - smooth(1 - (q.out ?? .25), 1, k), o = q.fn(k, q.t); pos.lerp(o.pos, w); look.lerp(o.look, w); fov = lerp(fov, o.fov ?? fov, w); roll = lerp(roll, o.roll || 0, w); if (k >= 1 && q.out !== 0) { this.cine = null; this.ev.cine?.(false); } }
      c.position.copy(pos); const s = this.shake * this.shake * (save.shake ? 1 : .2), t = this.real * 34; c.position.x += Math.sin(t * 1.1) * s * .8; c.position.y += Math.sin(t * 1.37 + 2) * s * .8; c.up.set(Math.sin(-roll), Math.cos(roll), 0); c.up.applyQuaternion(this.rig.quaternion); c.lookAt(this.rig.localToWorld(look.clone())); c.rotateZ(Math.sin(t * .9) * s * .03);
    }
    this.shake = Math.max(0, this.shake - dt * 1.7); if (Math.abs(c.fov - fov) > .02) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(true); this.updateCamMat();
  }
  vfx(dt, dr) {
    for (const l of this.lights) l.intensity *= Math.exp(-7 * dt); const u = this.post.u; this.ribT = false; this.rib.flush(dt); const w = this.world, bend = w.key === 'orbit' ? 60 : 34;
    if (w.key === 'dawn' && Math.random() < dt * 5) { const sd = Math.random() < .5 ? -1 : 1; this.fx.add(4, V(sd * rand(16, 90), rand(-34, 12), -200), V(0, 0, w.speed * .9), 2.6, COL.white, 12, 26, .01); }
    if (w.key === 'storm' && this.state === 'play' && this.pl.visible) { const y = -this.rig.position.y + 1; if (Math.random() < dt * 50) this.fx.add(4, V(this.p.pos.x + rand(-2.5, 2.5), y, rand(-2, 4)), V(rand(-5, 5), rand(5, 11), 20), rand(.5, .9), COL.white, .6, 3, 1); }
    if (w.key === 'orbit' && Math.random() < dt * 30) this.fx.add(2, V(rand(-50, 50), rand(-16, 40), -140), V(0, 0, 190), 1, C(0x88aaff).multiplyScalar(.5), .06, .06, .01);
    this.fx.u.uWind.value.z = bend; this.fx.flush(dt); this.fx.u.uSunV.value.copy(this.look.sun).transformDirection(this.cam.matrixWorldInverse);
    if (w.key === 'storm') { this.flashT -= dt; if (this.flashT < 0) { this.flashT = rand(2.5, 7); this.bolt(); } const f = this.sky.u.uFlash; f.value *= Math.exp(-5.5 * dt); if (this.flick > 0 && (this.flick -= dt) <= 0) f.value = .8; this.hemi.intensity = this.look.hemi[2] * (1 + f.value * 2.4); } else this.sky.u.uFlash.value = 0;
    this.shocks = this.shocks.filter(s => (s.t += dr * 1.25) < 1); u.uSh.value.forEach((v, i) => { const s = this.shocks[i]; s ? v.set(s.x, s.y, s.t * .85 * (.5 + s.k * .5), (1 - s.t) * Math.min(s.k, 1.1) * smooth(0, .25, s.t) * .7) : v.set(0, 0, 0, 0); });
    this.hurtFx = Math.max(0, this.hurtFx - dr * 1.6); this.white = Math.max(0, this.white - dr * 1.8); this.fade = damp(this.fade, this.fadeTo, 3.2, dr); u.uHurt.value = Math.max(this.hurtFx * .8, this.state === 'play' && this.p.hp < 30 && !this.over ? .22 + .12 * Math.sin(this.real * 6) : 0); u.uCA.value = this.hurtFx * 1.6 + (this.burstT > 0 ? .7 : 0) + this.shake * .5; u.uWhite.value = this.white; u.uFade.value = this.fade;
    u.uBlur.value = damp(u.uBlur.value, this.state === 'title' ? 0 : (this.burstT > 0 ? 1 : this.rollT > 0 ? .8 : .1) + (this.boostFx || 0), 7, dr); u.uTime.value = this.real;
    for (const q of this.popups) q.t += dr; this.popups = this.popups.filter(q => q.t < .9);
    const s = this.sun; s.target.position.copy(this.rig.position); s.position.copy(this.look.sun).multiplyScalar(260).add(this.rig.position); _a.set(0, 0, -55).applyQuaternion(this.rig.quaternion); s.position.add(_a); s.target.position.add(_a); s.target.updateMatrixWorld();
  }
  bolt() { const f = this.sky.u; f.uFlash.value = 1.5; this.flick = .12; const a = rand(-.7, .7), d = rand(500, 1300); f.uFlashPos.value.copy(this.rig.localToWorld(V(Math.sin(a) * d, 130, -Math.cos(a) * d))); audio.thunder();
    const c = C(0xbfd8ff).multiplyScalar(5); let x = Math.sin(a) * d, y = 130, z = -Math.cos(a) * d; const pts = [V(x, y, z)]; while (y > -20) { y -= rand(7, 16); x += rand(-12, 12); pts.push(V(x, y, z)); } for (const [i, q] of pts.entries()) { if (!i) continue; const r = this.rib.spawn(pts[i - 1], 1.1 * d / 700, c); if (!r) break; for (let k = 0; k < this.rib.pts; k++) { const t = k / (this.rib.pts - 1); r.h.set([lerp(q.x, pts[i - 1].x, t), lerp(q.y, pts[i - 1].y, t), z], k * 3); } r.fade = .7; if (i > 12) break; } }
  render() {
    this.sky.render(this.cam, this.t); const s = _a.copy(this.look.sun).multiplyScalar(4000).add(_b.setFromMatrixPosition(this.cam.matrixWorld)).project(this.cam); const vis = s.z < 1 ? 1 - smooth(1, 1.8, Math.max(Math.abs(s.x), Math.abs(s.y))) : 0;
    this.post.render(this.scene, this.cam, { x: s.x, y: s.y }, this.look.rays * vis);
  }
  adapt(ms) { // 重い端末では解像度を下げて滑らかさを優先
    if (!this.q.auto || document.hidden) return; this.ma = lerp(this.ma ?? 16, Math.min(ms, 80), .04); this.mn = (this.mn || 0) + 1; if (this.mn < 100) return; if (this.ma > 21 && (this.q.scale > .55 || this.q.tier > 0)) { if (this.q.scale > .62) this.q.scale *= .84; else { this.q.tier = Math.max(0, this.q.tier - 1); this.q.scale = .9; this.r.shadowMap.enabled && (this.sun.castShadow = this.q.tier > 1); } this.mn = 0; this.ma = 16; this.resize(); }
  }
}
export { COL };
