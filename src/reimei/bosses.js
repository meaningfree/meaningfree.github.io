// 3 体のボス。部位ごとに壊せて、壊すと次の形態へ移る
import * as THREE from 'three';
import { V, C, clamp, lerp, damp, smooth, rand, TAU, segDist } from './core.js';
import { Beam } from './fx.js';
import * as M from './models.js';
import { audio } from './audio.js';
const RED = C(0xff2f6e), HOT = C(0xff9050);

class Boss {
  constructor(G) { this.G = G; this.group = new THREE.Group(); G.rig.add(this.group); this.parts = []; this.t = 0; this.active = false; this.mats0 = G.mats.length; this.beams = []; this.xk = clamp(G.hw / 15, .42, 1); this.zk = G.port ? 1.25 : 1; }
  mesh(geo, parent = this.group, s = 1) { const m = this.G.hull(geo); m.scale.setScalar(s); parent.add(m); return m; }
  part(obj, hp, r, o = {}) {
    hp *= this.G.diff.hp; const e = { obj, pos: V(), vel: V(), hp, max: hp, r, score: 400, alive: true, lock: true, locked: 0, flash: 0, t: 0, count: true, boom: 1.8, keep: true, type: 'part', mesh: obj.isMesh ? obj : null, off: V(), ...o };
    this.G.stat.spawn++; this.parts.push(e); return e;
  }
  enable(list) { for (const e of list) if (e.alive && !this.G.targets.includes(e)) this.G.targets.push(e); }
  newBeam(c) { const b = new Beam(this.G.n2, c); this.G.rig.add(b.mesh); this.beams.push(b); this.G.beams.push(b); return b; }
  sync(dt) { this.group.updateMatrixWorld(true); for (const e of this.parts) { if (!e.alive) continue; const q = e.obj.localToWorld(e.off.clone()); this.G.rig.worldToLocal(q); if (dt > 0) e.vel.copy(q).sub(e.pos).divideScalar(dt); e.pos.copy(q); } }
  get frac() { let a = 0, b = 0; for (const e of this.parts) { b += e.max; if (e.alive) a += Math.max(0, e.hp); } return a / b; }
  laser(b, a, dir, w, k, hurt = 20) { const e = a.clone().addScaledVector(dir, 420); b.set(a, e, w, k, this.G.t); if (k > .6 && segDist(this.G.p.pos, a, e) < w * .8 + .5) this.G.hurt(hurt); }
  die(dur, fn) { this.dying = 0; this.dieT = dur; this.G.over = true; this.G.cancel(10); for (const e of this.G.targets) if (e.type !== 'part') this.G.kill(e, 1); for (const e of this.parts) e.alive = false; for (const b of this.beams) b.mesh.visible = false; this.G.dropLocks(); this.G.hitstop(.7, .1); audio.play(null); this.fin = fn; }
  dispose() { this.G.rig.remove(this.group); for (const b of this.beams) { this.G.rig.remove(b.mesh); b.mesh.material.dispose(); } this.G.beams = []; this.G.mats.length = Math.min(this.G.mats.length, this.G.mats.length); const own = new Set(); this.group.traverse(o => o.material && (own.add(o.material), o.material.dispose())); this.G.mats = this.G.mats.filter(m => !own.has(m)); this.gone = true; }
}

