// The campus: loads the baked models and pictures, builds the scene, and knows where the ground and the walls are.
// North is -z. One unit is about a meter.
import * as THREE from '../lib/three-0.170.0.js';
export { THREE };
export const ROWS = [30, 0, -30], GX = 8.6, GY = 44, BK = 2.5, DEP = 1.4, FLOOR = .82;
export const HALL_AT = h => ({ x: h.side * 27, z: -ROWS[h.row] });
export const SPOT = { wren: [0, -51.2], bell: [0, 60.5], shed: [-25, 60], swem: [25, 60] };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
export const files = ['hall', 'wren', 'shed', 'swem', 'props', 'folk', 'room'];
const IMAGES = [...files, 'ground_l', 't_grass', 't_brick', 't_leaf', 't_win', 'sky'];

export function height(x, z) {
  const dx = clamp((GX + BK - Math.abs(x)) / BK, 0, 1), dz = clamp((GY + BK - Math.abs(z)) / BK, 0, 1); let y = -DEP * Math.min(dx, dz);
  if (Math.hypot(x, z + 57.3) < 7.9 && z < -49) y = 1.2; else if (Math.abs(x) < 3.1 && z <= -46.4 && z >= -49.2) y = Math.max(y, 1.2 * clamp((-46.4 - z) / 2.7, 0, 1));
  for (const r of ROWS) { const q = z + r, a = Math.abs(Math.abs(x) - 27); if (a < 2.9 && q > 4.2 && q < 8.8) y = .8 * clamp((8.7 - q) / 1.8, 0, 1); }
  return y;
}
// brick walks as [x0, x1, z0, z1]
export const WALKS = [[-14.6, -11.6, -50, 70], [11.6, 14.6, -50, 70], [-1.6, 1.6, -46.5, 53], [-14.6, 14.6, -49, -45.8], [-14.6, 14.6, 51.6, 54.4], [-33, 33, 66, 70], [-5, 5, 54, 66.5], [-27.5, -22.5, 63, 66.5], [22.6, 27.4, 64, 66.5]];
for (const r of ROWS) { WALKS.push([-35, 35, -r + 8.5, -r + 11.1]); for (const s of [-27, 27]) WALKS.push([s - 2.2, s + 2.2, -r + 7.4, -r + 9]); }
export const onWalk = (x, z) => Math.hypot(x, z - 9.8) < 5.4 || WALKS.some(w => x > w[0] && x < w[1] && z > w[2] && z < w[3]);

// ---------------------------------------------------------------- loading
export const A = { mesh: {}, tex: {}, win: {}, trees: null, groundK: 1 };
const b64 = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
function geom(d) {
  const g = new THREE.BufferGeometry(), q = b64(d.p, Uint16Array), p = new Float32Array(q.length); for (let i = 0; i < q.length; i++) p[i] = d.lo[i % 3] + q[i] / 65535 * d.sz[i % 3];
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b64(d.m, Int8Array), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(b64(d.u, Uint16Array), 2, true)); g.setIndex(new THREE.BufferAttribute(d.n < 65536 ? b64(d.i, Uint16Array) : b64(d.i, Uint32Array), 1)); g.computeBoundingSphere(); return g;
}
export async function load(base, progress) {
  let done = 0; const all = files.length + IMAGES.length + 6, step = x => { progress(++done / all); return x; }, J = async f => { const r = await fetch(base + f); if (!r.ok) throw new Error(f); return step(await r.json()); };
  const pic = f => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(step(i)); i.onerror = () => no(new Error(f)); i.src = base + f; });
  await Promise.all([
    ...files.map(async f => { const d = await J(f + '.json'); for (const k in d) A.mesh[k] = geom(d[k]); }),
    ...['hall', 'wren', 'shed', 'swem'].map(async f => { A.win[f] = await J(f + '_win.json'); }),
    J('trees.json').then(t => A.trees = t), J('ground_k.json').then(k => A.groundK = k),
    ...IMAGES.map(async f => { const i = await pic(f + '.webp'), t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; if (/^t_[gb]/.test(f)) t.wrapS = t.wrapT = THREE.RepeatWrapping; A.tex[f] = t; }),
  ]);
}
export const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.redraw = f => { g.clearRect(0, 0, w, h); f(g, w, h); t.needsUpdate = true; }; return t; };

