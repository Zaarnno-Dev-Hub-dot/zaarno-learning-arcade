// Sound: loads the two halves of the tune, keeps the song clock, and makes the small effects.
export class Sound {
  constructor() { this.ctx = null; this.band = null; this.lead = null; this.playing = false; this.off = 0; this.nudge = 0; this.est = 0; this.last = 0; }
  // must run inside a tap or key press: phones only allow sound from there
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { } this.ctx = new AC({ latencyHint: 'interactive' });
      const c = this.ctx; this.master = c.createGain(); this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -8; this.comp.ratio.value = 5; this.master.connect(this.comp).connect(c.destination);
      this.musicBus = c.createGain(); this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 20000; this.musicBus.connect(this.filter).connect(this.master); this.leadGain = c.createGain(); this.leadGain.connect(this.musicBus); this.fx = c.createGain(); this.fx.gain.value = 0.55; this.fx.connect(this.master);
      const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  static async decode(ab) { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; const o = new O(1, 1, 32000); return new Promise((ok, no) => { const p = o.decodeAudioData(ab, ok, no); if (p && p.then) p.then(ok, no); }); }
  // the files carry one click 50 ms in; finding it cancels whatever silence the MP3 decoder added
  static lead(buf) { const d = buf.getChannelData(0), n = Math.floor(buf.sampleRate * 0.2); let b = 0, v = 0; for (let i = 0; i < n; i++) if (Math.abs(d[i]) > v) { v = Math.abs(d[i]); b = i; } return v > 0.2 ? b / buf.sampleRate + 0.2 : 0.25; }
  /** stems: {beat, groove, shine, full, lead} buffers (an own song has beat only). Tiers 1-3 bring in groove, shine and full; the beat never stops. */
  setSong(stems, clicked) { this.stop(); this.stems = stems; this.band = stems.beat; this.lead = stems.lead || null; this.off = {}; for (const k in stems) this.off[k] = clicked ? Sound.lead(stems[k]) : 0; this.offB = this.off.beat; this.tier = 0; }
  bus(k) { const c = this.ctx; this.tg ||= {}; if (!this.tg[k]) { const g = c.createGain(); g.connect(this.musicBus); this.tg[k] = g; } return this.tg[k]; }
  setTier(n, now = false) { this.tier = n; if (!this.ctx) return; const c = this.ctx, T = c.currentTime; ['groove', 'shine', 'full'].forEach((k, i) => { const g = this.bus(k).gain, on = n > i ? 1 : 0; g.cancelScheduledValues(0); if (now) g.setValueAtTime(on, T); else g.setTargetAtTime(on, T, on ? .05 : .22); }); }
  play(t) {
    this.stop(); const c = this.ctx, at = c.currentTime + 0.08; const mk = (b, off, out) => { const s = c.createBufferSource(); s.buffer = b; s.connect(out); s.start(at + Math.max(0, -(t + off)), Math.max(0, t + off)); return s; };
    this.srcs = []; for (const k in this.stems) { const b = this.stems[k]; if (!b) continue; this.srcs.push(mk(b, this.off[k], k === 'lead' ? this.leadGain : k === 'beat' ? this.musicBus : this.bus(k))); } this.setTier(this.tier, true); this.zero = at - t; this.playing = true; this.est = t - 0.08 - this.lat; this.last = performance.now();
    const g = this.musicBus.gain; g.cancelScheduledValues(0); g.setValueAtTime(0.0001, at); g.linearRampToValueAtTime(1, at + 0.06); this.good();
  }
  stop() { for (const s of this.srcs || []) { try { s.stop(); } catch {} s.disconnect(); } this.srcs = []; this.playing = false; }
  get lat() { const c = this.ctx; if (!c) return 0; return Math.min(0.35, (c.outputLatency || c.baseLatency || 0)) + this.nudge; }
  // what the ear hears right now, smoothed between audio blocks
  time() {
    const now = performance.now(), dt = Math.min(0.25, (now - this.last) / 1000); this.last = now; if (!this.playing) return this.est;
    const raw = this.ctx.currentTime - this.zero - this.lat; this.est += dt; const e = raw - this.est; if (Math.abs(e) > 0.07) this.est = raw; else this.est += e * 0.06; return this.est;
  }
  good() { const c = this.ctx, g = this.lead ? this.leadGain.gain : null; if (g) { g.cancelScheduledValues(0); g.setTargetAtTime(1, c.currentTime, 0.008); } else this.filter.frequency.setTargetAtTime(20000, c.currentTime, 0.05); }
  bad() { const c = this.ctx; if (this.lead) { this.leadGain.gain.cancelScheduledValues(0); this.leadGain.gain.setTargetAtTime(0.06, c.currentTime, 0.02); } else { this.filter.frequency.setTargetAtTime(1500, c.currentTime, 0.03); this.filter.frequency.setTargetAtTime(20000, c.currentTime + 0.35, 0.15); } }
  tone(f0, f1, d, v = 0.3, type = 'sine', when = 0) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(this.fx); o.start(t); o.stop(t + d + 0.02); }
  hiss(f0, f1, d, v = 0.3, q = 1, when = 0) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + when, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b).connect(g).connect(this.fx); s.start(t, Math.random()); s.stop(t + d + 0.02); }
  sfx(k) {
    if (k === 'jump') { this.hiss(500, 2600, 0.20, 0.20); this.tone(260, 520, 0.12, 0.10, 'triangle'); } else if (k === 'move') this.hiss(1800, 900, 0.10, 0.10, 1.4); else if (k === 'duck') this.hiss(1500, 300, 0.22, 0.20);
    else if (k === 'ring') { this.hiss(900, 3500, 0.12, 0.16); } else if (k === 'flap') this.hiss(500, 1200, 0.10, 0.10); else if (k === 'land') this.tone(150, 60, 0.12, 0.25);
    else if (k === 'hurt') { this.hiss(3000, 250, 0.35, 0.6, 0.8); this.tone(180, 45, 0.32, 0.6, 'sawtooth'); } else if (k === 'hop' || k === 'clear') this.tone(620, 1240, 0.08, 0.07, 'triangle');
    else if (k === 'mult') [784, 988, 1175].forEach((f, i) => this.tone(f, f, 0.16, 0.10, 'triangle', i * 0.05)); else if (k === 'gold') [988, 1319, 1568, 1976, 2637].forEach((f, i) => this.tone(f, f, 0.45, 0.13, 'sine', i * 0.06)); else if (k === 'ui') this.tone(500, 900, 0.07, 0.12, 'triangle');
    else if (k === 'tier') { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.24, 0.08, 'triangle', i * 0.045)); this.hiss(1200, 6000, 0.3, 0.08, 1); } else if (k === 'untier') this.tone(520, 260, 0.25, 0.06, 'triangle');
  }
  // the skip: the last moment of the song is pulled backwards under the needle
  scratch(t) {
    if (!this.band) return; const c = this.ctx, b = this.band, sr = b.sampleRate, n = Math.floor(sr * 1.6), at = Math.max(0, Math.floor((t + this.offB) * sr) - n), src = b.getChannelData(0), r = c.createBuffer(1, n, sr), d = r.getChannelData(0); for (let i = 0; i < n; i++) d[i] = src[at + n - 1 - i] || 0;
    const s = c.createBufferSource(), g = c.createGain(), T = c.currentTime; s.buffer = r; s.playbackRate.setValueAtTime(0.4, T); s.playbackRate.linearRampToValueAtTime(3.2, T + 0.35); s.playbackRate.linearRampToValueAtTime(0.5, T + 0.9); g.gain.setValueAtTime(0.9, T); g.gain.linearRampToValueAtTime(0, T + 0.95); s.connect(g).connect(this.master); s.start(); s.stop(T + 1); this.hiss(600, 5000, 0.35, 0.5, 2); this.hiss(4000, 400, 0.4, 0.35, 2, 0.35);
  }
}
// ---- listening to a song: loudness and three bands over time, 100 steps a second
export function listen(buf, off = 0) {
  const sr = buf.sampleRate, L = buf.getChannelData(0), Rr = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L, hop = Math.round(sr / 100), o = Math.floor(off * sr), n = Math.floor((L.length - o) / hop), lo = new Float32Array(n), mi = new Float32Array(n), hi = new Float32Array(n), zc = new Float32Array(n);
  const a1 = 1 - Math.exp(-2 * Math.PI * 150 / sr), a2 = 1 - Math.exp(-2 * Math.PI * 2200 / sr); let l1 = 0, l1b = 0, l2 = 0, pm = 0;
  for (let i = 0; i < n; i++) { let el = 0, em = 0, eh = 0, z = 0; for (let j = 0, p = o + i * hop; j < hop; j++, p++) { const x = (L[p] + Rr[p]) * 0.5; l1 += (x - l1) * a1; l1b += (l1 - l1b) * a1; l2 += (x - l2) * a2; const m = l2 - l1b, h = x - l2; el += l1b * l1b; em += m * m; eh += h * h; if (m > 0 !== pm > 0) z++; pm = m; } lo[i] = Math.sqrt(el / hop); mi[i] = Math.sqrt(em / hop); hi[i] = Math.sqrt(eh / hop); zc[i] = z / hop * sr / 2; }
  const norm = a => { const s = Float32Array.from(a).sort(), m = s[Math.floor(s.length * 0.98)] || 1; return a.map(v => Math.min(1, v / m)); };
  const all = new Float32Array(n); for (let i = 0; i < n; i++) all[i] = Math.sqrt(lo[i] ** 2 + mi[i] ** 2 + hi[i] ** 2); const loud = new Float32Array(n); let s = 0; const w = 120; for (let i = 0; i < n + w; i++) { if (i < n) s += all[i] ** 2; if (i >= 2 * w) s -= all[i - 2 * w] ** 2; if (i >= w) loud[i - w] = Math.sqrt(Math.max(0, s) / (2 * w)); }
  const LN = norm(loud); return { n, lo: norm(lo), mi: norm(mi), hi: norm(hi), raw: { lo, mi, hi }, zc, loudN: LN, loud: t => { const i = Math.max(0, Math.min(n - 1, Math.round(t * 100))); return LN[i] || 0; } };
}
// ---- somebody's own song: find the beat, the tune's accents and the loud parts, and cut a groove from them
export function mapSong(buf, h) {
  const n = h.n, len = n / 100, on = new Float32Array(n); for (const [b, g] of [[h.raw.lo, 1.2], [h.raw.mi, 1], [h.raw.hi, 0.8]]) { let m = 0; for (let i = 0; i < n; i++) m += b[i]; m = m / n + 1e-6; for (let i = 2; i < n; i++) on[i] += Math.max(0, Math.log(1 + 8 * b[i] / m) - Math.log(1 + 8 * b[i - 2] / m)) * g; }
  let mean = 0; for (const v of on) mean += v; mean /= n; const o = on.map(v => v - mean);
  let best = 0, per = 50; const score = P => { let s = 0; for (let i = 0; i + P < n; i += 1) { const f = P - Math.floor(P), j = i + Math.floor(P); s += o[i] * (o[j] * (1 - f) + (o[j + 1] || 0) * f); } return s; };
  for (let bpm = 78; bpm <= 172; bpm += 0.5) { const P = 6000 / bpm, s = (score(P) + 0.5 * score(P * 2) + 0.25 * score(P * 4)) * Math.exp(-0.5 * (Math.log2(bpm / 118) / 0.55) ** 2); if (s > best) { best = s; per = P; } }
  // fine period and phase together, over the whole song
  let bs = -1e9, ph = 0, bp = per; const samp = x => { const j = Math.floor(x), f = x - j; return (o[j] || 0) * (1 - f) + (o[j + 1] || 0) * f; };
  for (let P = per * 0.992; P <= per * 1.008; P += per * 0.00025) for (let q = 0; q < P; q += 1.5) { let s = 0; for (let x = q; x < n; x += P) s += samp(x); if (s > bs) { bs = s; ph = q; bp = P; } } per = bp;
  // on or off the beat? claps and snares settle it: they are the loudest bright hits and they land on beats
  const crisp = q => { let s = 0; for (let x = q; x < n - 4; x += per) { const j = Math.round(x); let m = 0; for (let k = -2; k <= 2; k++) m = Math.max(m, ((h.raw.hi[j + k + 1] || 0) - (h.raw.hi[j + k - 1] || 0)) + .5 * ((h.raw.mi[j + k + 1] || 0) - (h.raw.mi[j + k - 1] || 0))); s += m * m; } return s; };
  const alt = (ph + per / 2) % per; if (crisp(alt) > crisp(ph) * 1.25) ph = alt;
  // bars: the beat of four with the most low end
  let dq = 0, db = -1; for (let q = 0; q < 4; q++) { let s = 0; for (let x = ph + q * per; x < n - 2; x += per * 4) { const j = Math.round(x); s += h.lo[j] + h.lo[j + 1] + h.lo[j + 2]; } if (s > db) { db = s; dq = q; } }
  let t0 = (ph + dq * per) / 100; const bar = per * 4 / 100; while (t0 > bar + 1.5) t0 -= bar; while (t0 < 1.5) t0 += bar; const bars = Math.max(8, Math.floor((len - t0 - 5) / bar)), bpm = 6000 / per;
  const E = []; for (let i = 0; i < bars; i++) { let s = 0; for (let j = 0; j < 8; j++) s += h.loud(t0 + (i + j / 8) * bar); E.push(s / 8); } const srt = [...E].sort((a, b) => a - b), pct = v => srt.findIndex(x => x >= v) / bars;
  // tune: strongest onsets on the half-beat grid
  const notes = [], g = per / 200; for (let i = 0; i < bars * 8; i++) { const t = t0 + i * g, j = Math.round(t * 100); let v = 0, k = j; for (let q = -4; q <= 4; q++) if ((on[j + q] || 0) > v) { v = on[j + q]; k = j + q; } const e = pct(E[Math.floor(i / 8)] ?? 0), need = mean * (i % 2 ? 4.2 - 1.6 * e : 2.4 - 0.8 * e); if (v > need && !(i % 8 === 7 && e < 0.6)) { let z = 0; for (let q = 1; q < 8; q++) z += h.zc[k + q] || 0; notes.push([t, Math.round(50 + 12 * Math.log2(1 + z / 7 / 110)), g * 0.9]); } }
  const plan = [[1, '']]; for (let i = 1; i < bars; i++) { const p = i / bars, e = pct(E[i]); plan.push([i + 1, i < 5 ? '' : i < 9 ? 'b' : e < 0.25 ? 'x' : e < 0.55 ? (p < 0.3 ? 'bj' : 'bjx') : p < 0.35 ? 'bjd' : p < 0.6 ? 'bjdx' : 'bjdxJ']); }
  // one flight over a scratch in the loudest four bars of the second half, and cracks before big lifts
  let fb = Math.floor(bars * 0.6), fv = -1; for (let i = Math.floor(bars * 0.5); i < bars - 10; i++) { const v = E[i] + E[i + 1] + E[i + 2] + E[i + 3]; if (v > fv) { fv = v; fb = i; } }
  const fl = bars > 24 ? [{ a: t0 + fb * bar, b: t0 + (fb + 4) * bar, r: Array.from({ length: 16 }, (_, i) => t0 + (fb + i / 4) * bar) }] : [], cracks = []; for (let i = 12; i < bars - 3; i++) if (Math.abs(i - fb) > 6 && E[i] - E[i - 1] > 0.10 && (!cracks.length || t0 + i * bar - cracks[cracks.length - 1] > bar * 5)) cracks.push(t0 + i * bar - per / 100);
  const v = Math.max(18, Math.min(26, 12 + bpm / 11)); return { len, bpm, sec: [{ n: 'intro', t: 0, bpm, bars: 0 }, { n: 't1', t: t0, bpm, bars }, { n: 'fin', t: t0 + bars * bar, bpm, bars: 1 }], notes, drums: [], flights: fl, cracks, plan: { t1: plan }, speed: { intro: 12, t1: v, fin: 16 }, gold: [0.25, 0.5, 0.8] };
}
