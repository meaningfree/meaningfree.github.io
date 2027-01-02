// 起動・入力・画面遷移
import { Game, DIFF } from './game.js';
import { Hud } from './hud.js';
import { STAGES } from './stages.js';
import { audio } from './audio.js';
import { save, persist, clamp } from './core.js';
const $ = i => document.getElementById(i), body = document.body;
let G, hud, mode = 'load', hintT, sayT, cardT; const keys = new Set();
const show = id => { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; mode = id || 'play'; body.classList.toggle('playing', !id); body.classList.toggle('title', id === 'title'); if (id) $(id).querySelector('button:not([hidden])')?.focus({ preventScroll: true }); };
const flash = (el, cls, ms) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove(cls), ms); };

const ev = {
  resize: () => hud?.resize(),
  stage() { for (const k of ['say', 'hint', 'card', 'bname', 'warn']) $(k).classList.remove('on'); body.classList.remove('cine'); },
  card(s) { const e = $('card'); e.querySelector('span').textContent = s.no; e.querySelector('b').textContent = s.name; e.querySelector('i').textContent = s.en; flash(e, 'on', 3600); },
  hint(t) { $('hint').textContent = t; flash($('hint'), 'on', 6500); },
  bless(b, lv, extra) { ev.hint(`${b.n} ${'ⅠⅡⅢ'[lv - 1]}　${extra || b.d}`); },
  say(w, t, d = 4200) { const e = $('say'); e.querySelector('b').textContent = w; e.querySelector('span').textContent = t; flash(e, 'on', d); audio.radio(); },
  warn() { flash($('warn'), 'on', 2400); }, bossName(n, s) { const e = $('bname'); e.querySelector('b').textContent = n; e.querySelector('span').textContent = s; flash(e, 'on', 3600); },
  cine(b) { body.classList.toggle('cine', b); }, heal() { }, burst() { }, boss2() { audio.intensity(2); },
  dead() { setTimeout(() => { if (G.dead && mode === 'play') { $('dscore').textContent = G.stat.score.toLocaleString(); $('dcp').textContent = G.cp ? 'ボス戦から再出撃できます' : 'この章のはじめから再出撃できます'; show('dead'); } }, 2100); },
  clear() {
    const s = G.stat, k = s.spawn ? s.kills / s.spawn : 1; const pts = k * 60 + Math.max(0, 24 - s.hits * 4) + s.maxLock * 2; const rank = pts >= 92 ? 'S' : pts >= 78 ? 'A' : pts >= 60 ? 'B' : 'C';
    const key = G.stage + ':' + save.diff, old = save.best[key] || 0, nb = s.score > old; if (nb) save.best[key] = s.score; save.unlocked = Math.max(save.unlocked, Math.min(3, G.stage + 2)); persist();
    $('rname').textContent = G.S.no + '　' + G.S.name; $('rank').textContent = rank; $('rscore').textContent = s.score.toLocaleString(); $('rbest').textContent = nb ? '自己ベスト更新' : '自己ベスト ' + old.toLocaleString();
    $('rows').innerHTML = [['撃墜率', Math.min(100, Math.round(k * 100)) + '%'], ['最大ロック', s.maxLock], ['かすり', s.graze], ['被弾', s.hits]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    $('next').textContent = G.stage < 2 ? '次の章へ' : '夜明けへ'; show('result');
  },
};
function begin(i, cp = 0, score = 0, bless) { audio.start(); audio.muffle(false); clearInput(); show(null); G.start(i, cp, score, bless); }
function toTitle() { G.title(); audio.muffle(false); body.classList.remove('cine'); menu(); show('title'); }
function menu() { $('diff').innerHTML = DIFF.map((d, i) => `<button data-d="${i}" aria-pressed="${i === save.diff}">${d.n}</button>`).join(''); $('chap').innerHTML = STAGES.map((s, i) => { const b = save.best[i + ':' + save.diff]; return `<button data-s="${i}" ${i < save.unlocked ? '' : 'disabled'}><small>${s.no}</small>${i < save.unlocked ? s.name : '未到達'}<em>${b ? b.toLocaleString() : ''}</em></button>`; }).join(''); }
function pause(b) { if (b && mode === 'play' && !G.dead) { show('pause'); audio.suspend(true); } else if (!b && mode === 'pause') { audio.suspend(false); clearInput(); show(null); } }
function clearInput() { keys.clear(); G.in.fire = G.in.roll = G.in.burst = false; tp = null; }

// ---- 入力 ----
let tp = null, mouse = false;
function bind() {
  const c = $('hud'), I = G.in;
  c.addEventListener('pointerdown', e => { if (mode !== 'play') return; e.preventDefault(); if (e.pointerType === 'mouse') { if (e.button === 2) I.roll = true; else if (e.button === 1) I.burst = true; else { I.fire = mouse = true; aim(e); } return; } body.classList.add('touch'); if (tp) { I.roll = true; return; } tp = { id: e.pointerId, x: e.clientX, y: e.clientY }; I.fire = true; try { c.setPointerCapture(e.pointerId); } catch { } });
  // なぞった量だけ照準を動かす。端までの残り距離が足りなければ速め、指が画面の端に着く前に照準も端へ届かせる
  const drag = (v, d, lo, hi, size) => { if (!d) return v; const g = 1.75 * save.sens / Math.min(size * .5, 300), need = (d > 0 ? 1 - v : 1 + v) / Math.max(d > 0 ? hi : lo, 12); return clamp(v + d * clamp(need, g, g * 5), -1, 1); };
  const aim = e => { I.x = clamp((e.clientX / innerWidth * 2 - 1) * 1.04, -1, 1); I.y = clamp(-(e.clientY / innerHeight * 2 - 1) * 1.04, -1, 1); };
  addEventListener('pointermove', e => { if (mode !== 'play') return; if (e.pointerType === 'mouse') return aim(e); if (tp?.id !== e.pointerId) return; I.x = drag(I.x, e.clientX - tp.x, tp.x - 22, innerWidth - 22 - tp.x, innerWidth); I.y = -drag(-I.y, e.clientY - tp.y, Math.min(tp.y - 60, 260), innerHeight - 50 - tp.y, innerHeight); tp.x = e.clientX; tp.y = e.clientY; });
  const up = e => { if (e.pointerType === 'mouse') { if (e.button === 0) I.fire = false; } else if (tp?.id === e.pointerId) { tp = null; I.fire = false; } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('contextmenu', e => mode === 'play' && e.preventDefault()); c.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  for (const [id, k] of [['bRoll', 'roll'], ['bBurst', 'burst']]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); I[k] = true; });
  const snd = () => { const on = save.sound, b = $('bSound'); b.setAttribute('aria-pressed', on); b.querySelector('span').textContent = on ? '音オン' : '音オフ'; };
  const toggle = () => { const halted = G.state === 'play' && (mode === 'pause' || mode === 'settings'); audio.toggle(!save.sound, halted); persist(); snd(); if (save.sound) audio.ui(1); };
  $('bSound').onclick = e => { toggle(); e.currentTarget.blur(); }; snd(); // スペースキーで誤って切り替わらないようフォーカスを外す
  addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat) toggle(); });
  $('bPause').onclick = () => pause(true);
  addEventListener('keydown', e => { const k = e.code; if (mode === 'play') { if (/^(Arrow|Space)/.test(k)) e.preventDefault(); if (e.repeat) return; keys.add(k); if (/^Shift|KeyX/.test(k)) I.roll = true; if (k === 'KeyE' || k === 'KeyC') I.burst = true; if (k === 'Space' || k === 'KeyZ') I.fire = true; if (k === 'Escape' || k === 'KeyP') pause(true); } else if ((k === 'Escape' || k === 'KeyP') && mode === 'pause' && !e.repeat) pause(false); });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'Space' || e.code === 'KeyZ') I.fire = false; }); addEventListener('blur', () => { clearInput(); pause(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); audio.suspend(true); } else if (mode !== 'pause') audio.suspend(false); });
}
const pad = { };
function poll(dt) {
  const I = G.in, k = (...a) => a.some(x => keys.has(x)) ? 1 : 0, dx = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), dy = k('ArrowUp', 'KeyW') - k('ArrowDown', 'KeyS'); if (dx) I.x = clamp(I.x + dx * dt * 2.3, -1, 1); if (dy) I.y = clamp(I.y + dy * dt * 2.3, -1, 1);
  const g = navigator.getGamepads?.().find?.(g => g?.connected); if (g) { const z = v => Math.abs(v) < .16 ? 0 : v, x = z(g.axes[0]), y = z(g.axes[1]), b = i => !!g.buttons[i]?.pressed; I.x = clamp(I.x + x * dt * 2.6, -1, 1); I.y = clamp(I.y - y * dt * 2.6, -1, 1); const f = b(0) || b(7); if (f !== !!pad.f) I.fire = f; if (b(1) && !pad.r) I.roll = true; if (b(3) && !pad.b) I.burst = true; if (b(9) && !pad.s) pause(true); Object.assign(pad, { f, r: b(1), b: b(3), s: b(9) }); }
}
function ui() {
  const click = (id, f) => $(id).addEventListener('click', () => { audio.unlock(); audio.ui(1); f(); });
  click('go', () => begin(0)); click('bChap', () => { menu(); show('chapters'); }); click('bSet', () => openSet('title')); click('chBack', () => show('title')); click('resume', () => pause(false)); click('pSet', () => openSet('pause'));
  for (const id of ['pQuit', 'dQuit', 'rQuit', 'eQuit']) click(id, () => { audio.suspend(false); toTitle(); });
  click('pRetry', () => { audio.suspend(false); begin(G.stage, 0, 0, G.startBless); }); click('retry', () => begin(G.stage, G.cp, G.cpScore, G.cpBless)); click('again', () => begin(G.stage, 0, 0, G.startBless)); click('next', () => { if (G.stage < 2) begin(G.stage + 1, 0, 0, G.bless); else { G.title(); audio.play('clear', 1); show('ending'); } });
  $('diff').addEventListener('click', e => { const d = e.target.dataset.d; if (d) { save.diff = +d; persist(); audio.start(); audio.ui(); menu(); } }); $('chap').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) { audio.start(); audio.ui(1); begin(+b.dataset.s); } });
  let back = 'title'; const openSet = b => { back = b; $('vol').value = save.vol * 100; $('mus').value = save.music * 100; $('qual').value = save.quality; $('shk').checked = save.shake; $('sens').value = save.sens * 100; show('settings'); }; click('sBack', () => show(back));
  $('sens').oninput = e => { save.sens = e.target.value / 100; persist(); };
  $('vol').oninput = e => { save.vol = e.target.value / 100; audio.volumes(); persist(); }; $('mus').oninput = e => { save.music = e.target.value / 100; audio.volumes(); persist(); }; $('qual').onchange = e => { save.quality = e.target.value; persist(); G.pickQuality(); G.sun.castShadow = G.r.shadowMap.enabled && G.q.tier > 1; G.resize(); }; $('shk').onchange = e => { save.shake = e.target.checked; persist(); };
  for (const k of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(k, () => audio.unlock(), true); // タッチは離した瞬間に音が許可される
}
let last = 0; const dbg = location.hash === '#debug';
function frame(now) {
  requestAnimationFrame(frame); const ms = now - last; last = now; if (G.freeze) return; const dt = clamp(ms / 1000, .001, .05); if (mode === 'pause' || mode === 'settings' && G.state === 'play' || document.hidden) return;
  poll(dt); G.tick(dt); G.render(); hud.draw(dt); G.adapt(ms); const f = G.p.burst >= 100; if (f !== ui.f) { ui.f = f; $('bBurst').classList.toggle('full', f); } const n = !!G.threats[0] && G.threats[0].t < .45 && G.rollCd <= 0; if (n !== ui.n) { ui.n = n; $('bRoll').classList.toggle('now', n); } const g = Math.round(G.p.burst); if (g !== ui.g) { ui.g = g; $('bBurst').style.setProperty('--g', g + '%'); }
}
addEventListener('load', () => setTimeout(async () => {
  await Promise.race([document.fonts.load('800 100px "Shippori Mincho"', '散貫雷').catch(() => { }), new Promise(r => setTimeout(r, 1500))]); // 鳥居の文字に使う
  try { G = new Game($('gl'), ev); } catch (e) { console.error(e); $('load').textContent = 'この端末では表示できません。WebGL 2 に対応したブラウザで開いてください。'; return; }
  hud = new Hud($('hud'), G); body.classList.toggle('touch', G.touch); bind(); ui(); if (dbg) window.__g = { G, hud, audio, begin, save, get mode() { return mode; } }; toTitle(); $('load').remove(); requestAnimationFrame(t => { last = t; frame(t); });
}, 60));
