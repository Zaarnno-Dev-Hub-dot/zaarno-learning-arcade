// The record itself, the room around it, and everything that rides in the groove.
import * as THREE from 'three'; import { part, mats, tinted, col, eyeTex, canvasTex } from './kit.js'; import { LANE } from './chart.js';
export const PITCH = 10, ROUT = 236, RIN = 104, RLABEL = 84, DS = 0.45;
const V3 = THREE.Vector3;
export const floorY = x => .16 * Math.min(3, Math.abs(x)) ** 2;
const LANEC = ['#ff4f9c', '#ffd23c', '#38dcff'];

const ENVLIB = `
uniform sampler2D uEnv; uniform float uYaw;
vec3 envAt(vec3 d,float lod){ float c=cos(uYaw),s=sin(uYaw); d=vec3(c*d.x-s*d.z,d.y,s*d.x+c*d.z); return textureLod(uEnv,vec2(atan(d.x,-d.z)*.1591549+.5,asin(clamp(d.y,-1.,1.))*.3183099+.5),lod).rgb; }`;
const GROOVE = `
uniform highp sampler2D uSong; uniform float uS,uR; uniform vec4 uGap[5];
vec4 tx(float i){ i=max(i,0.); return texelFetch(uSong,ivec2(int(mod(i,1024.)),int(i/1024.)),0); }
vec4 song(float s){ float u=max(s/${DS.toFixed(3)},0.),i=floor(u),f=u-i; vec4 a=tx(i-1.),b=tx(i),c=tx(i+1.); return mix(mix(a,b,.5+.5*f),mix(b,c,.5*f),f); }
float lapS(float x,float s){ return s-floor(x/${PITCH.toFixed(1)}+.5)*6.2831853*uR; }
float cutAt(float x,float s,out float rim){ float c=0.; rim=0.; float j=sin(x*1.3)*.55+sin(x*3.1+1.)*.28+sin(x*7.7)*.12; for(int i=0;i<5;i++){ float a=uGap[i].x+j*uGap[i].z,b=uGap[i].y+(j*.8+.3*sin(x*2.3))*uGap[i].z; float k=smoothstep(a-.05,a+.35,s)*(1.-smoothstep(b-.35,b+.05,s)); c=max(c,k); rim=max(rim,max(exp(-abs(s-a)*1.6),exp(-abs(s-b)*1.6))*step(.01,uGap[i].z)); } return c; }
float H(float x,float s0,out vec4 e,out float wall){
  float k=floor(x/${PITCH.toFixed(1)}+.5),l=x-k*${PITCH.toFixed(1)},s=s0-k*6.2831853*uR; e=song(s);
  float al=abs(l),w=smoothstep(2.3,3.7,al),wb=(sin(s*.52+k*1.7)*.42+sin(s*1.27+k)*.24+(e.r-.35)*.9)*(.25+e.b)*w; al=abs(l+wb*sign(l)*.7); wall=smoothstep(2.6,4.05,al);
  float h=.16*pow(min(al,3.),2.)+wall*(.35+1.25*e.b)+wall*(1.-smoothstep(4.2,5.,al))*(e.r*.55+e.g*.35*sin(s*4.1));
  return h; }`;

