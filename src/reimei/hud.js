// 画面上の照準・ロック・体力表示（2D キャンバス）
import { BLESS } from './game.js';
import { clamp, smooth, TAU, V } from './core.js';
const F = '"Saira Semi Condensed","Arial Narrow",sans-serif', J = '"Zen Kaku Gothic New","Hiragino Kaku Gothic ProN",sans-serif', RED = '#ff4a30', INK = '#fff6ea', CY = '#a6e6ff';
const q = V();
export class Hud {
  constructor(cv, G) { this.cv = cv; this.G = G; this.x = cv.getContext('2d'); this.hp = 100; this.sc = 0; this.bf = 1; this.resize(); }
  resize() { const d = Math.min(devicePixelRatio || 1, 2); this.cv.width = innerWidth * d; this.cv.height = innerHeight * d; this.d = d; const s = getComputedStyle(document.documentElement), p = k => parseFloat(s.getPropertyValue(k)) || 0; this.sf = { t: p('--st'), b: p('--sb'), l: p('--sl'), r: p('--sr') }; }
  text(s, x, y, size, color = INK, align = 'left', font = F, w = 600) { const c = this.x; c.font = `${w} ${size}px ${font}`; c.textAlign = align; c.fillStyle = color; c.shadowColor = 'rgba(10,6,24,.65)'; c.shadowBlur = 5; c.fillText(s, x, y); c.shadowBlur = 0; }
  draw(dt) {
    const { x: c, G, d } = this, W = innerWidth, H = innerHeight; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); if (G.state !== 'play') return;
    const small = Math.min(W, H) < 520, p = G.p, m = small ? 16 : 30, T = m + this.sf.t, L = m + this.sf.l, R = W - m - this.sf.r, B = H - m - this.sf.b, t = G.real, sx = n => (n * .5 + .5) * W, sy = n => (.5 - n * .5) * H, hide = G.cine?.hold || G.over;
    this.hp += (p.hp - this.hp) * Math.min(1, dt * 5); this.sc += (G.stat.score - this.sc) * Math.min(1, dt * 10); const a = this.al = (this.al ?? 0) + ((hide ? 0 : 1) - (this.al ?? 0)) * Math.min(1, dt * 6); c.globalAlpha = a;
    if (a > .02 && !G.dead) {
      // ロック印
      const seen = new Map(); for (const e of G.locks) seen.set(e, (seen.get(e) || 0) + 1);
      for (const [e, n] of seen) { G.ndc(e.pos, q); if (q.z > 1) continue; const X = sx(q.x), Y = sy(q.y), k = clamp((t - (e.lockAt || 0)) * 6), r = (small ? 14 : 18) * (seen.size > 4 ? .62 : 1) * (2.2 - 1.2 * k); c.save(); c.translate(X, Y); c.rotate(Math.PI / 4 + (1 - k) * 1.6); c.strokeStyle = RED; c.lineWidth = seen.size > 4 ? 1.8 : 2.4; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(-r, -r * .45); c.lineTo(-r, -r); c.lineTo(-r * .45, -r); c.stroke(); } c.restore(); c.fillStyle = RED; c.beginPath(); c.arc(X, Y, 2.5, 0, TAU); c.fill(); if (n > 1) this.text('×' + n, X + r * 1.1, Y - r * .8, 14, '#fff', 'left', F, 700); }
      // 加護の鳥居の名札
      if (G.gates && !G.gateDone) for (const g of G.gates) { G.ndc(g.pos, q); const b = BLESS[g.k], z = -g.pos.z; if (q.z > 1 || z < 4) continue; const on = G.gateNear === g, X = sx(q.x), Y = sy(q.y) + (4.6 * (G.port ? .8 : 1.1)) / (G.th * (G.camD + z)) * H / 2 + 14, up = G.bless.k === g.k, lv = up ? G.bless.lv + 1 : Math.max(1, G.bless.lv); const nm = b.n + (lv > 3 ? ' 極' : ' ' + 'ⅠⅡⅢ'[lv - 1]); c.globalAlpha = a * smooth(G.port ? 62 : 90, G.port ? 45 : 65, z) * (on ? 1 : .8); this.text(nm, X, Y, small ? 15 : 18, on ? '#fff' : b.css, 'center', J, 700);
        if (on) { c.globalAlpha = a * smooth(230, 190, z); this.text(nm + '　' + (lv > 3 ? '機体を修復' : b.d), W / 2, H * (H > W ? .7 : .8), small ? 19 : 24, '#fff', 'center', J, 700); } } c.globalAlpha = a;
      // 照準: 手前と奥の二重
      const X = sx(G.ret.x), Y = sy(G.ret.y), hot = !!G.aimEnemy, n = G.locks.length, rr = (small ? 25 : 32) * (G.holding ? 1 : 1.1); c.strokeStyle = hot ? RED : INK; c.lineWidth = 2; c.globalAlpha = a * .95; c.shadowColor = 'rgba(10,6,24,.7)'; c.shadowBlur = 4; c.beginPath(); for (let i = 0; i < 4; i++) { const g = i * Math.PI / 2 + Math.PI / 4; c.moveTo(X + Math.cos(g - .42) * rr, Y + Math.sin(g - .42) * rr); c.arc(X, Y, rr, g - .42, g + .42); } c.stroke(); c.beginPath(); c.moveTo(X - 5, Y); c.lineTo(X + 5, Y); c.moveTo(X, Y - 5); c.lineTo(X, Y + 5); c.stroke(); c.shadowBlur = 0;
      for (let i = 0; i < 8; i++) { const g = -Math.PI / 2 + i / 8 * TAU, on = i < n; c.fillStyle = on ? RED : 'rgba(255,246,234,.34)'; c.beginPath(); c.arc(X + Math.cos(g) * (rr + 9), Y + Math.sin(g) * (rr + 9), on ? 3.6 : 1.8, 0, TAU); c.fill(); } if (n === 8) this.text('FULL', X, Y + rr + 30, 15, RED, 'center', F, 800);
      // 着弾の予告: 外の輪が内の輪に重なった瞬間に当たる。赤 = いま回避すれば間に合う
      for (const h of G.threats) { G.ndc(q.set(h.x, h.y, 0), q); const A = sx(q.x), Bb = sy(q.y), r0 = (1.25 / (G.th * G.camD)) * H / 2, k = h.t / 1.15, now = h.t < .45; c.globalAlpha = a * smooth(1, .8, k); c.lineWidth = now ? 4 : 2.5; c.strokeStyle = now ? RED : '#ffd34d'; c.shadowColor = 'rgba(10,6,24,.8)'; c.shadowBlur = 5; c.beginPath(); c.arc(A, Bb, r0 * (1 + k * 3.2), 0, TAU); c.stroke(); c.lineWidth = 1.5; c.beginPath(); c.arc(A, Bb, r0, 0, TAU); c.stroke(); if (now) { c.globalAlpha *= .28; c.fillStyle = RED; c.fill(); } c.shadowBlur = 0; } c.globalAlpha = a;
      // 近づくミサイルの警告
      for (const e of G.targets) if (e.type === 'missile' && e.alive) { G.ndc(e.pos, q); if (q.z > 1) continue; const A = sx(q.x), Bb = sy(q.y), r = 11 + Math.sin(t * 20) * 2; c.strokeStyle = '#ffb13d'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(A, Bb - r); c.lineTo(A + r, Bb + r * .7); c.lineTo(A - r, Bb + r * .7); c.closePath(); c.stroke(); }
    }
    c.globalAlpha = a; for (const o of G.popups) { G.ndc(o.p, q); if (q.z > 1) continue; c.globalAlpha = a * (1 - smooth(.5, .9, o.t)); const big = o.m >= 4; this.text((o.m > 1 ? '×' + o.m + ' ' : '') + o.s.toLocaleString(), sx(q.x), sy(q.y) - 18 - o.t * 34, big ? 22 : 14, o.m > 1 ? '#ffd78a' : INK, 'center', F, big ? 800 : 600); } c.globalAlpha = a;
    // 得点
    this.text(Math.round(this.sc).toLocaleString(), L, T + (small ? 20 : 26), small ? 27 : 36, INK, 'left', F, 600);
    // 機体の耐久（左下）
    const bw = small ? Math.min(132, W * .33) : 230, hx = L, hy = small && H > W ? T + 50 : B - 6, low = p.hp < 30; this.text('機体', hx, hy - 9, 13, INK, 'left', J, 500); this.text(Math.ceil(Math.max(0, p.hp)) + '', hx + bw, hy - 9, small ? 17 : 20, low ? RED : INK, 'right', F, 700); c.fillStyle = 'rgba(12,8,28,.5)'; c.fillRect(hx, hy, bw, 6); c.fillStyle = 'rgba(255,90,60,.85)'; c.fillRect(hx, hy, bw * clamp(this.hp / 100), 6); c.fillStyle = low ? RED : INK; c.fillRect(hx, hy, bw * clamp(p.hp / 100), 6);
    if (G.bless?.k >= 0) { const b = BLESS[G.bless.k]; this.text(b.n + ' ' + 'ⅠⅡⅢ'[G.bless.lv - 1], hx + bw + 14, hy + 5, small ? 14 : 17, b.css, 'left', J, 700); }
    // 暁砲ゲージ
    if (!small) { const gx = R - bw, full = p.burst >= 100; this.text('暁砲', gx, hy - 9, 13, INK, 'left', J, 500); this.text(full ? (G.touch ? '発射可能' : 'E キーで発射') : Math.floor(p.burst) + '%', R, hy - 9, full ? 14 : 18, full ? '#ffcf6a' : INK, 'right', full ? J : F, 700); c.fillStyle = 'rgba(12,8,28,.5)'; c.fillRect(gx, hy, bw, 6); c.fillStyle = full ? (Math.sin(t * 9) > 0 ? '#ffe2a0' : '#ffb13d') : '#ffb13d'; c.fillRect(gx, hy, bw * p.burst / 100, 6); }
    // ボス
    const bs = G.boss; if (bs?.active && !hide) { this.bf += (bs.frac - this.bf) * Math.min(1, dt * 4); const w = Math.min(W - m * 2 - (small ? 0 : 480), 520), x0 = W / 2 - w / 2, y0 = small && H > W ? T + 84 : small ? T + 36 : T + 22; this.text(bs.name, W / 2, y0 - 9, small ? 14 : 17, INK, 'center', '"Shippori Mincho",serif', 700); c.fillStyle = 'rgba(12,8,28,.55)'; c.fillRect(x0, y0, w, 7); c.fillStyle = '#fff'; c.fillRect(x0, y0, w * this.bf, 7); c.fillStyle = RED; c.fillRect(x0, y0, w * bs.frac, 7); } else this.bf = 1;
    c.globalAlpha = 1;
  }
}
