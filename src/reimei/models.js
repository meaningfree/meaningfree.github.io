// 機体・敵・構造物の形。進行方向は -z
import * as THREE from 'three';
import { Kit } from './hull.js';
import { seeded, TAU } from './core.js';

const WHITE = { c: 0xe9e6df, m: .25, r: .34 }, VERM = { c: 0xd8341c, m: .3, r: .36 }, STEEL = { c: 0x6f7886, m: .9, r: .38 }, DARK = { c: 0x23262e, m: .85, r: .45 }, GLASS = { c: 0x0d2a44, m: .9, r: .08 };
const LACQ = { c: 0x17131c, m: .65, r: .24 }, LACQ2 = { c: 0x2b222f, m: .7, r: .38 }, GOLD = { c: 0xd09a3c, m: 1, r: .28 }, EYE = { c: 0xff2a48, m: 0, r: .5, g: 7 }, AMBER = { c: 0xff8a2a, m: 0, r: .5, g: 6 }, BLUE = { c: 0x66d0ff, m: 0, r: .5, g: 7 };

export function player() { // 鶴 — 前進翼の白い機体
  const k = new Kit();
  k.loft([{ z: -3.5, w: .06, h: .05, y: -.05 }, { z: -2.9, w: .24, h: .18, y: -.03 }, { z: -1.9, w: .46, h: .38 }, { z: -.8, w: .66, h: .56, y: .03 }, { z: .5, w: .84, h: .6 }, { z: 1.5, w: .8, h: .5 }, { z: 2, w: .6, h: .36 }], WHITE, { n: 24 });
  k.at(0, .24, -1.05).loft([{ z: -.95, w: .06, h: .05, y: -.04 }, { z: -.5, w: .34, h: .3 }, { z: .1, w: .42, h: .4, y: .02 }, { z: .9, w: .26, h: .22 }, { z: 1.5, w: .05, h: .05 }], GLASS, { n: 18 });
  k.at(0, .33, 1).wedge([.16, .14], [.24, .3], 1.7, VERM);
  k.at(0, -.06, -2.95).loft([{ z: -.57, w: .07, h: .06 }, { z: .0, w: .27, h: .21, y: .03 }, { z: .12, w: .31, h: .25, y: .03 }], VERM, { n: 24 });
  const s = k.n;
  k.wing({ x: .3, y: 0, z: -.1, c: 2.0, t: .24 }, { x: 1.55, y: .1, z: -.2, c: 1.15, t: .12 }, WHITE);
  k.wing({ x: 1.55, y: .1, z: -.2, c: 1.15, t: .12 }, { x: 2.75, y: .34, z: -1.05, c: .5, t: .05 }, VERM);
  k.wing({ x: 1.1, y: .085, z: .78, c: .25, t: .1 }, { x: 2.2, y: .23, z: .06, c: .2, t: .06 }, DARK);
  k.wing({ x: .24, y: .02, z: -2.1, c: .55, t: .08 }, { x: 1, y: -.06, z: -1.75, c: .26, t: .03 }, VERM); // カナード
  k.at(.62, -.02, .85).loft([{ z: -1.25, w: .3, h: .34 }, { z: -.7, w: .5, h: .48 }, { z: .5, w: .54, h: .5 }, { z: 1.1, w: .4, h: .4 }], WHITE, { n: 18 });
  k.at(.62, -.02, -.42).loft([{ z: -.02, w: .24, h: .27 }, { z: .05, w: .25, h: .28 }], DARK, { n: 18 });
  k.at(.62, -.02, 2.0, Math.PI / 2).cyl(.2, .25, .36, 20, STEEL);
  k.at(.62, -.02, 2.19, Math.PI / 2).cyl(.165, .165, .02, 20, { ...BLUE, g: 11 });
  k.at(.62, .25, .6).wedge([.1, .06], [.16, .1], 1.2, VERM);
  { // 斜めの尾翼
    const t = new THREE.Shape([[0, 0], [.95, 0], [1.25, .95], [.82, .95]].map(p => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(t, { depth: .05, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 1 });
    k.at(.72, .18, 1.0, 0, -Math.PI / 2, -.38).add(g, WHITE);
    const t2 = new THREE.Shape([[.62, .68], [1.17, .68], [1.27, 1], [.84, 1]].map(p => new THREE.Vector2(...p)));
    k.at(.728, .18, 1.0, 0, -Math.PI / 2, -.38).add(new THREE.ExtrudeGeometry(t2, { depth: .075, bevelEnabled: false }), VERM);
  }
  k.at(.34, -.24, -1.2, Math.PI / 2).cyl(.05, .06, 1.5, 10, STEEL); k.at(.34, -.24, -2, Math.PI / 2).cyl(.065, .065, .16, 10, DARK);
  k.at(2.74, .34, -.85).wedge([.03, .03], [.07, .07], .7, GOLD);
  k.at(1.55, .1, .1).wedge([.07, .1], [.1, .16], 1.6, STEEL);
  k.mirror(s); return k.build();
}

export function dart() { // 矢
  const k = new Kit();
  k.loft([{ z: -3.4, w: .15, h: .12 }, { z: -1.2, w: 1.0, h: .7 }, { z: 1.2, w: 1.3, h: .9 }, { z: 2.4, w: .7, h: .5 }], LACQ, { ch: .6, flat: true });
  k.at(0, .1, -1.9).sph(.34, EYE, 12, 8); k.at(0, 0, 2.45, Math.PI / 2).cyl(.28, .34, .2, 8, AMBER);
  const s = k.n;
  k.wing({ x: .4, y: 0, z: -.6, c: 2.4, t: .4 }, { x: 3.4, y: .9, z: 1.9, c: .7, t: .08 }, LACQ2);
  k.wing({ x: .4, y: .06, z: -.72, c: .3, t: .42 }, { x: 3.45, y: .92, z: 1.78, c: .22, t: .12 }, GOLD);
  k.wing({ x: .3, y: -.1, z: .5, c: 1.4, t: .25 }, { x: 1.9, y: -1.3, z: 2.2, c: .5, t: .06 }, LACQ);
  k.mirror(s); return k.build();
}
export function manta() { // 大翼の爆撃機
  const k = new Kit();
  k.loft([{ z: -3.6, w: 1.2, h: .3 }, { z: -1, w: 3, h: 1.3 }, { z: 2, w: 2.6, h: 1.4 }, { z: 4, w: 1, h: .5 }], LACQ, { ch: .6, flat: true });
  k.at(0, .72, -.2).sph(.7, EYE, 16, 10); k.at(0, .55, -.2, Math.PI / 2).tor(.95, .12, GOLD, 6, 24);
  const s = k.n;
  k.wing({ x: 1, y: 0, z: -2, c: 5, t: 1 }, { x: 4.6, y: .8, z: -.6, c: 3.1, t: .45 }, LACQ2); k.wing({ x: 4.6, y: .8, z: -.6, c: 3.1, t: .45 }, { x: 7.4, y: -.6, z: 2.6, c: .8, t: .06 }, LACQ);
  k.wing({ x: 1, y: .05, z: -2.15, c: .35, t: 1.02 }, { x: 4.6, y: .84, z: -.75, c: .3, t: .5 }, GOLD);
  k.at(2.6, -.5, .4, Math.PI / 2).cyl(.42, .55, 2.6, 8, LACQ2); k.at(2.6, -.5, -1, Math.PI / 2).cyl(.25, .25, .2, 8, AMBER); k.at(1.2, 0, 3.9, Math.PI / 2).cyl(.4, .5, .4, 10, AMBER);
  k.mirror(s); return k.build();
}
export function sentry() { // 浮遊砲台（目玉）
  const k = new Kit(); k.add(new THREE.IcosahedronGeometry(1.7, 1), LACQ); k.at(0, 0, -1.25).sph(.85, EYE, 16, 12); k.at(0, 0, -1.3).tor(1, .16, GOLD, 6, 24);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .785; k.at(Math.cos(a) * 2.5, Math.sin(a) * 2.5, 0, 0, 0, a).wedge([.5, .5], [1.9, 1.1], 2.6, LACQ2); k.at(Math.cos(a) * 3.2, Math.sin(a) * 3.2, -.6, 0, 0, a).box(.16, .9, 2.2, GOLD); }
  return k.build();
}
export function missile() {
  const k = new Kit(); k.loft([{ z: -1.4, w: .1, h: .1 }, { z: -.8, w: .45, h: .45 }, { z: 1, w: .5, h: .5 }, { z: 1.3, w: .3, h: .3 }], LACQ2, { n: 10 }); k.at(0, 0, -.95, Math.PI / 2).cyl(.28, .28, .2, 10, EYE);
  for (let i = 0; i < 4; i++) { k.at(0, 0, 0, 0, 0, i * Math.PI / 2).wing({ x: .2, y: 0, z: .5, c: .7, t: .08 }, { x: .9, y: 0, z: 1, c: .4, t: .03 }, GOLD); } return k.build();
}
export function turretBase() { const k = new Kit(); k.cyl(2, 2.5, 1.2, 8, LACQ2); k.at(0, .7, 0).cyl(2.05, 2.05, .18, 24, GOLD); return k.build(); }
export function turret() { // 砲身は -z
  const k = new Kit(); k.at(0, 1.5, .1).wedge([2, 1], [2.8, 1.8], 3.2, LACQ, -.2, 0); k.at(0, 1.75, -1.5).sph(.42, EYE, 12, 8);
  const s = k.n; k.at(.6, 1.4, -3, Math.PI / 2).cyl(.2, .3, 3.6, 10, LACQ2); k.at(.6, 1.4, -4.8, Math.PI / 2).cyl(.32, .32, .6, 10, GOLD); k.mirror(s); return k.build();
}
export function wreck() { const k = new Kit(); k.cyl(1.6, 2.4, .8, 7, { c: 0x120d0c, m: .6, r: .9 }); k.at(.3, .5, 0, .4, .3, .7).box(1.6, .3, 1.8, { c: 0x1b1412, m: .6, r: .9 }); k.at(0, .45, 0).cyl(.7, .9, .1, 7, { ...AMBER, g: 1.6 }); return k.build(); }

// 大型艦の船体。n: 砲座の位置も返す
export function warship(L = 150) {
  const k = new Kit(), h = L / 2, W = L * .15, r = seeded(3);
  k.loft([{ z: -h, w: 1.5, h: W * .5, y: W * .1 }, { z: -h * .75, w: W * .55, h: W * .72, y: W * .02 }, { z: -h * .2, w: W, h: W * .8 }, { z: h * .6, w: W * 1.05, h: W * .85 }, { z: h, w: W * .7, h: W * .6, y: W * .08 }], LACQ, { ch: .5, flat: true });
  k.at(0, W * .36, L * .04).wedge([W * .5, 2], [W * .98, 2.6], L * .86, LACQ2);
  k.at(0, -W * .46, L * .05).wedge([1, W * .2], [W * .5, W * .42], L * .7, LACQ2); // 竜骨
  // 天守のような艦橋
  let y = W * .42; for (let i = 0; i < 5; i++) { const w = W * (.62 - i * .1), d = L * (.16 - i * .021); k.at(0, y + 1.5, L * .2).wedge([w, 3.4], [w, 3.4], d, LACQ); k.at(0, y + 3.5, L * .2).loft([{ z: -d / 2 - 2.2, w: w + 4, h: .25, y: .5 }, { z: -d / 2, w: w + 2.2, h: .7, y: -.1 }, { z: d / 2, w: w + 2.2, h: .7, y: -.1 }, { z: d / 2 + 2.2, w: w + 4, h: .25, y: .5 }], GOLD, { ch: .5, flat: true }); k.at(0, y + 1.7, L * .2 - d / 2 - .06).box(w * .8, .55, .1, AMBER); y += 4.6; }
  k.at(0, y + 4, L * .2).cyl(.1, .5, 11, 6, GOLD); k.at(0, y + 5, L * .2).box(7, .3, .3, GOLD); k.at(0, y + 7, L * .2).box(4.6, .25, .25, GOLD);
  const s = k.n;
  for (let i = 0; i < 9; i++) k.at(W * .5, W * .02, -h * .25 + i * L * .07).box(1.1, W * .5, L * .028, i % 2 ? LACQ2 : LACQ);
  k.at(W * .52, W * .18, L * .09).box(.6, .8, L * .72, GOLD); k.at(W * .5, -W * .18, L * .09).box(.5, .35, L * .7, { ...EYE, g: 3.5 });
  for (let i = 0; i < 3; i++) k.at(W * .38, W * .06 - i * W * .2, h - 1, Math.PI / 2).cyl(W * .1, W * .13, 7, 12, STEEL), k.at(W * .38, W * .06 - i * W * .2, h + 2.7, Math.PI / 2).cyl(W * .085, W * .085, .2, 12, { ...AMBER, g: 9 });
  k.at(W * .5, W * .1, L * .12).wing({ x: 0, y: 0, z: 0, c: L * .24, t: 3 }, { x: W * 1.3, y: W * .35, z: L * .15, c: L * .07, t: .5 }, LACQ2);
  k.at(W * .5, W * .12, L * .12 - .9).wing({ x: 0, y: 0, z: 0, c: 1.6, t: 3.2 }, { x: W * 1.3, y: W * .35, z: L * .15, c: 1, t: .9 }, GOLD);
  for (let i = 0; i < 46; i++) { const z = -h * .6 + r() * L * .78, w = 1 + r() * 2.4, hh = .5 + r() * 2.2; if (Math.abs(z - L * .2) < L * .1) continue; k.at(1.5 + r() * W * .3, W * .42 + hh / 2, z).box(w, hh, 1 + r() * 4, r() < .15 ? STEEL : r() < .5 ? LACQ : LACQ2); }
  k.mirror(s);
  // 艦首の主砲口
  k.at(0, W * .1, -h * .985, Math.PI / 2).tor(W * .16, .7, GOLD, 8, 24); k.at(0, W * .1, -h * .99, Math.PI / 2).cyl(W * .13, W * .13, 1.5, 16, { ...EYE, g: 1.2 });
  return k.build();
}
export function serpentHead() {
  const k = new Kit();
  k.at(0, 1.4, 0).loft([{ z: -11, w: 2.4, h: 1.2, y: -.6 }, { z: -6, w: 6, h: 3 }, { z: 0, w: 8.5, h: 5, y: .8 }, { z: 6, w: 7, h: 6, y: .2 }], LACQ, { ch: .6, flat: true });
  const s = k.n; k.at(3.2, 3.3, -2.6, 0, .3, -.5).loft([{ z: -2, w: .3, h: .3 }, { z: 0, w: 1.1, h: 1.1 }, { z: 1.6, w: .3, h: .3 }], EYE, { n: 10 });
  k.at(2.6, 5, 3, -.45, .25, 0).loft([{ z: -1, w: 1.6, h: 1.6 }, { z: 5, w: 1.1, h: 1.1, y: .6 }, { z: 13, w: .1, h: .1, y: 3.5 }], GOLD, { n: 8 });
  k.at(4, 1.5, 4, 0, 0, -.2).wing({ x: 0, y: 0, z: -3, c: 6, t: 1 }, { x: 7, y: 2, z: 5, c: 1.4, t: .1 }, LACQ2); k.at(3.6, .4, -5, 0, -.2, 0).wedge([.3, .5], [.5, .8], 7, GOLD);
  for (let i = 0; i < 5; i++) k.at(1.1 + i * .5, .2, -9.6 + i * 1.9, Math.PI).cyl(0, .35, 1.7, 6, { c: 0xe8dcc8, m: .2, r: .3 });
  k.mirror(s); return k.build();
}
export function serpentJaw() { const k = new Kit(); k.loft([{ z: -10, w: 1.8, h: .7 }, { z: -4, w: 5, h: 1.4 }, { z: 1, w: 6, h: 2 }], LACQ2, { ch: .6, flat: true }); const s = k.n; for (let i = 0; i < 4; i++) k.at(1 + i * .5, 1.1, -8.4 + i * 2).cyl(0, .32, 1.4, 6, { c: 0xe8dcc8, m: .2, r: .3 }); k.mirror(s); k.at(0, .9, -2).sph(1.2, { ...EYE, g: 5 }, 12, 8); return k.build(); }
export function serpentSeg() {
  const k = new Kit(); k.loft([{ z: -4.4, w: 5, h: 5 }, { z: -2.8, w: 7, h: 7 }, { z: 2.4, w: 6.4, h: 6.4 }, { z: 4.4, w: 4.6, h: 4.6 }], LACQ, { ch: .6, flat: true });
  k.at(0, 0, 4.6, Math.PI / 2).cyl(1.9, 1.9, 1.6, 12, AMBER); k.at(0, 0, -2.8).tor(4.0, .35, GOLD, 6, 8);
  k.at(0, 3.4, 0).loft([{ z: -3, w: .3, h: .4 }, { z: 1, w: .8, h: 3, y: 1.2 }, { z: 4.5, w: .15, h: .4, y: 3.6 }], GOLD, { ch: .5, flat: true });
  const s = k.n; k.at(3.4, -.5, 0, 0, 0, -.5).wing({ x: 0, y: 0, z: -2, c: 4, t: .8 }, { x: 3.4, y: 0, z: 2, c: 1, t: .1 }, LACQ2); k.at(2.9, 1.6, 0, 0, 0, .7).box(.4, 1, 3, { ...EYE, g: 4 }); k.mirror(s); return k.build();
}
export function petal() { // 偽陽の殻（球面の一片）
  const k = new Kit(); const g = new THREE.SphereGeometry(17, 10, 8, -.34, .68, .55, 1.0), g2 = new THREE.SphereGeometry(15.4, 10, 8, -.34, .68, .55, 1.0); const a = g2.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } g2.computeVertexNormals();
  k.add(g, LACQ); k.add(g2, { ...AMBER, g: 1.4 });
  for (const [t, y] of [[.55, .55], [1.55, 1.55]]) { const q = new THREE.TorusGeometry(16.6 * Math.sin(t), .7, 6, 10, .68); k.at(0, Math.cos(y) * 16.6, 0, Math.PI / 2, 0, Math.PI - .34).add(q, GOLD); }
  return k.build();
}
export function haloRing() { const k = new Kit(); k.tor(31, 1.5, LACQ, 6, 96); k.tor(31, .55, GOLD, 6, 96); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; k.at(Math.cos(a) * 31, Math.sin(a) * 31, 0, 0, 0, a).box(i % 8 ? 4.6 : 11, i % 8 ? 1.2 : 2.2, i % 8 ? 2.6 : 3.4, i % 8 ? (i % 2 ? LACQ2 : LACQ) : GOLD); if (i % 4 === 2) k.at(Math.cos(a) * 33.6, Math.sin(a) * 33.6, 0, 0, 0, a).box(.4, 1.6, 3, AMBER); } return k.build(); }