const halo0 = () => canvasTex(128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 1, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(.18, 'rgba(255,255,255,.30)'); q.addColorStop(.5, 'rgba(255,255,255,.07)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
export class World {
  constructor(J, env, pano) {
    this.scene = new THREE.Scene(); this.J = J; this.r = ROUT; this.s = 0; this.yaw = 0; this.total = 6000; this.beat = 0; this.tmp = new V3();
    const M = mats(); this.u = {
      uEnv: { value: env }, uYaw: { value: 0 }, uSong: { value: null }, uS: { value: 0 }, uR: { value: ROUT }, uGap: { value: Array.from({ length: 5 }, () => new THREE.Vector4(-99, -99, 0, 0)) }, uBeat: { value: 0 }, uT: { value: 0 }, uA: { value: col('#ff3d9a') }, uB: { value: col('#33d6ff') }, uMood: { value: col('#ffffff') },
      uSph: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, -50, 0, 1)) }, uSphC: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) }, uNeedle: { value: new THREE.Vector4(0, 0, 20, 0) }, uFog: { value: 1 }, uPano: { value: pano }, uFlash: { value: 0 }, uL1: { value: col('#f26b0d') }, uTier: { value: 0 }, uL2: { value: col('#f22e0d') },
    };
    // ---- vinyl
    const xs = [], ss = []; for (let x = -7; x <= 7.01; x += .28) xs.push(x); for (let x = 7.6, d = .6; x < 74; x += d, d = Math.min(1.25, d * 1.05)) { xs.push(x); xs.push(-x); } xs.sort((a, b) => a - b); for (let a = -34, d = .7; a < 225; a += d) { ss.push(a); d = a < -12 ? .9 : a < 60 ? .55 : Math.min(3, d * 1.035); }
    const P = new Float32Array(xs.length * ss.length * 3), ix = []; ss.forEach((a, i) => xs.forEach((x, j) => { const o = (i * xs.length + j); P[o * 3] = x; P[o * 3 + 2] = a; if (i < ss.length - 1 && j < xs.length - 1) ix.push(o, o + 1, o + xs.length, o + 1, o + xs.length + 1, o + xs.length); })); const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setIndex(ix);
    this.vinyl = new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide,
      vertexShader: `precision highp float; precision highp int; ${GROOVE}
varying vec2 vG; varying vec3 vW; varying float vPhi,vCut;
void main(){ float x=position.x,a=position.z,s=uS+a; vec4 e; float w,rim; float h=H(x,s,e,w),c=cutAt(x,s,rim); float rad=uR+x; if(rad<${RLABEL.toFixed(1)}) h=.9; if(rad>${(ROUT + 22).toFixed(1)}) h-=(rad-${(ROUT + 22).toFixed(1)})*3.; h-=c*15.; float ph=a/uR; vec3 p=vec3(-uR+rad*cos(ph),h,-rad*sin(ph)); vG=vec2(x,s); vPhi=ph; vCut=c; vec4 q=modelMatrix*vec4(p,1.); vW=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }`,
      fragmentShader: `precision highp float; precision highp int; ${GROOVE} ${ENVLIB}
uniform float uBeat,uT,uFog,uFlash; uniform vec3 uA,uB,uMood,uL1,uL2; uniform float uTier; uniform vec4 uSph[10],uSphC[10],uNeedle; varying vec2 vG; varying vec3 vW; varying float vPhi,vCut;
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
void main(){
  float x=vG.x,s=vG.y,rad=uR+x; if(rad>${(ROUT + 23.5).toFixed(1)}) discard; vec3 Vv=cameraPosition-vW; float dist=length(Vv); Vv/=dist;
  float ep=.04+dist*.0022; vec4 e,e2; float w,w2,rim; float h0=H(x,s,e,w),hx=H(x+ep,s,e2,w2),hs=H(x,s+ep,e2,w2); float dx=(hx-h0)/ep,ds=(hs-h0)/ep;
  float l=x-floor(x/${PITCH.toFixed(1)}+.5)*${PITCH.toFixed(1)}, al=abs(l);
  float lines=l*17., fw=fwidth(lines)*2.; dx+=(sin(lines*2.)*.6+sin(lines*5.1)*.4*(1.-smoothstep(.3,1.,fw)))*.055*(1.-smoothstep(.7,2.2,fw))*(1.-.5*w);
  float dust=ns(vec2(x*9.,s*2.3)); dx+=(dust-.5)*.03; ds+=(ns(vec2(x*3.,s*5.))-.5)*.018;
  float cp=cos(vPhi),sp=sin(vPhi); vec3 X=vec3(cp,0.,-sp),T=vec3(-sp,0.,-cp); bool lab=rad<${RLABEL.toFixed(1)}; if(lab){dx=0.;ds=0.;}
  vec3 N=normalize(vec3(0,1,0)-X*dx-T*ds); if(dot(N,Vv)<0.02) N=normalize(N+Vv*(.04-dot(N,Vv)));
  float nv=max(dot(N,Vv),0.); vec3 R=reflect(-Vv,N); R.y=abs(R.y);
  // light stretches across the grooves the way it does on a real record
  vec3 rf=vec3(0.); float lod=1.2+dist*.012; rf+=envAt(R,lod)*.36; for(int i=0;i<2;i++){ float k=i==0?.16:.42; float we=i==0?.20:.12; vec3 a=reflect(-Vv,normalize(N+X*k)),b=reflect(-Vv,normalize(N-X*k)); a.y=abs(a.y); b.y=abs(b.y); rf+=(envAt(a,lod+1.)+envAt(b,lod+1.))*we; }
  float fr=.042+.80*pow(1.-nv,4.6); float lum=dot(rf,vec3(.3,.5,.2)); rf=mix(rf,rf*uMood*1.25,.55);
  vec3 iri=.5+.5*cos(6.2831*(dot(R,X)*1.5+dot(Vv,X)*.9+vec3(0.,.33,.67))+rad*.05);
  vec3 c=vec3(.0055,.004,.009)+rf*fr*.80+iri*(.004+lum*.030)*(.35+.65*(1.-w))*uMood;
  float sh=1.; vec3 add=vec3(0.);
  for(int i=0;i<10;i++){ vec4 q=uSph[i]; if(q.y<-20.) continue; vec3 d=q.xyz-vW; float g=length(d.xz); sh*=1.-.82*exp(-g*g/(q.w*q.w*.95))*clamp(1.-(d.y-q.w)/3.6,0.,1.); float b=dot(d,R); if(b>0.){ float dd=sqrt(max(dot(d,d)-b*b,0.)); float k=smoothstep(q.w*1.15,q.w*.55,dd)*exp(-b*.10); add+=(uSphC[i].rgb*(.5+.5*uSphC[i].a)-rf*fr*.5)*k*(fr*1.6+.12)*(1.-uSphC[i].a)+uSphC[i].rgb*uSphC[i].a*k*(fr+.18); } if(uSphC[i].a>.5) add+=uSphC[i].rgb*uSphC[i].a*.035/(1.+dot(d,d)*.6)*max(dot(N,normalize(d)),0.)*6.; }
  c=c*sh+add;
  bool mine=abs(x)<${(PITCH / 2).toFixed(1)}; float near=1.-smoothstep(70.,190.,dist);
  // glowing song line along both lips, beat marks across, lane threads
  vec3 lipc=x<0.?uA:uB; float lip=exp(-pow((al-4.35)/.075,2.)); c+=lipc*lip*(mine?(.28+1.5*e.r*e.b+.9*uBeat):.05*e.r)*(.4+.6*near)*(1.+uTier*.45);
  if(mine){ float bar=e.a>.75?1.:0.; float bt=smoothstep(.22,.55,e.a); c+=mix(uB,uA,.5+.5*sin(s*.02))*bt*(.05+.20*bar)*(1.-w)*(.35+.65*smoothstep(3.4,.4,al))*(.5+uBeat*.6)*(1.+uTier*.35); float ln=exp(-pow((abs(abs(x)-${(LANE / 2).toFixed(2)}))/.035,2.)); c+=vec3(.8,.6,1.)*ln*.045*near; }
  // heat trail where the needle has just been
  float a=s-uS, na=-uNeedle.z; if(mine&&a<na+.4){ float t=exp((a-na)*.10)*exp(-al*al*2.2)*uNeedle.w; c+=vec3(2.6,.75,.14)*t; }
  c+=vec3(1.,.42,.12)*uNeedle.w*.9*exp(-length(vec2(x-uNeedle.x,(a-na)))*.30)*(.10+fr);
  // scratches: raw edges, and the sound glowing far below
  float ct=cutAt(x,s,rim); float dp=clamp((-vW.y)/13.,0.,1.); if(vCut>.02||vW.y<-.6){ float n=ns(vec2(x*.8+uT*.5,s*.8-uT*.9))*.6+ns(vec2(x*2.3-uT,s*2.1))*.4; vec3 hot=mix(uA*.6,vec3(1.,.55,.12),smoothstep(.42,.75,n)); float vn=pow(1.-abs(n-.5)*2.,7.); c*=1.-.6*smoothstep(.0,.35,dp+vCut*.3); c=mix(c*.45,uA*uA*.16+hot*(.06+.75*vn*vn+1.6*pow(n,6.)*3.)*(.7+uBeat*.8),smoothstep(.25,.98,dp)); c+=uA*.03*(1.-dp)*step(.3,-vW.y); }
  c+=mix(uA,vec3(1.,.8,.5),.4)*rim*(.40*(1.-smoothstep(0.,.10,vCut))+.05)*(.5+uBeat)*near;
  if(lab){ float an=atan(vW.z,vW.x+uR); float ray=step(0.,sin((an+uYaw)*18.)); c=mix(uL1,uL2,ray)*.5; if(rad>${(RLABEL - 2).toFixed(1)}) c=vec3(.95,.85,.6)*.6; }
  vec3 hd=normalize(vec3(vW.x-cameraPosition.x,.0,vW.z-cameraPosition.z)); vec3 hz=envAt(normalize(hd+vec3(0.,.10,0.)),4.5)*uMood; c=mix(c,hz*.75,(1.-exp(-pow(dist/175.,2.2)))*uFog); c+=uFlash*uA*.4;
  gl_FragColor=vec4(min(c,vec3(24.)),1.); }`,
    })); this.vinyl.frustumCulled = false; this.scene.add(this.vinyl);
    // ---- the room
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.BackSide, depthWrite: false, depthTest: false, vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: `uniform sampler2D uPano; uniform float uYaw,uBeat,uFlash; uniform vec3 uMood,uA; varying vec3 vD; void main(){ vec3 d=normalize(vD); float c=cos(uYaw),s=sin(uYaw); d=vec3(c*d.x-s*d.z,d.y,s*d.x+c*d.z); float u=atan(d.x,-d.z)*.1591549+.5; float v=(asin(d.y)*57.29578+8.)/98.; vec2 q=vec2(u,clamp(v,0.,1.)); vec3 t=textureLod(uPano,q,0.).rgb; float l=max(t.r,max(t.g,t.b)); t=t*t*(1.6-.6*t); t*=(1.+1.1*smoothstep(.6,1.,l)*(.4+.9*uBeat))*mix(vec3(1.),uMood,.6); gl_FragColor=vec4(t*.62+uFlash*uA*.3,1.); }` })); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
    // ---- lights for the solid things
    this.key = new THREE.DirectionalLight('#ffd8c8', 1.7); this.key.position.set(-4, 8, 6); this.rim = new THREE.DirectionalLight('#62c8ff', 1.5); this.rim.position.set(6, 4, -7); this.hemi = new THREE.HemisphereLight('#ff9ae0', '#2a1040', .55); this.fire = new THREE.PointLight('#ff8a30', 0, 40, 1.6); this.scene.add(this.key, this.rim, this.hemi, this.fire);
    this.pool(M);
  }
  pool(M) {
    const J = this.J.props, S = this.scene; const { G: ng } = J.note.gem.G ? J.note.gem : (part(J, 'note'), J.note.gem);
    this.notes = new THREE.InstancedMesh(ng, M.gem.clone(), 90); this.notes.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vColor.rgb*1.6;'); }; this.notes.frustumCulled = false; S.add(this.notes); this.notes.setColorAt(0, col('#fff'));
    this.halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: halo0(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), 90); this.halos.frustumCulled = false; this.halos.renderOrder = 4; this.halos.setColorAt(0, col('#fff')); S.add(this.halos);
    const halo = canvasTex(128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(.25, 'rgba(255,255,255,.28)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); }); this.halo = halo;
    // fur: many thin shells around one soft shape
    part(J, 'bunny'); const bg = J.bunny.fur.G, SH = 13, NB = 10; this.NB = NB; this.SH = SH; const fg = new THREE.InstancedBufferGeometry(); fg.index = bg.index; fg.setAttribute('position', bg.attributes.position); fg.setAttribute('normal', bg.attributes.normal); fg.instanceCount = NB * SH; const sh = new Float32Array(NB * SH), id = new Float32Array(NB * SH); for (let i = 0; i < NB; i++) for (let k = 0; k < SH; k++) { sh[i * SH + k] = k / (SH - 1); id[i * SH + k] = i; } fg.setAttribute('aS', new THREE.InstancedBufferAttribute(sh, 1)); fg.setAttribute('aI', new THREE.InstancedBufferAttribute(id, 1));
    this.bm = Array.from({ length: NB }, () => new THREE.Matrix4()); this.bc = Array.from({ length: NB }, () => new THREE.Vector4(.6, .5, .7, 0)); const fu = { ...this.u, uM: { value: this.bm }, uC: { value: this.bc }, uFire: { value: new THREE.Vector4() } }; this.fu = fu;
    this.fur = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: fu, side: THREE.DoubleSide, vertexShader: `uniform mat4 uM[${NB}]; uniform vec4 uC[${NB}]; uniform float uT; attribute float aS,aI; varying vec3 vO,vN,vW; varying float vS; varying vec4 vC; void main(){ int i=int(aI+.5); mat4 m=uM[i]; vC=uC[i]; vO=position; vS=aS; vec3 n=normal; float len=.19*(1.+.25*sin(aI*7.)); vec3 g=vec3(sin(uT*2.+aI)*.05,-.10,.03); vec3 p=position+n*len*aS+g*aS*aS; vec4 w=m*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(m)*(n+g*aS)); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `${ENVLIB} uniform vec3 uMood; uniform vec4 uFire; varying vec3 vO,vN,vW; varying float vS; varying vec4 vC; float h3(vec3 p){ return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.54); }
void main(){ vec3 q=vO*27.; vec3 b=floor(q); float best=0.,tone=.5; vec3 f=q-b; for(int i=0;i<4;i++){ vec3 o=i==0?vec3(0.):i==1?vec3(sign(f.x-.5),0,0):i==2?vec3(0,sign(f.y-.5),0):vec3(0,0,sign(f.z-.5)); vec3 c=b+o; float h=h3(c); float d=length(q-(c+.2+.6*vec3(h,h3(c+3.),h3(c+7.)))); float hgt=.55+.45*h; float k=step(d,.62*sqrt(max(0.,1.-vS/hgt))); if(k>best){best=k;tone=h;} } if(vS>.02&&best<.5) discard;
 vec3 N=normalize(vN),V=normalize(cameraPosition-vW); float ao=(.16+.95*vS)*(.72+.56*tone); vec3 amb=envAt(normalize(N+vec3(0,.6,0)),5.5)*1.5+vec3(.05,.03,.07); float k1=max(dot(N,normalize(vec3(-.4,.8,.6))),0.),k2=pow(1.-abs(dot(N,V)),2.5); vec3 fd=uFire.xyz-vW; float fl=uFire.w/(1.+dot(fd,fd)*.05)*(.35+.65*max(dot(N,normalize(fd)),0.)); vec3 c=vC.rgb*(amb*uMood+k1*vec3(.95,.72,.75)+fl*vec3(1.,.42,.12))*ao; c+=k2*(envAt(N,3.)*.9+vec3(.10,.10,.2))*ao; gl_FragColor=vec4(c,1.); }` })); this.fur.frustumCulled = false; S.add(this.fur);
    const em = new THREE.MeshPhysicalMaterial({ map: eyeTex('#ff3b30', '#5a0a10'), roughness: .1, clearcoat: 1 }), eg = new THREE.SphereGeometry(.20, 20, 14), mg = new THREE.SphereGeometry(.17, 18, 12), tg = new THREE.BoxGeometry(.13, .12, .05), brg = new THREE.CapsuleGeometry(.035, .20, 3, 8).rotateZ(Math.PI / 2);
    this.faces = Array.from({ length: NB }, () => { const g = new THREE.Group(); g.eyes = [-1, 1].map(sx => { const e = new THREE.Mesh(eg, em); e.position.set(sx * .215, .16, .66); g.add(e); const b = new THREE.Mesh(brg, M.black); b.position.set(sx * .23, .41, .76); b.rotation.z = sx * .45; g.add(b); return e; }); g.mouth = new THREE.Mesh(mg, M.mouth); g.mouth.position.set(0, -.17, .72); g.mouth.scale.set(1, .75, .5); const t = new THREE.Mesh(tg, M.teeth); t.position.set(0, -.085, .82); g.add(g.mouth, t); g.matrixAutoUpdate = false; S.add(g); return g; });
    // jump ridges, duck yarn, gold, rings
    const shg = (part(J, 'shard'), J.shard.shard.G); this.ridge = Array.from({ length: 6 }, () => { const g = new THREE.Group(), m = M.shard.clone(); for (const x of [-3.0, -1.5, 0, 1.5, 3.0]) { const o = new THREE.Mesh(shg, m); o.position.set(x, floorY(x) - .05, 0); o.rotation.z = Math.atan(.32 * x) * .8; o.scale.setScalar(.92); g.add(o); } const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const x = -3.6 + i * .6; return new V3(x, floorY(x) + .28 + (i % 2 ? .22 : -.04), .16); })), 40, .045, 5), new THREE.MeshBasicMaterial({ color: col('#ff8a30').multiplyScalar(4) })); g.add(l); g.m = m; S.add(g); return g; });
    const strand = (o, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => { const u = i / 59, x = -4.6 + 9.2 * u, a = u * 34 + o; return new V3(x, 2.62 - .42 * Math.sin(u * Math.PI) + Math.cos(a) * r, Math.sin(a) * r); })), 150, .15, 7); const yg = [0, 2.094, 4.188].map(o => strand(o, .16)), ym = ['#ff4f9c', '#fff2e0', '#ff4f9c'].map(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .9, sheen: 1, sheenColor: col('#ffffff'), sheenRoughness: .5, emissive: c, emissiveIntensity: .28 })); const tuft = new THREE.TubeGeometry(new THREE.LineCurve3(new V3(), new V3(0, -.42, 0)), 1, .10, 6);
    this.yarn = Array.from({ length: 5 }, () => { const g = new THREE.Group(); yg.forEach((y, i) => g.add(new THREE.Mesh(y, ym[i]))); for (let i = 0; i < 9; i++) { const u = (i + 1) / 10, o = new THREE.Mesh(tuft, ym[i % 2]); o.position.set(-4.6 + 9.2 * u, 2.52 - .42 * Math.sin(u * Math.PI), 0); o.rotation.z = Math.sin(i * 9) * .3; g.add(o); } for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.CapsuleGeometry(.20, 2.2, 4, 10), M.wood); p.position.set(sx * 4.55, 1.9, 0); g.add(p); const b = new THREE.Mesh(new THREE.SphereGeometry(.30, 14, 10), M.red); b.position.set(sx * 4.55, 3.2, 0); g.add(b); } S.add(g); return g; });
    this.gold = Array.from({ length: 2 }, () => { const g = part(J, 'adapter'), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: col('#ffb030').multiplyScalar(1.4), blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(4); g.add(s); S.add(g); return g; });
    const rg = new THREE.TorusGeometry(1.55, .10, 10, 48), rg2 = new THREE.TorusGeometry(1.55, .035, 6, 48); this.rings = Array.from({ length: 14 }, () => { const g = new THREE.Group(); g.a = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: '#fff' })); g.b = new THREE.Mesh(rg2, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(g.a, g.b); S.add(g); return g; });
    // needle
    const N = this.J.needle; this.needle = new THREE.Group(); this.tip = part(N, 'tip'); this.cart = part(N, 'cart'); const turn = new THREE.Group(); turn.rotation.y = Math.PI; turn.add(this.tip, this.cart); turn.scale.setScalar(.80); this.needle.add(turn); this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: col('#ff8a30').multiplyScalar(3), blending: THREE.AdditiveBlending, depthWrite: false })); this.glow.scale.setScalar(5); this.glow.position.y = .3; this.needle.add(this.glow); S.add(this.needle);
    this.O = new THREE.Object3D();
  }
  /** cut the song into the vinyl: low, high, loudness and beat marks along the distance travelled */
  cut(ch, h) {
    const n = Math.ceil((ch.sAt(ch.len) + 300) / DS), rows = Math.ceil(n / 1024) + 1, D = new Uint8Array(1024 * rows * 4); let ti = 0; const stepT = 1 / 240;
    for (let i = 0; i < n; i++) { const s = i * DS; while (ti < ch.len + 6 && ch.sAt(ti) < s) ti += stepT; const k = Math.min(h.n - 1, Math.round(ti * 100)); D[i * 4] = 255 * (h.lo[k] || 0); D[i * 4 + 1] = 255 * (h.hi[k] || 0); D[i * 4 + 2] = 255 * Math.min(1, h.loud(ti)); }
    for (const [t, q] of ch.beats) { const u = ch.sAt(t) / DS, i = Math.floor(u); D[i * 4 + 3] = q ? 130 : 255; D[i * 4 + 7] = q ? 130 : 255; }
    const t = new THREE.DataTexture(D, 1024, rows, THREE.RGBAFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; this.u.uSong.value?.dispose(); this.u.uSong.value = t; this.ch = ch; this.total = ch.total;
  }
  /** put something at `a` ahead, `x` across */
  place(o, a, x, y, extra = 0) { const p = a / this.r, q = this.r + x; o.position.set(-this.r + q * Math.cos(p), y, -q * Math.sin(p)); o.rotation.set(0, p + extra, 0); return o; }
  update(sim, s, T, dt, beat, f) {
    const u = this.u, ch = this.ch, O = this.O, prog = Math.max(0, Math.min(1, s / this.total)); this.r = ROUT - (ROUT - RIN) * prog; const ds = s - this.s; this.s = s; if (Math.abs(ds) < 60) this.yaw += ds / this.r; u.uYaw.value = this.yaw; u.uS.value = s; u.uR.value = this.r; u.uT.value = T; u.uBeat.value = beat; this.scene.environmentRotation.y = -this.yaw;
    const ev = ch.ev; let n = 0, b = 0, r = 0, h = 0, g = 0, o = 0; const gaps = []; for (const q of ch.flights) if (q.sb > s - 40 && q.sa < s + 240) gaps.push([q.sa, q.sb, 1]);
    const hide = f.hideEvents;
    let i0 = 0; if (!hide) { let lo = 0, hi = ev.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ev[m].s < s - 24) lo = m + 1; else hi = m; } i0 = lo; } const C = this._c ||= new THREE.Color();
    if (!hide) for (let i = i0; i < ev.length; i++) {
      const e = ev[i], a = e.s - s; if (a > 175) break; const lx = (e.l || 0) * LANE, fy = floorY(lx), grow = Math.min(1, (175 - a) / 30);
      if (e.k === 'n' && n < 90 && e.done !== 1) { const y = e.h === 1 ? 2.75 : e.h === 2 ? 3.3 : 1.02 + fy; this.place(O, a, lx * (e.h === 2 ? 1 : .95), y + Math.sin(T * 3 + e.i) * .07, Math.sin(T * 2 + e.i * .7) * .5); O.scale.setScalar((e.done === 2 ? .5 : 1.12 + beat * .16) * grow); O.updateMatrix(); this.notes.setMatrixAt(n, O.matrix); C.set(LANEC[(e.l || 0) + 1]); if (e.done === 2) C.multiplyScalar(.12); this.notes.setColorAt(n, C); O.rotation.set(0, a / this.r + Math.atan2(0, 1), 0); this.place(O, a, lx * (e.h === 2 ? 1 : .95), y, 0); O.scale.setScalar((e.done === 2 ? 0 : 2.1 + beat * .7) * grow * Math.min(1, Math.max(0, (a + 3) / 6))); O.updateMatrix(); this.halos.setMatrixAt(n, O.matrix); C.multiplyScalar(.55 * (1 - Math.min(1, Math.max(0, (a - 60) / 100)) * .6)); this.halos.setColorAt(n++, C); }
      else if (e.k === 'b' && b < this.NB && a > -14) { const F = this.faces[b], hit = e.done === 3 ? Math.min(1, (sim.t - e.t) * 1.6) : 0, sq = 1 + .10 * Math.sin(beat * 3.14) + e.z * .15; this.place(O, a, lx * 1.02 + hit * (e.l || 1) * 5, fy + .84 * sq + Math.abs(Math.sin((sim.t + e.z) * 5.2)) * .22 + hit * 5 * (1 - hit), hit * 9 + (e.l ? -e.l * .22 : 0)); O.rotation.z = Math.atan(.32 * lx) * .55; O.scale.set(1.08 / Math.sqrt(sq), 1.08 * sq, 1.08).multiplyScalar(grow * 1.02); O.updateMatrix(); this.bm[b].copy(O.matrix); const z = e.z; this.bc[b].set(.62 + .22 * z, .52 + .10 * Math.sin(z * 20), .74 - .10 * z, 0); F.matrix.copy(O.matrix); F.matrixWorldNeedsUpdate = true; F.visible = true; const ey = Math.max(-.5, Math.min(.5, (sim.x - lx) * .14)); F.eyes.forEach(q => q.rotation.set(-.05, ey, 0)); F.mouth.scale.y = .45 + .6 * beat; b++; }
      else if (e.k === 'r' && r < this.ridge.length) { const R = this.ridge[r++]; this.place(R, a, 0, 0); R.visible = true; R.scale.setScalar(grow); R.m.emissiveIntensity = .10 + beat * .35; if (e.done === 3) R.scale.y = .25; }
      else if (e.k === 'h' && h < this.yarn.length) { const Y = this.yarn[h++]; this.place(Y, a, 0, 0); Y.visible = true; Y.scale.setScalar(grow); if (e.done === 3) Y.rotation.x = 1; Y.position.y = Math.sin(T * 4 + e.i) * .05; }
      else if (e.k === 'g' && g < 2 && e.done !== 1) { const A = this.gold[g++]; this.place(A, a, lx, 2.7 + Math.sin(T * 3) * .1, T * 3); A.visible = true; A.scale.setScalar(.92 * grow); }
      else if (e.k === 'o' && o < this.rings.length && e.done !== 1 && a > -2) { const R = this.rings[o++], dtm = e.t - sim.t, c = e.done === 2 ? '#40304a' : '#36e0ff', hot = Math.max(0, 1 - Math.abs(dtm) / .2); this.place(R, a, 0, 3.55, 0); R.visible = true; R.scale.setScalar(grow); C.set(c).lerp(this._w ||= col('#ffffff'), hot * .7).multiplyScalar(e.done === 2 ? .3 : 1.6 + hot * 3); R.a.material.color.copy(C); R.b.material.color.copy(C); const k = Math.max(0, Math.min(1.4, dtm / .43)); R.b.scale.setScalar(1 + k * .9); R.b.visible = dtm < .6 && !e.done; }
      else if (e.k === 'k') gaps.push([e.sa, e.sb, .7]);
    }
    this.notes.count = n; this.notes.instanceMatrix.needsUpdate = true; if (this.notes.instanceColor) this.notes.instanceColor.needsUpdate = true; this.halos.count = n; this.halos.instanceMatrix.needsUpdate = true; if (this.halos.instanceColor) this.halos.instanceColor.needsUpdate = true; for (let i = b; i < this.NB; i++) { this.bm[i].makeScale(0, 0, 0); this.faces[i].visible = false; } this.fur.geometry.instanceCount = b * this.SH; this.fur.visible = b > 0; for (; r < this.ridge.length; r++) this.ridge[r].visible = false; for (; h < this.yarn.length; h++) this.yarn[h].visible = false; for (; g < 2; g++) this.gold[g].visible = false; for (; o < this.rings.length; o++) this.rings[o].visible = false;
    for (let i = 0; i < 5; i++) { const q = gaps[i]; u.uGap.value[i].set(...(q ? [q[0], q[1], q[2], 0] : [-999, -999, 0, 0])); }
    // needle
    const D = f.needleD, nx = f.needleX, jit = f.needleOn ? (Math.sin(T * 91) * .05 + Math.sin(T * 57) * .04) * (1 + beat) : 0; this.place(this.needle, -D, nx, f.needleY + jit); this.glow.material.color.set('#ff8a30').multiplyScalar(f.needleOn * (2 + beat * 2)); u.uNeedle.value.set(nx, 0, D, f.needleOn * (1 + beat * .5)); this.fire.position.copy(this.needle.position); this.fire.position.y += .9; this.fire.intensity = f.needleOn * (55 + 45 * beat); this.fu.uFire.value.set(this.fire.position.x, this.fire.position.y, this.fire.position.z, f.needleOn * 1.6);
    // reflections of the nearest things in the vinyl
    const Q = u.uSph.value, K = u.uSphC.value; let k = 0; const put = (p, y, rad, c, e) => { if (k < 10) { Q[k].set(p.x, y, p.z, rad); C.set(c); K[k++].set(C.r, C.g, C.b, e); } }; const dp = f.dotPos; put(dp, dp.y + 1.05, .62, f.dotCol || '#e01a22', 0); put(dp, dp.y + 1.95, .42, '#2a1c24', 0); put(this.needle.position, f.needleY + .5, .55, '#ff8a30', f.needleOn); if (f.needleOn) { K[2].x *= 9; K[2].y *= 9; K[2].z *= 9; } for (let i = 0; i < b && k < 7; i++) { const e = this.bm[i].elements; this.tmp.set(e[12], e[13], e[14]); if (this.tmp.lengthSq() < 5000) put(this.tmp, e[13], .85, '#9a86b8', 0); } for (let i = 0; i < n && k < 10; i++) { const m = this.notes.instanceMatrix.array; this.tmp.set(m[i * 16 + 12], m[i * 16 + 13], m[i * 16 + 14]); if (this.tmp.z < 3) { this.notes.getColorAt(i, C); Q[k].set(this.tmp.x, this.tmp.y, this.tmp.z, .42); K[k++].set(C.r * 2, C.g * 2, C.b * 2, .8); } } for (; k < 10; k++) Q[k].y = -50;
  }
}
// ---- sparks, bursts, confetti: one draw call of stretched quads
export class Sparks {
  constructor(scene, n = 700) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.l = new Float32Array(n); this.m = new Float32Array(n); this.g = new Float32Array(n); this.w = new Float32Array(n); this.c = new Float32Array(n * 3); this.k = new Float32Array(n);
    const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); G.setIndex([0, 1, 2, 0, 2, 3]); G.instanceCount = n; this.aP = new THREE.InstancedBufferAttribute(this.p, 3); this.aV = new THREE.InstancedBufferAttribute(this.v, 3); this.aC = new THREE.InstancedBufferAttribute(this.c, 3); this.aL = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); G.setAttribute('iP', this.aP); G.setAttribute('iV', this.aV); G.setAttribute('iC', this.aC); G.setAttribute('iL', this.aL);
    this.o = new THREE.Mesh(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `attribute vec3 iP,iV,iC,iL; varying vec3 vC; varying vec2 vQ; void main(){ vC=iC*iL.x; vQ=position.xy; vec4 a=viewMatrix*vec4(iP,1.),b=viewMatrix*vec4(iP-iV*iL.z,1.); vec2 d=b.xy-a.xy; float L=length(d); vec2 t=L>1e-4?d/L:vec2(0,1); vec2 n=vec2(-t.y,t.x)*iL.y; vec4 q=mix(a,b,position.y); q.xy+=n*position.x+t*(position.y-.5)*iL.y*1.5; if(iL.x<=0.) q=vec4(0,0,9,1); gl_Position=projectionMatrix*q; }`, fragmentShader: `varying vec3 vC; varying vec2 vQ; void main(){ float a=(1.-vQ.x*vQ.x)*(1.-pow(abs(vQ.y*2.-1.),3.)); gl_FragColor=vec4(vC*a*a,1.); }` })); this.o.frustumCulled = false; this.o.renderOrder = 5; scene.add(this.o); this.C = new THREE.Color();
  }
  add(x, y, z, vx, vy, vz, life, w, c, str = 3, grav = 14, k = .035) { const i = this.i = (this.i + 1) % this.n, j = i * 3; this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz; this.l[i] = this.m[i] = life; this.g[i] = grav; this.w[i] = w; this.k[i] = k; this.C.set(c).multiplyScalar(str); this.c[j] = this.C.r; this.c[j + 1] = this.C.g; this.c[j + 2] = this.C.b; }
  burst(p, n, sp, c, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.random() * 2 - 1, s = sp * (.3 + Math.random() * .9), q = Math.sqrt(1 - b * b); this.add(p.x, p.y, p.z, Math.cos(a) * q * s + (o.vx || 0), b * s + (o.vy || 2), Math.sin(a) * q * s + (o.vz || 0), (o.life || .5) * (.5 + Math.random()), o.w || .04, Array.isArray(c) ? c[i % c.length] : c, o.str || 3, o.g ?? 12, o.k ?? .035); } }
  /** dz: how far the world moved toward the camera this frame */
  update(dt, dz = 0) { const L = this.aL.array; for (let i = 0; i < this.n; i++) { const j = i * 3; if (this.l[i] > 0) { this.l[i] -= dt; this.v[j + 1] -= this.g[i] * dt; this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt + dz; if (this.p[j + 1] < .05 && this.g[i] > 5) { this.p[j + 1] = .05; this.v[j + 1] *= -.4; } } L[j] = Math.max(0, this.l[i] / (this.m[i] || 1)); L[j + 1] = this.w[i]; L[j + 2] = this.k[i]; } this.aP.needsUpdate = this.aV.needsUpdate = this.aC.needsUpdate = this.aL.needsUpdate = true; }
}