// ---- 1面: 空中戦艦 ----
export class Garan extends Boss {
  name = '空中戦艦 ガラン'; sub = '雲海を閉ざす黒鉄の城';
  constructor(G) {
    super(G); this.hull = this.mesh(G.g('warship', () => M.warship(150))); this.group.scale.setScalar(.82); this.tur = [];
    for (const [x, y, z, f] of [[0, 9.6, -48, 0], [0, 10, -30, 0], [0, 10.6, 48, 0], [0, 10.6, 62, 0], [25, 8.5, 40, 0], [-25, 8.5, 40, 0], [0, -14, -16, 1], [0, -16, 22, 1]]) {
      const b = new THREE.Group(); b.position.set(x, y, z); if (f) b.rotation.z = Math.PI; b.scale.setScalar(1.75); this.group.add(b); this.mesh(G.g('tbase', M.turretBase), b); const t = this.mesh(G.g('turret', M.turret), b); const w = this.mesh(G.g('wreck', M.wreck), b); w.visible = false;
      const e = this.part(t, 92, 4.6, { off: V(0, 1.6, -.5), score: 500, next: rand(1, 4) }); e.onDie = () => { t.visible = false; w.visible = true; this.G.boom(e.pos, 2.1); this.G.shake = .5; }; this.tur.push({ e, t, b, w });
    }
    const c = this.coreO = new THREE.Object3D(); c.position.set(0, 2.25, -76); this.group.add(c); this.core = this.part(c, 1850, 6.5, { lock: false, noHit: true, score: 8000, type: 'part' }); this.core.onDie = () => this.die(4.6, () => 0); this.core.onHit = () => { this.hull.material.userData.u.uHeat.value = clamp(1 - this.core.hp / this.core.max) * .55; if (this.core.flash) this.hull.material.userData.u.uFlashHit.value = .1; };
    this.bm = this.newBeam(0xff2a50); this.pose = V(-150, -75, -190); this.yaw = 1.2; this.ph = 0; this.cd = 3; this.rot = V(0, 1.2, 0);
  }
  enter() { this.active = true; this.group.visible = true; this.t = 0; this.pose.set(-70 * this.xk, -95, -190); this.rot.set(-.25, 1.0, .1); }
  fight() { this.ph = 1; this.t = 0; this.enable(this.tur.map(t => t.e)); this.G.targets.push(this.core); }
  update(dt) {
    this.t += dt; const G = this.G, g = this.group, t = this.t, P = this.pose; let tx, k = .5;
    if (this.dying !== undefined) {
      const d = this.dying += dt; P.y -= dt * (4 + d * 9); P.z -= dt * 6; this.rot.z += dt * .13; this.rot.x += dt * .05; if (Math.random() < dt * 16) { const q = G.rig.worldToLocal(g.localToWorld(V(rand(-9, 9), rand(-6, 14), rand(-70, 70)))); G.boom(q, rand(1, 2.6)); }
      if (d > this.dieT - .9 && !this.last) { this.last = 1; const q = P.clone(); for (let i = 0; i < 4; i++) G.boom(q.clone().add(V(rand(-30, 30), rand(-5, 15), rand(-10, 20))), 5); G.white = .8; G.shock(q, 2); G.shake = 1; } if (d > this.dieT + 1.2) this.done = true;
    } else if (!this.ph) { tx = [V(-26 * this.xk, 2, -150 * this.zk), V(.02, .95, .06)]; k = .8; }
    else if (this.ph === 1) { // 砲座戦: 位置をゆっくり変えながら撃ち合う
      const c = Math.floor(t / 11) % 4, x = this.xk, z = this.zk; tx = [[V(-16 * x, -4, -118 * z), V(.12, 1.05, 0)], [V(14 * x, -26, -112 * z), V(.42, -.5, 0)], [V(18 * x, 6, -120 * z), V(.1, -1.1, 0)], [V(0, 34, -118 * z), V(-.42, .5, 0)]][c];
      for (const u of this.tur) { if (!u.e.alive) { if (Math.random() < dt * 4) G.fx.add(1, u.e.pos, V(0, 4, 20), 1.3, C(0x997766), 1, 4.5, .6); continue; }
        const p = u.b.worldToLocal(G.rig.localToWorld(G.p.pos.clone())); u.t.rotation.y = damp(u.t.rotation.y, clamp(Math.atan2(-p.x, -p.z), -2.6, 2.6), 3, dt); u.e.next -= dt; if (u.e.next < 0 && t > 1.5) { u.e.next = rand(2.6, 4.2) * G.diff.rate; G.aimed(u.e.pos, 52, { n: u.e.max > 0 && Math.random() < .35 ? 3 : 1, spread: .11 }); } }
      if (!this.tur.some(u => u.e.alive)) { this.ph = 2; this.t = 0; this.core.lock = true; this.core.noHit = false; this.cd = 3.4; G.cancel(10); G.hitstop(.5, .2); audio.roar(); G.ev.boss2?.(); G.say('ミナト', '砲座、すべて沈黙。艦首が開きます — 主砲に注意！'); }
      if (this.tur.filter(u => u.e.alive).length < 5 && (this.mi = (this.mi ?? 2) - dt) < 0) { this.mi = 6.5 * G.diff.rate; const q = G.rig.worldToLocal(g.localToWorld(V(0, 16, 0))); for (let i = 0; i < 4; i++) G.missile(q, V((i - 1.5) * 20, 26, 0)); }
    } else {
      tx = [V(Math.sin(t * .35) * 10 * this.xk, 2 + Math.sin(t * .5) * 5, -142 * this.zk), V(.04, Math.PI + Math.sin(t * .35) * .1, 0)]; k = .9; const q = this.core.pos, low = this.core.hp < this.core.max * .45; this.cd -= dt;
      if (t > 3 && !this.ch && (this.nx = (this.nx ?? 0) - dt) < 0) { this.nx = (low ? .95 : 1.35) * G.diff.rate; this.k2 = (this.k2 || 0) + 1; this.k2 % 3 ? G.aimed(q, 50, { n: low ? 5 : 3, spread: .1 }) : G.ring(q, 36, low ? 14 : 10, .2, { rot: t, c: C(0xa45bff) }); }
      if (this.cd < 0 && !this.ch) { this.ch = .001; this.v = (this.v || 0) + 1; audio.charge(); this.aim0 = G.p.pos.clone(); }
      if (this.ch) { this.ch += dt; const c = this.ch, h = this.v % 2, w = (c - 1.5) / 1.9, aim = V(h ? lerp(-G.hw * 1.3, G.hw * 1.3, clamp(w)) : this.aim0.x, h ? this.aim0.y : lerp(-G.hh * 1.3, G.hh * 1.2, clamp(w)), 0); if (c < 1.5) { if (h) aim.x = -G.hw * 1.3; else aim.y = -G.hh * 1.3; }
        const dir = aim.sub(q).normalize(); for (let i = 0; i < 2; i++) { const o = V(rand(-1, 1), rand(-1, 1), rand(-.4, 1)).normalize(); if (c < 1.5) G.fx.add(0, q.clone().addScaledVector(o, 16), o.multiplyScalar(-34), .42, C(0xff3a60).multiplyScalar(3), .9, .2, .1); }
        if (c < 1.5) this.laser(this.bm, q, dir, .28, .35 + .2 * Math.sin(c * 40), 0); else if (c < 3.5) { this.laser(this.bm, q, dir, 3.4, smooth(3.5, 3.2, c) * smooth(1.5, 1.62, c), 24); G.shake = Math.max(G.shake, .4); if (!this.sb) { this.sb = 1; audio.burst(1.9); } } else { this.ch = 0; this.sb = 0; this.cd = (low ? 4.2 : 6) * G.diff.rate; this.bm.mesh.visible = false; } }
      if (this.core.hp > 0 && Math.random() < dt * 8 * (1 - this.core.hp / this.core.max)) G.fx.add(1, G.rig.worldToLocal(g.localToWorld(V(rand(-9, 9), rand(0, 12), rand(-70, 30)))), V(0, 4, 0), 1.2, C(0xffccaa), 1.5, 5, .6);
    }
    if (tx) { const s = 1 - Math.exp(-k * dt); P.lerp(tx[0], s); this.rot.lerp(tx[1], s); }
    g.position.set(P.x, P.y + Math.sin(this.G.t * .8) * 1.2, P.z); g.rotation.set(this.rot.x, this.rot.y, this.rot.z, 'YXZ'); const u = this.hull.material.userData.u; u.uFlashHit.value = damp(u.uFlashHit.value, 0, 12, dt); this.sync(dt);
  }
}

