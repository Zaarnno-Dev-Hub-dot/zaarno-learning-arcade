// Pure game rules, no drawing: the house, its furniture, the rivals, the hits. Runs headless for testing too.
'use strict';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const ROOM = 2.12; // inner half width of a room
const ITEMS = [ // w = pull on the house at full distance, hw = half width, mu = how hard it grips the floor
  { id: 'piano', name: 'Piano', floor: 0, z: -1.75, w: .66, hw: .80, mu: 3.1, slow: .34, vmax: 4.6, x: 0 },
  { id: 'chair', name: 'Armchair', floor: 0, z: -.35, w: .20, hw: .58, mu: 3.7, slow: .14, vmax: 8, x: -1.2 },
  { id: 'tub', name: 'Bathtub', floor: 1, z: -1.75, w: .46, hw: .99, mu: 2.6, slow: .26, vmax: 5.4, x: 0 },
  { id: 'dresser', name: 'Gramophone', floor: 1, z: -.35, w: .22, hw: .53, mu: 3.4, slow: .16, vmax: 7.5, x: 1.2 },
];
const HOME = [0, -1.2, 0, 1.2]; // where each thing usually stands
const RIVALS = [
  { name: 'Marigold', c: '#f0a81c', skill: 1.0, style: 1 }, { name: 'Teacup', c: '#2f9ea0', skill: .985, style: -1 }, { name: 'Old Plum', c: '#8a5cb4', skill: .97, style: .4 },
];
class Sim {
  constructor(seed = 5) {
    this.R = rng(seed); this.ev = []; this.t = 0; this.time = 0; this.state = 'ready'; this.held = -1; this.want = 0;
    const S0 = LV.from; this.lv = LV; this.s = S0; this.d = 0; this.v = 0; this.vd = 0; this.y = Track.y(S0); this.vy = 0; this.air = 0; this.airT = 0;
    this.lean = 0; this.th = 0; this.thv = 0; this.pitch = -Math.atan(Track.g(S0)); this.boost = 0; this.tip = 0; this.fall = 0; this.shake = 0; this.wheelie = 0; this.wheelieT = 0;
    this.items = ITEMS.map(q => ({ ...q, v: 0, grip: 0 })); this.cat = { x: .9, v: 0, on: 0, tx: .9, t: 2, floor: 0 };
    this.me = { x: -1.2, floor: 0, face: 1, push: 0, run: 0, ready: 0, y: 0 };
    this.score = 0; this.mail = 0; this.smash = 0; this.bestAir = 0; this.leanT = 0; this.place = 1; this.falls = 0; this.done = false; this.finishT = 0; this.near = 0;
    this.rv = RIVALS.map((q, i) => ({ ...q, skill: q.skill + LV.rival, i, s: JOINS[i].s, d: JOINS[i].side * 15.4, side: JOINS[i].side, v: 0, vd: 0, th: 0, thv: 0, on: false, y: Track.y(JOINS[i].s), vy: 0, air: 0, bump: 0, yaw: -JOINS[i].side * 1.2, td: 0, fin: 0, hop: 0 }));
    if (LV.grid) this.rv.forEach((r, i) => { const g = [[13, -3.6], [13, 3.6], [6, -6]][i]; r.s = S0 + g[0]; r.d = g[1]; r.on = true; r.join = 1; r.yaw = 0; r.y = Track.y(r.s); }); // a standing start, side by side
    this.O = Town.obst || layRoad().O; this.P = Town.picks || layRoad().P; for (const o of this.O) o.hit = 0; for (const p of this.P) p.got = 0; this.oi = 0; this.pi = 0; this.zone = -1;
  }
  emit(k, o) { this.ev.push({ k, ...o }); }
  start() { this.state = 'run'; this.v = 3; for (const r of this.rv) if (r.on) r.v = 3; this.emit('go'); }
  // --- the hands
  grab(i, x) { if (this.held !== i) { this.held = i; const it = this.items[i]; this.me.ready = 0; this.emit('grab', { i }); this.want = x === undefined ? it.x : x; } else if (x !== undefined) this.want = x; }
  release() { this.held = -1; }
  jolt(a, up = 0) { for (const it of this.items) { it.v += a * (1.15 - it.w) * (.7 + this.R() * .6) * (this.items[this.held] === it ? .35 : 1); it.hop = Math.max(it.hop || 0, up * (1.2 - it.w)); } this.cat.v += a * 1.4; this.cat.hop = up * 1.6; }
  step(dt) {
    this.t += dt; if (this.state === 'ready') { this.th = Math.sin(this.t * 1.3) * .008; return; }
    if (this.state === 'splash') { this.stepSplash(dt); return; }
    this.time += dt; this.stepRoom(dt); this.stepHouse(dt); this.stepRivals(dt); this.stepHits(dt);
    const z = Track.zone(this.s); if (z !== this.zone) { this.zone = z; this.emit('zone', { z }); }
    if (this.done) { this.place = this.finalPlace; return; } let pl = 1; for (const r of this.rv) if (r.on && (r.fin || r.s > this.s)) pl++; this.place = pl;
  }
  stepRoom(dt) {
    const g = 9.8, side = g * Math.sin(this.th) - (this.latA || 0) * .10; const me = this.me;
    // the person runs behind whatever is held, on the side they push from
    if (this.held >= 0) {
      const it = this.items[this.held], go = Math.sign(this.want - it.x) || me.go || 1, dir = Math.abs(it.x - go * (it.hw + .3)) > 1.95 ? -go : go; me.go = go; const same = me.floor === it.floor; if (!same) { me.climb = (me.climb || 0) + dt; if (me.climb > .16) { me.floor = it.floor; me.climb = 0; } }
      const spot = it.x - dir * (it.hw + .30), far = Math.abs(me.x - spot); const sp = 9; me.x += clamp(spot - me.x, -sp * dt, sp * dt); me.x = clamp(me.x, -ROOM + .15, ROOM - .15); me.ready = same && far < .55 ? Math.min(1, me.ready + dt * 9) : Math.max(.35, me.ready - dt * 4); me.face = dir; me.push = clamp(Math.abs(it.v) / 2.5 + Math.abs(this.want - it.x) * .8, 0, 1); me.run = far > .15 ? 1 : 0; me.z = it.z;
    } else { me.push = Math.max(0, me.push - dt * 4); me.run = 0; me.ready = 0; me.x = clamp(me.x + side * dt * .05, -1.9, 1.9); }
    let L = 0;
    this.items.forEach((it, i) => {
      const lim = ROOM - it.hw; if (this.held === i) { const S = this.lv.steer, k = 1 / (it.slow * S.slow), vm = it.vmax * S.vmax; const tx = clamp(this.want, -lim, lim), tv = clamp((tx - it.x) * k * 1.9, -vm, vm) * Math.max(this.me.ready, 1 - S.slow); it.v += (tv - it.v) * Math.min(1, dt * k * 2.6); it.slide = 0; }
      else { const f = it.mu; let a = side; if (Math.abs(it.v) < .05 && Math.abs(a) < f) { it.v = 0; } else { a -= Math.sign(it.v || a) * f; const nv = it.v + a * dt; it.v = Math.sign(nv) !== Math.sign(it.v) && Math.abs(side) < f && it.v ? 0 : nv; } it.v *= 1 - dt * .6; it.slide = Math.abs(it.v) > .4 ? 1 : 0;
        // left alone, things creep back to where they usually stand, so one bad knock cannot trap you
        it.idle = it.v ? 0 : (it.idle || 0) + dt; if (it.idle > .9) { const h = HOME[i] - it.x; it.x += clamp(h, -dt * .55, dt * .55); } }
      it.x += it.v * dt; if (Math.abs(it.x) > lim) { if (Math.abs(it.v) > 1.1) this.emit('thud', { i, a: Math.min(1, Math.abs(it.v) / 5) }); it.x = clamp(it.x, -lim, lim); it.v *= -.18; }
      if (it.hop > 0 || it.hy > 0) { it.hv = (it.hv || 0); if (it.hop > 0) { it.hv = it.hop * 3; it.hop = 0; } it.hv -= 14 * dt; it.hy = Math.max(0, (it.hy || 0) + it.hv * dt); if (it.hy === 0) it.hv = 0; }
      L += it.w * it.x / lim;
    });
    const c = this.cat; c.t -= dt; if (c.t < 0) { c.t = 2 + this.R() * 4; c.tx = (this.R() * 2 - 1) * .5; if (this.R() < .25) c.floor = 0; } const pn = this.items[0]; c.rel = (c.rel || 0); if (Math.abs(side) > 2.4) { c.v += side * dt * .8; if (!c.yowl) { c.yowl = 1; this.emit('meow'); } } else { c.v += ((c.tx - c.rel) * 2 - c.v) * dt * 3; if (Math.abs(side) < 1) c.yowl = 0; } c.rel += c.v * dt; if (Math.abs(c.rel) > .62) { c.rel = clamp(c.rel, -.62, .62); c.v *= -.3; } c.x = pn.x + c.rel;
    this.lean = L + c.rel * .05;
  }
  stepHouse(dt) {
    const s = this.s, gr = Track.g(s), k = Track.k(s);
    if (this.fall > 0) { // on its side, sliding, then shoved upright
      this.fall -= dt; this.v = Math.max(0, this.v - 13 * dt); this.s += this.v * dt; this.d += (0 - this.d) * dt * .8; this.th += (this.fallDir * 1.35 - this.th) * Math.min(1, dt * 7); this.y = Track.y(this.s); this.spark = this.v > 3 ? 1 : 0;
      if (this.fall <= 0) { this.fall = 0; this.th = 0; this.thv = 0; this.v = 9; this.vd = 0; this.tip = 0; this.items.forEach((it, i) => { it.x = [0, -1.2, 0, 1.2][i]; it.v = 0; }); this.want = this.held >= 0 ? this.items[this.held].x : 0; this.safe = 1.6; this.emit('up'); } return;
    }
    if (this.safe > 0) this.safe -= dt;
    // forward
    this.boost = Math.max(0, this.boost - dt); const tw = this.held >= 0 && Math.abs(this.th) > .2 && this.air === 0 && this.v > 12; const pace = (1 + clamp((s - 900) / 5000, 0, 1) * .13) * this.lv.pace;
    let vt = (20.5 + gr * 42) * pace; if (s < 260) vt *= .72 + .28 * s / 260; if (this.boost > 0) vt += 10.5; if (tw) vt += 3.2; const hw = Track.hw(s), curb = Math.abs(this.d) > hw - 2.75; const zig = s > 2205 && s < 3935, pier = s > 5480; if (curb && !pier) vt *= .72; if (this.done) vt = this.lv.fin < Track.length - 100 ? 0 : 34; // short races brake after the line
    this.v += (vt - this.v) * Math.min(1, dt * (this.v < vt ? (this.boost > 0 ? 1.7 : .62) : this.done && !vt ? 1.3 : .75)); this.s += this.v * dt;
    // sideways: the lean steers, the bend pushes out
    const LS = this.lv.steer.lat, A = 23 * LS / 1.75 * clamp(this.lean, -1.25, 1.25) * clamp(this.v / 16, .25, 1.15) * (this.air > 0 ? .35 : 1), push = -k * this.v * this.v * .5 * (this.air > 0 ? .3 : 1); this.latA = push; const a = A + push - this.vd * LS; this.vd += a * dt; this.d += this.vd * dt;
    const lim = pier ? hw - 2.9 : zig ? hw - 1.55 : hw - .9; if (Math.abs(this.d) > lim) { const q = Math.sign(this.d), hit = Math.abs(this.vd); this.d = q * lim; if (hit > 2.2) { this.emit('wall', { side: q, a: Math.min(1, hit / 10) }); this.v *= 1 - Math.min(.4, hit * .045); this.shake = Math.max(this.shake, hit * .07); this.jolt(q * hit * .32, .4); this.thv += q * hit * .06; } else this.scrape = .15; this.vd = -q * Math.max(1.2, hit * .42); }
    this.scrape = Math.max(0, (this.scrape || 0) - dt); if (curb && !pier && this.air === 0) { this.curb = (this.curb || 0) + dt; this.vd -= Math.sign(this.d) * dt * 5; if (this.R() < dt * 9) { this.shake = Math.max(this.shake, .16); this.jolt((this.R() - .5) * .4, .12); } } else this.curb = 0;
    // up and down: the ground under the wheels, including ramps
    let gy = Track.y(this.s), ramp = 0; for (const r of RAMPS) { const q = this.s - r.s; if (q > -5 && q < 5 && Math.abs(this.d - r.d) < RAMP.w / 2 + 1.0) { const t = clamp((q + 4) / 8, 0, 1); if (q <= 4) { ramp = RAMP.h * Math.pow(t, 1.6); r.on = 1; } } }
    if (this.s > Track.length) gy = -50; const gv = (gy + ramp - (this.gy0 === undefined ? gy + ramp : this.gy0)) / dt; this.gy0 = gy + ramp;
    if (this.air > 0 || this.y > gy + ramp + .02) { this.vy -= 17.5 * dt; this.y += this.vy * dt; this.air += dt; if (this.y <= gy + ramp) { const imp = clamp(gv - this.vy, 0, 14); this.y = gy + ramp; if (this.air > .38) { this.emit('land', { a: imp / 14, t: this.air }); const p = Math.round(this.air * 100); if (this.air > .6) { this.score += p; this.emit('pts', { p, w: this.air > 1.2 ? 'Flying house!' : 'Big air' }); } this.bestAir = Math.max(this.bestAir, this.air); this.shake = Math.max(this.shake, imp * .05); this.jolt((this.R() - .5) * imp * .25, imp * .09); this.squash = imp * .02; } this.air = 0; this.vy = gv; } }
    else { const fall = this.vy - 17.5 * dt * 1.0; if (gv < fall - .55 && this.v > 12) { this.air = dt; this.vy = Math.max(fall, this.vy * .98); this.y += this.vy * dt; if (this.y < gy + ramp) { this.y = gy + ramp; this.air = 0; this.vy = gv; } } else { this.y = gy + ramp; this.vy = gv; } }
    if (this.air === 0 && gv < 60 && Math.abs(gv - (this.gv0 || gv)) > 3.2) this.squash = Math.min(.12, Math.abs(gv - this.gv0) * .012); this.gv0 = gv; this.squash = Math.max(0, (this.squash || 0) - dt * .4);
    const tp = this.air > 0 ? clamp(Math.atan2(this.vy, this.v), -.5, .4) * .55 : ramp > 0 && ramp < RAMP.h ? .16 : -Math.atan(gr); this.pitch += (tp - this.pitch) * Math.min(1, dt * (this.air > 0 ? 2.2 : 7));
    // roll: a heavy box on springs
    const tgt = this.tgt = this.lean * .32 - push * .004; this.thv += ((tgt - this.th) * 34 - this.thv * this.lv.steer.roll) * dt; this.th += this.thv * dt; if (this.safe > 0) this.th = clamp(this.th, -.2, .2);
    // two wheels
    if (tw) { this.wheelieT += dt; this.leanT += dt; if (this.wheelieT > .35) { this.score += 90 * dt; this.wheelie = 1; } } else { if (this.wheelie && this.wheelieT > .8) { const p = Math.round(this.wheelieT * 60); this.score += p; this.emit('pts', { p: p + Math.round(90 * this.wheelieT), w: this.wheelieT > 2.5 ? 'Two-wheel wonder!' : 'On two wheels' }); } this.wheelie = 0; this.wheelieT = 0; }
    if (Math.abs(this.th) > .345 && this.air === 0 && !(this.safe > 0) && !this.done) { this.tip += dt * (Math.abs(this.th) / .345) ** 2; if (this.tip > 1.25) { this.fall = 2.5; this.fallDir = Math.sign(this.th); this.falls++; this.score = Math.max(0, this.score - 500); this.shake = 1; this.emit('tip'); this.jolt(this.fallDir * 5, 1); } } else this.tip = Math.max(0, this.tip - dt * 1.6);
    this.shake = Math.max(0, this.shake - dt * 1.9); this.spark = Math.abs(this.th) > .2 && this.air === 0 || this.scrape > 0 ? 1 : 0;
    // the end of the pier
    if (!this.done && this.s > this.lv.fin) { this.done = true; this.finalPlace = this.place; this.finishT = this.time; const b = [3000, 1800, 900, 300][this.place - 1]; this.score += b; this.emit('finish', { place: this.place, b }); }
    if (this.s > Track.length && this.y < .3) { this.state = 'splash'; this.sp = 0; this.emit('splash'); this.vy = -6; }
  }
  stepSplash(dt) { this.sp += dt; this.v += (0 - this.v) * dt * 1.6; this.s += this.v * dt; this.d += this.vd * dt; this.vd *= 1 - dt; const b = -2.1 + Math.sin(this.sp * 1.5) * .14 - 2.6 * Math.exp(-this.sp * 1.5) * Math.cos(this.sp * 2.6); this.y += (b - this.y) * Math.min(1, dt * 5); this.th += (Math.sin(this.sp * 1.1) * .05 - this.th) * dt * 2; this.pitch += (Math.sin(this.sp * .9) * .04 - this.pitch) * dt * 2; this.items.forEach(it => { it.v *= 1 - dt * 2; it.x = clamp(it.x + it.v * dt, -ROOM + it.hw, ROOM - it.hw); }); this.shake = Math.max(0, this.shake - dt); this.held = -1; this.me.push = 0; this.stepRivals(dt); }
  stepRivals(dt) {
    for (const r of this.rv) {
      if (!r.on) { if (this.s > r.s - 62) { r.on = true; r.v = 9; this.emit('join', { i: r.i }); } else continue; }
      if (r.fin === 2) { r.wob = (r.wob || 0) + dt; r.v *= 1 - dt * 1.5; r.s += r.v * dt; r.y += (-2.1 + Math.sin(r.wob * 1.4 + r.i) * .15 - r.y) * dt * 4; r.th = Math.sin(r.wob + r.i) * .05; continue; }
      const gap = r.s - this.s, prog = clamp((this.s - 1000) / 4600, 0, 1), gr = Track.g(r.s), k = Track.k(r.s), hw = Track.hw(r.s), pier = r.s > 5480;
      // keeps the pack together: rivals ease off ahead and push on behind, less so near the end
      const lead = [15, 5, -5][r.i] - prog * 14 + Math.sin(this.time * .13 + r.i * 2.1) * 15, spring = clamp((lead - gap) * .3, -5 * (1 - prog * .7), 7 - prog * 2.5); const base = (20.5 + gr * 42) * (1 + prog * .13) + .7; let vt = (this.done ? 31 : base * r.skill * this.lv.pace + spring); if (r.fin && this.lv.fin < Track.length - 100) vt = 0; if (r.bump > 0) { r.bump -= dt; vt *= .82; } if (r.join === undefined) r.join = 0; r.join = Math.min(1, r.join + dt * .8);
      r.v += (vt - r.v) * Math.min(1, dt * .9); r.s += r.v * dt;
      // line: inside of the bend, around things, not on top of each other
      let td = clamp(Track.k(r.s + 26) * 190, -3, 3) + r.style * 2.1 + Math.sin(this.time * .31 + r.i * 4) * 1.1; for (let j = this.oi; j < this.O.length; j++) { const o = this.O[j]; if (o.s > r.s + 34) break; if (o.s < r.s + 2 || o.hit || Math.abs(o.d - td) > 3.4) continue; td = o.d + (td >= o.d ? 1 : -1) * 3.8; } const lim = hw - 2.9; td = clamp(td, -lim, lim);
      for (const q of this.rv) if (q !== r && q.on && Math.abs(q.s - r.s) < 9 && Math.abs(q.d - td) < 5.2) td += (r.d >= q.d ? 1 : -1) * 2.4;
      // give the player room, apart from a cheeky shove now and then
      const rude = Math.sin(this.time * .7 + r.i * 2.4) > .93; if (!rude && gap < 13 && gap > -13 && Math.abs(td - this.d) < 5.6) { const side = r.d >= this.d ? 1 : -1; td = this.d + side * 5.7; if (Math.abs(td) > lim + .8) td = Math.abs(r.d - this.d) > 3.5 ? r.d : this.d - side * 5.7; if (Math.abs(td) > lim + .8 && gap > -9 && gap < 0) vt -= 3; } td = clamp(td, -lim, lim);
      const want = clamp((td - r.d) * 1.1, -7, 7), a = clamp((want - r.vd) * 2.6, -16, 16); r.vd += a * dt; r.d += r.vd * dt; if (r.join >= 1) r.d = clamp(r.d, -hw, hw);
      const tt = clamp((a + k * r.v * r.v * .5) * .016, -.24, .24); r.thv += ((tt - r.th) * 30 - r.thv * 5) * dt; r.th += r.thv * dt; r.yaw += (Math.atan2(r.vd, Math.max(8, r.v)) - r.yaw) * Math.min(1, dt * 3);
      let gy = Track.y(r.s); if (r.s > Track.length) gy = -50; const ov = r.vy; r.vy -= 17.5 * dt; const ny = r.y + r.vy * dt; if (ny <= gy) { const gv = (gy - r.y) / dt; r.y = gy; r.vy = Math.max(ov - 17.5 * dt, Math.min(gv, 4)); if (r.air > .4) r.sq = .1; r.air = 0; } else { r.y = Math.min(ny, gy + 6); r.air += dt; } r.sq = Math.max(0, (r.sq || 0) - dt * .4);
      if (!r.fin && r.s > this.lv.fin) { r.fin = 1; this.emit('rfin', { i: r.i }); } if (r.s > Track.length && r.y < .2) { r.fin = 2; this.emit('rsplash', { i: r.i }); }
      // shoulder to shoulder
      if (r.join >= .9 && !this.done && this.fall <= 0 && Math.abs(gap) < 7.2 && Math.abs(r.d - this.d) < 5.15 && Math.abs(r.y - this.y) < 4) {
        const q = Math.sign(r.d - this.d) || 1, ov2 = 5.15 - Math.abs(r.d - this.d), rel = Math.abs(this.vd - r.vd); if (Math.abs(gap) < 5.9) { const room = Math.abs(r.d) < hw - 3 ? .8 : .35; this.d -= q * ov2 * (1 - room); r.d += q * ov2 * room; if (rel > 1.2 && !(this.bumpC > 0)) { const mine = this.vd * q > 0; this.emit('bump', { i: r.i, side: q, a: Math.min(1, rel / 8) }); this.bumpC = .5; if (mine && this.vd * q > 2.6) { r.bump = 1.6; this.score += 75; this.emit('pts', { p: 75, w: 'Shoved ' + r.name }); } this.jolt(-q * rel * .55, .5); this.thv -= q * rel * .09; this.shake = Math.max(this.shake, .35); const m = (this.vd + r.vd) / 2; this.vd = m - q * 2.4; r.vd = m + q * 3.2; } }
        else { if (gap > 0) this.v = Math.min(this.v, r.v - .4); else r.v = Math.min(r.v, this.v - .4); }
      }
    }
    this.bumpC = Math.max(0, (this.bumpC || 0) - dt);
  }
  stepHits(dt) {
    const s = this.s, F = 3.3; while (this.oi < this.O.length && this.O[this.oi].s < s - 12) this.oi++; while (this.pi < this.P.length && this.P[this.pi].s < s - 6) this.pi++;
    for (let j = this.pi; j < this.P.length; j++) { const p = this.P[j]; if (p.s > s + 5) break; if (p.got || Math.abs(p.s - s) > 3.6 || Math.abs(p.d - this.d) > 3.1) continue; const py = Track.y(p.s) + p.y; if (py > this.y + 8 || py < this.y - 1.5) continue; p.got = 1; if (p.k === 'coal') { this.boost = 2.9; this.score += 50; this.emit('coal', { p }); } else { this.mail++; this.score += 10; this.emit('mail', { p }); } }
    if (this.fall > 0) return;
    for (let j = this.oi; j < this.O.length; j++) { const o = this.O[j]; if (o.s > s + 9) break; if (o.hit) continue; const K = KIND[o.k], ds = o.s - s, dd = o.d - this.d; if (Math.abs(ds) > F + K.l || this.y > Track.y(o.s) + 1.3 + o.y) continue; const gap = Math.abs(dd) - 2.75 - K.r;
      if (gap < 0) { o.hit = 1; const q = Math.sign(dd) || 1; if (K.solid) { this.v *= .72; this.vd -= q * 3.2; this.shake = Math.max(this.shake, .6); this.jolt(-q * 3, .7); this.thv -= q * .7; this.emit('crash', { o, side: q }); } else { this.v *= o.k === 'stall' ? .95 : .982; this.smash++; this.score += K.pts; this.shake = Math.max(this.shake, .22); this.jolt((this.R() - .5) * 1.4, .2); this.emit('smash', { o, p: K.pts }); } }
      else if (K.solid && gap < .7 && !o.near && ds < -2) { o.near = 1; this.near++; this.score += 40; this.emit('pts', { p: 40, w: 'Close shave' }); } }
    for (const r of this.rv) if (r.on && r.join > .9) for (let j = this.oi; j < this.O.length; j++) { const o = this.O[j]; if (o.s > r.s + 6) break; if (!o.hit && Math.abs(o.s - r.s) < 3.5 && Math.abs(o.d - r.d) < 2.7 + KIND[o.k].r && r.y < Track.y(o.s) + 1.2) { o.hit = 1; r.v *= .95; this.emit(KIND[o.k].solid ? 'crash' : 'smash', { o, side: Math.sign(o.d - r.d) || 1, far: 1, p: 0 }); } }
  }
}
// a simple driver used for testing: tries a few lines across the road and takes the best one
function autopilot(g, skill = 1) {
  const lim = Track.hw(g.s) - 3.05; let best = 0, bc = 1e9; for (let i = -6; i <= 6; i++) { const td = i / 6 * lim; let c = Math.abs(td - g.d) * .5 + Math.abs(td) * .12; const T = q => clamp((q - g.s) / Math.max(12, g.v), 0, 2), reach = q => { const t = T(q); return g.d + (td - g.d) * clamp(t * 1.2, 0, 1); };
    for (let j = g.oi; j < g.O.length; j++) { const o = g.O[j]; if (o.s > g.s + 55) break; if (o.hit || o.s < g.s - 2) continue; const K = KIND[o.k]; if (Math.abs(o.d - reach(o.s)) < 2.9 + K.r) c += K.solid ? 40 : 7; }
    for (let j = g.pi; j < g.P.length; j++) { const p = g.P[j]; if (p.s > g.s + 45) break; if (p.got || p.s < g.s) continue; if (Math.abs(p.d - reach(p.s)) < 2.6) c -= p.k === 'coal' ? 9 : 1.4 * skill; }
    for (const r of g.rv) if (r.on && Math.abs(r.s - g.s) < 16 && r.s > g.s - 7 && Math.abs(r.d - td) < 5.3) c += 12; if (c < bc) { bc = c; best = td; } }
  g.apT = g.apT === undefined ? best : g.apT + (best - g.apT) * .12; const td = g.apT, k = Track.k(g.s + g.v * .28), need = (k * g.v * g.v * .5 + (td - g.d) * 2.2 * skill - g.vd * .9) / (23 * g.lv.steer.lat / 1.75), others = g.lean - g.items[0].w * g.items[0].x / 1.32; g.grab(0, clamp((need - others) / g.items[0].w * 1.32, -1.32, 1.32));
}
