// 背景: 空 + ボリューム雲（レイマーチ）を低解像度で描き、本番シーンの奥に敷く。
// 遠くの物体や雲に沈む物体は、この背景色へ溶かして空気感を出す（hull.js の airFog）。
import * as THREE from 'three';
import { V, C } from './core.js';

export const SKY_FN = /* glsl */`
uniform vec3 uSun,uSunCol,uZen,uHor,uHorSun,uShade,uAmb; uniform float uFlash;
vec3 skyColor(vec3 rd){
  float mu=max(dot(rd,uSun),0.), h=max(rd.y,0.);
  vec3 hor=mix(uHor,uHorSun,pow(dot(normalize(rd.xz+1e-4),normalize(uSun.xz))*.5+.5,3.));
  vec3 c=mix(hor,uZen,1.-exp(-h*4.2));
  c+=uSunCol*(pow(mu,10.)*.035+pow(mu,70.)*.12+pow(mu,600.)*.6);
  return c;
}`;

const FRAG = /* glsl */`
precision highp float; precision highp sampler3D;
varying vec2 vUv;
uniform mat4 uInvProj,uCam; uniform vec3 uCamPos; uniform float uTime; uniform sampler3D uVol; uniform sampler2D uN;
uniform vec2 uSlab; uniform float uCover; uniform vec3 uFlashPos;
${SKY_FN}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
#if MODE<2
float dens(vec3 p,bool fine){
  float h=(p.y-uSlab.x)/(uSlab.y-uSlab.x);
  #if MODE==1
  h=1.-h;
  #endif
  vec3 w=vec3(uTime*2.,0.,uTime*3.);
  float big=textureLod(uN,(p.xz+w.xz)*.00055,0.).r;
  float n=textureLod(uVol,(p+w)*vec3(.0052,.0085,.0052),0.).r;
  float d=n*.75+big*.95-h*1.02-uCover;
  if(d<=-.12) return 0.;
  if(fine){ float e=textureLod(uVol,(p+w*1.6)*.026,0.).r; d-=(1.-e)*.3; }
  return clamp(d*2.6,0.,1.);
}
#endif
void main(){
  vec4 v=uInvProj*vec4(vUv*2.-1.,1.,1.); vec3 rd=normalize((uCam*vec4(normalize(v.xyz/v.w),0.)).xyz);
  vec3 col=skyColor(rd); float T=1.;
#if MODE<2
  float a=(uSlab.x-uCamPos.y)/rd.y,b=(uSlab.y-uCamPos.y)/rd.y; float t0=max(min(a,b),0.),t1=min(max(a,b),3800.);
  if(uCamPos.y>uSlab.x&&uCamPos.y<uSlab.y) t0=0.;
  if(t1>t0&&t0<3600.){
    float mu=dot(rd,uSun);
    float ph=mix(.55+.45*pow(mu*.5+.5,2.),2.6*pow(max(mu,0.),10.),.45);
    float jit=ign(gl_FragCoord.xy), t=t0, k=3.6/float(STEPS); t+=(3.+t*k)*jit;
    vec3 acc=vec3(0.); float md=0.,mw=0.;
    for(int i=0;i<STEPS;i++){
      float dt=4.+t*k; if(t>t1||T<.02) break;
      vec3 p=uCamPos+rd*t; float d=dens(p,t<900.);
      if(d>.004){
        float od=dens(p+uSun*9.,false)*11.+dens(p+uSun*24.,false)*18.+dens(p+uSun*55.,false)*30.;
        float sh=exp(-od*.085)+.28*exp(-od*.018);
        float h=clamp((p.y-uSlab.x)/(uSlab.y-uSlab.x),0.,1.);
        vec3 L=uSunCol*sh*ph*.52*(1.-exp(-d*5.)*.6)+mix(uShade,uAmb,h);
        vec3 fd=p-uFlashPos; L+=vec3(.75,.85,1.)*uFlash*60./(1.+dot(fd,fd)*.00022)*.12;
        float al=1.-exp(-d*dt*.085);
        float ae=1.-exp(-t*.00062); L=mix(L,skyColor(rd),ae);
        acc+=T*al*L; T*=1.-al;
      }
      t+=d>.004?dt*.7:dt;
    }
    col=acc+col*T;
  }
#else
  // 前方に巨大な惑星の縁。太陽がその端から昇ってくる
  float mu=max(dot(rd,uSun),0.); col=uZen+uSunCol*(pow(mu,40.)*.03+pow(mu,300.)*.16+pow(mu,2500.)*.8);
  { float mw=textureLod(uN,rd.xy*.9+rd.z*.4,0.).r*textureLod(uN,rd.yx*2.1,0.).g; col+=vec3(.05,.045,.11)*smoothstep(.22,.55,mw)*.5; }
  const float R=9000.,D=20000.; vec2 sh=normalize(uSun.xz); vec3 cd=normalize(vec3(sh.x,-.392,sh.y)); cd.xz+=vec2(-sh.y,sh.x)*-.12; cd=normalize(cd); vec3 ce=cd*D;
  float bq=dot(ce,rd),dq=bq*bq-D*D+R*R; float alt=sqrt(max(D*D-bq*bq,0.))-R; if(bq<0.) alt=1e5;
  vec3 lp=normalize(rd*bq-ce); float day=pow(max(dot(lp,normalize(uSun+vec3(0.,.35,0.)-cd*.9))*.5+.5,0.),5.);
  float near=pow(mu,14.);
  if(dq>0.&&bq>0.){
    vec3 n=normalize(rd*(bq-sqrt(dq))-ce); float gr=1.-max(dot(n,-rd),0.);
    vec2 q=vec2(atan(n.x,n.z),n.y)*2.3+uTime*.0006; float cl=textureLod(uN,q+textureLod(uN,q*2.3,0.).rg*.12,0.).r; cl=smoothstep(.42,.78,cl+textureLod(uN,q*5.,0.).g*.3-.12);
    float sea=textureLod(uN,q*.6+.3,0.).g; float lit=smoothstep(.25,1.,n.y)*.5+.05+near*.9;
    vec3 g=mix(vec3(.006,.03,.1),vec3(.02,.035,.04),smoothstep(.5,.6,sea))*(1.+lit); g=mix(g,vec3(.30,.38,.6)*lit,cl*.85);
    g+=vec3(1.,.55,.2)*smoothstep(.54,.62,sea)*smoothstep(.68,.8,textureLod(uN,q*17.,0.).a)*(1.-cl)*1.3*(1.-near);
    col=g+mix(vec3(.10,.28,.85),vec3(1.5,.62,.28),near)*pow(gr,5.)*(.7+near*2.5); T=0.;
  } else { float at=exp(-alt*.0042); vec3 ac=mix(vec3(.10,.30,1.),vec3(2.4,.9,.35),near); col+=ac*at*(.6+near*1.6)+vec3(.3,.5,1.)*exp(-alt*.0012)*.07; T=1.-at*.8; }
#endif
  col+=vec3(.5,.6,.8)*uFlash*.05;
  gl_FragColor=vec4(col,T);
}`;

