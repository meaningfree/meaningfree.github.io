// 起動時に CPU で作るタイル可能なノイズテクスチャ（画像ファイルなし）
import * as THREE from 'three';
import { seeded } from './core.js';

function grad(n, rnd) {
  const g = new Float32Array(n * n * n * 3);
  for (let i = 0; i < g.length; i += 3) {
    const z = rnd() * 2 - 1, a = rnd() * 6.2832, r = Math.sqrt(1 - z * z);
    g[i] = r * Math.cos(a); g[i + 1] = r * Math.sin(a); g[i + 2] = z;
  }
  return (x, y, z) => { // 0..n で周期
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
    let s = 0;
    for (let k = 0; k < 8; k++) {
      const i = k & 1, j = k >> 1 & 1, l = k >> 2;
      const o = (((X + i) % n) + ((Y + j) % n) * n + ((Z + l) % n) * n * n) * 3;
      s += (g[o] * (fx - i) + g[o + 1] * (fy - j) + g[o + 2] * (fz - l)) * (i ? u : 1 - u) * (j ? v : 1 - v) * (l ? w : 1 - w);
    }
    return s;
  };
}
function worley(n, rnd) {
  const p = new Float32Array(n * n * n * 3).map(() => rnd());
  return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let m = 9;
    for (let l = -1; l < 2; l++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const o = (((X + i + n) % n) + ((Y + j + n) % n) * n + ((Z + l + n) % n) * n * n) * 3;
      const a = X + i + p[o] - x, b = Y + j + p[o + 1] - y, c = Z + l + p[o + 2] - z, d = a * a + b * b + c * c;
      if (d < m) m = d;
    }
    return Math.sqrt(m);
  };
}

export function cloudNoise(N = 64) {
  const r = seeded(7), g4 = grad(4, r), g8 = grad(8, r), g16 = grad(16, r), w4 = worley(5, r), w8 = worley(10, r);
  const data = new Uint8Array(N * N * N); let o = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = x / N, b = y / N, c = z / N;
    const p = g4(a * 4, b * 4, c * 4) * .55 + g8(a * 8, b * 8, c * 8) * .3 + g16(a * 16, b * 16, c * 16) * .15;
    const w = (1 - w4(a * 5, b * 5, c * 5)) * .65 + (1 - w8(a * 10, b * 10, c * 10)) * .35;
    data[o++] = Math.max(0, Math.min(255, (w * .95 + p * .75 - .05) * 255));
  }
  const t = new THREE.Data3DTexture(data, N, N, N);
  t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

// R: fbm  G: 別シードの fbm  B: リッジ  A: 細かいノイズ
export function noise2D(N = 256) {
  const r = seeded(21), gs = [4, 8, 16, 32].map(n => grad(n, r));
  const data = new Uint8Array(N * N * 4); let o = 0;
  const f = (x, y, z) => gs[0](x * 4, y * 4, z) * .9 + gs[1](x * 8, y * 8, z) * .5 + gs[2](x * 16, y * 16, z) * .28 + gs[3](x * 32, y * 32, z) * .15;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = x / N, b = y / N, n = f(a, b, .5), m = f(a, b, 2.4);
    data[o++] = Math.max(0, Math.min(255, (n * .75 + .5) * 255)); data[o++] = Math.max(0, Math.min(255, (m * .75 + .5) * 255));
    data[o++] = Math.max(0, Math.min(255, (1 - Math.abs(n) * 2.6) * 255));
    data[o++] = Math.max(0, Math.min(255, (gs[3](a * 32, b * 32, 1.5) + .5) * 255));
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// 装甲のパネル模様。R: 溝  G: パネルごとの明るさ  B: 汚れ  A: 小さな灯り
export function panelTex(N = 512) {
  const r = seeded(5), h = new Uint8Array(N * N * 4).fill(255);
  const rects = [];
  (function split(x, y, w, hh, d) {
    const big = w * hh > 9000 || (d < 7 && r() < .55 && Math.min(w, hh) > 26);
    if (big && Math.max(w, hh) > 34) {
      const k = .3 + r() * .4;
      if (w > hh) { const c = Math.round(w * k / 4) * 4; split(x, y, c, hh, d + 1); split(x + c, y, w - c, hh, d + 1); }
      else { const c = Math.round(hh * k / 4) * 4; split(x, y, w, c, d + 1); split(x, y + c, w, hh - c, d + 1); }
    } else rects.push([x, y, w, hh]);
  })(0, 0, N, N, 0);
  for (const [x, y, w, hh] of rects) {
    const tint = 150 + r() * 105, vent = r() < .1, lamp = r() < .12;
    for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
      const o = ((y + j) * N + x + i) * 4, e = Math.min(i, j, w - 1 - i, hh - 1 - j);
      let g = e < 1 ? 40 : e < 2 ? 170 : 255;
      if (vent && e > 5 && (j >> 2) % 2) g = 110;
      if (e === 5 && (i + j) % 9 === 0) g = 150;
      h[o] = g; h[o + 1] = tint; h[o + 3] = lamp && e > 4 && j > 5 && j < 9 && i < 22 && i % 6 > 2 ? 255 : 0;
    }
  }
  const gs = [grad(6, r), grad(20, r)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
    h[(y * N + x) * 4 + 2] = Math.max(0, Math.min(255, (.5 + gs[0](x / N * 6, y / N * 6, .5) * .8 + gs[1](x / N * 20, y / N * 20, .5) * .5) * 255));
  const t = new THREE.DataTexture(h, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