// ---------------------------------------------------------------- scene
export class World {
  constructor(records) {
    this.R = records; const s = this.scene = new THREE.Scene(); s.fog = new THREE.Fog('#e2a468', 120, 330); this.t = 0; this.calm = false;
    s.add(new THREE.HemisphereLight('#ffe6cc', '#8a7a5a', 1.9)); const sun = new THREE.DirectionalLight('#ffc98a', 2.5); sun.position.set(-66, 47, 60); s.add(sun);
    this.basic = k => this['m_' + k] ||= new THREE.MeshBasicMaterial({ map: A.tex[k] });
    this.sky(); this.ground(); this.trees(); this.buildings(); this.props(); this.room();
  }
  sky() { const t = A.tex.sky; t.wrapS = THREE.RepeatWrapping; t.repeat.set(1, 1 / .56); t.offset.set(-.25, -.44 / .56); const m = new THREE.Mesh(new THREE.SphereGeometry(420, 48, 24), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, fog: false, depthWrite: false })); m.scale.x = -1; m.position.y = -18; m.renderOrder = -10; this.scene.add(m); }
  strip(xs, zs, lift, tile) { // a sheet that follows the ground, with a second set of coordinates for the baked light
    const p = [], u = [], l = [], ix = [], n = xs.length; for (const z of zs) for (const x of xs) { p.push(x, height0(x, z) + lift, z); u.push(x / tile, -z / tile); l.push((x + 96) / 192, (-z + 96) / 216); }
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } return { p, u, l, ix };
  }
  sheet(parts, mat) { const p = [], u = [], l = [], ix = []; for (const q of parts) { const k = p.length / 3; for (const [a, b] of [[p, q.p], [u, q.u], [l, q.l]]) for (const v of b) a.push(v); for (const i of q.ix) ix.push(i + k); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('uv1', new THREE.Float32BufferAttribute(l, 2)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); this.scene.add(m); return m; }
  ground() {
    const L = A.tex.ground_l; L.channel = 1; const lit = (map, color, k = 1) => new THREE.MeshBasicMaterial({ map, color, lightMap: L, lightMapIntensity: Math.PI * A.groundK * k });
    const seq = (a, b, n, x = []) => [...new Set([...Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), ...x])].sort((p, q) => p - q), bx = [-GX - BK, -GX - BK / 2, -GX, GX, GX + BK / 2, GX + BK], bz = [-GY - BK, -GY, GY, GY + BK];
    const gr = lit(A.tex.t_grass, '#f3ffdf', 1.08); this.sheet([this.strip(seq(-96, 96, 48, bx), seq(-120, 96, 54, bz), 0, 7)], gr);
    { const g = new THREE.RingGeometry(94, 400, 64, 1); g.rotateX(-Math.PI / 2); const t = A.tex.t_grass.clone(); t.needsUpdate = true; t.repeat.set(114, 114); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.0, .86, .54) })); m.position.y = -.12; this.scene.add(m); } // the lawn beyond the trees, out to the haze
    // broad patches of light and dark so the lawn does not look like a repeated tile
    const cut = (a, b, ex) => seq(a, b, Math.max(1, Math.ceil((b - a) / 3)), ex.filter(v => v > a && v < b)), W = (g, lift, tile) => WALKS.map(w => this.strip(cut(w[0] - g, w[1] + g, bx), cut(w[2] - g, w[3] + g, bz), lift, tile));
    const disc = (r, lift, tile) => { const p = [0, height0(0, 9.8) + lift, 9.8], u = [0, -9.8 / tile], l = [96 / 192, (96 - 9.8) / 216], ix = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * 6.2832, x = Math.cos(a) * r, z = 9.8 + Math.sin(a) * r; p.push(x, height0(x, z) + lift, z); u.push(x / tile, -z / tile); l.push((x + 96) / 192, (96 - z) / 216); if (i < 48) ix.push(0, i + 2, i + 1); } return { p, u, l, ix }; };
    const edge = lit(canvasTex(8, 8, (g, w, h) => { g.fillStyle = '#d9c49a'; g.fillRect(0, 0, w, h); }), '#ffffff', .9); this.sheet([...W(.2, .03, 4), disc(5.6, .03, 4)], edge); this.sheet([...W(0, .06, 4.2), disc(5.4, .06, 4.2)], lit(A.tex.t_brick, '#ffe9d6', 1.05));
  }
  trees() {
    const S = new THREE.Vector3(-.66, .47, .60).normalize(), rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77), c = new THREE.Color(), lo = new THREE.Color('#4c6a3c'), hi = new THREE.Color('#ffe08a'), v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const crown = (N, size) => { const p = [], u = [], col = [], ix = [], lobes = [[0, 5.1, 0, 2.35], [-1.35, 4.5, .5, 1.6], [1.3, 4.4, .6, 1.65], [.4, 4.5, -1.3, 1.6], [-.3, 6.4, 0, 1.55], [.2, 4.0, 1.3, 1.45]];
      for (let i = 0; i < N; i++) { const L = lobes[i % lobes.length]; n.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize(); if (n.y < -.55) n.y *= -.6; const d = .72 + .3 * rnd(); v.set(L[0] + n.x * L[3] * d, L[1] + n.y * L[3] * d * .92, L[2] + n.z * L[3] * d); q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); e.set((rnd() - .5) * 1.1, (rnd() - .5) * 1.1, rnd() * 6.3); q.multiply(new THREE.Quaternion().setFromEuler(e)); const out = v.clone().sub(new THREE.Vector3(0, 4.9, 0)), o = Math.min(1, out.length() / 2.9), k = clamp(out.normalize().dot(S) * .62 + .42, 0, 1), sz = size * (.8 + .45 * rnd()), b = i * 4; c.copy(lo).lerp(hi, k * k * .9 + .06).multiplyScalar(.45 + .62 * o); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const w = new THREE.Vector3(x * sz / 2, y * sz / 2, 0).applyQuaternion(q).add(v); p.push(w.x, w.y, w.z); u.push((x + 1) / 2, (y + 1) / 2); col.push(c.r, c.g, c.b); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g; };
    const mat = this.leafMat = new THREE.MeshBasicMaterial({ map: A.tex.t_leaf, vertexColors: true, alphaTest: .45, side: THREE.DoubleSide }); this.sway = { value: 0 }; mat.onBeforeCompile = s => { s.uniforms.sway = this.sway; s.vertexShader = 'uniform float sway;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float sw = sin(sway*1.3 + instanceMatrix[3].x*.7 + transformed.y*.9 + transformed.x) * .035 * transformed.y * .5; transformed.x += sw; transformed.z += sw*.6;'); };
    const tr = new THREE.CylinderGeometry(.2, .36, 3.6, 7, 1); tr.translate(0, 1.7, 0); const bark = new THREE.MeshLambertMaterial({ color: '#6a4a36' }), T = [new THREE.Color('#ffffff'), new THREE.Color('#ffd08a'), new THREE.Color('#dff0a8')], M = new THREE.Matrix4(), near = A.trees.filter(t => !t[4]), far = A.trees.filter(t => t[4]);
    for (const [L, g] of [[near, crown(230, 1.55)], [far, crown(64, 2.7)]]) { const I = new THREE.InstancedMesh(g, mat, L.length), K = new THREE.InstancedMesh(tr, bark, L.length); L.forEach((t, i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(t[0] * 9) * .5); M.compose(new THREE.Vector3(t[0], 0, -t[1]), q, new THREE.Vector3(t[2], t[2], t[2])); I.setMatrixAt(i, M); K.setMatrixAt(i, M); c.copy(T[t[3]]).multiplyScalar(t[4] ? .8 : .94 + .1 * Math.sin(t[1])); I.setColorAt(i, c); }); I.frustumCulled = K.frustumCulled = false; this.scene.add(I, K); }
  }
  windows(kind, group) { const W = A.win[kind], g = this.pane ||= new THREE.PlaneGeometry(1, 1), geo = g.clone(), lit = new THREE.InstancedBufferAttribute(new Float32Array(W.length), 1); geo.setAttribute('lit', lit); this.winMat ||= (() => { const m = new THREE.MeshBasicMaterial({ map: A.tex.t_win }); m.onBeforeCompile = s => { s.vertexShader = 'attribute float lit;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv.x = vMapUv.x*.5 + (1.-lit)*.5;'); }; return m; })();
    const I = new THREE.InstancedMesh(geo, this.winMat, W.length), M = new THREE.Matrix4(); W.forEach((w, i) => { M.makeScale(w[3], w[4], 1).setPosition(w[0], w[2], -w[1]); I.setMatrixAt(i, M); I.setColorAt(i, new THREE.Color('#ffffff')); }); I.frustumCulled = false; group.add(I); return { I, lit, n: W.length }; }
  light(w, count, color) { const c = new THREE.Color(), base = new THREE.Color(color); for (let i = 0; i < w.n; i++) { const on = i < count; w.lit.array[i] = on ? 1 : 0; w.I.setColorAt(i, on ? c.copy(base).lerp(new THREE.Color('#fff2c8'), .42).multiplyScalar(1.35) : c.set('#ffffff')); } w.lit.needsUpdate = true; w.I.instanceColor.needsUpdate = true; }
  buildings() {
    const add = (k, x, z) => { const g = new THREE.Group(), m = new THREE.Mesh(A.mesh[k], this.basic(k)); g.position.set(x, 0, z); g.add(m); g.body = m; this.scene.add(g); return g; }; this.halls = {};
    for (const h of this.R.s.halls) { const p = HALL_AT(h), g = add('hall', p.x, p.z); g.win = this.windows('hall', g);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(4.7, .66), new THREE.MeshBasicMaterial({ map: canvasTex(640, 90, (c, w, H) => { c.fillStyle = '#f0e2c4'; c.fillRect(0, 0, w, H); c.fillStyle = '#2a2016'; c.font = '700 62px "Libre Caslon Text", Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(h.name.toUpperCase(), w / 2, H / 2 + 4, w - 30); }) })); plate.position.set(0, 6.22, 6.9); g.add(plate);
      const fg = new THREE.PlaneGeometry(2.7, 1.5, 10, 3); fg.translate(1.35, 0, 0); const flag = g.flag = new THREE.Mesh(fg, new THREE.MeshLambertMaterial({ color: h.color, emissive: h.color, emissiveIntensity: .35, side: THREE.DoubleSide })); flag.position.set(.06, 14.6, 2.2); g.add(flag); fg.base = fg.attributes.position.array.slice();
      const star = g.star = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: this.starTex(), transparent: true, depthWrite: false })); star.position.set(0, 9.1, 6.9 + .4); star.visible = false; g.add(star); this.halls[h.id] = g; }
    this.wren = add('wren', 0, -63); this.wren.win = this.windows('wren', this.wren); { // the paved floor of Wren's terrace
      const p = [], u = [], c = [], ix = [], put = (x, z, k) => { p.push(x, 1.21, z); u.push(x / 4.2, -z / 4.2); c.push(1.12 * k, .84 * k, .66 * k); }, N = 36, rings = [0, 3, 5.6, 7, 7.85];
      for (const r of rings) for (let i = 0; i <= N; i++) { const a = Math.PI * i / N, z = -57.3 + Math.sin(a) * r, wall = clamp((z + 58.4) / 3.2, 0, 1), rim = clamp((8.1 - r) / 1.6, 0, 1), sun = Math.cos(a) * r < -4.2 ? .62 : 1; put(Math.cos(a) * r, z, (.42 + .58 * wall) * (.6 + .4 * rim) * sun); }
      for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i; ix.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); }
      const b = p.length / 3; for (const [x, z, k] of [[-7.85, -58.6, .3], [7.85, -58.6, .3], [7.85, -57.29, .42], [-7.85, -57.29, .42]]) put(x, z, k); ix.push(b, b + 2, b + 1, b, b + 3, b + 2);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); this.scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: A.tex.t_brick, vertexColors: true, side: THREE.DoubleSide }))); }
    this.shed = add('shed', -25, 60); this.shed.win = this.windows('shed', this.shed); this.swem = add('swem', 25, 60); this.swem.win = this.windows('swem', this.swem);
    this.light(this.wren.win, 99, '#ffc86a'); this.light(this.swem.win, 99, '#ffb95a');
    const sign = (g, text, y, z, w = 4.4) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * .15), new THREE.MeshBasicMaterial({ map: canvasTex(640, 96, (c, W, H) => { c.fillStyle = '#173a2c'; c.fillRect(0, 0, W, H); c.strokeStyle = '#e0b050'; c.lineWidth = 6; c.strokeRect(7, 7, W - 14, H - 14); c.fillStyle = '#ffe9b4'; c.font = '700 50px "Libre Caslon Text", Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H / 2 + 3, W - 50); }) })); m.position.set(0, y, z); g.add(m); return m; };
    sign(this.shed, 'TEMP WORKERS', 3.98, 4.12, 4.0); sign(this.swem, 'FINISHED WORK', 5.85, 4.86, 4.2); this.sign = sign;
    this.lift = { id: null, k: 0 };
  }
  starTex() { return this._star ||= canvasTex(128, 128, (g, w) => { const G = g.createRadialGradient(64, 64, 8, 64, 64, 62); G.addColorStop(0, 'rgba(255,214,110,.75)'); G.addColorStop(1, 'rgba(255,190,70,0)'); g.fillStyle = G; g.fillRect(0, 0, w, w); g.fillStyle = '#ffd45e'; g.strokeStyle = '#7a4a10'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 19 : 42; g.lineTo(64 + r * Math.cos(a), 64 + r * Math.sin(a)); } g.closePath(); g.stroke(); g.fill(); }); }
  props() {
    const D = -DEP, L = [['podium', 0, 51.2, 1.2, 0], ['belfry', 0, -60.5, 0, 0], ['fountain', 0, -9.8, D, 0]], P = Math.PI; // the same list the light was baked with
    for (const r of ROWS) for (const s of [-1, 1]) { const y = r - 9.8; L.push(['stair', s * (GX + BK), y, 0, -s * P / 2], ['lamp', s * 11.35, y + 2.4, 0, 0], ['lamp', s * 11.35, y - 2.4, 0, 0], ['bench', s * 15.6, y + 5.2, 0, -s * P / 2]); }
    for (const s of [-1, 1]) { for (const y of [34, 27, 12.5, 5.5, -3, -17, -24.5, -32]) L.push(['bed', s * 4.9, y, D, 0]); L.push(['lamp', s * 6.6, -65, 0, 0], ['lamp', s * 17.4, -65, 0, 0], ['lamp', s * 10, 45.5, 0, 0], ['bench', s * 9.5, -56.6, 0, 0]); }
    L.push(['stair', 0, GY + BK, 0, 0], ['stair', 0, -GY - BK, 0, P]); const by = {}; for (const q of L) (by[q[0]] ||= []).push(q); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0);
    for (const k in by) { const I = new THREE.InstancedMesh(A.mesh[k], this.basic('props'), by[k].length); by[k].forEach((q, i) => { M.compose(new THREE.Vector3(q[1], q[3], -q[2]), Q.setFromAxisAngle(U, q[4]), new THREE.Vector3(1, 1, 1)); I.setMatrixAt(i, M); }); I.frustumCulled = false; this.scene.add(I); }
    this.bell = new THREE.Mesh(A.mesh.bell, this.basic('props')); this.bell.position.set(0, 3.55, 60.5); this.scene.add(this.bell); this.bellSwing = 0;
    const glow = canvasTex(64, 64, g => { const G = g.createRadialGradient(32, 32, 1, 32, 32, 31); G.addColorStop(0, 'rgba(255,226,150,.95)'); G.addColorStop(.25, 'rgba(255,196,96,.45)'); G.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = G; g.fillRect(0, 0, 64, 64); }); this.glow = new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); for (const q of by.lamp) { const s = new THREE.Sprite(this.glow); s.scale.setScalar(3.4); s.position.set(q[1], 3.98, -q[2]); this.scene.add(s); }
  }
  room() {
    const g = this.inside = new THREE.Group(); g.add(new THREE.Mesh(A.mesh.room, this.basic('room'))); this.tint = new THREE.Mesh(A.mesh.tint, new THREE.MeshBasicMaterial({ map: A.tex.room })); g.add(this.tint); const base = new THREE.Mesh(new THREE.BoxGeometry(15.8, .9, 9), new THREE.MeshLambertMaterial({ color: '#b59c78' })); base.position.set(0, -.66, 0); g.add(base); g.visible = false; this.scene.add(g); this.cards = new Map();
  }
  /** open one hall: its roof and front lift away and the shared room appears underneath */
  open(id) { const L = this.lift; if (L.id === id) return; if (L.id) { this.shut(L.id); } L.id = id; L.k = 0; if (!id) { this.inside.visible = false; return; } const g = this.halls[id], h = this.R.hall(id); this.inside.position.set(g.position.x, FLOOR, g.position.z); this.inside.visible = true; this.tint.material.color.set(h.color).lerp(new THREE.Color('#ffffff'), .12).multiplyScalar(1.15); g.body.material = (this.fade ||= new THREE.MeshBasicMaterial({ map: A.tex.hall, transparent: true })); this.fade.opacity = 1; }
  shut(id) { const g = this.halls[id]; g.position.y = 0; g.visible = true; g.body.material = this.basic('hall'); for (const c of g.children) c.visible = true; g.star.visible = g.starOn; }
  /** a building between the camera and what it looks at steps out of the way */
  clear(c, t) { for (const g of [this.shed, this.swem, ...Object.values(this.halls)]) { if (g === this.halls[this.lift.id]) continue; const p = g.position; g.visible = !(c.z > p.z - 5 && t.z < p.z - 7 && Math.abs((c.x + t.x) / 2 - p.x) < 15 && c.y < 30); } }
  update(dt) {
    this.t += dt; const t = this.t; if (!this.calm) this.sway.value += dt; const L = this.lift;
    if (L.id) { L.k = Math.min(1, L.k + dt / (this.calm ? .01 : .9)); const g = this.halls[L.id], k = L.k, e = k * k * (3 - 2 * k); g.position.y = e * 15; this.fade.opacity = 1 - clamp((e - .25) / .6, 0, 1); for (const c of g.children) if (c !== g.body) c.visible = e < .3 && (c !== g.star || g.starOn); g.visible = this.fade.opacity > .01; }
    for (const id in this.halls) { const f = this.halls[id].flag.geometry, p = f.attributes.position, b = f.base; for (let i = 0; i < p.count; i++) { const x = b[i * 3], w = this.calm ? .4 : t * 5; p.array[i * 3 + 2] = Math.sin(w - x * 2.2 + this.halls[id].position.z) * .2 * x / 2.7 * 1.6; p.array[i * 3 + 1] = b[i * 3 + 1] - x * x * .03; } p.needsUpdate = true; const s = this.halls[id].star; if (s.visible) s.scale.setScalar(1 + (this.calm ? 0 : .08 * Math.sin(t * 3))); }
    this.bellSwing = Math.max(0, this.bellSwing - dt * .45); this.bell.rotation.z = this.calm ? 0 : Math.sin(t * 6) * .42 * this.bellSwing;
  }
}
const height0 = (x, z) => { const dx = clamp((GX + BK - Math.abs(x)) / BK, 0, 1), dz = clamp((GY + BK - Math.abs(z)) / BK, 0, 1); return -DEP * Math.min(dx, dz); };