export function torii() { // 雲から突き出す大鳥居。くぐれる幅 ±52
  const k = new Kit(), V1 = { c: 0xb8301a, m: .1, r: .62 }, BK = { c: 0x1c1a20, m: .3, r: .6 }, ST = { c: 0x6c6a70, m: .1, r: .85 };
  const s = k.n; k.at(52, 0, 0, 0, 0, .045).cyl(5.2, 6.4, 190, 20, V1); k.at(56.2, -88, 0).cyl(8.5, 9.5, 20, 20, ST); k.at(50.2, 52, 0).box(13, 3, 13, BK); k.at(49.5, 64, 0).box(3, 5, 15, BK); k.mirror(s);
  k.at(0, 58, 0).box(132, 8, 6.5, V1); k.at(0, 75, 0).box(8, 26, 4, V1); k.at(0, 75, -2.3).box(6, 14, .6, GOLD);
  for (const sg of [1, -1]) { k.at(sg * 38, 92, 0, 0, sg * Math.PI / 2, 0).loft([{ z: -40, w: 9, h: 8 }, { z: 0, w: 9, h: 8, y: 1 }, { z: 26, w: 10, h: 8.5, y: 4.5 }, { z: 44, w: 11, h: 9, y: 10 }], V1, { ch: .2, flat: true }); k.at(sg * 38, 98.4, 0, 0, sg * Math.PI / 2, 0).loft([{ z: -40, w: 13, h: 4.4 }, { z: 0, w: 13, h: 4.4, y: 1 }, { z: 26, w: 14, h: 4.6, y: 4.5 }, { z: 47, w: 15, h: 5, y: 10.5 }], BK, { ch: .5, flat: true }); }
  return k.build();
}
export function gate(color) { // 加護の鳥居。くぐる幅 約5
  const k = new Kit(), V1 = { c: 0xd23a1e, m: .15, r: .45 }, BK = { c: 0x1c1a20, m: .3, r: .5 }, GL = { c: color, m: 0, r: .5, g: 5 }, s = k.n;
  k.at(2.9, -.3, 0, 0, 0, .05).cyl(.27, .33, 6.6, 14, V1); k.at(2.62, -.3, 0, 0, 0, .05).box(.07, 5.6, .12, GL); k.at(3.05, -3.5, 0).cyl(.48, .52, .5, 14, BK);
  k.at(2.1, 3.5, 0, 0, Math.PI / 2, 0).loft([{ z: -2.1, w: .6, h: .5 }, { z: 0, w: .6, h: .5, y: .06 }, { z: 1.4, w: .64, h: .52, y: .25 }, { z: 2.3, w: .7, h: .56, y: .58 }], V1, { ch: .2, flat: true }); k.at(2.1, 3.86, 0, 0, Math.PI / 2, 0).loft([{ z: -2.1, w: .84, h: .26 }, { z: 0, w: .84, h: .26, y: .06 }, { z: 1.4, w: .88, h: .27, y: .25 }, { z: 2.5, w: .96, h: .3, y: .62 }], BK, { ch: .5, flat: true });
  k.mirror(s); k.at(0, 2.3, 0).box(7, .42, .36, V1); k.at(0, 2.02, 0).box(5.2, .07, .14, GL); return k.build();
}
export function spire(seed) { // 岩峰: 縦に割れた岩柱に松がしがみつく
  const r = seeded(seed), SEG = 26, ROW = 34, g = new THREE.CylinderGeometry(1, 1, 170, SEG, ROW), p = g.attributes.position, ph = [...Array(8)].map(() => r() * TAU);
  const rad = (a, h) => { const base = 27 * Math.pow(1 - h, 1.5) + 7.5 - 4.5 * smoothstep(.9, 1, h), rib = Math.sin(a * 3 + ph[0]) * .16 + Math.sin(a * 7 + ph[1] + h * 2) * .1 + Math.sin(a * 13 + ph[2]) * .06, led = Math.sin(h * 19 + ph[3]) * .07 + Math.sin(h * 43 + a * 2 + ph[4]) * .045; return base * (1 + rib + led); };
  const smoothstep = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, bx = h => Math.sin(h * 2.6 + ph[5]) * 7 * h, bz = h => Math.cos(h * 2.1 + ph[6]) * 6 * h;
  for (let i = 0; i < p.count; i++) { const h = (p.getY(i) + 85) / 170, a = Math.round(Math.atan2(p.getZ(i), p.getX(i)) / TAU * SEG) / SEG * TAU, c = Math.hypot(p.getX(i), p.getZ(i)), q = rad(a, h) * (c < .5 ? 0 : 1); p.setXYZ(i, Math.cos(a) * q + bx(h), h * 170 - 85 + (c < .5 && h > .5 ? 3 : 0), Math.sin(a) * q + bz(h)); }
  const f = g.toNonIndexed(); f.computeVertexNormals(); const k = new Kit(), R = { c: 0x77698a, m: 0, r: .9 }, P = { c: 0x2f5a46, m: 0, r: .95 }, W = { c: 0x4a3436, m: 0, r: .9 }; k.add(f, R);
  for (let i = 0; i < 9; i++) { const h = i < 4 ? .985 : .55 + r() * .4, a = r() * TAU, q = i < 4 ? r() * 4 : rad(a, h) * .95, x = Math.cos(a) * q + bx(h), z = Math.sin(a) * q + bz(h), y = h * 170 - 85, s = .7 + r() * .7; k.at(x, y + 3 * s, z, 0, 0, (r() - .5) * .7).cyl(.35 * s, .7 * s, 7 * s, 6, W); for (let j = 0; j < 3; j++) k.at(x + (r() - .5) * 5 * s, y + (5 + j * 2.2) * s, z + (r() - .5) * 5 * s, 0, r() * 3, 0, [1, .36, 1]).add(new THREE.IcosahedronGeometry((4.6 - j) * s, 1), P); }
  return k.build();
}
export function tower(v) { // 水没都市のビル。高さ1・幅1を拡大して使う
  const k = new Kit(), A = { c: 0x59636a, m: .25, r: .55 }, B = { c: 0x394248, m: .4, r: .5 };
  if (v === 0) { k.at(0, .5, 0).box(1, 1, 1, A); k.at(0, 1.02, 0).box(.5, .05, .5, B); k.at(.2, 1.1, .1).box(.03, .18, .03, B); }
  if (v === 1) { k.at(0, .3, 0).box(1, .6, 1, A); k.at(-.06, .75, .03).box(.72, .34, .74, A); k.at(-.1, .97, .05).box(.44, .16, .44, B); for (let i = 0; i < 4; i++) k.at(.5, .3, -.36 + i * .24).box(.05, .62, .05, B); }
  if (v === 2) { k.at(0, .46, 0).cyl(.5, .5, .92, 8, A); k.at(0, .95, 0).cyl(.3, .48, .1, 8, B); k.at(0, 1.08, 0).cyl(.01, .05, .2, 6, B); }
  return k.build();
}
export function arch() { const k = new Kit(), A = { c: 0x4b555c, m: .5, r: .55 }, R = { c: 0xa23a26, m: .5, r: .6 }; // 高架橋
  k.at(0, 44, 0).box(260, 5, 12, A); k.at(0, 47.5, 5.6).box(260, 2, .6, R); k.at(0, 47.5, -5.6).box(260, 2, .6, R); const s = k.n; k.at(46, 10, 0).box(7, 90, 10, A); k.at(104, 10, 0).box(7, 90, 10, A);
  for (let i = 0; i < 9; i++) k.at(4 + i * 14, 48.5, 0).box(.5, 3, 11, R), k.at(10 + i * 14, 44 - 3.2, -6.1).box(1, .5, .3, { ...AMBER, g: 3 }); k.mirror(s); return k.build(); }