const VS = `varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

// 各ステージの光。ここが絵作りの中心。
export const LOOKS = {
  dawn: {
    mode: 0, sun: V(.42, .17, -1), sunCol: C(0xffb787).multiplyScalar(6.6), zen: C(0x1f4f9c).multiplyScalar(.95), hor: C(0xe2a09c).multiplyScalar(.9), horSun: C(0xffb280).multiplyScalar(1.15),
    shade: C(0x34508c).multiplyScalar(.45), amb: C(0x92a0cc).multiplyScalar(.62), slab: [-92, -8], cover: .44, fog: .00052, cloudTop: -26, cloudSoft: 26,
    light: 4.2, lightCol: 0xffc08a, hemi: [0xa9c2ff, 0xe8a590, 1.7], exposure: .96, rays: .55, sat: 1.18, tint: [1.02, 1, 1.0], lift: [.006, .002, .016], disk: 42, env: .9,
  },
  storm: {
    mode: 1, sun: V(-.35, .3, -1), sunCol: C(0xa9c6c8).multiplyScalar(1.7), zen: C(0x10181f).multiplyScalar(1), hor: C(0x52686f).multiplyScalar(.75), horSun: C(0x9fb5ae).multiplyScalar(1.0),
    shade: C(0x0d141b).multiplyScalar(1.0), amb: C(0x33424c).multiplyScalar(.9), slab: [75, 210], cover: .3, fog: .0015, cloudTop: -9999, cloudSoft: 1,
    light: 1.9, lightCol: 0xcfe2e6, hemi: [0x8fa9b8, 0x1e2c33, 1.7], exposure: 1.15, rays: .22, sat: .92, tint: [.97, 1.01, 1.02], lift: [.002, .006, .009], disk: 0, env: 1.0,
  },
  orbit: {
    mode: 2, sun: V(.2, .125, -1), sunCol: C(0xffeedd).multiplyScalar(4.4), zen: C(0x02040c), hor: C(0x1d3c78).multiplyScalar(.45), horSun: C(0x5a7ec8).multiplyScalar(.6),
    shade: C(0), amb: C(0), slab: [0, 1], cover: 0, fog: .00055, cloudTop: -9999, cloudSoft: 1,
    light: 4.6, lightCol: 0xffe6cc, hemi: [0x7f9ae0, 0x27407c, 1.7], exposure: 1.05, rays: .3, sat: 1.06, tint: [1, 1, 1.03], lift: [.003, .004, .012], disk: 90, env: .8,
  },
};
for (const k in LOOKS) { const l = LOOKS[k]; l.sun.normalize(); l.key = k; }

export class Sky {
  constructor(renderer, vol, n2) {
    this.renderer = renderer;
    const u = this.u = {
      uInvProj: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Matrix4() }, uCamPos: { value: V() }, uTime: { value: 0 }, uVol: { value: vol }, uN: { value: n2 },
      uSun: { value: V() }, uSunCol: { value: C(0) }, uZen: { value: C(0) }, uHor: { value: C(0) }, uHorSun: { value: C(0) }, uShade: { value: C(0) }, uAmb: { value: C(0) },
      uSlab: { value: new THREE.Vector2() }, uCover: { value: 0 }, uFlash: { value: 0 }, uFlashPos: { value: V() },
    };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    // 物体を背景へ溶かすための共有ユニフォーム
    this.air = { uBg: { value: this.rt.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uFog: { value: .001 }, uCloud: { value: new THREE.Vector2(-9999, 1) }, uFlash: u.uFlash };
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.mats = {}; this.steps = 48;
    this.backdrop = new THREE.Mesh(this.quad.geometry, new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, vertexShader: VS, uniforms: { ...u, uBg: { value: this.rt.texture }, uPx: { value: new THREE.Vector2() }, uDisk: { value: 0 }, uStars: { value: 0 } },
      fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D uBg; uniform vec2 uPx; uniform float uDisk,uStars,uTime; uniform mat4 uInvProj,uCam; uniform vec3 uSun,uSunCol;
      float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      void main(){
        vec4 c=texture2D(uBg,vUv)*.28; vec2 o=uPx*1.1;
        c*=.72; c+=.13*(texture2D(uBg,vUv+vec2(o.x,o.y*.4))+texture2D(uBg,vUv+vec2(-o.x,-o.y*.4))+texture2D(uBg,vUv+vec2(-o.x*.4,o.y))+texture2D(uBg,vUv+vec2(o.x*.4,-o.y))); o*=1.9; c+=.07*(texture2D(uBg,vUv+o)+texture2D(uBg,vUv-o)+texture2D(uBg,vUv+vec2(o.x,-o.y))+texture2D(uBg,vUv+vec2(-o.x,o.y)));
        vec4 v=uInvProj*vec4(vUv*2.-1.,1.,1.); vec3 rd=normalize((uCam*vec4(normalize(v.xyz/v.w),0.)).xyz);
        float mu=dot(rd,uSun); c.rgb+=uSunCol*uDisk*.25*smoothstep(.99965,.9998,mu)*c.a*c.a;
        if(uStars>0.){ vec3 q=rd*260.,i=floor(q),f=fract(q)-.5; float r=h3(i); float s=smoothstep(.985,1.,r)*smoothstep(.34,.0,length(f));
          vec3 q2=rd*110.+7.; vec3 i2=floor(q2); float r2=h3(i2); s+=3.*smoothstep(.996,1.,r2)*smoothstep(.22,.0,length(fract(q2)-.5));
          c.rgb+=mix(vec3(.6,.75,1.),vec3(1.,.85,.7),fract(r*91.))*s*uStars*c.a; }
        gl_FragColor=vec4(c.rgb,1.);
      }`,
    }));
    this.backdrop.frustumCulled = false; this.backdrop.renderOrder = -1000;
  }
  setLook(l) {
    this.look = l; const u = this.u;
    u.uSun.value.copy(l.sun); u.uSunCol.value.copy(l.sunCol); u.uZen.value.copy(l.zen); u.uHor.value.copy(l.hor); u.uHorSun.value.copy(l.horSun);
    u.uShade.value.copy(l.shade); u.uAmb.value.copy(l.amb); u.uSlab.value.set(...l.slab); u.uCover.value = l.cover;
    this.air.uFog.value = l.fog; this.air.uCloud.value.set(l.cloudTop, l.cloudSoft);
    const b = this.backdrop.material.uniforms; b.uDisk.value = l.disk; b.uStars.value = l.mode === 2 ? 2.2 : 0;
    this._mat();
  }
  _mat() {
    const k = this.look.mode + ':' + this.steps;
    this.quad.material = this.mats[k] ||= new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { MODE: this.look.mode, STEPS: this.steps }, uniforms: this.u, vertexShader: VS, fragmentShader: FRAG });
  }
  resize(w, h, scale, steps) {
    const W = Math.max(8, Math.round(w * scale)), H = Math.max(8, Math.round(h * scale));
    this.rt.setSize(W, H); this.air.uRes.value.set(w, h); this.backdrop.material.uniforms.uPx.value.set(1 / W, 1 / H);
    this.steps = steps; if (this.look) this._mat();
  }
  render(camera, time) {
    const u = this.u; u.uInvProj.value.copy(camera.projectionMatrixInverse); u.uCam.value.copy(camera.matrixWorld); u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld); u.uTime.value = time;
    this.renderer.setRenderTarget(this.rt); this.renderer.render(this.scene, this.cam);
  }
  // 金属の映り込み用の環境マップ
  makeEnv() {
    const s = new THREE.Scene(), l = this.look;
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: this.u, vertexShader: 'varying vec3 vD; void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vD; ${SKY_FN} uniform vec3 uG; void main(){vec3 d=normalize(vD); vec3 c=skyColor(d); vec3 g=uAmb*1.6+uShade+uHor*.25; c=mix(c,g,smoothstep(.02,-.25,d.y)); gl_FragColor=vec4(min(c,vec3(14.)),1.);}`,
    });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), m));
    const p = new THREE.PMREMGenerator(this.renderer), t = p.fromScene(s, .02, .1, 50).texture; p.dispose(); return t;
  }
}
