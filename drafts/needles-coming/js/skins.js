// Skaters: Dot and friends. Each skin recolours the shared model and adds a few parts of its own. Looks only, no powers.
import * as THREE from 'three'; import { col, fix, eyeTex } from './kit.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const P = o => fix(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .35, clearcoat: .8, clearcoatRoughness: .1, ...o }));
const S = o => fix(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, ...o }));
// the shell: spots, stripes or plain, glossy or metal, with optional glowing spots
const SPOTS = [[0, 1.24, -.36, .10], [.30, 1.18, -.26, .085], [.21, .92, -.40, .105], [.40, .82, -.20, .085], [.16, .62, -.38, .08], [.35, 1.02, .02, .08], [.40, .60, .0, .07]].map(([x, y, , r]) => new THREE.Vector4(x, y, -.05 - .485 * Math.sqrt(Math.max(0, 1 - (x / .535) ** 2 - ((y - .9) / .585) ** 2)), r));
export function shellMat({ color = '#e4121c', spot = '#030304', glow = null, kind = 'spots', metal = 0, rough = .32, flake = 0 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, color, roughness: rough, metalness: metal, clearcoat: 1, clearcoatRoughness: .04, side: THREE.DoubleSide }); m.defines = { KIND: { spots: 0, stripes: 1, plain: 2 }[kind] };
  const sc = col(spot), ge = glow ? col(glow) : col('#000');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uSp: { value: SPOTS }, uSpC: { value: sc }, uSpE: { value: ge }, uFl: { value: flake } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;uniform vec4 uSp[7];uniform vec3 uSpC,uSpE;uniform float uFl;\nfloat hh(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.54);}')
      .replace('#include <color_fragment>', `#include <color_fragment>
float bk=0.;
#if KIND==0
for(int i=0;i<7;i++){vec3 d=vec3(abs(vO.x),vO.yz)-uSp[i].xyz;float r=length(d);bk=max(bk,1.-smoothstep(uSp[i].w-.008,uSp[i].w+.008,r));}
#elif KIND==1
float yy=vO.y*5.2+.15; bk=smoothstep(.40,.46,abs(fract(yy)-.5))*step(.45,vO.y)*step(vO.y,1.38);
#endif
float seam=1.-smoothstep(.012,.03,abs(vO.x));bk=max(bk,seam*.85*(KIND==2?.6:1.));
vec3 base=diffuseColor.rgb*(.75+.5*smoothstep(.4,1.4,vO.y));
if(uFl>0.){ float f=hh(floor(vO*180.)); base*=1.+uFl*(f*f*f*2.-.3); }
diffuseColor.rgb=mix(base,uSpC,bk);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uSpE*bk*(KIND==0?1.:.0);');
  };
  return m;
}
// a tube that gets thinner toward its tip
function taper(pts, r0, r1, seg = 24, rad = 10) {
  const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, seg, 1, rad, false), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i <= seg; i++) { const u = i / seg, r = r0 + (r1 - r0) * Math.pow(u, .9), o = c.getPointAt(u); for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; p.setXYZ(k, o.x + n.getX(k) * r, o.y + n.getY(k) * r, o.z + n.getZ(k) * r); } }
  p.needsUpdate = true; g.computeVertexNormals(); return g;
}
const white = g => { const c = new Float32Array(g.attributes.position.count * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
const mesh = (g, m) => { const o = new THREE.Mesh(white(g), m); o.castShadow = true; return o; };
// ---- extra parts
const X = {
  horn(d, o) { const m = P({ color: o.horn || '#3a4a7a', roughness: .2, clearcoat: 1, metalness: o.hornMetal || .45 }); const h = mesh(taper([V(0, 1.84, .30), V(0, 2.08, .44), V(0, 2.36, .47), V(0, 2.56, .37), V(0, 2.62, .27)], .115, .012), m); d.headParts.add(h); const h2 = mesh(taper([V(0, 1.94, .02), V(0, 2.10, .02), V(0, 2.20, -.06)], .07, .01, 10, 8), m); d.headParts.add(h2); },
  shades(d, o) { const g = new THREE.CylinderGeometry(.44, .44, .16, 28, 1, true, -.78, 1.56), m = new THREE.MeshPhysicalMaterial({ color: '#07070c', metalness: .7, roughness: .06, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.8, side: THREE.DoubleSide, emissive: o.lens || '#ff6a10', emissiveIntensity: .12 }); const s = mesh(g, m); s.position.set(0, 1.69, -.02); s.scale.set(1, 1, 1.02); d.headParts.add(s); const r = mesh(new THREE.TorusGeometry(.44, .016, 6, 40, 1.6).rotateX(Math.PI / 2).rotateY(Math.PI / 2 - .8), P({ color: '#d8dbe6', metalness: 1, roughness: .2 })); r.position.set(0, 1.77, -.02); d.headParts.add(r); d.hideEyes = true; },
  chain(d, o) { const m = P({ color: '#ffc04a', metalness: 1, roughness: .18 }); const c = mesh(new THREE.TorusGeometry(.255, .028, 8, 36).rotateX(Math.PI / 2 - .25), m); c.position.set(0, 1.22, .02); d.torso.add(c); const disc = mesh(new THREE.CylinderGeometry(.065, .065, .02, 24).rotateX(Math.PI / 2 - .25), P({ color: '#101014', roughness: .2 })); disc.position.set(0, 1.11, .31); const lab = mesh(new THREE.CylinderGeometry(.026, .026, .026, 16).rotateX(Math.PI / 2 - .25), m); lab.position.copy(disc.position); d.torso.add(disc, lab); },
  lantern(d, o) { const m = new THREE.MeshStandardMaterial({ color: o.glow, emissive: o.glow, emissiveIntensity: 2.6, roughness: .4 }); const l = mesh(new THREE.SphereGeometry(.25, 24, 16), m); l.scale.set(1.05, .85, 1); l.position.set(0, .50, -.30); d.torso.add(l); d.lantern = m; const halo = new THREE.PointLight(o.glow, 1.4, 4, 2); halo.position.set(0, .45, -.6); d.torso.add(halo); d.lanternLight = halo; },
  goggles(d, o) { const fr = P({ color: o.frame || '#6a3a1a', roughness: .5 }), gl = new THREE.MeshPhysicalMaterial({ color: '#9ff0ff', roughness: .05, transmission: 0, metalness: .2, emissive: '#3ab0d0', emissiveIntensity: .5, clearcoat: 1 }); for (const sx of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(.09, .028, 8, 24), fr); r.position.set(sx * .13, 1.90, .25); r.rotation.x = -.55; d.headParts.add(r); const g = mesh(new THREE.CircleGeometry(.085, 20), gl); g.position.copy(r.position); g.rotation.x = -.55; g.translateZ(.005); d.headParts.add(g); } const b = mesh(new THREE.TorusGeometry(.37, .02, 6, 40).rotateX(Math.PI / 2 - .5), fr); b.position.set(0, 1.92, 0); d.headParts.add(b); },
  fuzz(d, o) { const m = new THREE.MeshPhysicalMaterial({ color: o.fuzz || '#ffd23c', roughness: 1, sheen: 1, sheenColor: col('#fff6d0'), sheenRoughness: .8 }); const f = mesh(new THREE.TorusGeometry(.25, .085, 10, 30).rotateX(Math.PI / 2), m); f.position.set(0, 1.26, -.01); d.torso.add(f); },
  stinger(d, o) { const s = mesh(new THREE.ConeGeometry(.06, .22, 12).rotateX(-Math.PI / 2 - .6), P({ color: '#141218', roughness: .2 })); s.position.set(0, .40, -.42); d.torso.add(s); },
  wings(d, o) { const tx = new THREE.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false }); d.miniWings = [-1, 1].map(sx => { const p = new THREE.Group(), w = new THREE.Mesh(new THREE.CircleGeometry(.22, 20).scale(1, 1.6, 1).translate(0, .30, 0), tx); p.add(w); p.position.set(sx * .12, 1.36, -.48); p.rotation.set(-.6, 0, sx * .7); d.torso.add(p); return p; }); },
};
// ---- the list. unlock: id of the level whose end unlocks it
export const SKINS = [
  { id: 'dot', name: 'Dot', who: 'the ladybug', sw: ['#e4121c', '#17151d'], eye: ['#3fae4a', '#0c3a1c'] },
  { id: 'rocco', name: 'Rocco', who: 'the rhino beetle', sw: ['#24345e', '#ff7a1a'], eye: ['#7a4a1a', '#2a1406'], bulk: 1.13, shell: { color: '#22305a', kind: 'plain', metal: .35, rough: .25, flake: .35 }, phones: ['#17151d', '#ff7a1a'], skate: ['#16141c', '#ff7a1a', '#ff7a1a'], wheel: '#ff7a1a', glove: '#2a2834', scarf: null, legs: ['#22305a', '#ff7a1a'], tips: '#ff7a1a', parts: ['horn', 'shades', 'chain'], brow: 1.6 },
  { id: 'zip', name: 'Zip', who: 'the firefly', sw: ['#127a86', '#d4ff3a'], eye: ['#e0a020', '#4a2a04'], shell: { color: '#127a86', kind: 'plain', rough: .28 }, glow: '#d4ff3a', phones: ['#7a4aff', '#d4ff3a'], skate: ['#f4f8ff', '#7a4aff', '#d4ff3a'], wheel: '#d4ff3a', scarf: '#d4ff3a', legs: ['#7a4aff', '#d4ff3a'], tips: '#d4ff3a', tipGlow: 1, parts: ['lantern', 'goggles'] },
  { id: 'buzz', name: 'Buzz', who: 'the bumblebee', sw: ['#ffc21a', '#141218'], eye: ['#6a3a14', '#2a1406'], shell: { color: '#ffc21a', spot: '#141218', kind: 'stripes', rough: .3 }, fuzz: '#ffd23c', phones: ['#141218', '#ffc21a'], skate: ['#141218', '#ffc21a', '#ffc21a'], wheel: '#ffc21a', scarf: null, legs: ['#141218', '#ffc21a'], tips: '#141218', parts: ['fuzz', 'stinger', 'wings'] },
  { id: 'gold', name: 'Gold Record Dot', who: 'unlocked on Side A', unlock: 'a', sw: ['#ffc04a', '#17151d'], eye: ['#3fae4a', '#0c3a1c'], shell: { color: '#ffc04a', kind: 'spots', metal: .9, rough: .18 }, phones: ['#17151d', '#ffc04a'], scarf: '#17151d' },
  { id: 'midnight', name: 'Midnight Dot', who: 'unlocked on Third Rail', unlock: 'under', sw: ['#2a145a', '#36e0ff'], eye: ['#36e0ff', '#0a2a4a'], shell: { color: '#2a145a', spot: '#0a2a3a', glow: '#36e0ff', kind: 'spots', rough: .25 }, phones: ['#36e0ff', '#2a145a'], scarf: '#36e0ff', legs: ['#2a145a', '#36e0ff'], tips: '#36e0ff', tipGlow: 1 },
  { id: 'gold-rocco', name: 'Golden Rocco', who: 'unlocked on Crosstown', unlock: 'streets', base: 'rocco', sw: ['#ffc04a', '#17151d'], shell: { color: '#ffc04a', kind: 'plain', metal: .95, rough: .15, flake: .2 }, horn: '#ffc04a', hornMetal: .95, lens: '#ff2a80' },
  { id: 'neon-zip', name: 'Neon Zip', who: 'unlocked on Skyline', unlock: 'roof', base: 'zip', sw: ['#ff2aa0', '#36e0ff'], shell: { color: '#ff2aa0', kind: 'plain', rough: .22 }, glow: '#36e0ff', phones: ['#36e0ff', '#ff2aa0'], scarf: '#36e0ff', legs: ['#ff2aa0', '#36e0ff'], tips: '#36e0ff', wheel: '#36e0ff' },
];
export const skin = id => { const s = SKINS.find(k => k.id === id) || SKINS[0]; return s.base ? { ...SKINS.find(k => k.id === s.base), ...s } : s; };
/** material overrides per model part for this skin */
export function overrides(s, M) {
  const o = { all: {} }; if (s.id === 'dot') return o;
  if (s.shell) o.all.shell = shellMat(s.shell);
  if (s.phones) { o.phones = { yellow: P({ color: s.phones[0], clearcoat: .8 }), pink: S({ color: s.phones[1] }), glowpink: S({ color: s.phones[1], emissive: s.phones[1], emissiveIntensity: 2.2 }) }; }
  if (s.skate) o.skate = { boot: P({ color: s.skate[0], roughness: .38, clearcoat: .5 }), pink: S({ color: s.skate[1] }), stripe: S({ color: s.skate[2] }) };
  if (s.wheel) o.wheel = { wheel: P({ color: s.wheel, roughness: .3, clearcoat: .7 }) };
  if (s.glove) o.glove = { glove: P({ color: s.glove, roughness: .6, clearcoat: .2 }) };
  if (s.tips) o.tip = { red: s.tipGlow ? S({ color: s.tips, emissive: s.tips, emissiveIntensity: 2 }) : P({ color: s.tips, clearcoat: 1 }) };
  return o;
}
export function extras(s, d) { for (const k of s.parts || []) X[k](d, s); }
export const eyeOf = s => eyeTex(...(s.eye || SKINS[0].eye));
