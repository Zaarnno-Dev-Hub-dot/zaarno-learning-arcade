// The street: a centre line built from a short list of blocks, plus everything that stands on it.
// Distances are metres. s runs downhill along the street, d runs across it (right is positive).
'use strict';
const ZONES = [
  { name: 'Goldenrow Terrace', at: 0, hw: 8.9 },
  { name: 'Market Steps', at: 900, hw: 9.6 },
  { name: 'The Zigzags', at: 2200, hw: 8.8 },
  { name: 'Fishergate', at: 3940, hw: 9.8 },
  { name: 'The Long Pier', at: 5480, hw: 9.2 },
];
// Three races down the same town. from/fin are metres along the street; steer sets how the house answers the furniture.
// slow: furniture lag (lower follows the hands closer), vmax: how fast it can be shoved, roll: how quickly the house stops wobbling,
// lat: how quickly the sideways drift settles where the lean points, drag: metres of shove per finger pixel, ghost: show where the lean will settle.
const LEVELS = [
  { n: 1, name: 'Goldenrow Terrace', run: 'Down the terrace and through the market', mins: 'About 2 minutes', steerName: 'Loose steering', steerTip: 'Heavy furniture, slow to answer: lean early', from: 6, fin: 2150, pace: .8, rival: -.03, grid: 0,
    steer: { slow: 1, vmax: 1, roll: 6.2, lat: 1.75, drag: 1, ghost: 0 }, ends: ['First down Market Steps!', 'Second down Market Steps', 'Third down Market Steps', 'Fourth, but still in one piece'] },
  { n: 2, name: 'The Zigzags', run: 'Hairpins, Fishergate, then off the pier', mins: 'About 3 minutes', steerName: 'Steady steering', steerTip: 'Steady steering: the furniture follows you closer. The teal mark shows where the lean will settle', from: 2212, fin: 5850, pace: .84, rival: 0, grid: 1,
    steer: { slow: .7, vmax: 1.2, roll: 8, lat: 2.35, drag: .8, ghost: 1 }, ends: ['First into the harbor!', 'Second into the harbor', 'Third into the harbor', 'Fourth, but gloriously wet'] },
  { n: 3, name: 'Full Tilt', run: 'The whole street, top to harbor, rivals at full speed', mins: 'About 4 minutes', steerName: 'Precise steering', steerTip: 'Precise steering: quick, exact pushes, and the house settles fast', from: 6, fin: 5850, pace: 1, rival: .025, grid: 0,
    steer: { slow: .52, vmax: 1.35, roll: 9.6, lat: 2.9, drag: .66, ghost: 1 }, ends: ['First into the harbor!', 'Second into the harbor', 'Third into the harbor', 'Fourth, but gloriously wet'] },
];
let LV = LEVELS[0];
// [length, turn in degrees (right positive), steepness]
const BLOCKS = [
  // Goldenrow Terrace: learn to lean
  [150, 0, .05], [140, 12, .14], [120, 0, .05], [160, -25, .16], [60, 0, .03], [170, 30, .17], [100, 0, .10],
  // Market Steps: rivals join
  [120, 0, .04], [180, -20, .14], [140, 35, .13], [60, 0, .02], [200, 10, .17], [160, -45, .13], [120, 0, .05], [200, 40, .16], [120, -10, .08],
  // The Zigzags
  [100, 0, .06], [150, -70, .11], [90, 0, .13], [150, 95, .12], [90, 0, .11], [140, -100, .12], [110, 0, .16], [140, 105, .13], [90, 0, .10], [130, -105, .13], [100, 0, .15], [140, 80, .12], [160, -15, .16], [150, 10, .05],
  // Fishergate
  [160, -20, .09], [160, 60, .11], [120, 0, .03], [180, -50, .13], [140, 0, .08], [160, 45, .11], [200, -35, .11], [140, 0, .04], [180, 20, .10], [100, 0, .05],
  // The Long Pier
  [440, 0, .004],
];
const Track = (() => {
  const DS = 2, PIER_Y = 5.2, STEEP = 1.5;
  let L = 0; for (const b of BLOCKS) L += b[0];
  const n = Math.round(L / DS) + 1, EXT = 60, N = n + EXT;       // a little road behind the start
  const mk = () => new Float32Array(N);
  const X = mk(), Y = mk(), Z = mk(), H = mk(), K = mk(), G = mk(), W = mk();
  const ss = t => t * t * (3 - 2 * t), cl = (x, a, b) => Math.min(b, Math.max(a, x));
  // raw curvature and grade per block, then smoothed so nothing snaps
  const k0 = mk(), g0 = mk(); let s = 0;
  for (const [len, turn, gr] of BLOCKS) {
    const a = Math.round(s / DS) + EXT, b = Math.round((s + len) / DS) + EXT;
    for (let i = a; i < b && i < N; i++) { const t = (i - a) / (b - a); k0[i] = turn * Math.PI / 180 / len / .75 * ss(cl(Math.min(t, 1 - t) / .25, 0, 1)); g0[i] = s >= 5480 ? gr : gr * STEEP; }
    s += len;
  }
  for (let i = 0; i < EXT; i++) g0[i] = .05 * STEEP; g0[N - 1] = g0[N - 2];
  const smooth = (src, r) => { const o = mk(); for (let i = 0; i < N; i++) { let a = 0, c = 0; for (let j = -r; j <= r; j++) { const q = cl(i + j, 0, N - 1); const w = r + 1 - Math.abs(j); a += src[q] * w; c += w; } o[i] = a / c; } return o; };
  K.set(smooth(k0, 5)); G.set(smooth(g0, 5));
  for (let i = 0; i < N; i++) { const q = (i - EXT) * DS; let z = 0; while (z < ZONES.length - 1 && q >= ZONES[z + 1].at) z++; let w = ZONES[z].hw; if (z < ZONES.length - 1) { const t = cl((q - ZONES[z + 1].at + 40) / 40, 0, 1); w += (ZONES[z + 1].hw - w) * ss(t); } W[i] = w; }
  let h = 0, x = 0, y = 0, z = 0;
  for (let i = EXT; i < N; i++) { X[i] = x; Y[i] = y; Z[i] = z; H[i] = h; h += K[i] * DS; x += Math.sin(h) * DS; z -= Math.cos(h) * DS; y -= G[i] * DS; }
  for (let i = EXT - 1; i >= 0; i--) { X[i] = 0; Z[i] = (EXT - i) * DS; Y[i] = Y[i + 1] + G[i] * DS; H[i] = 0; }
  const top = PIER_Y - Y[N - 1]; for (let i = 0; i < N; i++) Y[i] += top;
  const at = (A, s) => { const f = cl(s / DS + EXT, 0, N - 1.001), i = f | 0, t = f - i; return A[i] + (A[i + 1] - A[i]) * t; };
  const T = {
    length: L, DS, top,
    s0: -EXT * DS,
    y: s => at(Y, s), h: s => at(H, s), k: s => at(K, s), g: s => at(G, s), hw: s => at(W, s),
    zone: s => { let q = 0; while (q < ZONES.length - 1 && s >= ZONES[q + 1].at) q++; return q; },
    // world position of (s, d) with height above the road
    pos(s, d, up, out) { const a = at(H, s); let x = at(X, s) + Math.cos(a) * d, z = at(Z, s) + Math.sin(a) * d, y = at(Y, s) + (up || 0); const e = s - L; if (e > 0) { x += Math.sin(a) * e; z -= Math.cos(a) * e; } out.x = x; out.y = y; out.z = z; return out; },
    // widest strip that will not fold over itself on the inside of a bend
    room(s, side) { let m = 0; for (let q = -40; q <= 40; q += 8) m = Math.max(m, at(K, s + q) * side); return m > .0005 ? .8 / m : 1e4; },
  };
  return T;
})();

