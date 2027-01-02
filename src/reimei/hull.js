// 装甲マテリアルと、形を組み立てるキット
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const shared = { uPanel: { value: null }, uFxTime: { value: 0 }, uWet: { value: 0 } };
const AIR_PARS = `uniform sampler2D uBg; uniform vec2 uRes,uCloud; uniform float uFog; varying vec3 vWp;`;
const AIR = `{ vec3 bg=texture2D(uBg,gl_FragCoord.xy/uRes).rgb; float d=length(vWp-cameraPosition); float f=1.-exp(-pow(d*uFog,1.5));
  float w=sin(vWp.x*.071+uFxTime*.3)*3.+sin(vWp.z*.053)*4.+sin((vWp.x+vWp.z)*.17)*1.5; f=max(f,smoothstep(0.,1.,(uCloud.x+w-vWp.y)/uCloud.y)); gl_FragColor.rgb=mix(gl_FragColor.rgb,bg,clamp(f,0.,1.)); }`;
export { AIR, AIR_PARS };

// opt: inst(インスタンス描画) win(ビルの窓) scale(パネルの大きさ)
export function hullMaterial(air, opt = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, envMapIntensity: 1, side: opt.double ? THREE.DoubleSide : THREE.FrontSide });
  m.userData.u = { uFlashHit: { value: 0 }, uHeat: { value: 0 }, uGlowK: { value: 1 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, air, shared, m.userData.u, { uPs: { value: opt.scale || .09 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aMat; varying vec3 vMat,vOp,vOn,vWp; varying float vId;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vMat=aMat; vOn=normal; vOp=position; vId=0.;
      #ifdef USE_INSTANCING
        vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); vOp*=sc; vId=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071); vWp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      #else
        vWp=(modelMatrix*vec4(position,1.)).xyz;
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      ${AIR_PARS} varying vec3 vMat,vOp,vOn; varying float vId; uniform sampler2D uPanel; uniform float uPs,uFlashHit,uHeat,uGlowK,uFxTime,uWet; vec4 pnl; float pnlUp;
      float hh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 an=abs(vOn); vec2 puv=an.x>an.y&&an.x>an.z?vOp.zy:an.y>an.z?vOp.xz:vOp.xy; puv+=vId*7.;
      pnl=texture2D(uPanel,puv*uPs); ${opt.rock ? 'pnl=vec4(1.,.6+pnl.b*.5,pnl.b,0.);' : ''} vec4 pn2=texture2D(uPanel,puv*uPs*.23+.37);
      float gl=step(.01,vMat.z);
      diffuseColor.rgb*=mix(mix(.35,1.,pnl.r)*mix(.72,1.08,pnl.g)*mix(.7,1.1,pn2.b)*mix(.8,1.,pn2.r),1.,gl);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(vMat.y+(pnl.b-.5)*.28+(1.-pnl.r)*.3-uWet*.35,.06,1.);`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=vMat.x;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float hgt=pnl.r*.5; vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition); vec2 dh=vec2(dFdx(hgt),dFdy(hgt))*.05/uPs*.35; vec3 r1=cross(dy,normal),r2=cross(normal,dx); float det=dot(dx,r1); vec3 gr=sign(det)*(dh.x*r1+dh.y*r2); normal=normalize(abs(det)*normal+gr*(1.-gl)); }`)
      .replace('#include <emissivemap_fragment>', `
      totalEmissiveRadiance+=diffuseColor.rgb*vMat.z*uGlowK; totalEmissiveRadiance+=vec3(1.,.55,.2)*pnl.a*(1.-gl)*${(opt.lamps ?? 1.2).toFixed(2)};
      ${opt.win ? `if(an.y<.5){ vec2 c=vec2(puv.x/3.2,vOp.y/4.2),i=floor(c),f=fract(c); float w=step(.16,f.x)*step(f.x,.84)*step(.22,f.y)*step(f.y,.74); float r=hh(i+vId*91.); float band=step(.82,hh(vec2(floor(c.y/5.),vId*33.)));
        diffuseColor.rgb*=mix(1.,.3,w); roughnessFactor=mix(roughnessFactor,.12,w); float on=step(.93-band*.35,r)*step(.3,hh(floor(c/vec2(7.,9.))+vId)); float fl=.75+.25*sin(uFxTime*(3.+r*30.)+r*90.); totalEmissiveRadiance+=w*on*mix(vec3(1.,.62,.28),vec3(.55,.85,1.),step(.985,r))*2.4*fl; }` : ''}
      { float n=texture2D(uPanel,vOp.xy*.11+vOp.z*.07).b; totalEmissiveRadiance+=vec3(3.5,.7,.12)*uHeat*smoothstep(1.-uHeat*.7,1.1,n+.25); }
      totalEmissiveRadiance+=vec3(1.9,1.5,1.25)*uFlashHit; ${opt.inst ? '' : '{ float rm=pow(1.-max(dot(normalize(vViewPosition),normal),0.),3.); totalEmissiveRadiance+=texture2D(uBg,vec2(gl_FragCoord.xy/uRes)).rgb*rm*.28; }'}`)
      .replace('#include <fog_fragment>', AIR);
  };
  m.customProgramCacheKey = () => 'hull' + JSON.stringify(opt);
  return m;
}
// 被弾の光り方を個体ごとに変えるための複製（シェーダーは共有される）
export function cloneHull(m, opt, air) { const c = hullMaterial(air, opt); c.envMap = m.envMap; return c; }