// ---- 2面: 海竜 ----
export class Wadatsumi extends Boss {
  name = '海竜 ワダツミ'; sub = '沈んだ都の底から';
  constructor(G) {
    super(G); this.hd = new THREE.Group(); this.group.add(this.hd); this.headM = this.mesh(G.g('shead', M.serpentHead), this.hd, 2.1); this.jaw = this.mesh(G.g('sjaw', M.serpentJaw), this.hd, 2.1); this.segs = [];
    this.head = this.part(this.headM, 2000, 12, { off: V(0, 1.5, -2), score: 9000 }); this.head.onDie = () => this.die(4.2, () => 0); this.head.armor = s => false;
    for (let i = 0; i < 15; i++) { const m = this.mesh(G.g('sseg', M.serpentSeg)); m.scale.setScalar(2 - i * .075); const e = this.part(m, 46, 8 - i * .25, { score: 400, boom: 2 }); const s = { m, e, d: (i + 1) * 15, want: (i + 1) * 15 }; e.onDie = () => { m.visible = false; this.G.boom(e.pos, 2); this.segs.splice(this.segs.indexOf(s), 1); this.segs.forEach((q, j) => q.want = (j + 1) * 15); }; this.segs.push(s); }
    for (const m of [this.headM, this.jaw, ...this.segs.map(s => s.m)]) { m.material.userData.u.uGlowK.value = 1.7; m.material.envMapIntensity = 2; }
    this.h = []; this.pts = []; this.q = 0; this.pos = V(0, -60, -220); this.mv = 0; this.open = 0; this.bm = this.newBeam(0x50ffd0);
  }
  enter() { this.active = true; this.group.visible = true; for (let i = 0; i < 380; i++) this.h.push(V(0, -60 - i * .5, -220 - i)); this.path([[-60, -60, -190], [-44, -8, -150], [-10, 30, -115], [26, 26, -95], [52, -12, -100], [62, -60, -120]], 0); }
  fight() { this.on = true; this.enable(this.parts); }
  path(p, kind) { this.pts = [this.pos.clone(), ...p.map(a => V(a[0] * (Math.abs(a[2]) < 40 ? 1 : this.xk), a[1], a[2] < -40 ? a[2] * this.zk * .84 : a[2]))]; this.cv = new THREE.CatmullRomCurve3(this.pts, false, 'centripetal'); this.len = this.cv.getLength(); this.u = 0; this.kind = kind; this.shot = 0; }
  next() {
    const s = Math.random() < .5 ? 1 : -1, m = this.mv++ % 4;
    if (m === 0) this.path([[s * 70, -58, -150], [s * 46, 0, -110], [s * 16, 28, -80], [-s * 20, 22, -74], [-s * 50, -8, -90], [-s * 64, -58, -120]], 1);
    else if (m === 1) { const a = []; a.push([s * 30, -58, -120]); for (let i = 0; i < 22; i++) { const q = i * .55; a.push([Math.cos(q) * 34 * s, 6 + Math.sin(q * 1.0) * 17, -98 + Math.sin(q * 2) * 14]); } a.push([0, -10, -130], [0, -58, -150]); this.path(a, 2); }
    else if (m === 2) this.path([[0, -58, -190], [s * 4, -4, -150], [0, 26, -95], [-s * 4, 30, -45], [-s * 8, 24, 5], [-s * 20, 0, 50], [-s * 40, -50, 70], [-s * 90, -60, 0], [-s * 80, -60, -120]], 3);
    else this.path([[-s * 60, -58, -130], [-s * 40, -16, -90], [-s * 10, 4, -66], [s * 22, -18, -74], [s * 40, -50, -90], [s * 40, -56, -110], [s * 30, -10, -100], [0, 22, -84], [-s * 34, 2, -90], [-s * 60, -58, -110]], 1);
  }
  update(dt) {
    const G = this.G; this.t += dt; const sea = -G.rig.position.y; let sp = this.kind === 3 ? 74 : this.kind === 2 ? 46 : 58; if (!this.on) sp = 54;
    if (this.dying !== undefined) { const d = this.dying += dt; sp = 12; if (Math.random() < dt * 14) { const s = this.segs[Math.random() * this.segs.length | 0]; G.boom((s ? s.e.pos : this.pos).clone().add(V(rand(-5, 5), rand(-5, 5), 4)), rand(1, 2.4)); } if (d > this.dieT - 1 && !this.last) { this.last = 1; G.boom(this.pos, 5); for (const s of this.segs) G.boom(s.e.pos, 2.6, undefined, 1), s.m.visible = false; this.hd.visible = false; G.white = .8; G.shock(this.pos, 2); G.shake = 1; G.bolt(); } if (d > this.dieT + 1.2) this.done = true; }
    this.u += sp * dt / this.len; if (this.u >= 1 && this.dying === undefined) { if (this.on) this.next(); else { this.idle = 1; this.u = 1; } } const o = this.pos.clone(); this.cv.getPointAt(Math.min(1, this.u), this.pos); if (this.dying > 0) this.pos.y -= this.dying * 3;
    const dir = this.pos.clone().sub(o); if (dir.lengthSq() > 1e-6) { this.dir = (this.dir || dir.clone().normalize()).lerp(dir.normalize(), 1 - Math.exp(-8 * dt)); }
    if (!this.h.length || this.h[0].distanceTo(this.pos) > .8) { this.h.unshift(this.pos.clone()); if (this.h.length > 420) this.h.pop(); }
    // 海面を破るしぶき
    const splash = (p, y0, s) => { if ((p.y - sea) * (y0 - sea) < 0) { for (let i = 0; i < 16 * s; i++) { const a = rand(TAU), k = rand(4, 15); G.fx.add(4, V(p.x + Math.cos(a) * 4, sea + 2, p.z + Math.sin(a) * 4), V(Math.cos(a) * k, rand(12, 40) * s, Math.sin(a) * k), rand(.9, 1.7), C(0xffffff), 3, 11 * s, 1.1); } if (s > .9) { audio.splash(); G.shake = Math.max(G.shake, .35); } } };
    splash(this.pos, o.y, 1.3);
    const aim = V(), face = this.on && this.dying === undefined && (this.kind === 2) ? .75 : 0, D = (this.dir || V(0, 0, 1)).clone(); aim.subVectors(G.p.pos, this.pos).normalize(); D.lerp(aim, face).normalize(); const qm = new THREE.Matrix4().lookAt(V(), D, V(0, 1, 0)); this.hd.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(qm), 1 - Math.exp(-7 * dt)); this.hd.position.copy(this.pos);
    let i = 0, acc = 0, a = this.pos; for (const s of this.segs) { s.d = damp(s.d, s.want, 2.5, dt); while (i < this.h.length - 1 && acc + a.distanceTo(this.h[i]) < s.d) { acc += a.distanceTo(this.h[i]); a = this.h[i++]; } const b = this.h[i], L = a.distanceTo(b) || 1, y0 = s.m.position.y; s.m.position.lerpVectors(a, b, clamp((s.d - acc) / L)); const f = a.clone().sub(b).normalize(); s.m.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), f, V(0, 1, 0))), 1 - Math.exp(-14 * dt)); splash(s.m.position, y0, .45); }
    // 攻撃
    const up = this.pos.y > sea + 6, rage = this.head.hp < this.head.max * .5; let wantOpen = 0;
    for (const e of this.parts) if (e.alive) { const u = e.pos.y < sea; e.lock = !u; e.noHit = u; }
    if (this.on && this.dying === undefined) {
      if (!this.r1 && this.head.hp < this.head.max * .95 && this.mv > 1) { audio.roar(); this.r1 = 1; }
      if (up && this.pos.z < -30) {
        this.shot -= dt; const near = this.u;
        if (this.kind === 2) { wantOpen = 1; this.ls = (this.ls || 0) + dt; const c = this.ls % 5.2; if (c < 2.9) { if (this.shot < 0) { this.shot = (rage ? .62 : .85) * G.diff.rate; G.ring(this.pos, 36, rage ? 12 : 8, .2, { rot: this.t * 2, c: RED }); } } else { const q = this.pos.clone().addScaledVector(D, 18); if (c < 3.05) this.la = G.p.pos.clone(); if (!this.lc && c < 3.2) { this.lc = 1; audio.charge(); } this.la.lerp(G.p.pos, 1 - Math.exp(-(c > 4 ? .9 : .4) * dt)); const d = this.la.clone().sub(q).normalize(); c < 4 ? this.laser(this.bm, q, d, .25, .4, 0) : this.laser(this.bm, q, d, 2.4, smooth(5.2, 4.95, c) * smooth(4, 4.1, c), 20); if (c > 4 && this.lc) { this.lc = 0; audio.burst(1.1); } } }
        else if (this.shot < 0) { wantOpen = 1; this.shot = (rage ? .7 : 1) * G.diff.rate; G.aimed(this.pos, 48, { n: rage ? 5 : 3, spread: .13 }); }
      }
      if (this.kind !== 2 || !up) this.bm.mesh.visible = false;
      if ((this.sg = (this.sg ?? 3) - dt) < 0) { this.sg = 1.1 * G.diff.rate; const c = this.segs.filter(s => s.e.pos.y > sea + 4 && s.e.pos.z < -30); if (c.length) G.aimed(c[Math.random() * c.length | 0].e.pos, 42, { c: C(0xa45bff) }); }
    }
    this.open = damp(this.open, wantOpen || !this.on && up ? 1 : .1, 6, dt); this.jaw.rotation.x = -this.open * .55; this.jaw.position.y = -this.open * 2; this.sync(dt);
  }
}

