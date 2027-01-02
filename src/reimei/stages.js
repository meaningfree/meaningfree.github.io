// 各ステージの進行台本。yield 数値=秒待つ / 関数=条件を待つ
import { V, clamp, smooth, lerp } from './core.js';
import { Garan, Wadatsumi, FalseSun } from './bosses.js';
import { audio } from './audio.js';

// 敵の動き [秒, 画面x, 画面y, 奥行き]
const swoop = (s, v = .3, d = 60) => [[0, s * 1.6, v + .3, d + 70], [1.3, s * .6, v, d + 15], [2.7, -s * .3, v - .35, d], [4.3, -s * 1.7, v + .1, d + 10]];
const hold = (u, v, d = 65, h = 4) => [[0, u * 2 + .2, v + 1.5, d + 90], [1.5, u, v, d], [1.5 + h * .5, u * .8, v - .06, d - 5], [1.5 + h, u, v, d], [3.1 + h, u * 2.4, v + 1.7, d + 30]];
const over = (u, v, d = 70, h = 2) => [[0, u * 1.9, v * 1.5 + .2, -6], [.8, u * 1.1, v, 30], [1.7, u, v, d], [1.7 + h, u * .6, v * .8, d + 6], [3.4 + h, -u * 1.9, v + .9, d + 50]];
const loop = (s, r = .5, d = 62, n = 1.6) => { const a = [[0, s * 1.7, .2, d + 60]]; for (let i = 0; i <= n * 8; i++) { const q = i / 8 * 6.283; a.push([1.2 + i * .32, s * Math.cos(q) * r, .1 + Math.sin(q) * r * .8, d + Math.sin(q * .5) * 10]); } const l = a[a.length - 1][0]; a.push([l + 1.3, -s * 1.8, .8, d + 30]); return a; };
const head = (u, v) => [[0, u * .5, v * .5, 200], [2.5, u * .8, v, 62], [3.6, u * 1.6, v * 1.6 + .2, 16], [4.1, u * 2.6, v * 2.4 + .6, -14]];
const fan = (at = 2, x = {}) => A(at, 1.7, 46, { n: 5, spread: .11, ...x });
const wave = (G, type, n, keys, o = {}) => { for (let i = 0; i < n; i++) G.spawn(type, { delay: i * (o.gap ?? .22), keys: keys(i, n), fire: o.fire, item: o.item && i === n - 1, hpK: o.hpK }); };
const A = (at = 1.2, every = 1.9, spd = 46, x = {}) => ({ type: 'aim', at, every, spd, ...x });

// 開幕: 機首側から回り込んで背後へ
const fly = G => G.play({ dur: 4.6, out: .3, hold: 1, fn: k => { const a = lerp(2.5, .15, smooth(.15, .9, k)), d = lerp(9, 13, k), sh = (G.port ? 0 : 4.8) * (1 - smooth(.5, .85, k)); return { pos: G.p.pos.clone().add(V(Math.sin(a) * d, lerp(.1, 2.4, k), Math.cos(a) * d)), look: G.p.pos.clone().add(V(-Math.cos(a) * sh, .2 - (G.port ? 1.6 * (1 - k) : 0), Math.sin(a) * sh - k * 12)), fov: lerp(G.port ? 62 : 40, G.fov, k), roll: .18 * (1 - k) }; } });
const gates = G => G.openGates();
function* bossIn(G, music, view) {
  yield G.cleared(6); if (!G.cp) yield gates(G); G.checkpoint(1); audio.play(null); G.ev.warn?.(); audio.alarm(); yield 2.3; audio.play(music, 1); G.cancel(); const B = G.boss; B.enter(); G.play({ dur: 5.2, out: .22, hold: 1, fn: view(G, B) }); yield 1.3; if (B.kind !== undefined || music === 'boss') audio.roar(); G.ev.bossName?.(B.name, B.sub); yield 3.9; B.fight(); audio.intensity(2); yield () => B.done; G.boss.active = false; for (const b of B.beams) b.mesh.visible = false;
}
function* finish(G) { audio.play('clear', 1); yield .6; G.ev.clear?.(); }

