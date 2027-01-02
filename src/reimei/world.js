// 航路と各ステージの風景。自機の rig が世界の中を進む
import * as THREE from 'three';
import { V, C, seeded, TAU, lerp } from './core.js';
import { hullMaterial, AIR, AIR_PARS, shared } from './hull.js';
import { SKY_FN } from './sky.js';
import * as M from './models.js';

const YAW = {
  dawn: s => .30 * Math.sin(s * .00055) * Math.min(1, s / 2500) + .10 * Math.sin(s * .0017),
  storm: s => .34 * Math.sin(s * .0009) + .16 * Math.sin(s * .0023),
  orbit: s => .16 * Math.sin(s * .0006),
};
const ALT = { dawn: s => 10 + 8 * Math.sin(s * .0008), storm: s => 21 + 4 * Math.sin(s * .0012), orbit: s => 24 + 5 * Math.sin(s * .001) };
export const SPEED = { dawn: 78, storm: 98, orbit: 130 };

export class World {
  constructor(scene, rig, sky, quality) { this.scene = scene; this.rig = rig; this.sky = sky; this.q = quality; this.group = new THREE.Group(); scene.add(this.group); this.cache = {}; }
  geo(k, f) { return this.cache[k] ||= f(); }
  load(key, env) {
    this.key = key; this.env = env; this.s = 0; this.sp = SPEED[key]; this.speed = this.sp; this.pools = []; this.hazards = [];
    for (const o of [...this.group.children]) { this.group.remove(o); if (o.isInstancedMesh) o.dispose(); }
    // 航路を積分して表にしておく
    const N = 7000, st = 6; this.st = st; this.path = new Float32Array(N * 4); let x = 0, z = 0;
    for (let i = 0; i < N; i++) { const s = i * st, y = YAW[key](s); this.path.set([x, ALT[key](s), z, y], i * 4); x += -Math.sin(y) * st; z += -Math.cos(y) * st; }
    const r = this.r = seeded(99);
    const mat = opt => { const m = hullMaterial(this.sky.air, { inst: 1, ...opt }); m.envMap = env; return m; };
    const pool = (geo, m, n, gap, place, first = 200) => { const im = new THREE.InstancedMesh(geo, m, n); im.frustumCulled = false; im.receiveShadow = true; this.group.add(im); const p = { im, n, gap, place, next: first, s: new Float32Array(n).fill(-1e9) }; this.pools.push(p); for (let i = 0; i < n; i++) this._place(p, i); return p; };
    if (key === 'dawn') {
      const m = mat({ scale: .018, lamps: 0, rock: 1 });
      pool(this.geo('torii', M.torii), m, 4, 1150, () => ({ x: 0, y: -6, lean: 0, s: 1, spin: 0 }), 620);
      for (let i = 0; i < 3; i++) pool(this.geo('sp' + i, () => M.spire(i + 11)), m, 7, 520, () => { const sd = r() < .5 ? -1 : 1, k = .6 + r() * 1.6; return { x: sd * (90 + r() * 330 + k * 20), y: -75 - r() * 25, s: k, spin: r() * TAU, lean: (r() - .5) * .16 }; }, 300 + i * 170);
      const w = mat({ scale: .05 }); this.escort = pool(this.geo('warship', () => M.warship(150)), w, 3, 1500, () => ({ x: (r() < .5 ? -1 : 1) * (330 + r() * 250), y: -26 - r() * 12, s: .8 + r() * .5, spin: (r() - .5) * .5, lean: 0 }), 1100);
    }
    if (key === 'storm') {
      const m = mat({ scale: .02, win: 1, lamps: .3 });
      for (let i = 0; i < 3; i++) pool(this.geo('tw' + i, () => M.tower(i)), m, 46, 40, k => { const sd = k & 1 ? -1 : 1, near = r() < .5; return { x: sd * (near ? 50 + r() * 34 : 100 + r() * 300), y: -14, sx: 22 + r() * 26, sy: (near ? 50 : 70) + r() * r() * 190, sz: 22 + r() * 26, spin: (r() - .5) * .5, lean: r() < .22 ? (r() - .5) * .42 : (r() - .5) * .05 }; }, 120 + i * 13);
      pool(this.geo('arch', M.arch), mat({ scale: .05 }), 3, 980, () => ({ x: 0, y: 0, s: 1, spin: (r() - .5) * .2, lean: (r() - .5) * .05 }), 700);
      this._ocean(); this._rain();
    }
    if (key === 'orbit') {
      const m = mat({ scale: .017, lamps: 1.4 });
      for (let i = 0; i < 3; i++) pool(this.geo('deck' + i, () => M.deck(i + 40)), m, 4, 600, () => ({ x: 0, y: -14, s: 1, spin: r() < .5 ? Math.PI : 0, lean: 0 }), 100 + i * 200);
      pool(this.geo('hoop', M.hoop), m, 5, 420, () => ({ x: 0, y: 4, s: 1, spin: 0, lean: 0 }), 700);
    }
    this.follow(0);
  }
  at(s, out = V()) { const f = Math.max(0, s) / this.st, i = Math.min(6998, f | 0), k = f - i, p = this.path, a = i * 4; out.set(lerp(p[a], p[a + 4], k), lerp(p[a + 1], p[a + 5], k), lerp(p[a + 2], p[a + 6], k)); this.yaw = lerp(p[a + 3], p[a + 7], k); return out; }
  _place(p, i) {
    const s = p.next; p.next += p.gap; p.s[i] = s; const d = p.place(i), q = this.at(s), y = this.yaw, e = new THREE.Euler(0, y + (d.spin || 0), d.lean || 0, 'YXZ');
    const pos = V(q.x + Math.cos(y) * d.x, d.y, q.z - Math.sin(y) * d.x), sc = d.sx ? V(d.sx, d.sy, d.sz) : V(d.s, d.s, d.s);
    p.im.setMatrixAt(i, new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(e), sc)); p.im.instanceMatrix.needsUpdate = true;
  }
  hide(k) { for (const p of this.pools) if (p.im.geometry === this.cache[k]) p.im.visible = false; }
  follow(dt) {
    this.s += this.speed * dt; this.at(this.s, this.rig.position); const y = this.yaw; this.bank = (this.at(this.s + 90), this.yaw - y); this.yaw = y; this.rig.rotation.y = y;
    for (const p of this.pools) for (let i = 0; i < p.n; i++) if (p.s[i] < this.s - 130) this._place(p, i);
    if (this.ocean && this.key === 'storm') { const g = 6; this.ocean.position.set(Math.round(this.rig.position.x / g) * g, 0, Math.round(this.rig.position.z / g) * g); }
    if (this.rain) this.rain.visible = this.key === 'storm';
  }
  _ocean() {
    if (!this.ocean) {
      const n = this.q.tier > 1 ? 200 : 130, g = new THREE.PlaneGeometry(2, 2, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const f = a => Math.sign(a) * (Math.abs(a) * 110 + Math.abs(a) ** 4 * 1900); p.setXYZ(i, f(p.getX(i)), 0, f(p.getZ(i))); }
      this.ocean = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: { ...this.sky.u, ...this.sky.air, ...shared, uRigV: { value: V() }, uWake: { value: V(0, 0, 0) } },
        vertexShader: /* glsl */`uniform float uTime; varying vec3 vWp; varying vec2 vG; varying float vH; vec2 gr=vec2(0.);
          vec3 wv(vec2 p,vec2 d,float l,float a,float t){ float k=6.2832/l,f=k*dot(d,p)-sqrt(9.8*k)*t*1.3; gr+=d*k*a*cos(f); return vec3(d.x*cos(f),sin(f),d.y*cos(f))*a; }
          void main(){ vec4 w=modelMatrix*vec4(position,1.); vec2 p=w.xz; vec3 o=wv(p,vec2(.8,.6),74.,2.3,uTime)+wv(p,vec2(-.5,.86),41.,1.25,uTime)+wv(p,vec2(.96,-.28),23.,.6,uTime)+wv(p,vec2(.1,1.),15.,.34,uTime); float fd=smoothstep(1500.,200.,length(w.xz-cameraPosition.xz)); w.xyz+=o*fd; vG=gr*fd; vH=o.y; vWp=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
        fragmentShader: /* glsl */`precision highp float; uniform float uTime,uFxTime; uniform sampler2D uN; uniform vec3 uFlashPos; uniform vec3 uWake; varying float vH; varying vec2 vG; ${SKY_FN} ${AIR_PARS.replace('uniform float uFog;', 'uniform float uFog;')}
          void main(){ vec2 p=vWp.xz; float dist=length(vWp-cameraPosition); vec3 gn=normalize(vec3(-vG.x,1.,-vG.y));
            vec2 a=texture2D(uN,p*.011+uTime*vec2(.012,.02)).rg+texture2D(uN,p*.037-uTime*vec2(.03,.017)).gr-1.; vec2 b=texture2D(uN,p*.11+uTime*.05).rg-.5; float fa=1./(1.+dist*.004);
            vec3 n=normalize(gn+vec3(a.x*.75+b.x*.5,0.,a.y*.75+b.y*.5)*fa); vec3 v=normalize(vWp-cameraPosition); vec3 r=reflect(v,n); r.y=abs(r.y); float fr=.03+.97*pow(1.-max(dot(n,-v),0.),5.);
            float cl=texture2D(uN,r.xz/(r.y+.25)*.11+uTime*.004).r; vec3 sky=mix(skyColor(r),uAmb*1.2+uShade,smoothstep(.02,.35,r.y)*.75)*(.55+cl*.9); vec3 deep=vec3(.006,.022,.026)+vec3(.01,.06,.055)*smoothstep(-1.,3.6,vH);
            vec3 c=mix(deep,sky,fr); vec3 h=normalize(uSun-v); c+=uSunCol*pow(max(dot(n,h),0.),160.)*1.4;
            float fo=texture2D(uN,p*.05+a*.1).b*.6+texture2D(uN,p*.17).a*.4; float foam=smoothstep(.62,.95,fo*.55+smoothstep(.8,3.9,vH)*.62); vec2 wk=p-uWake.xy; foam=max(foam,0.); c=mix(c,vec3(.42,.5,.52)*(.5+uFlash*.5),foam*.8*fa);
            vec3 fd=vWp-uFlashPos; c+=vec3(.6,.75,1.)*uFlash*fr*.9/(1.+dot(fd.xz,fd.xz)*.000004);
            gl_FragColor=vec4(c,1.); ${AIR} }`,
      }));
      this.ocean.frustumCulled = false; this.ocean.renderOrder = 5;
    }
    this.group.add(this.ocean);
  }
  _rain() {
    if (!this.rain) {
      const n = this.q.tier > 0 ? 1400 : 700, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n;
      g.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).map(() => Math.random()), 3));
      this.rain = new THREE.Mesh(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: shared.uFxTime, uFlash: this.sky.u.uFlash },
        vertexShader: `attribute vec3 aR; uniform float uT; varying float vA; varying vec2 vQ; void main(){ vec3 b=vec3(70.,46.,80.); vec3 p=fract(aR+vec3(0.,-uT*1.5,uT*1.15))*b-vec3(35.,23.,66.); vec3 d=normalize(vec3(.06,-1.,1.25)); vec4 m=modelViewMatrix*vec4(p+d*position.y*3.2,1.); vec3 dv=(modelViewMatrix*vec4(d,0.)).xyz; m.xyz+=normalize(cross(dv,m.xyz))*position.x*.045; vQ=position.xy; vA=smoothstep(1.5,8.,-m.z)*smoothstep(66.,30.,-m.z); gl_Position=projectionMatrix*m; }`,
        fragmentShader: `varying float vA; varying vec2 vQ; uniform float uFlash; void main(){ gl_FragColor=vec4(vec3(.5,.62,.68)*(1.+uFlash*3.)*.34*vA*(.5-abs(vQ.y))*2.,1.); }`,
      })); this.rain.frustumCulled = false; this.rain.renderOrder = 30; this.rig.add(this.rain);
    }
  }
}