// deterministic random numbers, so the street is the same every run
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- things on the road
const RAMPS = [ { s: 700, d: 2.4 }, { s: 1390, d: -2.2 }, { s: 1970, d: 2.0 }, { s: 2492, d: 0 }, { s: 2930, d: -1.6 }, { s: 3280, d: 1.6 }, { s: 3640, d: 0 }, { s: 4560, d: -2.2 }, { s: 5130, d: 2.2 }, { s: 5915, d: -5 }, { s: 5915, d: 0 }, { s: 5915, d: 5 } ];
const WD = 1.24; for (const r of RAMPS) r.d *= WD; // positions were planned on a narrower street
const RAMP = { len: 8, w: 5.4, h: 1.7 };
const JOINS = [ { s: 965, side: 1 }, { s: 985, side: -1 }, { s: 1010, side: 1 } ];
// kinds: r = half width used for hits, solid = kicks back, pts = points for smashing
const KIND = {
  car: { r: 1.0, l: 2.1, solid: 1, pts: 0 }, crate: { r: .5, l: .5, pts: 25 }, barrel: { r: .5, l: .5, pts: 25 }, stall: { r: 1.5, l: .8, pts: 60 },
  barrier: { r: 1.3, l: .5, pts: 40 }, cone: { r: .3, l: .3, pts: 10 }, bin: { r: .4, l: .4, pts: 15 }, hydrant: { r: .25, l: .25, pts: 30 },
};
function layRoad() {
  const R = rng(77), O = [], P = [];
  const o = (k, s, d, rot = 0, y = 0) => O.push({ k, s, d: d * WD, rot, y, hit: 0, c: R() });
  const mail = (s, d0, d1, n, gap = 7, arc = 0) => { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0; P.push({ k: 'envelope', s: s + i * gap, d: WD * (d0 + (d1 - d0) * (t * t * (3 - 2 * t))), y: 1.5 + arc * 4 * t * (1 - t) }); } };
  const coal = (s, d) => P.push({ k: 'coal', s, d: d * WD, y: .5 });
  // Goldenrow Terrace, nearly empty
  mail(110, 0, 0, 5); mail(170, 0, 3.4, 7); mail(255, 3.4, -3, 9); mail(390, -3, 2, 8); coal(480, 2); mail(530, 2, -3.2, 9); mail(630, -3, 2.4, 8); mail(706, 2.4, 2.4, 5, 8, 2.4); mail(790, 1, -2, 6);
  o('cone', 330, -5); o('cone', 334, -4.2); o('bin', 455, 5.8); o('crate', 585, 5.2); o('crate', 587, 4.1); o('crate', 586, 4.6, .4, .88); o('barrel', 660, -4.4); o('barrel', 745, -3);
  // Market Steps
  mail(1050, 0, 3, 7); mail(1130, 3, -3.4, 9); coal(1215, -3.6); mail(1260, -3, 3, 8); mail(1396, -2.2, -2.2, 5, 9, 2.6); mail(1500, 3, -3, 9); mail(1600, -3, 3.4, 9); coal(1690, 3.6); mail(1720, 3, -2, 8); mail(1810, -2, 2.6, 8); mail(1976, 2, 2, 5, 9, 2.6); coal(2070, -3); mail(2095, -3, 0, 7);
  o('stall', 1100, -5.6, 1.5); o('stall', 1172, 5.4, -1.5); o('car', 1240, 5.9); o('car', 1255, 5.9); o('stall', 1330, 5.2, -1.5); o('crate', 1340, 4); o('crate', 1342, 4.8); o('crate', 1341, 4.4, .3, .88); o('barrier', 1455, -3.6); o('barrier', 1458, -.8); o('cone', 1447, -4); o('cone', 1447, -1); o('car', 1560, 5.9); o('car', 1572, 5.9); o('stall', 1650, -5.2, 1.5); o('barrel', 1740, 0); o('barrel', 1741, 1.1); o('barrel', 1741, 2.2); o('car', 1790, -6); o('stall', 1880, -4.6, 1.5); o('car', 1905, -5.9); o('crate', 2030, 2.4); o('crate', 2031, 3.4); o('crate', 2032, 1.4); o('crate', 2031, 2.4, .5, .88); o('car', 2120, 5.6);
  // The Zigzags
  mail(2230, 0, -3.4, 8); mail(2300, -3.4, -3, 9); mail(2498, 0, 0, 6, 9, 3); mail(2580, 3, 3.6, 10); coal(2668, 3); mail(2700, 0, -3.6, 8); mail(2770, -3.6, -3.4, 9); mail(2937, -1.6, -1.6, 6, 9, 3); mail(3020, 2, 3.8, 11); coal(3110, 3.6); mail(3180, -2, -3.8, 10); mail(3287, 1.6, 1.6, 6, 9, 3); mail(3380, 2, 3.6, 10); coal(3470, 0); mail(3500, 0, 0, 8); mail(3647, 0, 0, 7, 9, 3.2); mail(3760, -2, 2, 9); coal(3850, 0);
  o('barrier', 2385, 3.2); o('cone', 2378, 2.4); o('cone', 2378, 4); o('barrel', 2560, -3.6); o('barrel', 2561, -2.5); o('barrier', 2640, -2.8); o('crate', 2725, 3.2); o('crate', 2727, 4.2); o('barrier', 2850, 2.6); o('barrier', 2990, -3.2); o('barrel', 3075, -2); o('barrel', 3076, -.8); o('barrier', 3150, 3.2); o('cone', 3240, -3); o('cone', 3241, -1.8); o('crate', 3350, -3); o('crate', 3351, -2); o('crate', 3350, -2.5, .2, .88); o('barrier', 3445, -3); o('barrel', 3580, 3.4); o('barrel', 3582, -3.4); o('barrier', 3730, 2.8); o('barrier', 3810, -3.2);
  // Fishergate
  mail(3960, 0, -3, 9); mail(4110, 2, 4, 11); coal(4200, 4); mail(4260, 3, -3, 8); mail(4350, -3, -4, 11); mail(4567, -2.2, -2.2, 5, 9, 2.6); coal(4520, 3.4); mail(4650, 2, 4, 9); mail(4770, 3, -4, 11); coal(4870, -4); mail(4930, -3, 3, 9); mail(5010, 3, -3, 9); mail(5137, 2.2, 2.2, 5, 9, 2.6); mail(5230, 3, 3.6, 8); coal(5330, 0); mail(5380, 0, 0, 8);
  o('car', 3990, 6); o('car', 4040, -6); o('crate', 4075, 0); o('crate', 4076, 1); o('crate', 4076, -1); o('crate', 4076, .5, .3, .88); o('crate', 4076, -.5, -.2, .88); o('barrel', 4160, -3.6); o('barrel', 4161, -2.4); o('barrier', 4235, -2.6); o('car', 4310, 3.6, .5); o('crate', 4400, 3.6); o('crate', 4401, 4.6); o('barrel', 4470, 0); o('barrel', 4471, 1.2); o('barrel', 4471, -1.2); o('car', 4600, 5.8); o('car', 4615, 5.8); o('barrier', 4700, -3.4); o('barrier', 4702, -.6); o('crate', 4745, 4.8); o('car', 4830, 2.8, -.4); o('barrel', 4905, 3); o('barrel', 4906, 1.8); o('barrel', 4906, 4.2); o('car', 4980, -5.6); o('barrier', 5060, 3); o('crate', 5090, -3.4); o('crate', 5091, -2.4); o('crate', 5090, -2.9, .2, .88); o('car', 5200, -5.4); o('barrel', 5285, -3); o('barrel', 5286, -1.8); o('barrel', 5290, 3.8);
  // The Long Pier
  mail(5500, 0, 3, 8, 8); mail(5570, 3, -3, 9, 8); mail(5650, -3, 0, 8, 8); coal(5740, 0); mail(5770, 0, 0, 10, 8);
  o('crate', 5545, -3.4); o('crate', 5546, -2.4); o('crate', 5545, -2.9, .2, .88); o('barrel', 5610, 3.6); o('barrel', 5611, 2.5); o('crate', 5680, 3.4); o('crate', 5681, 4.4); o('barrel', 5720, -3.8);
  O.sort((a, b) => a.s - b.s); P.sort((a, b) => a.s - b.s);
  return { O, P };
}
