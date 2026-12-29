// Turns a song (beats, melody notes, loudness) into a level. No drawing or sound here, so it can be tested on its own.
export const LANE = 2.1, JUMP = 0.6, JUMP_H = 2.7, DUCK = 0.55;
const rand = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// what each stretch of bars asks for: b side bunnies, x bunny in your way, j jump, d duck
const PLAN = {
  t1: [[4, ''], [8, ''], [12, 'b'], [16, 'j'], [20, 'bjx'], [24, 'd'], [28, 'bd'], [36, 'bjdx'], [40, 'b']],
  t2: [[2, ''], [8, 'bj'], [16, 'bjx'], [24, 'bjdx'], [32, 'x'], [40, 'bjdxJ'], [48, 'bjdxJ'], [54, 'bjdxJ'], [56, '']],
  t3: [[2, ''], [11, 'bjdx'], [16, ''], [24, 'bjdxJ'], [36, 'bdxJ'], [43, 'bjdxJ'], [52, '']],
};
const SPEED = { intro: 11, t1: 17, gap1: 21, t2: 23, gap2: 24, t3: 26, fin: 20 };

/** song: {len, sec:[{n,t,bpm,bars}], notes:[[t,pitch,dur]], flights:[{a,b,r}], cracks:[t], plan?, speed?} */
export function buildChart(song, { chill = false, loud = null } = {}) {
  const ev = [], R = rand(77), tips = [];
  const fin = song.sec.find(s => s.n === 'fin'), end = fin ? fin.t : song.len;
  const inFlight = t => song.flights.find(f => t >= f.a - 0.05 && t < f.b - 0.05);
  // ---- mandatory actions first
  const act = [];
  const beats = [];
  for (const s of song.sec) {
    const b = 60 / s.bpm; for (let i = 0; i < s.bars * 4; i++) beats.push([s.t + i * b, i % 4]);
    const plan = (song.plan || PLAN)[s.n]; if (!plan) continue;
    let from = 0, flip = 0;
    for (const [to, codes] of plan) {
      const c = chill ? codes.replace('J', '').replace('x', '') : codes;
      for (let bar = from; bar < to; bar++) {
        const T = q => s.t + (bar * 4 + q) * b, slots = c.includes('J') ? [1, 3] : bar % 2 ? [3] : (chill ? [] : [1.0]);
        if (c.includes('j') || c.includes('d')) for (const q of slots) {
          if (!c.includes('J') && bar === from && from === 0) continue;
          const kinds = [c.includes('j') && 'r', c.includes('d') && 'h'].filter(Boolean); const k = kinds[(flip++) % kinds.length];
          act.push({ t: T(q), k });
        }
      }
      from = to;
    }
  }
  const cracks = song.cracks.filter(() => true).map(t => ({ t, k: 'k', a: t, b: t + 0.36 }));
  const good = act.filter(e => !inFlight(e.t) && !song.flights.some(f => Math.abs(e.t - f.a) < 1 || Math.abs(e.t - f.b) < 1) && !cracks.some(c => Math.abs(c.t - e.t) < 0.95) && e.t < end - 1.5);
  good.sort((a, b) => a.t - b.t); let last = -9; const keep = [];
  for (const e of good) if (e.t - last > (chill ? 1.6 : 0.84)) { keep.push(e); last = e.t; }
  ev.push(...keep, ...cracks);
  const jumpAt = t => keep.find(e => e.k === 'r' && Math.abs(e.t - t) < 0.24) || cracks.find(c => t > c.a - 0.1 && t < c.b + 0.08);
  const lift = t => { const j = jumpAt(t); return j ? 1 : 0; };
  // ---- melody notes: pitch goes to lanes
  const N = song.notes.filter(n => n[0] < end - 0.2).sort((a, b) => a[0] - b[0]); let lane = 0, prevT = -9; const path = [[-9, 0]];
  N.forEach((n, i) => {
    let lo = 1e9, hi = -1e9; for (let j = Math.max(0, i - 7); j < Math.min(N.length, i + 8); j++) { lo = Math.min(lo, N[j][1]); hi = Math.max(hi, N[j][1]); }
    let want = hi - lo < 2 ? lane : Math.round(((n[1] - lo) / (hi - lo)) * 2.3 - 1.15); want = Math.max(-1, Math.min(1, want));
    const dt = n[0] - prevT, bar = dt > 0.40, min = chill ? 0.42 : 0.215;
    if (dt < min) want = lane; else if (!bar) want = lane + Math.sign(want - lane);
    const near = jumpAt(n[0]) || jumpAt(prevT); if (near && dt < 0.5) want = lane;       // do not ask for a jump and a swerve at once
    const f = inFlight(n[0]);
    if (f && f.r.some(r => Math.abs(r - n[0]) < 0.03)) want = 0;
    lane = want; prevT = n[0]; path.push([n[0], lane]);
    const ring = f && f.r.some(r => Math.abs(r - n[0]) < 0.03);
    ev.push({ t: n[0], k: ring ? 'o' : 'n', l: lane, h: f ? 2 : lift(n[0]), p: n[1], d: n[2] });
  });
  for (const f of song.flights) for (const r of f.r) if (!ev.some(e => e.k === 'o' && Math.abs(e.t - r) < 0.03)) ev.push({ t: r, k: 'o', l: 0, h: 2, p: 76, d: 0.3 });
  const laneAt = t => { let l = 0; for (const p of path) { if (p[0] > t + 0.001) break; l = p[1]; } return l; };
  const nextNote = t => N.find(n => n[0] > t + 0.01), prevNote = t => { let r = null; for (const n of N) { if (n[0] > t - 0.01) break; r = n; } return r; };
  // ---- bunnies on the beat
  for (const s of song.sec) {
    const plan = (song.plan || PLAN)[s.n]; if (!plan) continue; const b = 60 / s.bpm; let from = 0;
    for (const [to, c] of plan) {
      for (let bar = from; bar < to; bar++) for (let q = 0; q < 4; q += 1) {
        const t = s.t + (bar * 4 + q) * b; if (inFlight(t) || inFlight(t + 0.8) || inFlight(t - 0.5) || t > end - 1) continue;
        if (keep.some(e => Math.abs(e.t - t) < 0.40) || cracks.some(e => t > e.a - 0.75 && t < e.b + 0.45)) continue;
        const pn = prevNote(t), nn = nextNote(t), here = N.some(n => Math.abs(n[0] - t) < 0.06);
        if (c.includes('x') && !here && pn && nn && t - pn[0] > 0.30 && nn[0] - t > 0.30 && R() < (chill ? 0.2 : 0.8)) { ev.push({ t, k: 'b', l: laneAt(t), h: 0, z: R() }); continue; }
        if (c.includes('b') && q % 2 === 0 && R() < (chill ? 0.4 : c.includes('J') ? 0.85 : 0.6)) {
          const a = laneAt(t - 0.16), m = laneAt(t), z = laneAt(t + 0.24), free = [-1, 0, 1].filter(l => l !== a && l !== m && l !== z); if (free.length) ev.push({ t, k: 'b', l: free[Math.floor(R() * free.length)], h: 0, z: R() });
        }
      }
      from = to;
    }
  }
  // ---- three golden adapters, each a small detour in the air
  const want = song.gold || [0.24, 0.55, 0.86];
  for (const w of want) {
    const tt = w <= 1 ? w * end : w; let best = null;
    for (const [t] of beats) for (const o of [0, 0.5]) {
      const x = t + o * (beats[1][0] - beats[0][0]); if (inFlight(x) || inFlight(x + 1) || inFlight(x - 1) || x > end - 2) continue; const pn = prevNote(x), nn = nextNote(x); if (!pn || !nn) continue;
      const room = Math.min(x - pn[0], nn[0] - x, 0.5); if (room < 0.2 || keep.some(e => Math.abs(e.t - x) < 0.75) || cracks.some(c => Math.abs(c.t - x) < 1)) continue;
      const cost = Math.abs(x - tt) - room * 8; if (!best || cost < best.cost) best = { cost, x };
    }
    if (best) { const l = laneAt(best.x), g = l === 0 ? (R() < 0.5 ? -1 : 1) : 0; for (let i = ev.length - 1; i >= 0; i--) if (ev[i].k === 'b' && Math.abs(ev[i].t - best.x) < 0.45) ev.splice(i, 1); ev.push({ t: best.x, k: 'g', l: g, h: 1 }); }
  }
  ev.sort((a, b) => a.t - b.t); ev.forEach((e, i) => { e.i = i; });
  // ---- speed: quiet is smooth and fast, loud is rough
  const step = 1 / 60, n = Math.ceil((song.len + 8) / step), S = new Float32Array(n), V = new Float32Array(n); let v = SPEED.intro, d = 0;
  for (let i = 0; i < n; i++) {
    const t = i * step; let base = 11; for (const s of song.sec) if (t >= s.t - 0.3) base = (song.speed || SPEED)[s.n] ?? 20;
    const L = loud ? loud(t) : 0.6; base *= 1.14 - 0.24 * L; v += (base - v) * step * 1.6; V[i] = v; S[i] = d; d += v * step;
  }
  const sAt = t => { const f = Math.max(0, Math.min(n - 2, t / step)), i = Math.floor(f); return S[i] + (S[i + 1] - S[i]) * (f - i) + Math.min(0, t) * 11; };
  for (const e of ev) { e.s = sAt(e.t); if (e.k === 'k') { e.sa = sAt(e.a); e.sb = sAt(e.b); } }
  const cps = []; for (const s of song.sec) if (s.n !== 'fin' && s.n !== 'intro') for (let bar = 0; bar < s.bars; bar += 8) { const t = s.t + bar * 240 / s.bpm; if (!inFlight(t)) cps.push(t); }
  if (!song.plan || song.tutor) {
    const t1 = song.sec.find(s => s.n === 't1') || song.sec[1], fl = song.flights; const firstOf = k => ev.find(e => e.k === k);
    tips.push([t1.t + 0.3, t1.t + 7.5, 'move']); const f = firstOf('b'), j = firstOf('r'), h = firstOf('h'), c = firstOf('k');
    if (f) tips.push([f.t - 2.4, f.t + 0.4, 'bunny']); if (j) tips.push([j.t - 2.6, j.t + 0.3, 'jump']); if (h) tips.push([h.t - 2.6, h.t + 0.3, 'duck']); if (fl[0]) tips.push([fl[0].a - 2.6, fl[0].a + 3.6, 'fly']); if (c) tips.push([c.t - 2.0, c.t + 0.3, 'crack']);
  } else if (song.flights[0]) tips.push([song.flights[0].a - 2.6, song.flights[0].a + 3, 'fly']);
  return { ev, sAt, vAt: t => V[Math.max(0, Math.min(n - 1, Math.round(t / step)))], total: sAt(end), end, len: song.len, flights: song.flights.map(f => ({ ...f, sa: sAt(f.a), sb: sAt(f.b) })), cps, tips, beats, sec: song.sec, notes: ev.filter(e => e.k === 'n' || e.k === 'o').length, bpmAt: t => { let b = 104; for (const s of song.sec) if (t >= s.t - 0.01) b = s.bpm; return b; } };
}
