// 粒子・弾・軌跡・ビーム。すべて自機の座標系（rig）の中で動く
import * as THREE from 'three';
import { V, rand, TAU } from './core.js';

const QUAD = () => { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); return g; };
const BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, side: THREE.DoubleSide };
// 型: 0 光 / 1 炎と煙 / 2 火花 / 3 衝撃波の輪 / 4 雲・水しぶき / 5 閃光
export class Particles {
  constructor(n2, max = 2600) {
    this.max = max; this.i = 0; this.time = 0; this.lo = max; this.hi = -1;
    const g = this.g = QUAD(); this.a = ['aP', 'aV', 'aC', 'aS'].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });
    for (let i = 0; i < max; i++) this.a[0].array[i * 4 + 3] = -999;
    g.instanceCount = max;
    this.u = { uT: { value: 0 }, uN: { value: n2 }, uWind: { value: V(0, 0, 20) }, uSunV: { value: V(0, 1, 0) }, uLit: { value: new THREE.Color(1, 1, 1) }, uDim: { value: new THREE.Color(.2, .2, .3) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...BLEND, uniforms: this.u,
      vertexShader: /* glsl */`attribute vec4 aP,aV,aC,aS; uniform float uT; uniform vec3 uWind; varying vec2 vQ,vUv; varying vec4 vC; varying float vA,vS; varying vec3 vR;
      void main(){ float t=uT-aP.w, a=t/aV.w; vQ=position.xy; vC=aC; vA=a; vS=fract(aP.w*7.31+aP.x*.37);
        if(a<0.||a>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        float ty=aC.w, dr=max(aS.w,.001); vec3 tr=aV.xyz*(1.-exp(-dr*t))/dr; vec3 p=aP.xyz+tr+uWind*t*(ty==4.?1.:.7); if(ty==2.) p.y-=7.*t*t;
        vec4 mv=modelViewMatrix*vec4(p,1.); float s=mix(aS.x,aS.y,ty==3.||ty==1.?1.-pow(1.-a,2.4):a);
        vec2 q=position.xy; float an=aS.z;
        if(ty==2.){ vec3 vel=aV.xyz*exp(-dr*t)+uWind*.7-vec3(0.,14.*t,0.); vec3 ve=(modelViewMatrix*vec4(vel,0.)).xyz; vec2 d=normalize(ve.xy-mv.xy/mv.z*ve.z+1e-4); float l=s+length(ve)*.022; mv.xy+=d*q.y*l+vec2(-d.y,d.x)*q.x*s*.5; vR=vec3(0.); }
        else { an+=(ty==1.||ty==4.)?(vS-.5)*t*1.2:0.; float c=cos(an),n=sin(an); q=mat2(c,n,-n,c)*q; mv.xy+=q*s; vR=vec3(c,n,0.); }
        vUv=position.xy*.5+.5; gl_Position=projectionMatrix*mv; if(ty==4.&&-mv.z<7.) vA=1.-(1.-vA)*smoothstep(1.,7.,-mv.z);
      }`,
      fragmentShader: /* glsl */`varying vec2 vQ,vUv; varying vec4 vC; varying float vA,vS; varying vec3 vR; uniform sampler2D uN; uniform vec3 uSunV,uLit,uDim;
      void main(){ float r=length(vQ), ty=vC.w, f=1.-vA; vec3 c=vC.rgb; if(ty<.5){ float g=pow(max(1.-r,0.),2.4); gl_FragColor=vec4(c*g*f*f,0.); }
        else if(ty<1.5){ vec2 uv=vUv*.42+vec2(vS*5.,vS*3.); float n=texture2D(uN,uv+vec2(0.,vA*.06)).r*.62+texture2D(uN,uv*2.6-vec2(0.,vA*.1)).g*.45; float body=(1.-r*r)*1.15+n-.62; float er=mix(.28,1.05,pow(vA,.8)); float al=smoothstep(er,er+.28,body); if(al<.004) discard;
          float heat=clamp((body-er)*1.35+.75-vA*2.1,0.,1.6); vec3 fire=vec3(2.3,.52,.07)*heat*heat+vec3(3.2,2.,.7)*pow(max(heat-.6,0.),2.)*2.4; fire*=mix(vec3(1.),c,.5);
          vec2 q=mat2(vR.x,vR.y,-vR.y,vR.x)*vQ; vec3 nn=normalize(vec3(q+(n-.5)*1.4,sqrt(max(1.-r*r,.05)))); float li=max(dot(nn,uSunV)*.6+.4,0.); vec3 sm=(uLit*li+uDim)*.12*(.55+n*.7); al*=smoothstep(1.,.8,vA); gl_FragColor=vec4((sm+fire)*al,al*mix(.35,.92,smoothstep(.0,.5,vA))); }
        else if(ty<2.5){ float g=max(1.-abs(vQ.x),0.)*smoothstep(1.,.2,abs(vQ.y)); gl_FragColor=vec4(c*g*g*f*1.6,0.); }
        else if(ty<3.5){ float w=.04+.22*f; float g=smoothstep(w,0.,abs(r-.9+w*.2))*smoothstep(1.,.96,r); gl_FragColor=vec4(c*g*f*f,0.); }
        else if(ty<4.5){ vec2 uv=vUv*.5+vec2(vS*7.,vS*4.); float n=texture2D(uN,uv).r*.7+texture2D(uN,uv*3.1).g*.4; float d=smoothstep(.35,1.15,(1.-r*r)*.95+n-.35)*smoothstep(0.,.18,vA)*f; gl_FragColor=vec4((uLit*.16*(.5+n)+uDim*.6)*c*d,d*.8); }
        else { float g=.016/(abs(vQ.x*vQ.y)*14.+.018)*pow(max(1.-r,0.),2.); gl_FragColor=vec4(c*(g+pow(max(1.-r,0.),4.))*f*f,0.); }
      }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
  }
  add(type, p, v, life, color, s0, s1, drag = 1, delay = 0) {
    const i = this.i, o = i * 4, [P, W, K, S] = this.a; this.i = (i + 1) % this.max; this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i);
    P.array[o] = p.x; P.array[o + 1] = p.y; P.array[o + 2] = p.z; P.array[o + 3] = this.time + delay; W.array[o] = v.x; W.array[o + 1] = v.y; W.array[o + 2] = v.z; W.array[o + 3] = life;
    K.array[o] = color.r; K.array[o + 1] = color.g; K.array[o + 2] = color.b; K.array[o + 3] = type; S.array[o] = s0; S.array[o + 1] = s1; S.array[o + 2] = type === 5 ? 0 : rand(TAU); S.array[o + 3] = drag;
  }
  flush(dt) {
    this.time += dt; this.u.uT.value = this.time;
    if (this.hi >= 0) { for (const a of this.a) { a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); a.needsUpdate = true; } this.lo = this.max; this.hi = -1; }
  }
}
// 弾: 進行方向に伸びる光。len=0 で丸弾
export class Bolts {
  constructor(max, style) {
    this.max = max; this.n = 0; const g = this.g = QUAD();
    this.a = ['aP', 'aD', 'aC'].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });
    this.u = { uT: { value: 0 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...BLEND, uniforms: this.u, defines: { STYLE: style },
      vertexShader: `attribute vec4 aP,aD,aC; varying vec2 vQ; varying vec4 vC; void main(){ vQ=position.xy; vC=aC; vec4 mv=modelViewMatrix*vec4(aP.xyz,1.); vec3 ve=(modelViewMatrix*vec4(aD.xyz,0.)).xyz; vec3 d=aD.w>0.?ve:vec3(0.,1.,0.); vec3 s=aD.w>0.?normalize(cross(d,mv.xyz)):vec3(1.,0.,0.); mv.xyz+=d*position.y*max(aD.w,aP.w)+s*position.x*aP.w; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: style ? `varying vec2 vQ; varying vec4 vC; uniform float uT; void main(){ float r=length(vQ); float core=smoothstep(.42,.26,r), rim=smoothstep(.2,.0,abs(r-.47)), halo=pow(max(1.-r,0.),2.); float dark=smoothstep(.78,.6,r); float p=.8+.2*sin(uT*22.+vC.w*9.); float hot=step(2.,vC.w), k=vC.w<0.?.5:1.; // w: 2以上=まもなく当たる（芯が赤、縁が白） / 負=外れる（薄い）
        float bl=.75+.25*sin(uT*40.); vec3 c=mix(vec3(5.,4.4,4.8)*core+vC.rgb*(rim*3.4*p+halo*1.1),vec3(.95,.0,.0)*bl*core+vec3(1.5,1.35,1.25)*rim+vec3(1.3,.0,.0)*halo,hot); gl_FragColor=vec4(c,max(dark*.85,core))*k; }`
        : `varying vec2 vQ; varying vec4 vC; void main(){ float x=max(1.-abs(vQ.x),0.),y=smoothstep(1.,.1,abs(vQ.y)); float g=x*x*y; gl_FragColor=vec4((vC.rgb*g*2.2+vec3(3.)*pow(x,7.)*y)*vC.a,0.); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = style ? 24 : 22;
  }
  begin() { this.n = 0; }
  put(p, w, dir, len, c, a = 1) { if (this.n >= this.max) return; const o = this.n++ * 4, [P, D, K] = this.a; P.array[o] = p.x; P.array[o + 1] = p.y; P.array[o + 2] = p.z; P.array[o + 3] = w; D.array[o] = dir.x; D.array[o + 1] = dir.y; D.array[o + 2] = dir.z; D.array[o + 3] = len; K.array[o] = c.r; K.array[o + 1] = c.g; K.array[o + 2] = c.b; K.array[o + 3] = a; }
  end(t) { this.u.uT.value = t; this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const a of this.a) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = this.n > 0; } }
}
// 尾を引く帯（誘導レーザー・翼端の雲）
export class Ribbons {
  constructor(count, pts) {
    this.count = count; this.pts = pts; const n = count * pts * 2, g = this.g = new THREE.BufferGeometry(), idx = [];
    const mk = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    this.P = mk('position', 3); this.T = mk('aT', 3); this.K = mk('aK', 4); this.W = mk('aW', 2);
    for (let r = 0; r < count; r++) for (let i = 0; i < pts - 1; i++) { const a = (r * pts + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx); this.r = [...Array(count)].map(() => ({ on: false, h: new Float32Array(pts * 3), w: 1, c: new THREE.Color(), a: 1, fade: 0 }));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...BLEND, vertexShader: `attribute vec3 aT; attribute vec4 aK; attribute vec2 aW; varying vec4 vK; varying float vS; void main(){ vK=aK; vS=aW.x; vec4 mv=modelViewMatrix*vec4(position,1.); vec3 t=(modelViewMatrix*vec4(aT,0.)).xyz; vec3 s=normalize(cross(t+vec3(1e-5),mv.xyz)); mv.xyz+=s*aW.x*aW.y; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec4 vK; varying float vS; void main(){ float x=1.-abs(vS); gl_FragColor=vec4((vK.rgb*x*x*1.6+vec3(3.2)*pow(x,9.)*step(1.5,vK.r+vK.g+vK.b))*vK.a,0.); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 21;
  }
  spawn(p, w, c, a = 1) { const r = this.r.find(r => !r.on); if (!r) return null; r.on = true; r.w = w; r.c.copy(c); r.a = a; r.fade = 0; for (let i = 0; i < this.pts; i++) r.h.set([p.x, p.y, p.z], i * 3); return r; }
  push(r, p, drift = 0) { r.h.copyWithin(3, 0, (this.pts - 1) * 3); r.h[0] = p.x; r.h[1] = p.y; r.h[2] = p.z; if (drift) for (let i = 1; i < this.pts; i++) r.h[i * 3 + 2] += drift; }
  clear() { for (const r of this.r) r.on = false; }
  flush(dt) {
    const { pts } = this, P = this.P.array, T = this.T.array, K = this.K.array, W = this.W.array; let any = false;
    this.r.forEach((r, j) => {
      if (r.fade > 0) { r.fade -= dt * 3; if (r.fade <= 0) r.on = false; }
      const k = r.on ? r.a * (r.fade > 0 ? r.fade : 1) : 0; if (r.on) any = true;
      for (let i = 0; i < pts; i++) {
        const o = (j * pts + i) * 2, a = Math.max(0, i - 1) * 3, b = Math.min(pts - 1, i + 1) * 3, f = 1 - i / (pts - 1);
        for (let s = 0; s < 2; s++) { const q = o + s; if (!r.on) { W[q * 2 + 1] = 0; K[q * 4 + 3] = 0; continue; } P[q * 3] = r.h[i * 3]; P[q * 3 + 1] = r.h[i * 3 + 1]; P[q * 3 + 2] = r.h[i * 3 + 2]; T[q * 3] = r.h[a] - r.h[b]; T[q * 3 + 1] = r.h[a + 1] - r.h[b + 1]; T[q * 3 + 2] = r.h[a + 2] - r.h[b + 2]; K[q * 4] = r.c.r; K[q * 4 + 1] = r.c.g; K[q * 4 + 2] = r.c.b; K[q * 4 + 3] = k * f; W[q * 2] = s * 2 - 1; W[q * 2 + 1] = r.w * (.25 + .75 * f); }
      }
    });
    this.mesh.visible = any; this.P.needsUpdate = this.T.needsUpdate = this.K.needsUpdate = this.W.needsUpdate = true;
  }
}
export class Beam {
  constructor(n2, color) {
    this.u = { uA: { value: V() }, uB: { value: V() }, uW: { value: 1 }, uK: { value: 0 }, uC: { value: new THREE.Color(color) }, uT: { value: 0 }, uN: { value: n2 } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 1, 1, 24), new THREE.ShaderMaterial({
      ...BLEND, uniforms: this.u,
      vertexShader: `uniform vec3 uA,uB; uniform float uW; varying vec2 vQ; varying float vL; void main(){ float k=position.y+.5; vec4 a=modelViewMatrix*vec4(uA,1.),b=modelViewMatrix*vec4(uB,1.); if(b.z>-1.){ b=mix(a,b,clamp((-1.-a.z)/(b.z-a.z),0.,1.)); } vec4 m=mix(a,b,k*k); vec3 s=normalize(cross(b.xyz-a.xyz,m.xyz)); m.xyz+=s*position.x*uW*1.9*clamp(-m.z/26.,.3,1.); vQ=vec2(position.x,k); vL=distance(uA,uB)*k*k; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform vec3 uC; uniform float uK,uT; uniform sampler2D uN; varying vec2 vQ; varying float vL; void main(){ float n=texture2D(uN,vec2(vQ.x*.35,vL*.012-uT*2.2)).r; float x=abs(vQ.x)+(n-.5)*.34; float c=smoothstep(.42,.12,x), g=pow(max(1.-abs(vQ.x),0.),2.5); float e=smoothstep(0.,.02,vQ.y); gl_FragColor=vec4((vec3(2.6)*c+uC*(g*1.5+smoothstep(.6,.3,x)*2.2))*uK*e,c*uK*.6); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 23; this.mesh.visible = false;
  }
  set(a, b, w, k, t) { const u = this.u; u.uA.value.copy(a); u.uB.value.copy(b); u.uW.value = w; u.uK.value = k; u.uT.value = t; this.mesh.visible = k > .01; }
}
