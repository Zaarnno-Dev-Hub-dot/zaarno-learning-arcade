// Loading, materials, the street itself and everything standing beside it.
'use strict';
const Assets = { mesh: {}, tex: {} };
const b64 = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
function geomFrom(m) {
  const g = new THREE.BufferGeometry(), q = b64(m.p, Uint16Array), p = new Float32Array(m.n * 3);
  for (let i = 0; i < m.n; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = m.lo[k] + q[i * 3 + k] / 65535 * m.sz[k];
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(b64(m.m, Int8Array), 4, true)); // 4th byte is padding
  const nr = g.getAttribute('normal'), n3 = new Int8Array(m.n * 3); for (let i = 0; i < m.n; i++) for (let k = 0; k < 3; k++) n3[i * 3 + k] = nr.array[i * 4 + k];
  g.setAttribute('normal', new THREE.BufferAttribute(n3, 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(b64(m.u, Uint16Array), 2, true));
  g.setIndex(new THREE.BufferAttribute(b64(m.i, m.n < 65536 ? Uint16Array : Uint32Array), 1));
  g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
const MODELS = ['racer', 'gable', 'bay', 'shop', 'tower', 'ware', 'props', 'room', 'furn'];
const IMAGES = ['racer', 'racer_n', 'racer_o', 'gable', 'gable_n', 'gable_o', 'bay', 'bay_n', 'bay_o', 'shop', 'shop_n', 'shop_o', 'tower', 'tower_n', 'tower_o', 'ware', 'ware_n', 'ware_o', 'props', 'props_n', 'props_o',
  'room', 'furn', 'furn_n', 'furn_o', 'sky', 't_asphalt', 't_asphalt_n', 't_paver', 't_paver_n', 't_grass', 't_grass_n', 't_plank', 't_plank_n', 't_rock', 't_rock_n', 't_noise'];
async function getBlob(url) { // fetch keeps the pictures usable in WebGL inside a sandboxed frame
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return r;
}
async function loadImage(url) {
  let src = url, rev = null;
  try { src = rev = URL.createObjectURL(await (await getBlob(url)).blob()); } catch (e) { src = url; }
  return new Promise((ok, no) => { const im = new Image(); if (!rev) im.crossOrigin = 'anonymous'; im.onload = () => { if (rev) URL.revokeObjectURL(rev); ok(im); }; im.onerror = () => no(new Error('picture ' + url)); im.src = src; });
}
async function loadAll(onProgress) {
  const total = MODELS.length + IMAGES.length; let done = 0; const tick = () => onProgress(++done / total);
  const jobs = MODELS.map(n => async () => { const d = await (await getBlob('a/' + n + '.json')).json(); for (const k in d) Assets.mesh[k] = geomFrom(d[k]); tick(); })
    .concat(IMAGES.map(n => async () => {
      const im = await loadImage('a/' + n + '.webp'), t = new THREE.Texture(im), data = /_(n|o)$/.test(n) || n === 't_noise';
      t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace; if (n[0] === 't' && n[1] === '_') t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = n[0] === 't' && n[1] === '_' ? 8 : 4; t.needsUpdate = true; Assets.tex[n] = t; tick();
    }));
  let i = 0; const run = async () => { while (i < jobs.length) await jobs[i++](); };
  await Promise.all(Array.from({ length: 6 }, run));
}

const SUN = new THREE_V(-.62, .55, .50); // toward the sun, same as in the sky picture
function THREE_V(x, y, z) { const l = Math.hypot(x, y, z); this.x = x / l; this.y = y / l; this.z = z / l; }
const FOG = { color: '#e6c9a4', near: 90, far: 2600 };
const Mats = {};
// shared fog: thicker with distance, warmer toward the sun
function patchFog(sh) {
  sh.uniforms.uSun = { value: new THREE.Vector3(SUN.x, SUN.y, SUN.z) };
  sh.vertexShader = sh.vertexShader.replace('#include <fog_pars_vertex>', 'varying vec3 vFogW;').replace('#include <fog_vertex>', `
    vec4 fw = vec4(transformed, 1.); 
    #ifdef USE_INSTANCING
      fw = instanceMatrix * fw;
    #endif
    vFogW = (modelMatrix * fw).xyz;`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <fog_pars_fragment>', `varying vec3 vFogW; uniform vec3 uSun; uniform vec3 fogColor;
    vec3 aerial(vec3 c){ vec3 d = vFogW - cameraPosition; float r = length(d); d /= r; float f = 1. - exp(-pow(r / 1500., 1.25)); float g = pow(max(dot(d, uSun) * .5 + .5, 0.), 3.); vec3 hz = mix(vec3(.62,.68,.78), vec3(1.05,.80,.55), .35 + .65 * g); return mix(c, hz, f * .93); }`)
    .replace('#include <fog_fragment>', 'gl_FragColor.rgb = aerial(gl_FragColor.rgb);');
}
function atlasMat(n, o = {}) { // baked atlas: colour, normals, and (occlusion, roughness, tint/glow mask)
  const { tint, ...rest } = o, t = Assets.tex, m = new THREE.MeshStandardMaterial({ map: t[n], normalMap: t[n + '_n'], aoMap: t[n + '_o'], roughnessMap: t[n + '_o'], roughness: 1, metalness: 0, ...rest });
  m.envMapIntensity = o.envMapIntensity || 1; m.normalScale = new THREE.Vector2(1.25, 1.25);
  if (o.tint) m.defines = { ...m.defines, USE_TINT: 1 };
  m.onBeforeCompile = sh => {
    patchFog(sh); if (o.tint) { sh.uniforms.uTint = { value: new THREE.Color(o.tint) }; sh.fragmentShader = 'uniform vec3 uTint;\n' + sh.fragmentShader; }
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `
      float mk = texture2D(aoMap, vMapUv).b; float tintM = smoothstep(.22,.42,mk) * (1. - smoothstep(.6,.8,mk)); float glowM = smoothstep(.72,.95,mk);
      #ifdef USE_TINT
        diffuseColor.rgb *= mix(vec3(1.), uTint, tintM);
      #elif defined(USE_COLOR) || defined(USE_INSTANCING_COLOR) || defined(USE_COLOR_ALPHA)
        diffuseColor.rgb *= mix(vec3(1.), vColor.rgb, tintM);
      #endif`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * glowM * 1.5;');
  };
  m.customProgramCacheKey = () => 'atlas' + (tint ? 't' : ''); return m;
}
function tileMat(n, o = {}) {
  const m = new THREE.MeshStandardMaterial({ map: Assets.tex['t_' + n], normalMap: Assets.tex['t_' + n + '_n'], roughness: o.rough || .92, vertexColors: !!o.vc, side: o.side || THREE.FrontSide });
  m.normalScale = new THREE.Vector2(o.ns || 1, o.ns || 1); m.onBeforeCompile = sh => { patchFog(sh); if (o.patch) o.patch(sh); }; m.customProgramCacheKey = () => 'tile-' + n + (o.vc ? 'c' : ''); return m;
}
// ------------------------------------------------------------ strips that follow the street
function strip(s0, s1, step, cols, uvScale, colorFn) { // cols: s => [[d, h], ...] same count each row
  const V = [], U = [], C = [], I = [], p = {}; let rows = 0, nc = 0;
  for (let s = s0; s <= s1 + .01; s += step) {
    const c = cols(s); nc = c.length; let run = 0;
    for (let i = 0; i < nc; i++) { if (i) run += Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]); Track.pos(s, c[i][0], c[i][1], p); V.push(p.x, p.y, p.z); U.push((c[0][0] + run) / uvScale, s / uvScale); if (colorFn) C.push(...colorFn(i, s, c[i])); }
    rows++;
  }
  for (let r = 0; r < rows - 1; r++) for (let i = 0; i < nc - 1; i++) { const a = r * nc + i, b = a + 1, c = a + nc, d = c + 1; I.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); if (colorFn) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function roadGeo(s0, s1) { // with (d, s) kept for the paint
  const D = [-1, -.7, -.35, 0, .35, .7, 1], g = strip(s0, s1, 4, s => { const w = Track.hw(s); return D.map(q => [q * w, .06 * (1 - q * q)]); }, 8);
  const uv = g.getAttribute('uv'), ds = new Float32Array(uv.count * 3); let i = 0; for (let s = s0; s <= s1 + .01; s += 4) for (const q of D) { ds[i++] = q * Track.hw(s); ds[i++] = s; ds[i++] = Track.hw(s); }
  g.setAttribute('ds', new THREE.BufferAttribute(ds, 3)); return g;
}
function roadPatch(sh) {
  sh.uniforms.uNz = { value: Assets.tex.t_noise };
  sh.vertexShader = 'attribute vec3 ds; varying vec3 vDs;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDs = ds;');
  sh.fragmentShader = 'varying vec3 vDs; uniform sampler2D uNz;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    float d = vDs.x, s = vDs.y, hw = vDs.z; vec3 n1 = texture2D(uNz, vec2(d, s) / 37.).rgb, n2 = texture2D(uNz, vec2(d, s) / 5.3).rgb;
    float px = fwidth(d) + .012, py = fwidth(s) + .02;
    #define LN(x,c,w) (1. - smoothstep((w) - px, (w) + px, abs((x) - (c))))
    float wearF = smoothstep(.3, .52, n2.g + (n1.r - .5) * .5);
    float dbl = LN(d, .17, .07) + LN(d, -.17, .07); float edge = LN(abs(d), hw - .55, .07);
    float dash = LN(abs(d), hw * .5, .06) * step(.45, fract(s / 7.));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.55,.12), min(dbl, 1.) * wearF * .9);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80,.76,.68), min(edge + dash * .75, 1.) * wearF * .85);
    float zeb = 0.; for (int i = 0; i < 7; i++) { float c = CROSS[i]; float q = s - c; zeb += step(abs(abs(q) - 7.), 1.4) * step(.5, fract(d / 1.3 + .25)); float cob = 1. - smoothstep(4.6, 5.0, abs(q)); vec2 cu = vec2(d * 2.6 + floor(s * 3.4) * .5, s * 3.4); vec2 f = abs(fract(cu) - .5); float gap = smoothstep(.36, .47, max(f.x, f.y)); float rn = fract(sin(dot(floor(cu), vec2(12.98, 78.2))) * 43758.5); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.30,.24,.20), vec3(.44,.36,.30), rn) * (1. - gap * .75), cob); }
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80,.76,.68), min(zeb, 1.) * wearF * .85);
    float w1 = sin(s * .045) * 1.1 + sin(s * .017) * 1.4; float skid = (LN(d, w1 + 2.2, .22) + LN(d, w1 - 2.2, .22)) * smoothstep(.45, .62, n1.b) ; diffuseColor.rgb *= 1. - .55 * min(skid, 1.) * (.6 + .4 * n2.r);
    float patchy = smoothstep(.56, .6, n1.g); diffuseColor.rgb *= 1. - .28 * patchy; diffuseColor.rgb *= .82 + .36 * n1.r;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.34,.26), smoothstep(hw - 1.1, hw, abs(d)) * .55 * n2.r);`);
  sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'const float CROSS[7] = float[7](350., 600., 1310., 1770., 2280., 4330., 5030.);\nvoid main() {');
}
// ------------------------------------------------------------ leaves
function bushGeo(seed, n, rx, ry, leaf, cols, flower) {
  const R = rng(seed), V = [], N = [], C = [], I = [], c = new THREE.Color(), a = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const u = R() * 2 - 1, ph = R() * 6.283, r = .72 + .34 * Math.sqrt(R()), q = Math.sqrt(1 - u * u), lump = 1 + .22 * Math.sin(ph * 3 + seed) * q + .14 * Math.sin(u * 5 + ph * 2);
    nn.set(q * Math.cos(ph), u, q * Math.sin(ph)); a.set(nn.x * rx * r * lump, ry + nn.y * ry * r * lump, nn.z * rx * r * lump);
    t.set(R() - .5, R() - .5, R() - .5).cross(nn).normalize(); b.copy(nn).cross(t).addScaledVector(nn, .5 + R() * .6).normalize(); const fl = flower && R() < .13 && u > -.3, L = leaf * (fl ? .6 : .7 + R() * .6), k = V.length / 3;
    for (const [x, y] of [[-.45, 0], [.45, 0], [.3, 1], [-.3, 1]]) { V.push(a.x + (t.x * x + b.x * y) * L, a.y + (t.y * x + b.y * y) * L, a.z + (t.z * x + b.z * y) * L); N.push(nn.x * .8 + b.x * .2, nn.y * .8 + .25, nn.z * .8 + b.z * .2); }
    c.set(fl ? flower : cols[(R() * cols.length) | 0]); const sh = (.38 + .62 * (u * .5 + .5)) * (.75 + .4 * (r - .72) / .34) * (.85 + R() * .3); for (let q2 = 0; q2 < 4; q2++) C.push(c.r * sh * (q2 > 1 ? 1.15 : .8), c.g * sh * (q2 > 1 ? 1.15 : .8), c.b * sh * (q2 > 1 ? 1.15 : .8)); I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  return { V, N, C, I };
}
function fin(parts) { // merge vertex-coloured pieces
  const V = [], N = [], C = [], I = []; for (const p of parts) { const k = V.length / 3; for (const x of p.V) V.push(x); for (const x of p.N) N.push(x); for (const x of p.C) C.push(x); for (const x of p.I) I.push(x + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeBoundingSphere(); return g;
}
function trunk(h, r, col) { const V = [], N = [], C = [], I = [], c = new THREE.Color(col), n = 6; for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const a = i / n * 6.283; V.push(Math.cos(a) * r * (j ? .6 : 1.2), j ? h : -.8, Math.sin(a) * r * (j ? .6 : 1.2)); N.push(Math.cos(a), 0, Math.sin(a)); C.push(c.r * (j ? .5 : 1), c.g * (j ? .5 : 1), c.b * (j ? .5 : 1)); } for (let i = 0; i < n; i++) { const a = i, b = (i + 1) % n; I.push(a, a + n, b, b, a + n, b + n); } return { V, N, C, I }; }
const shift = (p, x, y, z) => { for (let i = 0; i < p.V.length; i += 3) { p.V[i] += x; p.V[i + 1] += y; p.V[i + 2] += z; } return p; };
function plants() {
  const G = ['#4f7a2a', '#6f9433', '#3f6a28', '#86a03c'], D = ['#2f5a34', '#3d6b3a', '#274c30'], M = Assets.mesh;
  M.bush = fin([bushGeo(1, 150, .95, .62, .42, G)]); M.bushR = fin([bushGeo(2, 150, .9, .6, .42, G, '#ff5a7a')]); M.bushY = fin([bushGeo(3, 150, .9, .62, .42, G, '#ffd24a')]);
  M.tree = fin([trunk(3, .2, '#7a5a40'), shift(bushGeo(4, 260, 1.9, 1.7, .78, G), 0, 2.2, 0), shift(bushGeo(5, 110, 1.2, 1.0, .7, G), 1.0, 4.3, .3)]);
  M.treeP = fin([trunk(3, .2, '#7a5a40'), shift(bushGeo(6, 300, 1.8, 1.6, .74, ['#f2a0b4', '#ffc4cc', '#e8839c', '#ffd9d9']), 0, 2.3, 0)]);
  M.cyp = fin([trunk(1, .16, '#6a4e38'), shift(bushGeo(7, 240, .85, 3.1, .66, D), 0, .5, 0)]);
  M.weed = fin([bushGeo(8, 70, .5, .3, .34, ['#8a9a44', '#b0a050', '#6f8a3a'])]);
}
// ------------------------------------------------------------ building the town in 120 m chunks
const CHUNK = 120, PAINTS = ['#e8a72c', '#3fa0a4', '#e88a9a', '#8f70b8', '#8fb478', '#5f8fd0', '#e8764a', '#f0d9a0', '#cf4f44', '#58b0c8', '#d88ab8', '#c8d070'], BRICKS = ['#b8583c', '#c87a50', '#9a5046', '#d8a878', '#8a6a78', '#c0503a'];
const Town = { chunks: [], live: [], group: null };
function buildTown(scene, quality) {
  const R = rng(2026), grp = Town.group = new THREE.Group(); scene.add(grp); plants();
  for (const n of ['gable', 'bay', 'shop', 'tower', 'ware', 'props']) Mats[n] = atlasMat(n);
  Mats.leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }); Mats.leaf.customProgramCacheKey = () => 'leaf'; Mats.leaf.onBeforeCompile = sh => { patchFog(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); };
  Mats.road = tileMat('asphalt', { patch: roadPatch, rough: .8 }); Mats.pave = tileMat('paver', { rough: .9 }); Mats.plank = tileMat('plank', { rough: .8, ns: 1.4 });
  const groundPatch = sh => { sh.uniforms.uRock = { value: Assets.tex.t_rock }; sh.uniforms.uNz = { value: Assets.tex.t_noise }; sh.fragmentShader = 'uniform sampler2D uRock, uNz;\n' + sh.fragmentShader.replace('#include <map_fragment>', `vec4 ga = texture2D(map, vMapUv); vec3 ro = texture2D(uRock, vMapUv * .5).rgb; float nn = texture2D(uNz, vMapUv * .13).r; vec3 gr = ga.rgb * (.75 + .5 * nn); diffuseColor.rgb *= mix(gr, ro, smoothstep(.35, .65, vColor.r + (nn - .5) * .5)) * vColor.g;`).replace('#include <color_fragment>', ''); };
  Mats.ground = tileMat('grass', { vc: 1, patch: groundPatch, ns: 1.2 });
  const kinds = {}; const matOf = k => kinds[k] || (kinds[k] = /^(bush|tree|cyp|weed)/.test(k) ? Mats.leaf : Mats[k.replace('_lo', '')] || Mats.props);
  const nCh = Math.ceil((Track.length + 120) / CHUNK), bag = Array.from({ length: nCh + 1 }, () => ({}));
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  const chunkOf = s => Math.max(0, Math.min(nCh, Math.floor((s + 120) / CHUNK)));
  const put = (k, s, d, yaw = 0, o = {}) => { // yaw 0 = asset front looks back up the street
    Track.pos(s, d, o.y || 0, p); if (o.slope || o.ref) { e.set(-Math.atan(Track.g(s)), -Track.h(s), 0, 'YXZ'); q.setFromEuler(e); q.multiply(q2.setFromAxisAngle(UP, yaw)); } else { e.set(0, yaw - Track.h(s), 0, 'YXZ'); q.setFromEuler(e); } const z = o.sc || 1; sc.set(z, z * (o.sy || 1), z); mtx.compose(p, q, sc);
    const b = bag[chunkOf(s)]; (b[k] || (b[k] = [])).push({ m: mtx.clone(), c: o.c || null, ref: o.ref || null, lo: o.lo });
  };
  Town.put = put;
  const pick = a => a[(R() * a.length) | 0], face = sd => sd > 0 ? -Math.PI / 2 : Math.PI / 2; // front toward the road
  // ---- terrace houses and shops
  const FRONT = { gable: [5.4, 6.25], bay: [5.15, 5.1], tower: [6.7, 6.25], shop: [6.6, 3.65], ware: [9.3, 4.1] }; let lastC = '';
  const mixOf = s => s < 900 ? ['gable', 'gable', 'bay', 'gable', 'tower', 'bay'] : s < 2200 ? ['shop', 'shop', 'bay', 'shop', 'gable', 'tower'] : s < 3940 ? ['gable', 'tower', 'bay'] : ['ware', 'ware', 'shop', 'ware'];
  for (const sd of [-1, 1]) {
    let s = -100 + (sd > 0 ? 2 : 0), prev = '';
    while (s < 5425) {
      const cross = [350, 600, 1310, 1770, 2280, 4330, 5030].some(c => Math.abs(s + 3 - c) < 9), join = JOINS.some(j => j.side === sd && Math.abs(j.s - s - 3) < 9);
      const zig = s > 2215 && s < 3925; if (cross || join) { s += 6; continue; }
      if (zig) { // only a few villas, on the hill side
        const inner = Track.k(s) * sd; if (R() < .2 && inner < .004 && Track.room(s, sd) > 45) { const k = pick(mixOf(s)); put(k, s + 3, sd * (Track.hw(s) + 5.5 + FRONT[k][1]), face(sd), { c: pick(PAINTS), y: -.2, sy: 1 + R() * .1 }); s += FRONT[k][0] + 6; } else s += 9; continue;
      }
      if (Track.room(s, sd) < 24) { s += 5; continue; }
      let k = pick(mixOf(s)); if (k === 'tower' && prev === 'tower') k = 'bay'; prev = k; const [w, f] = FRONT[k], stretch = 1 + Math.max(0, Track.k(s) * sd) * 0; let c; do c = pick(k === 'ware' ? BRICKS : k === 'shop' && R() < .55 ? BRICKS : PAINTS); while (c === lastC); lastC = c;
      put(k, s + w / 2, sd * (Track.hw(s + w / 2) + 2.95 + f), face(sd) + (R() - .5) * .012, { c, sy: 1 + R() * .09, y: (R() - .5) * .25 });
      if (k === 'gable' || k === 'bay' || k === 'tower') { const dd = sd * (Track.hw(s) + 3.9); put(pick(['bush', 'bushR', 'bushY', 'bush']), s + w * .22, dd, R() * 6, { sc: .8 + R() * .5, y: .1 }); if (R() < .6) put(pick(['bush', 'bushR', 'bushY']), s + w * .36, dd + sd * .6, R() * 6, { sc: .7 + R() * .5, y: .1 }); if (R() < .45) put('fence', s + w * .3, sd * (Track.hw(s) + 3.05), face(sd), { y: .15 }); }
      const gap = R() < .12 ? 3.5 + R() * 3 : .08; if (gap > 1) put(pick(['tree', 'treeP', 'cyp']), s + w + gap / 2, sd * (Track.hw(s) + 5.5 + R() * 2), R() * 6, { sc: .9 + R() * .4 }); s += w * (1 + Math.max(0, -Track.k(s) * sd) * 0 + Math.max(0, Track.k(s) * sd) * (6 + f)) + gap;
    }
  }
  // ---- roofs stepping down the hill behind the first row
  for (const sd of [-1, 1]) for (let row = 0; row < 3; row++) for (let s = -90 + row * 4; s < 5380; s += 11 + R() * 7) {
    const zig = s > 2200 && s < 3940, d = 27 + row * 17 + R() * 6; if (Track.room(s, sd) < d + 16 || Track.room(s, -sd) < 0) continue; if (zig && R() < .45) continue;
    const k = pick(s > 3940 ? ['ware', 'shop', 'gable'] : ['gable', 'bay', 'shop', 'tower', 'gable']); put(k + '_lo', s, sd * (Track.hw(s) + d), (R() < .5 ? face(sd) : face(-sd)) + (R() - .5) * .5, { c: pick(k === 'ware' ? BRICKS : PAINTS), y: groundH(s, sd, Track.hw(s) + d) - .6, lo: 1 }); if (R() < .5) put(pick(['tree', 'cyp', 'tree', 'treeP']), s + 6, sd * (Track.hw(s) + d + 5), R() * 6, { y: groundH(s, sd, Track.hw(s) + d + 5) - .2, sc: 1 + R() * .6, lo: 1 });
  }
  // ---- street furniture
  for (let s = -80; s < 5440; s += 24) { const sd = (Math.round(s / 24) & 1) ? 1 : -1, hw = Track.hw(s), zig = s > 2200 && s < 3940; put('lamp', s, sd * (hw + .55), 0, { y: .16 }); if (!zig && R() < .5) put(pick(['mailbox', 'bench', 'bin', 'planter', 'hydrant', 'planter']), s + 7, sd * (hw + .75), face(sd), { y: .16 }); if (!zig && R() < .4) { const pd = -sd * (hw + .8), ps = s + 11; put('planter', ps, pd, face(-sd), { y: .16 }); put(pick(['bushR', 'bushY', 'bush']), ps, pd, R() * 6, { y: .62, sc: .55 }); } }
  const poleAt = []; for (let s = -90; s < 5400; s += 42) { const sd = s < 2200 || s > 3940 ? 1 : -1; put('pole', s, sd * (Track.hw(s) + 1.35), 0, { y: .1 }); poleAt.push([s, sd]); }
  for (let s = 2215; s < 3930; s += 4) for (const sd of [-1, 1]) if (Track.room(s, sd) > 10) put('lowwall', s, sd * (Track.hw(s) + 1.6), face(sd), { y: -.05, pitch: 0, roll: 0, slope: 1 });
  for (let s = 2215; s < 3940; s += 5) for (const sd of [-1, 1]) { const rm = Track.room(s, sd); for (let i = 0; i < 2; i++) { const d = Track.hw(s) + 4 + R() * 34; if (d < rm * .9 && R() < .62) put(pick(['cyp', 'tree', 'bush', 'weed', 'bushY', 'cyp', 'bush']), s + R() * 5, sd * d, R() * 6, { y: groundH(s, sd, d) - .15, sc: .8 + R() * .7 }); } }
  for (const [s, sd] of [[2325, 1], [2350, 1], [2375, 1], [2565, -1], [2590, -1], [2615, -1], [2800, 1], [2825, 1], [2850, 1], [3050, -1], [3075, -1], [3100, -1], [3270, 1], [3295, 1], [3320, 1], [3500, -1], [3525, -1], [1060, 1], [1085, 1], [1500, 1], [1525, 1], [4240, -1], [4265, -1], [4530, 1], [4555, 1]]) put('chev', s, sd * (Track.hw(s) + .9), (sd > 0 ? -.5 : .5) + (sd > 0 ? 0 : Math.PI * 0), { y: .1 });
  for (let s = 4000; s < 5400; s += 13) for (const sd of [-1, 1]) if (R() < .6) { const k = pick(['crate', 'barrel', 'crate']), d = sd * (Track.hw(s) + 1.7 + R()); put(k, s, d, R() * 6, { y: .16 }); if (R() < .5) put(k, s + 1, d, R() * 6, { y: .16 }); if (R() < .4) put('crate', s + .4, d, R() * 6, { y: 1.04 }); }
  // ---- the pier and the harbour
  for (let s = 5470; s <= 5920; s += 5) for (const sd of [-1, 1]) { put('dock', s, sd * (Track.hw(s) + .35), 0, { y: .3 }); if (s % 10 === 0) put('dock', s, sd * 3, 0, { y: -1.2 }); if (s % 20 === 0 && s > 5480) put('lamp', s, sd * (Track.hw(s) + .9), 0, { y: 0 }); }
  put('arch', 5850, 0, 0, { sc: 1.22 }); put('arch', LEVELS[0].fin, 0, 0, { sc: 1.26 }); for (let i = 0; i < 46; i++) { const s = 5500 + R() * 1100, sd = R() < .5 ? -1 : 1, d = sd * (24 + R() * 260 + (s > 5930 ? -20 : 0)); if (Math.abs(d) < 26 && s > 5900) continue; put(R() < .82 ? 'boat' : 'buoy', s, d, R() * 6, { y: -Track.y(s) + .1, sc: .9 + R() * .9 }); }
  for (let i = 0; i < 90; i++) { const s = 300 + R() * 5200, sd = R() < .5 ? -1 : 1, d = sd * (420 + Track.y(s) * .7 + R() * 1500); if (Track.room(s, sd) < 200) continue; put('boat', s, d, R() * 6, { y: -Track.y(s) + .1, sc: 1.6 + R() * 2.4, lo: 1 }); }
  // ---- things to hit, things to collect
  const { O, P } = layRoad(); Town.obst = O; Town.picks = P;
  for (const o of O) put(o.k, o.s, o.d, o.rot + (o.k === 'car' ? Math.PI : 0), { y: .03 + o.y, c: o.k === 'car' ? pick(['#d8483c', '#3f8fb0', '#f0c050', '#e8e0d0', '#58a078', '#d87a9a']) : null, ref: o });
  for (const r of RAMPS) put('ramp', r.s, r.d, 0, { y: .02, slope: 1 }); 
  // ---- turn the bags into instanced meshes
  for (let c = 0; c <= nCh; c++) {
    const g = new THREE.Group(), near = new THREE.Group(), far = new THREE.Group(); g.add(near, far); grp.add(g); const s0 = c * CHUNK - 120, ch = { s0, s1: s0 + CHUNK, g, near, far }; Town.chunks.push(ch);
    const add = (k, arr, parent, shadow) => { const im = new THREE.InstancedMesh(Assets.mesh[k], matOf(k), arr.length); arr.forEach((it, i) => { im.setMatrixAt(i, it.m); if (/^(gable|bay|shop|tower|ware|car)/.test(k)) im.setColorAt(i, col.set(it.c || '#ffffff')); if (it.ref) { it.ref.im = im; it.ref.i = i; it.ref.m = it.m; } }); im.castShadow = shadow; im.receiveShadow = !/_lo$/.test(k); im.computeBoundingSphere(); parent.add(im); };
    for (const k in bag[c]) { const arr = bag[c][k], big = /^(gable|bay|shop|tower|ware)$/.test(k); if (big) { add(k, arr, near, true); add(k + '_lo', arr, far, false); } else add(k, arr, arr[0].lo || k === 'boat' || k === 'arch' || k === 'cyp' || k === 'tree' ? g : near, !arr[0].lo); }
    // ground, road, kerbs
    const a = s0, b = Math.min(s0 + CHUNK, Track.length); if (a >= b) continue; const mesh = (geo, m, sh = true) => { const o = new THREE.Mesh(geo, m); o.receiveShadow = sh; g.add(o); return o; };
    const pier = Math.max(a, 5480), rb = Math.min(b, 5480);
    if (rb > a) {
      mesh(roadGeo(a, rb), Mats.road);
      for (const sd of [-1, 1]) { const flip = c => sd > 0 ? c : c.map(([d, h]) => [-d, h]).reverse(); const zigAt = s => s > 2205 && s < 3935;
        mesh(strip(a, rb, 4, s => { const w = Track.hw(s), z = zigAt(s) ? 1.9 : 3.1; return flip([[w - .02, 0], [w, .17], [w + .22, .18], [w + .24, .16], [w + z, .17], [w + z + .02, -.3]]); }, 4), Mats.pave);
        mesh(strip(a, rb, 6, s => { const w = Track.hw(s), z = zigAt(s) ? 1.8 : 3.05, rm = Track.room(s, sd), o = []; for (const q of [z, z + 4, z + 9, z + 15, z + 24, z + 36, z + 54, z + 90, z + 170]) { const d = Math.min(w + q, Math.max(rm, w + z + q * .02)); o.push([d, groundH(s, sd, d)]); } const y = Track.y(s), dl = o[o.length - 1][0]; o.push([Math.min(dl + y * .7, Math.max(rm, dl + 2)), -y - 4]); return flip(o); }, 6, (i, s, c) => { const h = Math.abs(c[0]) - Track.hw(s); const zg = zigAt(s); return [h > 120 ? .7 : zg ? (h > 6 ? .85 : .3) : h > 20 ? .45 : 0, h > 60 ? .85 : 1, 0]; }), Mats.ground); }
    }
    if (b > pier) { const u = b >= Track.length ? Track.length + 0 : b; mesh(strip(pier, u, 4, s => { const w = Track.hw(s) + .7; return [[-w - .1, -.6], [-w, .05], [-w / 2, .05], [0, .05], [w / 2, .05], [w, .05], [w + .1, -.6]]; }, 4), Mats.plank); }
  }
  // wires
  const wv = []; const A = {}, B = {}; for (let i = 0; i + 1 < poleAt.length; i++) { const [s, sd] = poleAt[i], [s2, sd2] = poleAt[i + 1]; if (sd !== sd2) continue; for (const u of [-1.1, -.45, .45, 1.1]) { Track.pos(s, sd * (Track.hw(s) + 1.35) + u, 9.05, A); Track.pos(s2, sd2 * (Track.hw(s2) + 1.35) + u, 9.05, B); let px = A.x, py = A.y, pz = A.z; for (let k = 1; k <= 8; k++) { const t = k / 8, x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t - 4 * .9 * t * (1 - t), z = A.z + (B.z - A.z) * t; wv.push(px, py, pz, x, y, z); px = x; py = y; pz = z; } } }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wv, 3)); const wm = new THREE.LineBasicMaterial({ color: '#2a2220', transparent: true, opacity: .75 }); grp.add(new THREE.LineSegments(wg, wm));
  // bunting across the market and the pier
  const bv = [], bc = [], cols = ['#e8483c', '#f4c040', '#3fa0a4', '#f6ecd8', '#6a8fd0', '#e88a9a'].map(c => new THREE.Color(c));
  const flags = (s, h, sag) => { const w = Track.hw(s) + 3.6, n = 26; for (let i = 0; i < n; i++) { const t = i / n, t2 = (i + .8) / n, y = t => h - sag * 4 * t * (1 - t); Track.pos(s, -w + 2 * w * t, y(t), A); Track.pos(s, -w + 2 * w * t2, y(t2), B); const c = cols[(i + (s | 0)) % 6]; bv.push(A.x, A.y, A.z, B.x, B.y, B.z, (A.x + B.x) / 2, (A.y + B.y) / 2 - .75, (A.z + B.z) / 2); for (let q = 0; q < 3; q++) bc.push(c.r, c.g, c.b); } };
  for (let s = 1035; s < 2190; s += 38) flags(s, 9.6 + R(), 1.5); for (let s = 20; s < 300; s += 70) flags(s, 9.8, 1.4); for (let s = 5510; s < 5840; s += 40) flags(s, 4.6 + 3.2, .9);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bv, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); bg.computeVertexNormals(); const bm = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8 }); bm.onBeforeCompile = patchFog; bm.customProgramCacheKey = () => 'fogonly'; grp.add(new THREE.Mesh(bg, bm));
  Town.sea = sea(); scene.add(Town.sea);
}
function groundH(s, sd, d) { // the street runs along a ridge, so the town falls away on both sides
  const w = Track.hw(s), q = d - w, y = Track.y(s); let h; const zig = Math.min(1, Math.max(0, Math.min((s - 2190) / 40, (3950 - s) / 40)));
  const town = q < 14 ? -.05 : -.05 - Math.pow(q - 14, 1.25) * .16, cliff = q < 3 ? -.05 : (Track.k(s) * sd > .002 ? 1 : -1) * Math.min(14, (q - 3) * .55) - Math.max(0, q - 24) * .75; h = town * (1 - zig) + cliff * zig; return Math.max(h, -y - 3);
}
function sea() {
  const g = new THREE.PlaneGeometry(16000, 16000); g.rotateX(-Math.PI / 2); const m = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, nz: { value: Assets.tex.t_noise }, sky: { value: Assets.tex.sky }, sun: { value: new THREE.Vector3(SUN.x, SUN.y, SUN.z) }, foam: { value: new THREE.Vector3(0, 0, -1) } },
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 w; uniform float t; uniform sampler2D nz, sky; uniform vec3 sun, foam;
      vec2 hgt(vec2 p){ return texture2D(nz, p).rg - .5; }
      vec3 skyc(vec3 d){ float u = atan(d.x, -d.z) / 6.28318 + .5; float v = 1. - (.5 - asin(clamp(d.y,-1.,1.)) / 3.14159) / .56; vec3 c = textureLod(sky, vec2(u, v), 2.).rgb; return c * 1.6; }
      void main(){ vec3 d = w - cameraPosition; float r = length(d); d /= r; float k = 1. / (1. + r * .0016);
        vec2 a = hgt(w.xz * .021 + t * vec2(.012,.007)) + hgt(w.xz * .057 - t * vec2(.014,.02)) * .7 + hgt(w.xz * .0052 + t * .002) * .8; vec3 n = normalize(vec3(a.x * .55 * k, 1., a.y * .55 * k));
        float f = .03 + .97 * pow(1. - max(dot(-d, n), 0.), 5.); vec3 rd = reflect(d, n); rd.y = abs(rd.y) + .02; vec3 c = mix(vec3(.015,.19,.27) + vec3(.02,.12,.12) * (a.x + .5), skyc(normalize(rd)), clamp(f, 0., .9));
        float sp = pow(max(dot(normalize(rd), sun), 0.), 220.); c += vec3(1.,.75,.45) * sp * 6.;
        float rf = length(w.xz - foam.xy); if (foam.z > 0.) { float ring = smoothstep(2.6, .0, abs(rf - foam.z * 7.)) * exp(-foam.z * .55) + smoothstep(9., 2., rf) * exp(-foam.z * .35); c = mix(c, vec3(1.), clamp(ring * (.5 + a.y * 2.5 + .5), 0., .9)); }
        float fog = 1. - exp(-pow(r / 7600., 1.6)); float g = pow(max(dot(d, sun) * .5 + .5, 0.), 3.); c = mix(c, mix(vec3(.62,.76,.90), vec3(1.05,.84,.64), .22 + .6 * g), fog * .92); gl_FragColor = vec4(c, 1.); }` });
  const o = new THREE.Mesh(g, m); o.position.y = 0; return o;
}
function skyDome() {
  const g = new THREE.SphereGeometry(7000, 48, 24), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { sky: { value: Assets.tex.sky }, sun: { value: new THREE.Vector3(SUN.x, SUN.y, SUN.z) } }, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform sampler2D sky; uniform vec3 sun; void main(){ vec3 q = normalize(d); float u = atan(q.x, -q.z) / 6.2831853 + .5; float v = 1. - (.5 - asin(clamp(max(q.y, .001),-1.,1.)) / 3.14159265) / .56; vec3 c = textureGrad(sky, vec2(u, clamp(v,.001,.999)), dFdx(q.xy)*.1, dFdy(q.xy)*.1).rgb * 1.6;
      if (q.y < 0.) { float r = cameraPosition.y / max(-q.y, .0005); float fog = 1. - exp(-pow(r / 7600., 1.6)); float g = pow(max(dot(q, sun) * .5 + .5, 0.), 3.); vec3 s = mix(vec3(.30,.50,.62), mix(vec3(.62,.76,.90), vec3(1.05,.84,.64), .22 + .6 * g), fog * .92); c = mix(s, c, smoothstep(-.03, 0., q.y) * .6); }
      gl_FragColor = vec4(c, 1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -10; return o;
}
function showTown(s, hi) { for (const c of Town.chunks) { const a = c.s1 > s - 45, d = c.s0 - s; c.g.visible = a && d < 1500; const n = d < hi; c.near.visible = n; c.far.visible = !n; } }