export const STAGES = [
  {
    look: 'dawn', no: '第一章', name: '雲海の関', en: 'Gate above the clouds', boss: G => new Garan(G),
    *run(G, cp) {
      audio.play('dawn', 1);
      if (!cp) {
        fly(G); yield .6; G.ev.card?.(this); yield 4.2;
        G.ev.hint?.(G.touch ? '画面をなぞって照準。触れている間、撃ちながらロックオン' : 'マウスか矢印キーで照準。左クリック（スペース）長押しで、撃ちながらロックオン');
        wave(G, 'dart', 5, i => swoop(1, .35), { gap: .35 }); yield G.cleared(7);
        G.ev.hint?.(G.touch ? '指をはなすと、ロックした数だけ誘導レーザー。まとめるほど高得点' : 'ボタンをはなすと、ロックした数だけ誘導レーザー。まとめるほど高得点');
        wave(G, 'dart', 8, i => hold(((i % 4) - 1.5) * .34, i < 4 ? .42 : .12, 66, 5), { gap: .1 }); yield G.cleared(9);
        G.say('カガミ', 'いい腕だ。関を抜けるまで、あと少し。'); wave(G, 'dart', 6, i => swoop(-1, .2), { gap: .3, fire: A(1.6, 3) }); yield 2; wave(G, 'dart', 6, i => swoop(1, .5), { gap: .3, fire: A(1.6, 3) }); yield G.cleared(6);
        G.ev.hint?.(G.touch ? '弾が当たる所に輪が出る。赤くなったら「回避」で、はね返せる' : '弾が当たる所に輪が出る。赤くなったら右クリック（シフト）で回避、はね返せる');
        wave(G, 'sentry', 2, i => hold(i ? .5 : -.5, .25, 70, 7), { fire: { type: 'ring', at: 2, every: 2.4, n: 7, spd: 32, rad: .14 }, item: 1 }); yield 2.5; wave(G, 'dart', 6, i => over((i % 2 ? 1 : -1) * (.3 + i * .08), .3), { gap: .25, fire: A(2, 2.5) }); yield G.cleared(9);
        yield G.cleared(5); G.ev.hint?.('鳥居をひとつ選んでくぐると、主砲に加護が宿る'); yield gates(G);
        audio.intensity(2); G.say('ミナト', '大型機、正面。翼の下に何か積んでいます。'); wave(G, 'manta', 2, i => hold(i ? .42 : -.42, .28, 82, 9), { gap: 1.2, fire: { type: 'missile', at: 2.4, every: 4, n: 2 } }); yield 3; wave(G, 'dart', 8, i => loop(i % 2 ? 1 : -1, .55), { gap: .28, fire: A(2, 3) }); yield G.cleared(11);
        G.say('カガミ', '護衛艦だ。砲撃の合間を狙え。'); wave(G, 'frigate', 1, () => hold(-.35, .12, 92, 13), { fire: fan(2.2), item: 1 }); yield 3.5; wave(G, 'dart', 6, i => over((i % 2 ? 1 : -1) * (.25 + i * .07), .45), { gap: .2, fire: A(2, 2.6) }); yield 4.5; wave(G, 'sentry', 2, i => hold(i ? .75 : .3, .45 - i * .3, 72, 6), { gap: .5, fire: A(1.6, 2.2, 48, { n: 2 }) }); yield G.cleared(12);
        for (const s of [1, -1]) { wave(G, 'dart', 7, i => loop(s, .5, 58, 1.2), { gap: .2, fire: A(1.8, 2.8) }); yield 2.6; } yield G.cleared(8);
        G.ev.hint?.('ゲージが満ちたら「暁砲」。弾を消し去り、正面をなぎ払う'); G.p.burst = Math.max(G.p.burst, 100);
        wave(G, 'dart', 12, i => hold(((i % 6) - 2.5) * .24, .5 - (i / 6 | 0) * .34, 74, 5), { gap: .07, fire: A(2.4, 3.2) }); wave(G, 'sentry', 2, i => hold(i ? .7 : -.7, -.1, 78, 7), { fire: A(2.5, 2.2, 48, { n: 3 }) }); yield G.cleared(11);
        G.ev.hint?.('同じ加護を重ねると、さらに強くなる'); yield gates(G);
        wave(G, 'manta', 3, i => hold((i - 1) * .5, .1 + (i === 1 ? .35 : 0), 84, 8), { gap: .5, fire: A(2.2, 2.3, 46, { n: 3, spread: .14 }), item: 1 }); yield 2; wave(G, 'dart', 8, i => head((i % 2 ? 1 : -1) * .45, .25 - (i % 3) * .2), { gap: .35 }); yield G.cleared(11);
        wave(G, 'frigate', 2, i => hold(i ? .5 : -.5, i ? .3 : -.02, 96, 13), { gap: 2.5, fire: fan(2) , item: 1 }); yield 5; wave(G, 'dart', 10, i => swoop(i % 2 ? 1 : -1, .5 - (i % 5) * .1), { gap: .25, fire: A(1.5, 2.2) }); yield G.cleared(14);
        G.say('ミナト', '雲の下に反応……これは、戦艦です！');
      } else { yield 1; }
      yield* bossIn(G, 'boss', (G, B) => k => ({ pos: V(lerp(16, 9, k), lerp(-6, 3, k), lerp(4, 12, k)), look: B.group.position.clone().add(V(0, 8, 0)), fov: lerp(46, 40, k), roll: .1 * (1 - k) }));
      yield* finish(G);
    },
  },
  {
    look: 'storm', no: '第二章', name: '水没都市', en: 'The drowned capital', boss: G => new Wadatsumi(G),
    *run(G, cp) {
      audio.play('storm', 1);
      if (!cp) {
        fly(G); yield .6; G.ev.card?.(this); yield 4.2; G.say('ミナト', '旧都上空。視界不良、ビルの陰に注意してください。');
        wave(G, 'dart', 6, i => over((i % 2 ? 1 : -1) * .35, .1 + i * .07), { gap: .22, fire: A(2.2, 2.4) }); yield 3; wave(G, 'dart', 6, i => swoop(-1, .3), { gap: .22, fire: A(1.5, 2.5) }); yield G.cleared(6);
        yield gates(G);
        wave(G, 'sentry', 4, i => hold(((i % 4) - 1.5) * .42, i % 2 ? .4 : .05, 72, 7), { gap: .25, fire: A(1.8, 2.5, 50, { n: 2 }) }); yield 4; wave(G, 'dart', 8, i => loop(1, .6), { gap: .24, fire: A(2, 3.5) }); yield G.cleared(9);
        G.say('カガミ', '後ろから来るぞ！'); wave(G, 'manta', 2, i => over(i ? .45 : -.45, .25, 78, 8), { gap: .6, fire: { type: 'missile', at: 2.5, every: 3.4, n: 3 }, item: 1 }); yield 3; wave(G, 'dart', 8, i => head((i % 2 ? .5 : -.5), .3 - (i % 4) * .16), { gap: .3, fire: A(1.2, 9) }); yield G.cleared(10);
        audio.intensity(2); for (const s of [1, -1, 1]) { wave(G, 'dart', 6, i => swoop(s, .5 - i * .06), { gap: .16, fire: A(1.4, 2) }); yield 2; } yield G.cleared(5);
        yield gates(G);
        wave(G, 'sentry', 5, i => { const a = i / 5 * 6.283; return hold(Math.cos(a) * .55, .18 + Math.sin(a) * .42, 74, 8); }, { gap: .15, fire: { type: 'ring', at: 2, every: 3, n: 6, spd: 36, rad: .16 } }); yield 4; wave(G, 'manta', 1, () => hold(0, .2, 86, 8), { fire: A(1.5, 1.7, 50, { n: 5, spread: .12 }), hpK: 1.6, item: 1 }); yield G.cleared(12);
        wave(G, 'dart', 16, i => hold(((i % 8) - 3.5) * .19, i < 8 ? .5 : .2, 76, 5), { gap: .05, fire: A(2, 4) }); yield G.cleared(9); wave(G, 'manta', 3, i => hold((i - 1) * .52, i === 1 ? .45 : .1, 86, 8), { gap: .4, fire: { type: 'missile', at: 2, every: 3.6, n: 2 } }); wave(G, 'dart', 8, i => loop(-1, .7, 58), { gap: .3, fire: A(2.5, 3) }); yield G.cleared(12);
        wave(G, 'frigate', 1, () => hold(.2, .25, 94, 12), { fire: fan(1.8), item: 1 }); wave(G, 'dart', 8, i => over((i % 2 ? 1 : -1) * .45, .05 + i * .06), { gap: .35, fire: A(2, 2.2, 50) }); yield 5; wave(G, 'sentry', 3, i => hold((i - 1) * .7, .5, 70, 7), { gap: .2, fire: { type: 'missile', at: 1.6, every: 3.6, n: 2 } }); yield G.cleared(13);
        for (const s of [-1, 1, -1]) { wave(G, 'dart', 7, i => loop(s, .6, 60, 1), { gap: .15, fire: A(1.5, 2, 50) }); yield 2.3; } yield G.cleared(7);
        G.say('ミナト', '海面下に……何か、とても長いものが。');
      } else { yield 1; }
      yield* bossIn(G, 'boss', (G, B) => k => ({ pos: V(lerp(-10, -3, k), lerp(-9, 4, k), lerp(-34, -6, smooth(.5, 1, k))), look: B.pos.clone().add(V(0, -4, 0)), fov: lerp(58, 52, k), roll: -.12 * (1 - k) }));
      yield* finish(G);
    },
  },
  {
    look: 'orbit', no: '終章', name: '軌道環', en: 'Ring of the stolen sun', boss: G => new FalseSun(G),
    *run(G, cp) {
      audio.play('orbit', 1);
      if (!cp) {
        fly(G); yield .6; G.ev.card?.(this); yield 4.2; G.say('カガミ', 'これが軌道環……この先に、偽りの太陽がある。');
        wave(G, 'dart', 8, i => over((i % 2 ? 1 : -1) * (.25 + i * .05), .3, 72, 1.5), { gap: .16, fire: A(2, 2) }); yield 2.5; wave(G, 'sentry', 3, i => hold((i - 1) * .55, .1 + (i === 1 ? .3 : 0), 70, 7), { gap: .2, fire: A(1.5, 2, 56, { n: 3 }) }); yield G.cleared(9);
        yield gates(G);
        for (const s of [1, -1]) { wave(G, 'dart', 8, i => loop(s, .62, 60), { gap: .17, fire: A(1.6, 2.6, 52) }); yield 3.2; } yield G.cleared(7);
        audio.intensity(2); wave(G, 'manta', 3, i => over((i - 1) * .5, .3, 82, 8), { gap: .3, fire: A(2.2, 1.9, 54, { n: 4, spread: .1 }), item: 1 }); yield 3; wave(G, 'dart', 10, i => head((i % 2 ? .5 : -.5), .35 - (i % 5) * .14), { gap: .2, fire: A(1, 9, 54) }); yield G.cleared(10);
        wave(G, 'sentry', 6, i => hold(((i % 3) - 1) * .6, i < 3 ? .5 : 0, 76, 9), { gap: .1, fire: { type: 'ring', at: 1.6, every: 2.8, n: 8, spd: 40, rad: .18 } }); yield 4; wave(G, 'manta', 2, i => hold(i ? .7 : -.7, .2, 90, 8), { fire: { type: 'missile', at: 1, every: 3, n: 3 }, item: 1 }); yield G.cleared(13);
        yield gates(G);
        for (let j = 0; j < 4; j++) { wave(G, 'dart', 6, i => swoop(j % 2 ? 1 : -1, .55 - j * .12), { gap: .12, fire: A(1.3, 2, 54) }); yield 1.5; } yield G.cleared(6);
        wave(G, 'dart', 16, i => { const a = i / 16 * 6.283; return hold(Math.cos(a) * .6, .15 + Math.sin(a) * .5, 78, 5); }, { gap: .04, fire: A(2, 3, 52) }); wave(G, 'manta', 1, () => hold(0, .15, 84, 7), { fire: A(2, 1.5, 54, { n: 5 }), hpK: 1.8, item: 1 }); yield G.cleared(11);
        G.say('カガミ', '艦隊が立ちふさがる。押し通れ！'); wave(G, 'frigate', 3, i => hold((i - 1) * .62, i === 1 ? .45 : .08, 98, 14), { gap: 1.6, fire: fan(2, { spd: 50 }), item: 1 }); yield 6; wave(G, 'dart', 12, i => head((i % 3 - 1) * .5, .35 - (i % 4) * .18), { gap: .22, fire: A(1, 9, 54) }); yield G.cleared(15);
        wave(G, 'sentry', 8, i => { const a = i / 8 * 6.283; return hold(Math.cos(a) * .7, .15 + Math.sin(a) * .5, 74, 9); }, { gap: .08, fire: A(1.6, 2.6, 54) }); yield G.cleared(11); for (let j = 0; j < 3; j++) { wave(G, 'dart', 8, i => loop(j % 2 ? 1 : -1, .65, 58, 1), { gap: .12, fire: A(1.4, 1.8, 54) }); yield 2.2; } yield G.cleared(7);
        G.say('ミナト', '光源を確認。……まぶしい。あれが、偽陽。');
      } else { yield 1; }
      G.world.hide('hoop'); yield* bossIn(G, 'final', (G, B) => k => ({ pos: V(lerp(5, 0, k), lerp(-5, 2, k), 15), look: B.group.position.clone().lerp(V(0, 0, -60), .1), fov: lerp(70, 44, smooth(0, .8, k)), roll: .2 * (1 - k) }));
      yield* finish(G);
    },
  },
];
