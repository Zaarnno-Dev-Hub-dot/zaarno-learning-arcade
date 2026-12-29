// The rules. Everything is judged against song time, never against frames, so play stays locked to the music.
import { LANE, JUMP, JUMP_H, DUCK } from './chart.js';
export class Sim {
  constructor(ch, { chill = false } = {}) { this.ch = ch; this.chill = chill; this.out = []; this.reset(); }
  reset(t = 0) {
    Object.assign(this, { t, lane: 0, x: 0, y: 0, jt: -9, dt0: -9, hold: false, gap: 72, score: 0, streak: 0, best: 0, got: 0, missed: 0, gold: 0, hits: 0, skips: 0, inv: -9, state: 'run', fly: null, flap: -9, low: 0, bad: 0, buf: -9, i: 0, stumble: -9, cp: null, again: 0, lastCp: -1 });
    for (const e of this.ch.ev) e.done = 0; this.i = this.ch.ev.findIndex(e => e.t > t); if (this.i < 0) this.i = this.ch.ev.length; this.save(t);
  }
  save(t) { const { score, got, missed, gold, hits, best } = this; this.cp = { t, score, got, missed, gold, hits, best, golds: this.ch.ev.filter(e => e.k === 'g' && e.done === 1).map(e => e.i) }; }
  emit(k, e) { this.out.push({ k, e, t: this.t }); }
  get mult() { return 1 + Math.min(3, Math.floor(this.streak / 12)); }
  get air() { return this.t - this.jt < JUMP; }
  get duck() { return this.t - this.dt0 < DUCK || (this.hold && !this.air); }
  input(k) {
    if (this.state !== 'run') return; const t = this.t;
    if (k === 'left' || k === 'right') { const l = Math.max(-1, Math.min(1, this.lane + (k === 'left' ? -1 : 1))); if (l !== this.lane) { this.lane = l; this.emit('move'); } else this.emit('edge'); }
    else if (k === 'jump') {
      if (this.fly) { this.flap = t; this.ring(t); return; }
      if (this.air) { if (this.jt + JUMP - t < 0.2) this.buf = t; } else { this.jt = t; this.dt0 = -9; this.emit('jump'); }
    } else if (k === 'duck') { if (this.fly) return; if (this.air) this.jt = Math.min(this.jt, t - JUMP * 0.88); this.dt0 = t; this.emit('duck'); }
  }
  ring(t) {
    const r = this.ch.ev.find(e => e.k === 'o' && !e.done && Math.abs(e.t - t) < (this.chill ? 0.2 : 0.165));
    if (r) { r.done = 1; this.low = 0; this.bad = 0; this.got++; this.hit1(150); this.gap = Math.min(100, this.gap + 2.2); this.emit('ring', r); } else this.emit('flap');
  }
  hit1(p) { this.score += p * this.mult; const m = this.mult; this.streak++; this.best = Math.max(this.best, this.streak); if (this.mult > m) this.emit('mult'); }
  miss(e) { this.missed++; if (this.streak > 7) this.emit('drop'); this.streak = 0; this.emit('miss', e); }
  hurt(e, n = 25) { if (this.t - this.inv < 1.05) return; this.inv = this.t; this.stumble = this.t; this.hits++; this.streak = 0; this.gap -= (this.chill ? n * 0.6 : n) * Math.pow(0.8, this.again || 0); this.emit('hurt', e); }
  step(t) {
    const H = 1 / 120; if (t < this.t) return; let guard = 0;
    while (this.t < t && this.state === 'run' && guard++ < 4000) this.tick(Math.min(H, t - this.t));
  }
  tick(dt) {
    this.t += dt; const t = this.t, c = this.ch; this.x += (this.lane * LANE - this.x) * (1 - Math.exp(-dt * 17));
    const f = c.flights.find(f => t >= f.a - 0.10 && t < f.b); if (f && !this.fly) { this.fly = f; this.low = 0; this.bad = 0; this.emit('launch', f); } if (!f && this.fly) { this.fly = null; this.jt = t - JUMP * 0.5; this.emit('land'); }
    if (this.fly) { this.low += ((this.bad ? 1 : 0) - this.low) * dt * 6; const u = Math.min(1, (t - this.fly.a + 0.1) / 0.35), k = Math.max(0, 1 - (t - this.flap) / 0.42), hop = Math.sin(Math.min(1, (t - this.flap) / 0.42) * Math.PI) * 0.55; this.y = (2.5 + (t - this.flap < 0.42 ? hop : 0) - this.low * 1.0) * u * (2 - u); if (k < 0) this.y = 0; }
    else {
      const u = (t - this.jt) / JUMP; this.y = u >= 0 && u < 1 ? 4 * JUMP_H * u * (1 - u) : 0;
      if (u >= 1 && this.buf > this.jt && t - this.buf < 0.2) { this.jt = t; this.buf = -9; this.emit('jump'); }
    }
    if (t < c.end) this.gap = Math.max(0, this.gap - dt * (this.chill ? 0.5 : 0.75 + 1.05 * Math.min(1, t / c.end)) * Math.pow(0.65, this.again || 0));
    for (let j = this.i; j < c.ev.length; j++) {
      const e = c.ev[j]; if (e.t > t + 0.1) break; if (e.done) continue; const d = t - e.t, near = Math.abs(this.x - (e.l || 0) * LANE);
      if (e.k === 'n') { if (Math.abs(d) < 0.075 && near < 1.15 && (e.h === 1 ? this.y > 0.65 : e.h === 2 ? true : this.y < 1.7)) { e.done = 1; this.got++; this.hit1(100); this.gap = Math.min(100, this.gap + 1.7); this.emit('note', e); } else if (d > 0.08) { e.done = 2; this.miss(e); } }
      else if (e.k === 'g') { if (Math.abs(d) < 0.11 && near < 1.3 && this.y > 0.55) { e.done = 1; this.gold++; this.score += 2500; this.gap = Math.min(100, this.gap + 20); this.emit('gold', e); } else if (d > 0.12) e.done = 2; }
      else if (e.k === 'o') { if (d > (this.chill ? 0.2 : 0.165)) { e.done = 2; this.bad++; this.miss(e); this.gap -= this.chill ? 4 : 8; } }
      else if (e.k === 'b') { if (d >= 0) { e.done = 1; if (near < 1.0 && this.y < 0.8) { e.done = 3; this.hurt(e); } else if (near < 1.0) { this.score += 50 * this.mult; this.emit('hop', e); } } }
      else if (e.k === 'r') { if (d >= 0) { e.done = 1; if (this.y < 0.5) { e.done = 3; this.hurt(e); } else { this.score += 50 * this.mult; this.emit('clear', e); } } }
      else if (e.k === 'h') { if (d >= 0) { e.done = 1; if (!this.duck || this.y > 0.6) { e.done = 3; this.hurt(e); } else { this.score += 50 * this.mult; this.emit('clear', e); } } }
      else if (e.k === 'k') { if (t > e.a + 0.05 && t < e.b - 0.05 && this.y < 0.12) { e.done = 3; this.hurt(e, 32); this.jt = t - 0.1; } else if (t > e.b) { e.done = 1; this.score += 200 * this.mult; this.emit('clear', e); } }
    }
    while (this.i < c.ev.length && c.ev[this.i].done && c.ev[this.i].t < t - 0.5) this.i++;
    for (const cp of c.cps) if (cp > this.cp.t && t >= cp) this.save(cp);
    if (this.gap <= 0 && t < c.end) { this.state = 'caught'; this.skips++; this.emit('caught'); }
    if (t >= c.end && this.state === 'run') { this.state = 'home'; this.emit('home'); }
  }
  rewind() { // the record skips back to the last checkpoint
    const cp = this.cp, sk = this.skips; this.again = this.lastCp === cp.t ? (this.again || 0) + 1 : 0; this.lastCp = cp.t; // stuck at the same place? the needle eases off a little more each time
    Object.assign(this, { score: cp.score, got: cp.got, missed: cp.missed, gold: cp.gold, hits: cp.hits, best: cp.best, skips: sk, streak: 0, gap: Math.min(100, 70 + this.again * 12), lane: 0, x: 0, y: 0, jt: -9, dt0: -9, buf: -9, inv: cp.t, stumble: -9, fly: null, bad: 0, low: 0, flap: -9, state: 'run', t: Math.max(0, cp.t - 1.6) });
    this.ch.ev.forEach(e => { e.done = e.t < cp.t ? (e.done || 2) : 0; if (e.k === 'g' && e.t < cp.t) e.done = cp.golds.includes(e.i) ? 1 : 2; }); this.i = 0; return this.t;
  }
}
/** plays the level by itself; used for testing and behind the title screen */
export function autopilot(sim, skill = 1) {
  const t = sim.t, c = sim.ch; let want = null;
  for (let j = sim.i; j < c.ev.length; j++) {
    const e = c.ev[j]; if (e.t > t + 1.2) break; if (e.done || e.t < t - 0.02) continue; const d = e.t - t;
    if ((e.k === 'n' || e.k === 'g') && want === null && d < 0.62) { const block = c.ev.find(q => q.k === 'b' && !q.done && q.t > t - 0.01 && q.t < e.t - 0.02 && q.l === e.l); if (!block || block.t - t > 0.3) want = e.l; else want = sim.lane === block.l ? (block.l === 0 ? 1 : 0) : sim.lane; }
    if (e.k === 'b' && d < 0.34 && d > 0 && (want ?? sim.lane) === e.l && !sim.fly) { const n = c.ev.find(q => q.t > e.t + 0.01 && (q.k === 'n') && !q.done); if (!sim.air && d < 0.26 && (!n || n.h || n.t - e.t > 0.3 || true)) sim.input('jump'); }
    if (e.k === 'g' && d < 0.3 && !sim.air) sim.input('jump');
    if (e.k === 'r' && d < 0.27 && !sim.air) sim.input('jump');
    if (e.k === 'h' && d < 0.12 && !sim.duck) sim.input('duck');
    if (e.k === 'k' && e.a - t < 0.12 && t < e.b && !sim.air) sim.input('jump');
    if (e.k === 'o' && d < 0.02 && !e.done) sim.input('jump');
  }
  if (want !== null && want !== sim.lane) sim.input(want < sim.lane ? 'left' : 'right');
}
