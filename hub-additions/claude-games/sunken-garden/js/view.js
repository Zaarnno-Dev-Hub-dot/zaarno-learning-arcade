// Camera, touch and keys, the name tags over the halls, and the task cards on a hall's board.
import { THREE, HALL_AT, SPOT, FLOOR, canvasTex, height } from './world.js';
import { STATES, ago } from './data.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), V3 = THREE.Vector3;
export const COLORS = { working: '#2f9e6e', review: '#d8901c', stuck: '#d2452f', paused: '#7b8794', queued: '#4a7fb5', done: '#2f9e6e' };
export class View {
  constructor(world, life, records, canvas) {
    this.W = world; this.L = life; this.R = records; this.el = canvas; this.cam = new THREE.PerspectiveCamera(36, 1, .5, 900); this.t = new V3(0, 0, 4); this.d = 130; this.pit = .72; this.yaw = 0; this.goal = null; this.pad = { l: 0, r: 0, t: 0, b: 0 }; this.off = [0, 0]; this.mode = { k: 'campus' }; this.follow = null; this.cards = new Map(); this.home();
  }
  size(w, h, dpr) { this.w = w; this.h = h; this.cam.aspect = w / h; this.dpr = dpr; }
  /** the part of the screen no panel covers */
  setPad(p) { this.pad = p; }
  free() { return { w: Math.max(160, this.w - this.pad.l - this.pad.r), h: Math.max(160, this.h - this.pad.t - this.pad.b) }; }
  fov() { const a = this.w / this.h, min = 30 * Math.PI / 180; let v = 34 * Math.PI / 180; if (2 * Math.atan(Math.tan(v / 2) * a) < min) v = 2 * Math.atan(Math.tan(min / 2) / a); return v; }
  /** distance that fits a box of this width and height (as seen on screen) into the free part */
  fit(w, h) { const f = this.free(), k = 2 * Math.tan(this.fov() / 2) / this.h; return Math.max(w / (k * f.w), h / (k * f.h)); }
  goto(x, y, z, w, h, pit = .6, yaw = 0, quick = 1) { this.goal = { x, y, z, w, h, pit, yaw, quick }; this.follow = null; }
  home() { this.mode = { k: 'campus' }; const f = this.w ? this.free() : { w: 1, h: 1 }, tall = f.h > f.w; this.goto(0, 0, tall ? 4 : -4, tall ? 88 : 100, tall ? 112 : 80, tall ? .92 : .66); }
  hall(id) { this.mode = { k: 'hall', id }; const p = HALL_AT(this.R.hall(id)); this.goto(p.x, FLOOR + 1.9, p.z, 18, 9.8, .56); }
  person(id) { const b = this.L.by[id]; this.follow = b; }
  desk(hall, id) { const p = HALL_AT(this.R.hall(hall)), b = this.L.by[id]; this.mode = { k: 'hall', id: hall }; const at = b && b.zone === hall ? [b.x, b.z] : [0, -1]; this.goto(p.x + at[0] * .4, FLOOR + 2.2, p.z - 1.4, 12.4, 7.2, .42); }
  spot(k) { this.mode = { k }; if (k === 'wren') this.goto(0, 8, -56, 27, 25, .32); if (k === 'bell') this.goto(0, 1.9, 61.5, 11, 7.4, .36); if (k === 'shed') this.goto(-25, 2.6, 62, 14.5, 9.5, .34); if (k === 'swem') this.goto(25, 3, 62, 15.5, 10, .36); }
  zoom(f) { this.goal = null; this.follow = null; this.d = clamp(this.d * f, 9, 210); }
  pan(dx, dy) { this.goal = null; this.follow = null; const k = 2 * Math.tan(this.fov() / 2) * this.d / this.h, c = Math.cos(this.yaw), s = Math.sin(this.yaw), a = -dx * k, b = -dy * k / Math.max(.45, Math.sin(this.pit)); this.t.x = clamp(this.t.x + a * c + b * s, -44, 44); this.t.z = clamp(this.t.z - a * s + b * c, -70, 72); this.t.y += (height(this.t.x, this.t.z) - this.t.y) * .2; }
  turn(a) { this.goal = null; this.yaw = clamp(this.yaw + a, -.9, .9); }
  tilt(a) { this.goal = null; this.pit = clamp(this.pit + a, .22, 1.25); }
  update(dt, calm) {
    if (this.follow) { const b = this.follow; if (b.seen) this.goal = { x: b.wx, y: b.wy + 1.6, z: b.wz, w: 15, h: 11, pit: .46, yaw: 0, quick: 1.4 }; }
    const g = this.goal; if (g) { const k = calm ? 1 : 1 - Math.exp(-dt * 3.4 * g.quick), D = this.fit(g.w, g.h); this.t.x += (g.x - this.t.x) * k; this.t.y += (g.y - this.t.y) * k; this.t.z += (g.z - this.t.z) * k; this.d *= Math.pow(D / this.d, k); this.pit += (g.pit - this.pit) * k; this.yaw += (g.yaw - this.yaw) * k; }
    const ox = (this.pad.r - this.pad.l) / 2, oy = (this.pad.b - this.pad.t) / 2, k = calm ? 1 : 1 - Math.exp(-dt * 6); this.off[0] += (ox - this.off[0]) * k; this.off[1] += (oy - this.off[1]) * k;
    const c = this.cam; c.fov = this.fov() * 180 / Math.PI; const cp = Math.cos(this.pit), sp = Math.sin(this.pit); c.position.set(this.t.x + Math.sin(this.yaw) * cp * this.d, this.t.y + sp * this.d, this.t.z + Math.cos(this.yaw) * cp * this.d); c.lookAt(this.t); c.setViewOffset(this.w, this.h, this.off[0], this.off[1], this.w, this.h); c.updateMatrixWorld();
  }
  project(x, y, z) { const v = this._v ||= new V3(); v.set(x, y, z).project(this.cam); return { x: (v.x * .5 + .5) * this.w, y: (-v.y * .5 + .5) * this.h, on: v.z < 1 }; }
  ground(px, py) { const r = this._r ||= new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(px / this.w * 2 - 1, -(py / this.h) * 2 + 1), this.cam); const o = r.ray.origin, d = r.ray.direction; if (d.y > -.01) return null; const s = -o.y / d.y; return { x: o.x + d.x * s, z: o.z + d.z * s }; }
  /** what is under a finger: an agent, a card on the open board, a building, or open ground */
  pick(px, py) {
    let best = null, bd = 30; for (const b of this.L.b) { if (!b.seen) continue; const p = this.project(b.wx, b.wy + .95 * b.ws, b.wz), d = Math.hypot(p.x - px, p.y - py), R = Math.max(18, 26 * Math.min(2.4, 24 / this.d * (b.ws))); if (d < R && d < bd + 20) { best = { k: 'agent', id: b.id }; bd = d; } }
    const r = this._r ||= new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(px / this.w * 2 - 1, -(py / this.h) * 2 + 1), this.cam); const open = this.W.lift.id;
    if (open) { const H = r.intersectObjects([...this.cards.values()].map(c => c.m))[0]; if (H) return { k: 'task', id: H.object.task }; if (best) return best; const p = this.W.inside.position; const b = new THREE.Box3(new V3(p.x - 7.6, 0, p.z - 4.3), new V3(p.x + 7.6, 6, p.z + 4.4)); return r.ray.intersectsBox(b) ? { k: 'room' } : { k: 'outside' }; }
    if (best) return best; let L = []; const box = (o, x, z, w, h, d) => { const hit = r.ray.intersectBox(new THREE.Box3(new V3(x - w / 2, 0, z - d / 2), new V3(x + w / 2, h, z + d / 2)), new V3()); if (hit) L.push([hit.distanceTo(this.cam.position), o]); };
    for (const h of this.R.s.halls) { const p = HALL_AT(h); box({ k: 'hall', id: h.id }, p.x, p.z + 1, 16, 11, 12); } box({ k: 'wren' }, 0, -60, 24, 13, 18); box({ k: 'bell' }, 0, 61.5, 7.5, 5.6, 6.5); box({ k: 'shed' }, -25, 60.5, 11.5, 6.5, 9); box({ k: 'swem' }, 25, 60.5, 14, 7.5, 10.5); L.sort((a, b) => a[0] - b[0]); if (L.length) return L[0][1]; const g = this.ground(px, py); return g && Math.abs(g.x) < 50 && g.z > -80 && g.z < 78 ? { k: 'ground', ...g } : null;
  }
  // ---- cards on the board of the open hall
  card(t, c) {
    const R = this.R, old = R.isOld(t); return (g, w, h) => {
      g.fillStyle = old ? '#e6d3a4' : '#fffdf6'; g.fillRect(0, 0, w, h); const hi = t.priority === 'High'; g.fillStyle = COLORS[t.state]; g.fillRect(0, 0, w, 62); if (hi) { g.fillStyle = '#ffd45e'; g.fillRect(0, h - 20, w, 20); }
      g.fillStyle = '#fff'; g.font = '700 36px Figtree, system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(old ? 'Old status' : STATES[t.state], 22, 33); if (hi) { g.textAlign = 'right'; g.fillText('High', w - 22, 33); }
      g.fillStyle = '#1c2a24'; g.textAlign = 'left'; g.font = '700 48px "Libre Caslon Text", Georgia, serif'; const words = t.title.split(' '), L = ['']; for (const q of words) { const n = L[L.length - 1] ? L[L.length - 1] + ' ' + q : q; if (g.measureText(n).width > w - 44 && L[L.length - 1]) L.push(q); else L[L.length - 1] = n; } if (L.length > 4) { L.length = 4; L[3] = L[3].slice(0, -1) + '…'; } L.forEach((s, i) => g.fillText(s, 22, 108 + i * 54, w - 40));
      g.font = '600 32px Figtree, system-ui, sans-serif'; g.fillStyle = '#44544c'; g.fillText(R.name(t.driver), 22, h - 62, w * .5); const n = t.steps.length, bw = w * .42 / n; for (let i = 0; i < n; i++) { g.fillStyle = i < t.done ? COLORS.done : '#cfd8d2'; g.fillRect(w * .54 + i * bw, h - 74, bw - 6, 22); }
      g.fillStyle = '#c2402c'; g.beginPath(); g.arc(w / 2, 12, 10, 0, 7); g.fill();
    };
  }
  board(hall) {
    const L = hall ? this.R.tasksIn(hall).slice(0, 8) : [], keep = new Set(L.map(t => t.id)), P = this.W.inside; for (const [id, c] of this.cards) if (!keep.has(id)) { P.remove(c.m); c.m.material.map.dispose(); c.m.material.dispose(); this.cards.delete(id); }
    const cols = L.length > 6 ? 4 : L.length > 4 ? 3 : L.length > 3 ? 2 : Math.max(1, L.length), rows = Math.ceil(L.length / cols) || 1, cw = Math.min(6.5 / cols, 2.2), ch = Math.min(2.5 / rows, 1.95), s = Math.min(cw / 1.62, ch / 1.24) * .95;
    L.forEach((t, i) => { let c = this.cards.get(t.id); const key = [t.state, t.priority, t.driver, t.done, t.title, this.R.isOld(t)].join(); if (!c) { const tx = canvasTex(512, 384, this.card(t)); c = { m: new THREE.Mesh(this.cg ||= new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshBasicMaterial({ map: tx })), tx, key, pop: 1 }; c.m.task = t.id; c.m.position.set(0, 5.6, -3.7); P.add(c.m); this.cards.set(t.id, c); } if (c.key !== key) { c.key = key; c.tx.redraw(this.card(t)); c.pop = 1; }
      c.to = new V3(((i % cols) - (cols - 1) / 2) * cw, 3.0 + ((rows - 1) / 2 - (i / cols | 0)) * ch, -3.8); c.s = s; c.tilt = ((i * 37) % 7 - 3) * .008; });
  }
  cardsStep(dt, calm, sel) { const k = calm ? 1 : 1 - Math.exp(-dt * 7); for (const [id, c] of this.cards) { c.m.position.lerp(c.to, k); c.pop = Math.max(0, c.pop - dt * 1.6); const p = calm ? 0 : Math.sin(c.pop * Math.PI) * .22, on = id === sel ? .1 : 0; c.m.position.z = c.to.z + (p + on) * 1.2; c.m.scale.setScalar(c.s * (1 + p + on)); c.m.rotation.z = c.tilt; } }
}
