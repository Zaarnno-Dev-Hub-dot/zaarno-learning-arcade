// Captain Crust: world building. Loads the baked models and makes the sea, sky, monsters and particles.
// Classic script (no modules) so it runs from the page's own files anywhere. Everything hangs off window.CC.
(function () {
'use strict';
const T = window.THREE, CC = window.CC = window.CC || {};
const V3 = T.Vector3, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2, SEA = -1.6;
Object.assign(CC, { V3, clamp, lerp, ss, TAU, SEA });
const U = CC.U = { time: { value: 0 } };           // shared by all shaders
let seed = 7; const rnd = CC.rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed - 1) / 2147483646; };

/* ------------------------------------------------------------------ assets */
const bytes = b64 => { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
CC.bytes = bytes;
async function image(name) {
  const p = window.PACK[name]; if (!p) throw new Error('missing ' + name);
  const url = URL.createObjectURL(new Blob([bytes(p.d)], { type: p.t })), im = new Image(); im.src = url;
  await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('image ' + name)); }); p.d = null; return im;
}
async function tex(name, srgb, repeat) {
  const t = new T.Texture(await image(name)); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; return t;
}
function meshes(group) {
  const h = window.PACK[group + '.json'], u = bytes(window.PACK[group + '.bin'].d), out = {}; window.PACK[group + '.bin'].d = null;
  for (const k in h) {
    const q = h[k]; let o = q.o; const n = q.v, P = new Int16Array(u.buffer, o, n * 4); o += n * 8; const N = new Int8Array(u.buffer, o, n * 4); o += n * 4; const W = new Uint16Array(u.buffer, o, n * 2); o += n * 4;
    const I = q.w === 4 ? new Uint32Array(u.buffer.slice(o, o + q.i * 4)) : new Uint16Array(u.buffer.slice(o, o + q.i * 2)), p = new Float32Array(n * 3), no = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { p[i * 3 + j] = P[i * 4 + j] / 32767 * q.h + q.c[j]; no[i * 3 + j] = N[i * 4 + j] / 127; } uv[i * 2] = W[i * 2] / 65535; uv[i * 2 + 1] = W[i * 2 + 1] / 65535; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(no, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere(); out[k] = g;
  }
  return out;
}
async function baked(group, o = {}) {
  const [c, n, r] = await Promise.all([tex(group + '_c', true), tex(group + '_n'), tex(group + '_orm')]);
  return new (o.clearcoat ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)({ map: c, normalMap: n, aoMap: r, roughnessMap: r, metalnessMap: r, roughness: 1, metalness: 1, normalScale: new T.Vector2(.9, .9), ...o });
}
CC.load = async function (tick) {
  const A = CC.A = {}; const step = (t => () => tick(++t))(0);
  A.pie = meshes('pies'); A.pieM = await baked('pies'); step();
  A.ship = meshes('ship'); A.shipM = await baked('ship'); step();
  A.capt = meshes('captain'); A.captM = await baked('captain'); step();
  A.deckM = await baked('deck'); step();
  A.sky = []; for (const k of ['sky1', 'sky2', 'sky3']) { const t = await tex(k, true); t.wrapS = T.MirroredRepeatWrapping; A.sky.push(t); step(); }
  A.water = await tex('water_n', false, true); A.noise = await tex('noise', false, true); step();
  return A;
};
CC.LOAD_STEPS = 8;
const mesh = CC.mesh = (g, m, shadow = 3) => { const o = new T.Mesh(g, m); o.castShadow = !!(shadow & 1); o.receiveShadow = !!(shadow & 2); return o; };

/* ------------------------------------------------------------------ sky and sea */
const SKYFN = `uniform sampler2D uSky; uniform float uSkyGain;
vec3 skyAt(vec3 d,float lod){ float lon=atan(d.x,-d.z), lat=asin(clamp(d.y,-1.,1.)); vec2 uv=vec2(lon/2.617994+.5,(lat+.104720)/1.186824); return textureLod(uSky,vec2(uv.x,clamp(uv.y,.004,.996)),lod).rgb*uSkyGain; }`;
const MOODS = CC.MOODS = [
  { gain: 1.45, deep: '#04304a', shal: '#128a9a', sun: '#fff0d4', sunI: 3.3, sunD: [-.55, .8, .62], rim: '#bfe4ff', rimI: .9, rimD: [.5, .5, -1], env: 1.0, sssun: [-.5, .5, -.8], spec: .5, bulbs: 1.6, foam: '#f2fbff', exp: 1.0, tint: [1.02, 1, 1.0] },
  { gain: 1.40, deep: '#063a50', shal: '#1c9c94', sun: '#ffe0a8', sunI: 3.2, sunD: [-.75, .62, .55], rim: '#ffcf80', rimI: 1.8, rimD: [-.45, .4, -1], env: .95, sssun: [-.55, .24, -1], spec: 1.6, bulbs: 4, foam: '#fff4e0', exp: 1.0, tint: [1.12, .92, .78] },
  { gain: 1.35, deep: '#142a4c', shal: '#2c7a8c', sun: '#ffc490', sunI: 2.9, sunD: [-.7, .55, .7], rim: '#ff9a5a', rimI: 2.0, rimD: [.3, .28, -1], env: .95, sssun: [.25, .1, -1], spec: 2.2, bulbs: 9, foam: '#ffe6d4', exp: 1.0, tint: [1.02, .96, 1.0] }];
const WAVES = [[13, .20, .5, 0], [8.3, .13, -.4, 1.7], [5.1, .075, 1.2, 4.1], [3.2, .045, -.9, 2.6], [2.0, .026, .2, 5.3]];  // length, height, heading, phase
const WK = WAVES.map(([L, a, d, p]) => { const k = TAU / L; return [k * Math.sin(d), -k * Math.cos(d), a, Math.sqrt(9.8 * k) * .55, p]; });
CC.waveY = (x, z, t = U.time.value) => { let y = 0; for (const w of WK) y += w[2] * Math.sin(w[0] * x + w[1] * z + w[3] * t + w[4]); return SEA + y; };
CC.makeSky = function (scene) {
  const u = CC.skyU = { uSky: { value: CC.A.sky[0] }, uSkyGain: { value: 1.4 } };
  const dome = new T.Mesh(new T.SphereGeometry(1, 64, 32), new T.ShaderMaterial({ uniforms: u, side: T.BackSide, depthWrite: false, depthTest: false, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; }', fragmentShader: SKYFN + 'varying vec3 vD; void main(){ gl_FragColor=vec4(skyAt(normalize(vD),0.),1.); }' }));
  dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome); return dome;
};
CC.makeSea = function (scene) {
  const R = 118, S = 150, p = [], ix = [];
  for (let i = 0; i < R; i++) { const r = 3 * Math.pow(300, i / (R - 1)); for (let j = 0; j <= S; j++) { const a = (j / S - .5) * TAU * .62; p.push(Math.sin(a) * r, 0, -Math.cos(a) * r); } }
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const f = x => { const s = x.toFixed(5); return s.includes('.') ? s : s + '.'; };
  const rings = Array.from({ length: 6 }, () => new T.Vector4(0, 0, 0, 0));
  const u = CC.seaU = { ...CC.skyU, uT: U.time, uN: { value: CC.A.water }, uNo: { value: CC.A.noise }, uDeep: { value: new T.Color() }, uShal: { value: new T.Color() }, uFoam: { value: new T.Color() }, uSunD: { value: new V3() }, uSunC: { value: new T.Color() }, uSpec: { value: 1 }, uRing: { value: rings } };
  const m = new T.ShaderMaterial({ uniforms: u, vertexShader: `uniform float uT; varying vec3 vW; varying vec3 vN; varying float vH;
void main(){ vec4 w=modelMatrix*vec4(position,1.); float d=length(position.xz); float k=1.-smoothstep(70.,190.,d); float h=0.; vec2 g=vec2(0.); float p;
${WK.map(w => `p=${f(w[0])}*w.x+${f(w[1])}*w.z+${f(w[3])}*uT+${f(w[4])}; h+=${f(w[2])}*sin(p); g+=${f(w[2])}*cos(p)*vec2(${f(w[0])},${f(w[1])});`).join('\n')}
 w.y+=h*k; vH=h*k; vN=vec3(-g.x*k,1.,-g.y*k); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: SKYFN + `uniform float uT,uSpec; uniform sampler2D uN,uNo; uniform vec3 uDeep,uShal,uFoam,uSunD,uSunC; uniform vec4 uRing[6]; varying vec3 vW; varying vec3 vN; varying float vH;
void main(){ vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; vec2 q=vW.xz;
 vec2 a=texture2D(uN,q*.105+uT*vec2(.012,.021)).xy*2.-1.; vec2 b=texture2D(uN,q*.041-uT*vec2(.010,.004)).xy*2.-1.; vec2 c=texture2D(uN,q*.33+uT*vec2(-.03,.035)).xy*2.-1.;
 float near=1./(1.+dist*.035); vec3 n=normalize(vec3(vN.x,1.,vN.z)+vec3(a.x,0.,a.y)*.34*near+vec3(b.x,0.,b.y)*.30*sqrt(near)+vec3(c.x,0.,c.y)*.13*near*near);
 float nv=max(dot(n,V),0.); float fr=.02+.98*pow(1.-nv,5.); fr*=mix(1.,.62,smoothstep(20.,160.,dist));
 vec3 R=reflect(-V,n); R.y=abs(R.y)+.02; vec3 refl=skyAt(normalize(R),2.2);
 float sc=smoothstep(-.25,.42,vH+.10*a.x)*.75+.35*pow(1.-nv,2.); vec3 body=mix(uDeep,uShal,clamp(sc,0.,1.));
 body*=.62+.55*max(dot(n,normalize(vec3(uSunD.x,max(uSunD.y,.45),uSunD.z))),0.);
 vec3 col=mix(body,refl,clamp(fr,0.,1.));
 float n1=texture2D(uNo,q*.05+uT*.006).r, n2=texture2D(uNo,q*.19-uT*.011).g, n3=texture2D(uNo,q*.6+uT*.02).r;
 float foam=smoothstep(.30,.62,vH*1.25+(n1-.5)*1.1+(n2-.5)*.55)*smoothstep(.36,.66,n3+.25*n2)*(1.-smoothstep(30.,110.,dist))*.75;
 float dark=0.; for(int i=0;i<6;i++){ vec4 r=uRing[i]; if(r.w>0.){ float d=length((q-r.xy)*vec2(1.,1.15))/r.z; float w=.10*sin(uT*1.3+float(i)*2.)+ (n1-.5)*.35; foam=max(foam,r.w*smoothstep(.26,.0,abs(d-1.10-w*.6))*smoothstep(.30,.58,n3*.6+n2*.55)); foam=max(foam,r.w*.6*smoothstep(.10,.0,abs(d-1.62-w))*smoothstep(.45,.7,n2*.6+n3*.5)); dark=max(dark,r.w*smoothstep(1.7,.8,d)); } }
 col*=1.-.45*dark; col=mix(col,uFoam*(.72+.3*n.x+.25*vH),clamp(foam,0.,1.)*.92);
 vec3 H=normalize(V+normalize(uSunD)); float sp=pow(max(dot(n,H),0.),420.)*9.+pow(max(dot(n,H),0.),60.)*.35; col+=uSunC*sp*uSpec*(1.-foam);
 vec3 hz=skyAt(normalize(vec3(-V.x,.004,-V.z)),3.); col=mix(col,hz,smoothstep(45.,420.,dist)*.93); gl_FragColor=vec4(col,1.); }` });
  const o = new T.Mesh(g, m); o.position.y = SEA; o.frustumCulled = false; scene.add(o); CC.rings = rings; return o;
};
// studio-style reflections: the sky itself plus soft light panels, so glossy skin gets clean highlights
CC.makeEnv = function (renderer, mood) {
  const s = new T.Scene(), M = MOODS[mood], pm = new T.PMREMGenerator(renderer);
  s.add(new T.Mesh(new T.SphereGeometry(50, 48, 24), new T.ShaderMaterial({ side: T.BackSide, uniforms: { uSky: { value: CC.A.sky[mood] }, uSkyGain: { value: M.gain * 1.05 }, uD: { value: new T.Color(M.deep) } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: SKYFN + 'uniform vec3 uD; varying vec3 vD; void main(){ vec3 d=normalize(vD); vec3 c=skyAt(vec3(d.x,abs(d.y),d.z),3.); gl_FragColor=vec4(mix(c,uD*1.6+c*.12,smoothstep(.03,-.12,d.y)),1.); }' })));
  const panel = (x, y, z, w, h, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(-14, 16, 14, 13, 9, M.sun, 13); panel(17, 9, 10, 5, 12, '#dfeaff', 5); panel(0, 24, -4, 16, 5, '#ffffff', 4); panel(-4, 3, 24, 26, 4, '#ffe6cc', 1.6);
  const r = pm.fromScene(s, .012); pm.dispose(); return r.texture;
};

/* ------------------------------------------------------------------ monsters */
const NOISEFN = `uniform sampler2D uNo; float tri(vec3 p,vec3 n){ n=abs(n); n/=n.x+n.y+n.z; return texture2D(uNo,p.yz).r*n.x+texture2D(uNo,p.zx).r*n.y+texture2D(uNo,p.xy).r*n.z; }`;
function skinMaterial(d, extra = {}) {
  const m = new T.MeshPhysicalMaterial({ color: '#ffffff', roughness: .36, clearcoat: .85, clearcoatRoughness: .16, side: extra.side || T.FrontSide });
  m.userData.u = { uNo: { value: CC.A.noise }, uC1: { value: new T.Color(d.c1) }, uC2: { value: new T.Color(d.c2) }, uC3: { value: new T.Color(d.c3) }, uSp: { value: new T.Color(d.spot) }, uSpots: { value: d.spots || Array.from({ length: 8 }, () => new T.Vector4()) }, uGlow: { value: 0 }, uTop: { value: d.top || 5 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u, extra.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec3 vON; varying float vWY;' + (extra.vPars || '')).replace('#include <beginnormal_vertex>', extra.vNormal || '#include <beginnormal_vertex>').replace('#include <begin_vertex>', (extra.vPos || '#include <begin_vertex>') + `\nvO=${extra.obj || 'position'}; vON=${extra.objN || 'normal'};`).replace('#include <project_vertex>', '#include <project_vertex>\nvWY=(modelMatrix*vec4(transformed,1.)).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec3 vON; varying float vWY; uniform vec3 uC1,uC2,uC3,uSp; uniform vec4 uSpots[8]; uniform float uGlow,uTop;' + NOISEFN)
      .replace('#include <map_fragment>', `float nA=tri(vO*.16,vON), nB=tri(vO*.55+.3,vON), nC=tri(vO*1.7,vON); vec3 sk=mix(uC2,uC1,smoothstep(.30,.66,nA*.7+nB*.3+.12*(vO.y/uTop)));
 float belly=smoothstep(.15,.85,vON.z)*smoothstep(uTop*.62,uTop*.10,vO.y)*${extra.belly === undefined ? '1.' : extra.belly}; sk=mix(sk,uC3,belly*.55);
 float sp=0.; for(int i=0;i<8;i++){ vec4 q=uSpots[i]; if(q.w>0.){ float dd=length(vO-q.xyz)/q.w+(nB-.5)*.35; sp=max(sp,smoothstep(1.,.86,dd)); } } sk=mix(sk,uSp,sp*.9); sk*=.90+.22*nC; ${extra.frag || ''}
 float wet=smoothstep(${(SEA + .75).toFixed(2)},${(SEA + .1).toFixed(2)},vWY); sk*=1.-.45*wet; diffuseColor.rgb=sk;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(nC-.5)*.30-sp*.08,.08,1.);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ float nv=clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.); totalEmissiveRadiance+=sk*(.05+.30*pow(1.-nv,3.))+sk*uGlow; }`);
  };
  m.customProgramCacheKey = () => 'skin' + (extra.key || '');
  return m;
}
function bodyShape(d) {
  const prof = new T.CatmullRomCurve3(d.prof.map(([y, r]) => new V3(r, y, 0)), false, 'centripetal'), N = 200, tab = prof.getSpacedPoints(N), sx = d.sx || 1, sz = d.sz || .95;
  const pt = (t, th, o = new V3()) => {
    const f = clamp(t, 0, 1) * N, i = Math.min(N - 1, f | 0), a = tab[i], b = tab[i + 1], k = f - i, r = Math.max(0, lerp(a.x, b.x, k)), y = lerp(a.y, b.y, k); let q = 1;
    for (const b_ of d.bumps || []) { let dt = th - b_[0]; dt = Math.atan2(Math.sin(dt), Math.cos(dt)); q += b_[4] * Math.exp(-(dt * dt) / (b_[2] * b_[2]) - (y - b_[1]) * (y - b_[1]) / (b_[3] * b_[3])); }
    return o.set(Math.sin(th) * r * sx * q, y, Math.cos(th) * r * sz * q);
  };
  const front = (x, y, o = new V3(), n) => {           // surface point facing the ship at body coordinates x,y
    let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2, f = m * N, j = Math.min(N - 1, f | 0); if (lerp(tab[j].y, tab[j + 1].y, f - j) < y) lo = m; else hi = m; }
    let th = 0; for (let i = 0; i < 6; i++) { pt(lo, th, o); const r = Math.max(.05, Math.hypot(o.x, o.z)); th += clamp((x - o.x) / r, -.5, .5); } pt(lo, th, o);
    if (n) { const a = pt(lo, th + .05), b = pt(Math.min(1, lo + .015), th); n.copy(a.sub(o)).cross(b.sub(o)).normalize(); if (n.z < 0) n.negate(); } return o;
  };
  const a = 84, b = 84, g = new T.BufferGeometry(), p = new Float32Array((a + 1) * (b + 1) * 3), ix = [], q = new V3();
  for (let i = 0; i <= b; i++) for (let j = 0; j <= a; j++) { pt(i / b, j / a * TAU, q); q.toArray(p, (i * (a + 1) + j) * 3); }
  for (let i = 0; i < b; i++) for (let j = 0; j < a; j++) { const k = i * (a + 1) + j, l = k + a + 1; ix.push(k, k + 1, l, k + 1, l + 1, l); }
  g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i <= b; i++) { const k = i * (a + 1), l = k + a, x = n.getX(k) + n.getX(l), y = n.getY(k) + n.getY(l), z = n.getZ(k) + n.getZ(l), h = Math.hypot(x, y, z) || 1; n.setXYZ(k, x / h, y / h, z / h); n.setXYZ(l, x / h, y / h, z / h); }
  for (let j = 0; j <= a; j++) n.setXYZ(b * (a + 1) + j, 0, 1, 0);
  return { geo: g, front, pt };
}
function eyeTexture(iris, iris2) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#fbf7ee'; x.fillRect(0, 0, 1024, 512); const cx = 512, cy = 256;
  x.strokeStyle = 'rgba(214,90,80,.16)'; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; x.lineWidth = 1.5 + rnd() * 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * 250, cy + Math.sin(a) * 250); x.quadraticCurveTo(cx + Math.cos(a + .15) * 200, cy + Math.sin(a + .1) * 200, cx + Math.cos(a) * (150 + rnd() * 30), cy + Math.sin(a) * (150 + rnd() * 30)); x.stroke(); }
  const R = 96; let g = x.createRadialGradient(cx, cy, R * .98, cx, cy, R * 1.3); g.addColorStop(0, 'rgba(60,30,20,.5)'); g.addColorStop(1, 'rgba(60,30,20,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R * 1.3, 0, TAU); x.fill();
  g = x.createRadialGradient(cx, cy, 20, cx, cy, R); g.addColorStop(0, iris2); g.addColorStop(.55, iris); g.addColorStop(.9, iris); g.addColorStop(1, '#2a1206'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.fill();
  for (let i = 0; i < 120; i++) { const a = rnd() * TAU; x.strokeStyle = i % 2 ? 'rgba(255,240,170,.35)' : 'rgba(80,30,0,.28)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(cx + Math.cos(a) * 46, cy + Math.sin(a) * 46); x.lineTo(cx + Math.cos(a + .04) * (R * .92), cy + Math.sin(a + .04) * (R * .92)); x.stroke(); }
  x.fillStyle = '#0a0608'; x.beginPath(); x.arc(cx, cy, 50, 0, TAU); x.fill(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
// a tentacle is one mesh bent on the graphics chip along five control points
let tentGeo; function tentacleGeometry() {
  if (tentGeo) return tentGeo; const P = [], N = [], C = [], ix = [], RN = 56, K = 14, rad = s => lerp(1, .26, Math.pow(s, .85));
  for (let i = 0; i <= RN; i++) { const s = i / RN, r = rad(s) * (i === RN ? .001 : 1); for (let j = 0; j <= K; j++) { const a = j / K * TAU; P.push(Math.cos(a) * r, Math.sin(a) * r, 0, s); N.push(Math.cos(a), Math.sin(a), i > RN - 2 ? .7 : 0); C.push(0); } }
  for (let i = 0; i < RN; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  for (let i = 2; i < 27; i++) for (const q of [-1, 1]) {   // suckers: little rings on the inner side (local +x)
    const s = (i + (q > 0 ? .5 : 0)) / 28, r = rad(s), A = q * .50, cx = Math.cos(A) * r, cy = Math.sin(A) * r, R = r * .27, tr = R * .44, base = P.length / 4;
    for (let u = 0; u <= 12; u++) for (let v = 0; v <= 6; v++) { const a = u / 12 * TAU, b = v / 6 * TAU, rr = R + tr * Math.cos(b), h = tr * Math.sin(b) + r * .03, lx = Math.cos(a) * rr, lz = Math.sin(a) * rr; P.push(cx + Math.cos(A) * h - Math.sin(A) * lx, cy + Math.sin(A) * h + Math.cos(A) * lx, lz, s); const nr = Math.cos(b), nh = Math.sin(b); N.push(Math.cos(A) * nh - Math.sin(A) * Math.cos(a) * nr, Math.sin(A) * nh + Math.cos(A) * Math.cos(a) * nr, Math.sin(a) * nr); C.push(1); }
    for (let u = 0; u < 12; u++) for (let v = 0; v < 6; v++) { const a = base + u * 7 + v, b = a + 7; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  tentGeo = new T.BufferGeometry(); const pos = new Float32Array(P.length / 4 * 3); for (let i = 0; i < P.length / 4; i++) { pos[i * 3] = P[i * 4]; pos[i * 3 + 1] = P[i * 4 + 1]; pos[i * 3 + 2] = P[i * 4 + 2]; }
  tentGeo.setAttribute('position', new T.BufferAttribute(pos, 3)); tentGeo.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); tentGeo.setAttribute('aS', new T.Float32BufferAttribute(P.filter((_, i) => i % 4 === 3), 1)); tentGeo.setAttribute('aK', new T.Float32BufferAttribute(C, 1)); tentGeo.setIndex(ix); return tentGeo;
}
const BEND = `attribute float aS; attribute float aK; varying float vK; uniform vec3 uP[5]; uniform vec3 uRef; uniform float uR; vec3 bP,bT,bN,bB;
void bend(){ float s=aS,t=1.-s; vec3 a=uP[0]*t+uP[1]*s,b=uP[1]*t+uP[2]*s,c=uP[2]*t+uP[3]*s,d=uP[3]*t+uP[4]*s; vec3 e=a*t+b*s,f=b*t+c*s,g=c*t+d*s; vec3 h=e*t+f*s,i=f*t+g*s; bP=h*t+i*s; bT=normalize(i-h+vec3(0.,1e-5,0.)); bN=normalize(uRef-bT*dot(uRef,bT)); bB=cross(bT,bN); }`;
class Tentacle {
  constructor(d, r) {
    this.u = { uP: { value: Array.from({ length: 5 }, () => new V3()) }, uRef: { value: new V3(0, .25, 1).normalize() }, uR: { value: r } };
    const vNormal = 'bend(); vK=aK; vec3 objectNormal=normalize(bN*normal.x+bB*normal.y+bT*normal.z);', vPos = 'vec3 transformed=bP+(bN*position.x+bB*position.y+bT*position.z)*uR;';
    const m = skinMaterial(d, { key: 'tent', uniforms: this.u, vPars: BEND, vNormal, vPos, obj: 'vec3(position.x,position.y,aS*9.)', objN: 'normal', belly: '0.', frag: 'sk=mix(sk,uSp*1.05,vK*.85); sk=mix(sk,uC3,smoothstep(.2,.9,vON.x)*(1.-vK)*.35);' });
    const old = m.onBeforeCompile; m.onBeforeCompile = s => { old(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vK;'); };
    this.mesh = mesh(tentacleGeometry(), m); this.mesh.frustumCulled = false; this.mat = m;
    const dm = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); dm.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + BEND).replace('#include <begin_vertex>', 'bend(); vK=aK; ' + vPos); }; dm.customProgramCacheKey = () => 'tentd'; this.mesh.customDepthMaterial = dm;
  }
  set(a, b, c, d, e) { const P = this.u.uP.value; P[0].copy(a); P[1].copy(b); P[2].copy(c); P[3].copy(d); P[4].copy(e); }
}
CC.Tentacle = Tentacle;
CC.DEFS = {
  mabel: { name: 'Mabel', c1: '#9a3fd6', c2: '#5a1c96', c3: '#c884ea', spot: '#d9a4fa', lip: '#e0304e', iris: '#f0b41e', iris2: '#ffe27a', prof: [[-6, 1.9], [-1.3, 1.95], [-.4, 2.12], [.8, 2.10], [1.8, 1.92], [2.7, 1.86], [3.6, 1.92], [4.5, 1.72], [5.25, 1.18], [5.62, .55], [5.72, .001]], sx: 1.02, sz: .95, top: 5.7,
    bumps: [[-.62, 1.45, .38, .55, .10], [.62, 1.45, .38, .55, .10], [0, 3.55, .75, .30, .045]], eye: [.76, 2.72, .60], brow: 3.56, mouth: [0, 1.36], mw: .74, cheek: [1.30, 1.72, .27], tr: .40, voice: 1 },
  gus: { name: 'Gus', c1: '#22aeb6', c2: '#0e5a70', c3: '#a8ecd8', spot: '#7de4d4', lip: '#0a5a66', iris: '#ff7a2a', iris2: '#ffd06a', prof: [[-6, 2.5], [-1.2, 2.55], [-.3, 2.80], [.6, 2.78], [1.35, 2.42], [2.1, 1.90], [2.8, 1.42], [3.35, .86], [3.62, .001]], sx: 1.06, sz: .86, top: 3.6,
    bumps: [[-.8, .75, .4, .5, .07], [.8, .75, .4, .5, .07], [0, .35, .6, .35, .06]], eye: [.78, 2.02, .46], brow: 2.66, mouth: [0, .72], mw: 1.12, cheek: [1.72, 1.12, .27], tr: .44, voice: .72, tusks: true, lure: true, fins: [[1.62, 1.9, 1.15]] },
  dot: { name: 'Dot', c1: '#ff6a52', c2: '#c0322e', c3: '#ffc09a', spot: '#ffb48a', lip: '#a81838', iris: '#3aa0e8', iris2: '#b0ecff', prof: [[-5, 1.0], [-1.0, 1.05], [-.3, 1.28], [.4, 1.42], [1.1, 1.40], [1.8, 1.16], [2.3, .70], [2.52, .001]], sx: 1.04, sz: .95, top: 2.5,
    bumps: [[-.7, .55, .4, .35, .08], [.7, .55, .4, .35, .08]], eye: [.50, 1.38, .46], brow: 2.02, mouth: [0, .56], mw: .42, cheek: [.95, .84, .19], tr: .24, voice: 1.5, crest: true, fins: [[1.55, 1.5, .62]] } };
function finGeometry(L) {
  const p = [], ix = [], A = 26, B = 8, a0 = -.9, a1 = 1.0; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const u = i / A, v = j / B, a = lerp(a0, a1, u), sc = .82 + .18 * Math.abs(Math.sin(u * Math.PI * 4)), r = v * L * sc * (1 - .25 * Math.abs(u - .5)); p.push(Math.cos(a) * r, Math.sin(a) * r, .10 * L * Math.sin(u * Math.PI * 8) * v - .18 * L * v * v); }
  for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const k = i * (B + 1) + j, l = k + B + 1; ix.push(k, l, k + 1, k + 1, l, l + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const REST = { mood: -.55, w: 1, o: .02, c: -.5, lid: .34, low: .06, by: 0, ba: .22, lx: 0, ly: 0, lean: 0, sq: 0, blush: .55, turn: 0, up: 0, glow: 0 };
class Monster {
  constructor(id, scene) {
    const d = this.d = { ...CC.DEFS[id] }; this.id = id; this.root = new T.Group(); scene.add(this.root); const g = this.g = new T.Group(); this.root.add(g); this.shape = bodyShape(d);
    d.spots = []; const n = new V3(); for (const [x, y, r] of (id === 'mabel' ? [[-.95, 4.55, .34], [.18, 5.0, .46], [1.05, 4.25, .27], [-.42, 5.36, .22], [.86, 4.95, .19], [-1.42, 3.85, .16], [1.45, 3.7, .15], [-.35, 4.5, .13]] : id === 'gus' ? [[-.75, 3.02, .28], [.25, 3.22, .24], [.95, 2.75, .20], [-1.6, 2.0, .22], [1.75, 1.75, .26], [-2.1, 1.2, .2], [2.15, 1.05, .15], [-.2, 2.82, .12]] : [[-.35, 2.12, .18], [.28, 2.22, .22], [.72, 1.95, .12], [-.85, 1.75, .12], [1.05, 1.35, .1], [-1.1, 1.2, .1], [0, 1.95, .08], [-.6, 2.0, .07]])) { const p = this.shape.front(x, y); d.spots.push(new T.Vector4(p.x, p.y, p.z, r)); }
    this.skin = skinMaterial(d); this.body = mesh(this.shape.geo, this.skin); g.add(this.body);
    // face
    const f = this.shape.front, eyeM = new T.MeshPhysicalMaterial({ map: eyeTexture(d.iris, d.iris2), roughness: .18, clearcoat: 1, clearcoatRoughness: .03 }), eg = new T.SphereGeometry(1, 40, 28); eg.rotateY(-Math.PI / 2);
    const [ex, ey, er] = d.eye, lidG = new T.SphereGeometry(1.09, 40, 16, 0, TAU, 0, Math.PI / 2), rimG = new T.TorusGeometry(1.085, .085, 10, 48); rimG.rotateX(Math.PI / 2);
    this.lidM = skinMaterial({ ...d, c1: d.c1, c2: d.c2, spots: undefined, top: 50 }, { side: T.DoubleSide, key: 'lid', belly: '0.' }); this.eyes = [];
    for (const s of [-1, 1]) { const p = f(s * ex, ey, new V3(), n), e = new T.Group(); e.position.copy(p).addScaledVector(n, -er * .42); e.scale.setScalar(er); e.rotation.y = s * .10; const b = mesh(eg, eyeM), up = new T.Group(), lo = new T.Group(); up.add(mesh(lidG, this.lidM), mesh(rimG, this.lidM)); lo.add(mesh(lidG, this.lidM, 0), mesh(rimG, this.lidM, 0)); lo.scale.setScalar(.985); e.add(b, up, lo); g.add(e); this.eyes.push({ g: e, b, up, lo, s }); }
    const bm = new T.MeshPhysicalMaterial({ color: new T.Color(d.c2).multiplyScalar(.35), roughness: .5, clearcoat: .4 }), bl = d.eye[2] * 1.02; this.brows = [];
    for (const s of [-1, 1]) { const cv = new T.CatmullRomCurve3([new V3(-bl * .75, -.05, .0), new V3(-bl * .25, .075, .06), new V3(bl * .35, .08, .05), new V3(bl * .85, -.06, -.05)]), tg = new T.TubeGeometry(cv, 24, .12 * (bl / .6) ** .6, 12), P = tg.attributes.position; for (let i = 0; i < P.count; i++) { const t = (i / 13 | 0) / 24, k = .42 + .75 * Math.sin(Math.PI * clamp(t * .92 + .07, 0, 1)), c = cv.getPointAt(clamp(t, 0, 1)); P.setXYZ(i, c.x + (P.getX(i) - c.x) * k, c.y + (P.getY(i) - c.y) * k * 1.15, c.z + (P.getZ(i) - c.z) * k); } tg.computeVertexNormals(); const b = new T.Group(), m = mesh(tg, bm, 1); if (s < 0) m.scale.x = -1; b.add(m); for (const e of [0, 1]) { const q = mesh(new T.SphereGeometry(.055 * (bl / .6) ** .6, 10, 8), bm, 0); cv.getPointAt(e, q.position); if (s < 0) q.position.x *= -1; b.add(q); } g.add(b); this.brows.push({ g: b, s }); }
    const cm = new T.MeshStandardMaterial({ color: '#ff7ab0', roughness: .55, transparent: true }); this.cheeks = []; for (const s of [-1, 1]) { const p = f(s * d.cheek[0], d.cheek[1], new V3(), n), c = mesh(new T.SphereGeometry(d.cheek[2], 24, 16), cm, 0); c.position.copy(p); c.quaternion.setFromUnitVectors(new V3(0, 0, 1), n); c.scale.set(1.05, .78, .16); g.add(c); this.cheeks.push(c); } this.cheekM = cm;
    this.makeMouth(); if (d.lure) this.makeLure();
    if (d.fins) for (const [y, x, L] of d.fins) for (const s of [-1, 1]) { const m = mesh(finGeometry(L), this.lidM), h = new T.Group(), t = Math.PI / 2; let p = this.shape.pt(.55, s * t); for (let k = 0; k < 40; k++) { p = this.shape.pt(k / 40, s * t); if (p.y > y) break; } h.position.copy(p).multiplyScalar(.98); h.position.y = p.y; m.scale.x = s; h.add(m); g.add(h); (this.fins = this.fins || []).push({ h, s }); }
    if (d.crest) for (const [x, y, r] of [[-.34, 2.36, .13], [0, 2.52, .19], [.34, 2.36, .13]]) { const m = mesh(new T.SphereGeometry(r, 20, 14), this.lidM); m.position.set(x, y + r * .55, 0); g.add(m); const s = mesh(new T.CylinderGeometry(r * .32, r * .55, r * 1.2, 12), this.lidM); s.position.set(x, y - r * .1, 0); g.add(s); }
    this.p = { ...REST }; this.v = {}; for (const k in REST) this.v[k] = 0; this.t = { ...REST }; this.arms = []; this.blink = 2; this.bl = 0; this.home = new V3(); this.sway = rnd(0, 9); this.sing = 0; this.chew = 0; this.vis = 1; this.show = 1;
    for (let i = 0; i < 4; i++) { const t = new Tentacle(d, d.tr * (i < 2 ? 1 : .82)); scene.add(t.mesh); this.arms.push({ t, tip: new V3(), kind: 'idle', s: i % 2 ? 1 : -1, i, ph: rnd(0, 6), k: 0, tgt: null }); }
  }
  makeMouth() {
    const d = this.d, A = 40, K = 10, n = (A + 1) * (K + 1), lm = new T.MeshPhysicalMaterial({ color: d.lip, roughness: .28, clearcoat: 1, clearcoatRoughness: .1 }), g = new T.BufferGeometry(), ix = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3));
    for (let i = 0; i < A; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } g.setIndex(ix); this.lipG = g; const lips = mesh(g, lm, 1); lips.frustumCulled = false; this.g.add(lips);
    const R = 5, ig = new T.BufferGeometry(), m = (A + 1) * (R + 1), uv = new Float32Array(m * 2), jx = []; for (let r = 0; r <= R; r++) for (let i = 0; i <= A; i++) { const a = i / A * TAU, k = r * (A + 1) + i; uv[k * 2] = Math.cos(a) * r / R; uv[k * 2 + 1] = Math.sin(a) * r / R; if (r < R && i < A) { const q = k + A + 1; jx.push(k, q, k + 1, k + 1, q, q + 1); } }
    ig.setAttribute('position', new T.BufferAttribute(new Float32Array(m * 3), 3)); ig.setAttribute('uv', new T.BufferAttribute(uv, 2)); ig.setIndex(jx); this.inG = ig; this.inM = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uO: { value: 0 }, uTooth: { value: d.tusks ? 0 : 1 }, uL: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vU; uniform float uO,uTooth,uL; void main(){ vec2 p=vU; float r=length(p); vec3 c=mix(vec3(.035,.003,.008),vec3(.26,.02,.045),smoothstep(.15,1.,r));
 vec2 t=(p-vec2(0.,-.78))/vec2(.66,.62); float d=length(t); float k=smoothstep(1.,.9,d); vec3 tc=mix(vec3(.62,.07,.12),vec3(.95,.24,.30),smoothstep(1.,.2,d)); tc*=1.-.35*smoothstep(.07,.0,abs(t.x)); tc+=.35*smoothstep(.30,.0,length(t-vec2(-.32,.42))); c=mix(c,tc,k);
 float te=step(abs(p.x),.62)*smoothstep(.66,.70,p.y+.10*cos(p.x*3.)); vec3 th=vec3(.94,.90,.80)*(.62+.38*smoothstep(1.,.7,p.y)); th*=1.-.5*smoothstep(.02,.0,abs(fract(p.x*2.4+.5)-.5)/2.4); c=mix(c,th,te*uTooth); gl_FragColor=vec4(c*uL,1.); }` }); const inn = new T.Mesh(ig, this.inM); inn.frustumCulled = false; this.g.add(inn);
    if (d.tusks) { const tm = new T.MeshPhysicalMaterial({ color: '#fbf3dc', roughness: .25, clearcoat: 1 }); this.tusks = [-1, 1].map(s => { const c = new T.ConeGeometry(.16, .52, 18, 6); const P = c.attributes.position; for (let i = 0; i < P.count; i++) { const y = (P.getY(i) + .26) / .52; P.setZ(i, P.getZ(i) + .10 * y * y); P.setX(i, P.getX(i) - s * .05 * y * y); } c.computeVertexNormals(); const m = mesh(c, tm); this.g.add(m); m.userData.s = s; return m; }); }
    this._a = new V3(); this._b = new V3(); this._c = new V3(); this._n = new V3();
  }
  makeLure() {
    const c = new T.CatmullRomCurve3([new V3(0, 3.5, .1), new V3(0, 4.25, .15), new V3(0, 4.72, .75), new V3(0, 4.45, 1.45)]); this.lure = new T.Group(); this.lure.add(mesh(new T.TubeGeometry(c, 30, .075, 10), this.lidM)); this.lureM = new T.MeshStandardMaterial({ color: '#fff2b0', emissive: '#ffc840', emissiveIntensity: 2.2, roughness: .3 }); const b = mesh(new T.SphereGeometry(.25, 24, 18), this.lureM); b.position.set(0, 4.28, 1.5); this.lure.add(b); this.g.add(this.lure);
  }
  mouthPos(o = new V3()) { const [x, y] = this.d.mouth; this.shape.front(x, y, o); return this.g.localToWorld(o); }
  updateMouth() {
    const p = this.p, d = this.d, [mx, my] = d.mouth, A = 40, K = 10, w = d.mw * Math.max(.2, p.w), o = Math.max(0, p.o) * d.mw * 1.02, c = p.c * d.mw * .52, th = .125 * (d.mw / .7) ** .7 * (1 - .15 * clamp(p.o, 0, 1)), f = this.shape.front, pts = [];
    const at = (a, r, v) => { const X = Math.cos(a) * w * r, q = X / w; return f(mx + X, my + Math.sin(a) * o * r + c * (q * q - .45), v, this._n); };
    const L = this.lipG.attributes.position, LN = this.lipG.attributes.normal, I = this.inG.attributes.position, a_ = this._a, b_ = this._b, nn = this._n;
    for (let i = 0; i <= A; i++) { const a = i / A * TAU, c0 = at(a, 1, a_).clone(), n = nn.clone(); pts.push([c0, n]); }
    for (let i = 0; i <= A; i++) { const [c0, n] = pts[i], q = pts[(i + 1) % A][0], q0 = pts[(i + A - 1) % A][0]; b_.copy(q).sub(q0); if (b_.lengthSq() < 1e-9) b_.set(0, 1, 0); b_.normalize(); const s = this._c.copy(b_).cross(n).normalize(), fat = th * (1 + .22 * Math.abs(Math.sin(i / A * TAU))); for (let j = 0; j <= K; j++) { const u = j / K * TAU, cs = Math.cos(u), sn = Math.sin(u), k = i * (K + 1) + j; L.setXYZ(k, c0.x + (s.x * cs + n.x * sn) * fat + n.x * .02, c0.y + (s.y * cs + n.y * sn) * fat + n.y * .02, c0.z + (s.z * cs + n.z * sn) * fat + n.z * .02); LN.setXYZ(k, s.x * cs + n.x * sn, s.y * cs + n.y * sn, s.z * cs + n.z * sn); } }
    for (let r = 0; r <= 5; r++) for (let i = 0; i <= A; i++) { at(i / A * TAU, r / 5, a_); I.setXYZ(r * (A + 1) + i, a_.x + nn.x * .035, a_.y + nn.y * .035, a_.z + nn.z * .035); }
    L.needsUpdate = LN.needsUpdate = I.needsUpdate = true; if (this.tusks) for (const m of this.tusks) { at(-Math.PI / 2 + m.userData.s * .72, 1, a_); m.position.copy(a_).addScaledVector(nn, .06); m.position.y += .20; }
  }
  update(dt, t) {
    const p = this.p, q = this.t, v = this.v; for (const k in REST) { const st = k === 'sq' || k === 'lean' ? 90 : k === 'o' || k === 'w' ? 220 : k === 'lx' || k === 'ly' ? 160 : 110, da = k === 'sq' ? 7 : 2 * Math.sqrt(st) * .8; v[k] += ((q[k] - p[k]) * st - v[k] * da) * dt; p[k] += v[k] * dt; }
    this.blink -= dt; if (this.blink < 0) { this.bl += dt / .16; if (this.bl >= 1) { this.bl = 0; this.blink = rnd(1.8, 4.6); } } const bk = Math.sin(clamp(this.bl, 0, 1) * Math.PI);
    if (this.sing) { p.o = .28 + .24 * Math.sin(t * 9 + this.sway) + .1 * Math.sin(t * 5.3); } if (this.chew) p.o = .16 + .15 * Math.sin(t * 17);
    const br = Math.sin(t * 1.7 + this.sway), W = CC.waveY(this.home.x, this.home.z, t) - SEA; this.root.position.set(this.home.x, this.home.y + W * .55 + .05 * br + p.up - (1 - this.show) * (this.d.top + 2.2) * this.root.scale.y, this.home.z); this.root.visible = this.show > .02;
    const s = p.sq + .012 * br; this.g.scale.set(1 - s * .5, 1 + s, 1 - s * .5); this.g.rotation.set(-p.lean, p.turn, .035 * Math.sin(t * 1.1 + this.sway) + (this.sing ? .07 * Math.sin(t * 4.2 + this.sway) : 0));
    for (const e of this.eyes) { e.b.rotation.set(-p.ly * .55, p.lx * .62 - e.s * .05, 0); const l = clamp(p.lid + bk * 1.2, 0, 1.0), lw = clamp(p.low + bk * .2, 0, .8); e.up.rotation.set(lerp(-1.25, .22, l), 0, e.s * p.ba * .22); e.lo.rotation.set(Math.PI - lerp(-1.15, .25, lw) + .0, 0, 0); }
    const [ex, ey, er] = this.d.eye; for (const b of this.brows) { const n = this._n; this.shape.front(b.s * ex * 1.02, this.d.brow + p.by * er * .5, b.g.position, n); b.g.position.addScaledVector(n, .09); b.g.rotation.set(-.15, b.s * .32, b.s * p.ba); }
    const cs = .75 + p.blush * .4; this.cheeks.forEach(c => c.scale.set(1.05 * cs, .78 * cs, .16)); this.cheekM.opacity = clamp(.35 + p.blush * .6, 0, 1); this.skin.userData.u.uGlow.value = p.glow;
    if (this.fins) for (const f of this.fins) f.h.rotation.set(0, f.s * (.25 * Math.sin(t * 2.1 + this.sway) - .1), f.s * (.12 * Math.sin(t * 1.7) + p.mood * .25)); if (this.lure) { this.lure.rotation.set(.05 * Math.sin(t * 2.3), 0, .10 * Math.sin(t * 1.9)); this.lureM.emissiveIntensity = 2 + .7 * Math.sin(t * 3.1) + Math.max(0, p.mood) * 2.5; }
    this.updateMouth(); this.g.updateMatrixWorld(true); this.updateArms(dt, t);
  }
  updateArms(dt, t) {
    const S = this.root.scale.x, H = this.home, d = this.d, sh = (1 - this.show) * -7, a = new V3(), b = new V3(), c = new V3(), e = new V3(), f = new V3();
    for (const A of this.arms) {
      const s = A.s, far = A.i >= 2, w = d.prof[2][1] * (d.sx || 1); a.set(H.x + s * w * S * (far ? 1.35 : .86), SEA - 1.2 + sh, H.z + (far ? -.6 : .9) * S);
      if (A.tgt) { const g = A.tgt(); f.copy(g.p); const u = g.dir; c.copy(f).addScaledVector(u, 1.5 * S); e.copy(f).addScaledVector(u, .55 * S); b.set(lerp(a.x, c.x, .35) + s * .8 * S, SEA + .2 + sh * .5, a.z + .6); A.t.set(a, b, c, e, f); A.tip.copy(f); }
      else { const k = t * (.9 + .2 * A.i) + A.ph, hp = Math.max(0, this.p.mood), L = (far ? 2.0 : 2.5) * S * (d.top / 5) ** .35, up = 1 + hp * .7 + .10 * Math.sin(k), ox = a.x + s * L * (.75 + .1 * Math.sin(k * .8)); b.set(a.x + s * L * .55, SEA + .1 + sh, a.z + .3); c.set(ox + s * .35 * L, SEA + L * .55 * up + sh, a.z + .2 * Math.sin(k)); e.set(ox + s * .1 * L * Math.sin(k * .7), SEA + L * 1.1 * up + sh, a.z + .3); f.set(ox - s * L * (.38 + .12 * Math.sin(k * 1.3)) , SEA + L * (.98 + .12 * Math.cos(k * 1.3)) * up + sh, a.z + .6); A.t.set(a, b, c, e, f); A.tip.copy(f); }
      A.t.mesh.visible = this.show > .02 && !A.hide;
    }
  }
}
CC.Monster = Monster; CC.REST = REST;