// ---- 3面: 偽りの太陽 ----
export class FalseSun extends Boss {
  name = '偽陽 アマツミ'; sub = '夜明けを盗んだ機械';
  constructor(G) {
    super(G); this.ring = new THREE.Group(); this.ring2 = new THREE.Group(); this.group.add(this.ring, this.ring2); this.mesh(G.g('halo', M.haloRing), this.ring); this.mesh(G.g('halo', M.haloRing), this.ring2, 1.28);
    this.su = { uT: { value: 0 }, uK: { value: 1 }, uN: { value: G.n2 }, uHit: { value: 0 } };
    this.orb = new THREE.Mesh(new THREE.SphereGeometry(13, 48, 32), new THREE.ShaderMaterial({ uniforms: this.su, vertexShader: 'varying vec3 vN,vV,vP; void main(){ vP=position; vec4 m=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }', fragmentShader: 'varying vec3 vN,vV,vP; uniform float uT,uK,uHit; uniform sampler2D uN; void main(){ vec3 n=normalize(vP); vec2 u=vec2(atan(n.z,n.x)*.318,n.y*.5); float a=texture2D(uN,u*2.+vec2(uT*.02,uT*.01)).r,b=texture2D(uN,u*5.+a*.4-uT*.03).b; float f=pow(1.-max(dot(vN,vV),0.),2.); float h=a*.7+b*.6; vec3 c=mix(vec3(1.2,.12,.01),vec3(6.,2.3,.45),smoothstep(.35,.95,h)); c+=vec3(9.,6.5,3.2)*smoothstep(.85,1.15,h)+vec3(5.,1.3,.25)*f*1.5; gl_FragColor=vec4(c*uK+uHit*vec3(1.5),1.); }' }));
    this.group.add(this.orb); this.nodes = []; this.pet = [];
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, m = this.mesh(G.g('sentry', M.sentry), this.ring, 1.7); m.position.set(Math.cos(a) * 31, Math.sin(a) * 31, 0); const e = this.part(m, 100, 5.8, { score: 600, next: rand(1, 4) }); e.onDie = () => { m.visible = false; G.boom(e.pos, 2.3); }; this.nodes.push({ m, e }); }
    for (let i = 0; i < 16; i++) { const lo = i > 7, h = new THREE.Group(); h.rotation.set(lo ? Math.PI : 0, (i % 8) / 8 * TAU + (lo ? .39 : 0), 0); this.group.add(h); const m = this.mesh(G.g('petal', M.petal), h); const e = this.part(m, 12 / G.diff.hp, 6.4, { off: V(-13.5, 8.2, 0), score: 300, boom: 1.6 }); e.onDie = () => { m.visible = false; G.boom(e.pos, 1.7); }; this.pet.push({ m, e, h }); }
    this.core = this.part(this.orb, 2500, 13, { score: 20000, mesh: null, lock: false }); this.core.onDie = () => this.die(5, () => 0); this.core.onHit = () => this.su.uHit.value = .5;
    this.b = [0, 1, 2, 3].map(() => this.newBeam(0xff8a30)); this.z = -420; this.ph = 0; this.op = 0;
  }
  enter() { this.active = true; this.group.visible = true; this.z = -520; }
  fight() { this.ph = 1; this.t = 0; this.enable(this.nodes.map(n => n.e)); }
  flower(c, n, k) { const G = this.G, a0 = this.t * 1.7; for (let i = 0; i < n; i++) { const a = i / n * TAU + a0, r = k * (1 + .5 * Math.sin(a * 3)); G.shoot(c, V(Math.cos(a) * r, Math.sin(a) * r - c.y * .28, 34 * G.diff.spd).add(V(G.p.pos.x * .25, G.p.pos.y * .25, 0)), { c: i % 2 ? C(0xa45bff) : RED }); } audio.eshot(); }
  update(dt) {
    const G = this.G, g = this.group, t = this.t += dt, zz = -132 * this.zk; this.z = damp(this.z, zz, this.ph ? 2 : .9, dt); this.su.uT.value = G.t; this.su.uHit.value = damp(this.su.uHit.value, 0, 12, dt); g.position.set(Math.sin(t * .4) * 9 * this.xk, 8 + Math.sin(t * .6) * 4, this.z);
    this.ring.rotation.set(Math.sin(t * .3) * .25, Math.sin(t * .23) * .3, this.ring.rotation.z + dt * .3); this.ring2.rotation.set(1.2 + Math.sin(t * .2) * .3, t * .25, 0); const c = this.group.position.clone().add(V(0, 0, 15));
    if (this.dying !== undefined) { const d = this.dying += dt; this.su.uK.value = 1 + d * d * .5; this.orb.scale.setScalar(1 + Math.sin(d * 30) * .02 - smooth(3, 4, d) * .5); G.shake = Math.max(G.shake, .25 + d * .08); this.boost = d; if (Math.random() < dt * 14) G.boom(c.clone().add(V(rand(-26, 26), rand(-26, 26), rand(-4, 10))), rand(1, 2.6)); if (d > this.dieT - .9 && !this.last) { this.last = 1; for (let i = 0; i < 4; i++) G.boom(c.clone().add(V(rand(-16, 16), rand(-16, 16), 0)), 6); this.group.visible = false; G.shock(c, 2.4); G.white = 1.6; G.shake = 1; } if (d > this.dieT + 1.4) this.done = true; }
    else if (this.ph === 1) {
      for (const n of this.nodes) { if (!n.e.alive) continue; n.m.lookAt(G.rig.localToWorld(G.p.pos.clone().sub(n.e.pos).multiplyScalar(-1).add(n.e.pos))); n.e.next -= dt; if (n.e.next < 0 && t > 1.5) { n.e.next = rand(2.6, 4) * G.diff.rate; Math.random() < .3 ? G.ring(n.e.pos, 38, 7, .16, { c: C(0xa45bff) }) : G.aimed(n.e.pos, 54, { n: 2, spread: .07 }); } }
      if (!this.nodes.some(n => n.e.alive)) { this.ph = 2; this.t = 0; this.enable(this.pet.map(p => p.e)); G.cancel(10); G.hitstop(.4, .2); G.say('ミナト', '外殻、露出。16枚 — まとめてロックして！'); this.cd = 2; }
    } else if (this.ph === 2) {
      this.op = damp(this.op, .5 + .5 * Math.sin(t * 1.1), 3, dt); this.cd -= dt; if (this.cd < 0) { this.k = (this.k || 0) + 1; this.cd = 1.5 * G.diff.rate; this.k % 4 === 0 ? [-1, 1].forEach(s => G.missile(c, V(s * 30, 16, 10))) : this.flower(c, 10, 7); }
      if (!this.pet.some(p => p.e.alive)) { this.ph = 3; this.t = 0; this.cd = 2.5; this.core.lock = true; this.enable([this.core]); G.cancel(10); G.hitstop(.5, .2); audio.roar(); G.ev.boss2?.(); G.say('カガミ', '核が見えた。あれが夜明けを吸っていたんだ。撃ち抜け！'); }
    } else if (this.ph === 3) {
      const low = this.core.hp < this.core.max * .4, cy = t % 9; this.cd -= dt; this.su.uK.value = 1.05 + .25 * Math.sin(t * 5); if (cy < 4.6 || t < 3) { this.b.forEach(b => b.mesh.visible = false); this.lc = 0; if (this.cd < 0) { this.cd = (low ? .62 : .9) * G.diff.rate; this.k = (this.k || 0) + 1; this.k % 3 ? this.flower(c, low ? 14 : 10, 5 + (this.k % 4) * 3) : G.aimed(c, 56, { n: low ? 5 : 3, spread: .09 }); } }
      else { const q = cy - 4.6, n = low ? 4 : 3; if (!this.lc) { this.lc = 1; audio.charge(); this.a0 = rand(TAU); this.sd = Math.random() < .5 ? 1 : -1; this.sb = 0; } if (q > 1.2 && !this.sb) { this.sb = 1; audio.burst(2.6); } for (let i = 0; i < n; i++) { const a = this.a0 + i / n * TAU + this.sd * Math.max(0, q - 1.2) * .5, e = V(Math.cos(a) * G.hw * .75, Math.sin(a) * G.hh * .75, 0), d = e.sub(c).normalize(); q < 1.2 ? this.laser(this.b[i], c, d, .25, .4, 0) : this.laser(this.b[i], c, d, 1.5, smooth(4.4, 4.1, q) * smooth(1.2, 1.35, q), 20); } }
    }
    for (const p of this.pet) p.m.position.set(-this.op * 5, this.op * 3.4, 0); if (this.ph === 3 || this.ph === 0) { } this.sync(dt);
  }
}
