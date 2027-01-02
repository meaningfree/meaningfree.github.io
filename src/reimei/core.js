// 数学まわりの小道具
import * as THREE from 'three';
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];
export const TAU = Math.PI * 2;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const C = h => new THREE.Color(h);

export function seeded(s) {
  return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// [t, u, v, d] のキー列を Catmull-Rom で補間
export function keyPath(keys, t, out) {
  const n = keys.length;
  if (t <= keys[0][0]) return out.set(keys[0][1], keys[0][2], keys[0][3]);
  if (t >= keys[n - 1][0]) return out.set(keys[n - 1][1], keys[n - 1][2], keys[n - 1][3]);
  let i = 0; while (t > keys[i + 1][0]) i++;
  const a = keys[Math.max(0, i - 1)], b = keys[i], c = keys[i + 1], d = keys[Math.min(n - 1, i + 2)];
  const h = c[0] - b[0], x = (t - b[0]) / h, x2 = x * x, x3 = x2 * x;
  const f = k => {
    const m0 = c === a ? 0 : (c[k] - a[k]) / (c[0] - a[0] || 1) * h, m1 = (d[k] - b[k]) / (d[0] - b[0] || 1) * h;
    return (2 * x3 - 3 * x2 + 1) * b[k] + (x3 - 2 * x2 + x) * m0 + (-2 * x3 + 3 * x2) * c[k] + (x3 - x2) * m1;
  };
  return out.set(f(1), f(2), f(3));
}

// 点 p と線分 a-b の距離
const _ab = V(), _ap = V();
export function segDist(p, a, b) {
  _ab.subVectors(b, a); _ap.subVectors(p, a);
  const t = clamp(_ap.dot(_ab) / (_ab.lengthSq() || 1));
  return _ap.addScaledVector(_ab, -t).length();
}

const KEY = 'reimei.v1';
export const save = Object.assign({ best: {}, unlocked: 1, diff: 1, sound: false, sens: 1, vol: .8, music: .7, quality: 'auto', shake: true }, (() => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
})());
export const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