/* ------------------------------------------------------------------ bits that fly */
class Bits {
  constructor(scene, n = 420) {
    this.n = n; const g = new T.IcosahedronGeometry(1, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = 1 + .22 * Math.sin(P.getX(i) * 7 + P.getY(i) * 5 + P.getZ(i) * 3); P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k); } g.computeVertexNormals();
    this.m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ roughness: .5 }), n); this.m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.m.frustumCulled = false; this.m.castShadow = false; scene.add(this.m); this.a = Array.from({ length: n }, () => ({ l: 0, p: new V3(), v: new V3(), r: new T.Euler(), w: 1, s: 0, g: 9, flat: 0 })); this.i = 0; this.o = new T.Object3D();
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = rnd() * 28, R = 18 + rnd() * 22, gx = 64 + Math.cos(a) * r, gy = 64 + Math.sin(a) * r, q = x.createRadialGradient(gx, gy, 0, gx, gy, R); q.addColorStop(0, 'rgba(255,255,255,.22)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); }
    const t = new T.CanvasTexture(c); this.puffs = Array.from({ length: 36 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); return { s, l: 0, d: 1, v: new V3(), r0: 1, r1: 2, o: 1 }; }); this.pi = 0;
  }
  add(p, v, color, size, life = 1.2, o = {}) { const b = this.a[this.i], k = this.i; this.i = (k + 1) % this.n; b.p.copy(p); b.v.copy(v); b.l = b.L = life; b.s = size; b.g = o.g === undefined ? 9 : o.g; b.drag = o.drag || .4; b.flat = o.flat || 0; b.w = rnd(-9, 9); b.r.set(rnd(0, 6), rnd(0, 6), 0); CC._c.set(color); if (o.hot) CC._c.multiplyScalar(o.hot); this.m.instanceColor.setXYZ(k, CC._c.r, CC._c.g, CC._c.b); this.m.instanceColor.needsUpdate = true; }
  burst(p, n, colors, o = {}) { const v = new V3(), q = new V3(); for (let i = 0; i < n; i++) { const a = rnd() * TAU, e = rnd(-1, 1), s = rnd(.3, 1) * (o.speed || 3); v.set(Math.cos(a) * Math.sqrt(1 - e * e), e, Math.sin(a) * Math.sqrt(1 - e * e)).multiplyScalar(s); if (o.dir) v.addScaledVector(o.dir, 1); q.copy(p).addScaledVector(v, .02); this.add(q, v, colors[(rnd() * colors.length) | 0], rnd(.5, 1.2) * (o.size || .06), rnd(.6, 1.1) * (o.life || 1.3), o); } }
  splash(p, k = 1) { const v = new V3(), q = new V3(); for (let i = 0; i < 40 * k; i++) { const a = rnd() * TAU, s = rnd(.5, 2.2) * k; v.set(Math.cos(a) * s, rnd(2.5, 6.2) * Math.sqrt(k), Math.sin(a) * s); q.copy(p); q.x += Math.cos(a) * .3; q.z += Math.sin(a) * .3; this.add(q, v, rnd() < .5 ? '#d8f4ff' : '#8fd4e4', rnd(.03, .10), rnd(.7, 1.3)); } }
  puff(p, v, r0, r1, d, o = .8, color = '#fff6ea') { const q = this.puffs[this.pi]; this.pi = (this.pi + 1) % this.puffs.length; q.s.position.copy(p); q.v.copy(v); q.r0 = r0; q.r1 = r1; q.l = q.d = d; q.o = o; q.s.material.color.set(color); q.s.material.rotation = rnd(0, 6); q.s.visible = true; }
  update(dt) {
    const o = this.o; for (let i = 0; i < this.n; i++) { const b = this.a[i]; if (b.l > 0) { b.l -= dt; b.v.y -= b.g * dt; b.v.multiplyScalar(1 - b.drag * dt); b.p.addScaledVector(b.v, dt); b.r.x += b.w * dt; b.r.y += b.w * .7 * dt; const s = b.s * Math.min(1, b.l / b.L * 3); o.position.copy(b.p); o.rotation.copy(b.r); o.scale.set(s, b.flat ? s * .12 : s, s); } else o.scale.setScalar(0); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); } this.m.instanceMatrix.needsUpdate = true;
    for (const q of this.puffs) if (q.l > 0) { q.l -= dt; const t = 1 - q.l / q.d; q.s.position.addScaledVector(q.v, dt); q.v.multiplyScalar(1 - 1.6 * dt); q.s.scale.setScalar(lerp(q.r0, q.r1, Math.sqrt(clamp(t, 0, 1)))); q.s.material.opacity = q.o * (1 - t) * Math.min(1, t * 12); if (q.l <= 0) q.s.visible = false; }
  }
}
CC._c = new T.Color(); CC.Bits = Bits;
// a filling splat: a lumpy glossy blob with drips
CC.splatGeometry = function () {
  const p = [], ix = [], blob = (cx, cy, R, H, lob, A, B) => { const base = p.length / 3; for (let r = 0; r <= B; r++) for (let i = 0; i <= A; i++) { const a = i / A * TAU, q = r / B, k = lerp(1, lob(a), q * q); p.push(cx + Math.cos(a) * q * R * k, cy + Math.sin(a) * q * R * k, H * Math.pow(Math.max(0, 1 - q * q), .55)); if (r < B && i < A) { const n = base + r * (A + 1) + i, m = n + A + 1; ix.push(n, m, n + 1, n + 1, m, m + 1); } } };
  const bump = (a, c, w) => { const d = Math.atan2(Math.sin(a - c), Math.cos(a - c)); return Math.exp(-d * d / (w * w)); };
  blob(0, 0, 1, .30, a => .92 + .07 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5 + 2) + .30 * bump(a, 2.5, .22) + .24 * bump(a, .5, .2) + .55 * bump(a, -1.45, .13) + .34 * bump(a, -2.0, .11) + .40 * bump(a, -.95, .12) + .2 * bump(a, 1.5, .2), 96, 12);
  for (const [a, r, R] of [[2.5, 1.55, .14], [.45, 1.5, .11], [1.5, 1.42, .09], [3.3, 1.35, .10], [-.3, 1.4, .13], [2.1, 1.75, .07], [.9, 1.7, .06]]) blob(Math.cos(a) * r, Math.sin(a) * r, R, R * .6, () => 1, 16, 5);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
};

