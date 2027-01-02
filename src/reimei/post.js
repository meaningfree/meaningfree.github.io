// ポストエフェクト: ブルーム / 光芒 / 衝撃波の歪み / 放射ブラー / 色収差 / トーンマップ
import * as THREE from 'three';
const VS = `varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const mk = (fs, uniforms) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms });
const LV = 6;
export class Post {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.mips = [...Array(LV)].map(() => new THREE.WebGLRenderTarget(4, 4, o)); this.ups = [...Array(LV - 1)].map(() => new THREE.WebGLRenderTarget(4, 4, o));
    this.ray = new THREE.WebGLRenderTarget(4, 4, o);
    const t = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() });
    this.down = mk(`uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(vec2 o){vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(60.)); return c/(1.+first*max(c.r,max(c.g,c.b))*.06);}
      void main(){ vec3 a=s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)); vec3 b=s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)); vec3 c=s(vec2(0,-2))+s(vec2(0,2))+s(vec2(-2,0))+s(vec2(2,0));
      vec3 o=a*.125+b*.03125+c*.0625+s(vec2(0))*.125; if(first>.5){float l=max(o.r,max(o.g,o.b)); o*=smoothstep(.7,2.2,l);} gl_FragColor=vec4(o,1.);} `, { t: t(), px: v2(), first: { value: 0 } });
    this.up = mk(`uniform sampler2D t,t2; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++) c+=texture2D(t,vUv+vec2(x,y)*px).rgb*float((2-abs(x))*(2-abs(y))); gl_FragColor=vec4(texture2D(t2,vUv).rgb+c/16.*.92,1.);} `, { t: t(), t2: t(), px: v2() });
    this.rays = mk(`uniform sampler2D t; uniform vec2 sun; uniform float asp; void main(){ vec2 d=(sun-vUv)/22.; vec2 p=vUv; float w=1.; vec3 c=vec3(0.); for(int i=0;i<22;i++){ vec2 q=(p-sun)*vec2(asp,1.); c+=min(texture2D(t,clamp(p,0.,1.)).rgb,vec3(8.))*w*smoothstep(.34,.06,length(q)); w*=.94; p+=d; } gl_FragColor=vec4(c/12.,1.);} `, { t: t(), sun: v2(), asp: { value: 1 } });
    this.u = {
      t: t(), tb: t(), tr: t(), uRay: { value: 0 }, uBloom: { value: .075 }, uExp: { value: 1 }, uSat: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: new THREE.Vector3() }, uAsp: { value: 1 }, uTime: { value: 0 },
      uBlur: { value: 0 }, uCA: { value: 0 }, uHurt: { value: 0 }, uFade: { value: 0 }, uWhite: { value: 0 }, uBar: { value: 0 }, uC: { value: new THREE.Vector2(.5, .5) }, uSh: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, px: v2(),
    };
    this.final = mk(/* glsl */`
      uniform sampler2D t,tb,tr; uniform float uRay,uBloom,uExp,uSat,uAsp,uTime,uBlur,uCA,uHurt,uFade,uWhite,uBar; uniform vec3 uTint,uLift; uniform vec2 uC,px; uniform vec4 uSh[4];
      vec3 aces(vec3 x){ const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777); const mat3 b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
        x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
      void main(){
        vec2 uv=vUv; 
        for(int i=0;i<4;i++){ vec4 s=uSh[i]; if(s.w>0.){ vec2 d=(vUv-s.xy)*vec2(uAsp,1.); float l=length(d); float w=.05+s.z*.12; float k=smoothstep(w,0.,abs(l-s.z)); uv-=normalize(d+1e-5)/vec2(uAsp,1.)*k*s.w*.045; } }
        vec2 c=uv-uC; float r2=dot(c*vec2(uAsp,1.)*.8,c*vec2(uAsp,1.)*.8); float ca=uCA*.012*r2*3.+.0009*r2;
        vec3 col;
        col.r=texture2D(t,uv-c*ca*2.).r; col.g=texture2D(t,uv).g; col.b=texture2D(t,uv+c*ca*2.).b;
        if(uBlur>.001){ float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23))+uTime)*43758.5); vec3 b=vec3(0.); float m=smoothstep(.03,.5,r2); for(int i=0;i<9;i++){ b+=min(texture2D(t,uv-c*(float(i)+j)/9.*uBlur*.16*m).rgb,vec3(20.)); } col=mix(col,b/9.,m); }
        col+=texture2D(tb,uv).rgb*uBloom+texture2D(tr,uv).rgb*uRay;
        col*=uExp*uTint; float vg=1.-smoothstep(.1,1.25,r2*1.5)*.55; col*=vg;
        col=aces(col); float l=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(l),col,uSat); col=col+uLift*(1.-col);
        col=mix(col,vec3(.85,.05,.04)*(.25+l),uHurt*smoothstep(.05,.6,r2));
        col=pow(max(col,0.),vec3(1./2.2));
        col+=(fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;
        col=mix(col,vec3(1.,.97,.92),uWhite); col*=1.-uFade;
        gl_FragColor=vec4(col,1.);
      }`, this.u);
  }
  setSize(w, h, samples) {
    if (!this.rt || this.rt.samples !== samples) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples }); }
    this.rt.setSize(w, h); this.u.uAsp.value = this.rays.uniforms.asp.value = w / h; this.u.px.value.set(1 / w, 1 / h);
    let a = w, b = h; for (let i = 0; i < LV; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips[i].setSize(a, b); if (i < LV - 1) this.ups[i].setSize(a, b); }
    this.ray.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
  }
  pass(m, rt) { this.quad.material = m; this.r.setRenderTarget(rt); this.r.render(this.scene, this.cam); }
  render(scene, camera, sunNdc, rayAmt) {
    const r = this.r; r.setRenderTarget(this.rt); r.render(scene, camera);
    let src = this.rt;
    for (let i = 0; i < LV; i++) { const u = this.down.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; this.pass(this.down, this.mips[i]); src = this.mips[i]; }
    for (let i = LV - 2; i >= 0; i--) { const u = this.up.uniforms; u.t.value = src.texture; u.t2.value = this.mips[i].texture; u.px.value.set(1 / src.width, 1 / src.height); this.pass(this.up, this.ups[i]); src = this.ups[i]; }
    this.u.uRay.value = rayAmt;
    if (rayAmt > .01) { this.rays.uniforms.t.value = this.mips[2].texture; this.rays.uniforms.sun.value.set(sunNdc.x * .5 + .5, sunNdc.y * .5 + .5); this.pass(this.rays, this.ray); }
    this.u.t.value = this.rt.texture; this.u.tb.value = src.texture; this.u.tr.value = this.ray.texture; this.pass(this.final, null);
  }
}