const M4 = () => new THREE.Matrix4();
export class Kit {
  constructor() { this.parts = []; this.stack = [M4()]; }
  at(x, y, z, rx = 0, ry = 0, rz = 0, s = 1) { const m = M4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)); this._m = m; return this; }
  add(g, mat) {
    g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (this._m) { g.applyMatrix4(this._m); if (this._m.determinant() < 0) flip(g); this._m = null; }
    const n = g.attributes.position.count, c = new THREE.Color(mat.c), ca = new Float32Array(n * 3), ma = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { ca.set([c.r, c.g, c.b], i * 3); ma.set([mat.m ?? .5, mat.r ?? .5, mat.g ?? 0], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(ca, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(ma, 3));
    this.parts.push(g); return this;
  }
  // 左右対称に複製
  mirror(from = 0) { for (const g of this.parts.slice(from)) { const k = g.clone().applyMatrix4(M4().makeScale(-1, 1, 1)); flip(k); this.parts.push(k); } return this; }
  get n() { return this.parts.length; }
  box(w, h, d, mat) { return this.add(new THREE.BoxGeometry(w, h, d), mat); }
  cyl(r1, r2, h, seg, mat) { const g = new THREE.CylinderGeometry(r1, r2, h, seg); if (seg <= 8) { const k = g.toNonIndexed(); k.computeVertexNormals(); return this.add(k, mat); } return this.add(g, mat); }
  sph(r, mat, a = 20, b = 14) { return this.add(new THREE.SphereGeometry(r, a, b), mat); }
  tor(r, t, mat, a = 8, b = 40, arc) { return this.add(new THREE.TorusGeometry(r, t, a, b, arc), mat); }
  // 先細りの箱。前(-z)と後(+z)で断面が違う。b=面取り
  wedge(f, b, len, mat, y0 = 0, y1 = 0, x0 = 0, x1 = 0, ch = .22) {
    return this.loft([{ z: -len / 2, w: f[0], h: f[1], y: y0, x: x0 }, { z: len / 2, w: b[0], h: b[1], y: y1, x: x1 }], mat, { ch, flat: true });
  }
  loft(sec, mat, { n = 20, flat = false, ch = null, pow = 2.6 } = {}) {
    const ring = s => {
      if (ch !== null) { const a = s.w / 2, b = s.h / 2, c = Math.min(a, b) * ch * 2 * .5; return [[a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c]].map(p => [p[0] + (s.x || 0), p[1] + (s.y || 0), s.z]); }
      const o = [], e = s.p || pow; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t); o.push([Math.sign(cs) * Math.abs(cs) ** (2 / e) * s.w / 2 + (s.x || 0), Math.sign(sn) * Math.abs(sn) ** (2 / e) * s.h / 2 + (s.y || 0), s.z]); } return o;
    };
    const R = sec.map(ring), k = R[0].length, pos = [], idx = [];
    R.forEach(r => r.forEach(p => pos.push(...p)));
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + (j + 1) % k, c = a + k, d = b + k; idx.push(a, b, c, b, d, c); }
    for (const e of [0, R.length - 1]) { const ce = pos.length / 3, r = R[e]; pos.push(...[0, 1, 2].map(q => r.reduce((s, p) => s + p[q], 0) / k)); for (let j = 0; j < k; j++) { const a = e * k + j, b = e * k + (j + 1) % k; e ? idx.push(ce, a, b) : idx.push(ce, b, a); } }
    let vol = 0; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3]; vol += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) + pos[a + 1] * (pos[b + 2] * pos[c] - pos[b] * pos[c + 2]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]); }
    if (vol < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    if (flat) g = g.toNonIndexed(); g.computeVertexNormals(); return this.add(g, mat);
  }
  // 翼: 付け根(x0)から先端(x1)へ。前縁z/翼弦/厚み/高さ
  wing(a, b, mat) {
    const q = s => [[s.x, s.y, s.z], [s.x, s.y + s.t / 2, s.z + s.c * .35], [s.x, s.y, s.z + s.c], [s.x, s.y - s.t / 2, s.z + s.c * .35]];
    const A = q(a), B = q(b), pos = []; const f = (...v) => pos.push(...v.flat());
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; f(A[i], A[j], B[i], A[j], B[j], B[i]); }
    f(B[0], B[1], B[2], B[0], B[2], B[3]); f(A[0], A[2], A[1], A[0], A[3], A[2]);
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const P = g.attributes.position.array, o = [0, 1, 2].map(q => { let t = 0; for (const c of [...A, ...B]) t += c[q]; return t / 8; }); // 凸形なので中心から外向きに揃える
    for (let i = 0; i < P.length; i += 9) {
      const e = k => P[i + 3 + k] - P[i + k], f2 = k => P[i + 6 + k] - P[i + k], n = [e(1) * f2(2) - e(2) * f2(1), e(2) * f2(0) - e(0) * f2(2), e(0) * f2(1) - e(1) * f2(0)];
      if (n[0] * (P[i] - o[0]) + n[1] * (P[i + 1] - o[1]) + n[2] * (P[i + 2] - o[2]) < 0) for (let k = 3; k < 6; k++) { const t = P[i + k]; P[i + k] = P[i + k + 3]; P[i + k + 3] = t; }
    }
    g.computeVertexNormals();
    return this.add(g, mat);
  }
  build() { const g = mergeGeometries(this.parts); g.computeBoundingSphere(); return g; }
}
function flip(g) {
  for (const k in g.attributes) { const a = g.attributes[k], s = a.itemSize, t = a.array; for (let i = 0; i < a.count; i += 3) for (let j = 0; j < s; j++) { const x = t[(i + 1) * s + j]; t[(i + 1) * s + j] = t[(i + 2) * s + j]; t[(i + 2) * s + j] = x; } }
  g.computeVertexNormals();
}