/* ------------------------------------------------------------------ picture finishing: glow, tone, vignette */
CC.Post = class {
  constructor(r) {
    this.r = r; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc = new T.Scene(); this.sc.add(this.q); this.bloom = true; const v = 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', M = (u, f) => new T.ShaderMaterial({ uniforms: u, vertexShader: v, fragmentShader: 'varying vec2 vU;' + f, depthTest: false, depthWrite: false });
    this.down = M({ t: { value: null }, p: { value: new T.Vector2() }, k: { value: 0 } }, 'uniform sampler2D t; uniform vec2 p; uniform float k; void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i+=2)for(int j=-1;j<=1;j+=2) c+=texture2D(t,vU+p*vec2(float(i),float(j))).rgb; c+=texture2D(t,vU).rgb*2.; c/=6.; if(k>0.){ c=min(c,vec3(30.)); float m=max(c.r,max(c.g,c.b)); c*=smoothstep(k,k+1.4,m); } gl_FragColor=vec4(c,1.); }');
    this.up = M({ t: { value: null }, p: { value: new T.Vector2() } }, 'uniform sampler2D t; uniform vec2 p; void main(){ vec3 c=texture2D(t,vU).rgb*4.; for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) if(i!=0||j!=0) c+=texture2D(t,vU+p*vec2(float(i),float(j))).rgb*(i==0||j==0?2.:1.); gl_FragColor=vec4(c/16.,1.); }'); this.up.blending = T.AdditiveBlending; this.up.transparent = true;
    this.fin = M({ t: { value: null }, b: { value: null }, kb: { value: .11 }, toneMappingExposure: { value: 1 }, flash: { value: 0 }, tint: { value: new T.Vector3(1, 1, 1) }, asp: { value: 1 } }, `uniform sampler2D t,b; uniform float kb,flash,asp; uniform vec3 tint;
 #include <tonemapping_pars_fragment>
 void main(){ vec3 c=texture2D(t,vU).rgb+texture2D(b,vU).rgb*kb; vec2 q=(vU-.5)*vec2(min(asp,1.3),1.); c*=1.-.34*smoothstep(.36,.95,length(q)); c*=tint; c=AgXToneMapping(c); c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.30); c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),.40); c=mix(c,vec3(1.,.97,.9),flash); gl_FragColor=vec4(pow(c,vec3(1.)),1.); gl_FragColor=linearToOutputTexel(gl_FragColor); }`); this.fin.toneMapped = false; this.lv = [];
  }
  size(w, h, samples) { this.rt && this.rt.dispose(); this.lv.forEach(x => x.dispose()); this.lv = []; const o = { type: T.HalfFloatType, samples, depthBuffer: true }; this.rt = new T.WebGLRenderTarget(w, h, o); let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.lv.push(new T.WebGLRenderTarget(a, b, { type: T.HalfFloatType, depthBuffer: false })); } this.fin.uniforms.asp.value = w / h; }
  pass(m, dst, clear = true) { this.q.material = m; this.r.setRenderTarget(dst); const ac = this.r.autoClear; this.r.autoClear = clear; this.r.render(this.sc, this.cam); this.r.autoClear = ac; }
  render(scene, cam) {
    const r = this.r; r.setRenderTarget(this.rt); r.render(scene, cam); const L = this.lv;
    if (this.bloom) { let s = this.rt; L.forEach((d, i) => { this.down.uniforms.t.value = s.texture; this.down.uniforms.p.value.set(.75 / s.width, .75 / s.height); this.down.uniforms.k.value = i ? 0 : 1.0; this.pass(this.down, d); s = d; }); for (let i = L.length - 1; i > 0; i--) { this.up.uniforms.t.value = L[i].texture; this.up.uniforms.p.value.set(1 / L[i].width, 1 / L[i].height); this.pass(this.up, L[i - 1], false); } }
    this.fin.uniforms.t.value = this.rt.texture; this.fin.uniforms.b.value = L[0].texture; this.fin.uniforms.kb.value = this.bloom ? .11 : 0; this.pass(this.fin, null);
  }
};
})();