const DK = { c: 0x4a5160, m: .75, r: .42 }, DK2 = { c: 0x8c8f98, m: .5, r: .45 };
export function deck(seed) { // 軌道環の外壁 200x200。上面 y=0
  const r = seeded(seed), k = new Kit(); k.at(0, -4, 0).box(420, 8, 200, DK);
  for (let i = 0; i < 150; i++) { const x = (r() - .5) * 400, z = (r() - .5) * 190, c = Math.abs(x) < 34, h = c ? .6 + r() * 1.5 : 2 + r() ** 2 * 26, w = 4 + r() * 18, d = 4 + r() * 22; k.at(x, h / 2, z).box(w, h, d, r() < .2 ? DK2 : DK); if (r() < .3) k.at(x, h + .2, z).box(w * .7, .4, .7, r() < .5 ? AMBER : BLUE); }
  for (const x of [-38, 38]) { k.at(x, 3, 0).box(4, 6, 200, DK2); k.at(x - Math.sign(x) * 2.1, 4, 0).box(.2, .5, 200, { ...BLUE, g: 3 }); }
  for (let i = 0; i < 6; i++) { const x = (r() - .5) * 360; k.at(x, 3 + r() * 8, 0, Math.PI / 2).cyl(1.6, 1.6, 200, 8, DK2); }
  return k.build();
}
export function hoop() { const k = new Kit(); k.tor(60, 4, DK, 6, 64); k.tor(56.4, .5, { ...BLUE, g: 4 }, 6, 64); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; k.at(Math.cos(a) * 61, Math.sin(a) * 61, 0, 0, 0, a).box(i % 3 ? 7 : 16, 5, 13, i % 3 ? DK : DK2); } return k.build(); }
