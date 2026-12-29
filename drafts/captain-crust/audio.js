// sound: decodes the packed clips after the first tap, plays effects, loops and crossfades the four versions of the tune
(function () {
'use strict';
const CC = window.CC;
CC.initAudio = function () {
  const P = window.PACK, L = P.loops; if (!L || !(window.AudioContext || window.webkitAudioContext)) return;
  let ctx = null, out, mus, sfx, cur = null, want = -1; const buf = {}, A = CC.audio = { muted: false };
  const get = k => buf[k] || (buf[k] = P[k] && P[k].d ? new Promise((ok, no) => { const b = CC.bytes(P[k].d).buffer; const r = ctx.decodeAudioData(b, ok, no); if (r && r.catch) r.catch(no); }).catch(() => null) : Promise.resolve(null));
  A.unlock = () => {
    if (!ctx) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { } try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } out = ctx.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; const g = A.g = ctx.createGain(); g.gain.value = A.muted ? 0 : 1; g.connect(out); out.connect(ctx.destination); mus = ctx.createGain(); mus.gain.value = .34; mus.connect(g); sfx = ctx.createGain(); sfx.gain.value = .85; sfx.connect(g); for (const k in P) if (k.startsWith('s_')) get(k); if (want >= 0) { const w = want; want = -1; A.music(w); } }
    if (ctx.state !== 'running') ctx.resume().catch(() => { });
  };
  A.play = (n, o = {}) => { if (!ctx || A.muted) return; get('s_' + n).then(b => { if (!b) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = o.r || 1; g.gain.value = o.v === undefined ? 1 : o.v; s.connect(g); g.connect(sfx); s.start(); }); };
  A.music = i => { if (i === want) return; want = i; if (!ctx) return; get('m' + i).then(b => { if (!b || want !== i) return; const t = ctx.currentTime, s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = .12; s.loopEnd = .12 + L['m' + i]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 1.2); s.connect(g); g.connect(mus); s.start(t, .12); if (cur) { cur.g.gain.cancelScheduledValues(t); cur.g.gain.setValueAtTime(cur.g.gain.value, t); cur.g.gain.linearRampToValueAtTime(0, t + 1); cur.s.stop(t + 1.1); } cur = { s, g }; }); };
  // ElevenLabs hook (see voices.js): fetches, decodes and plays one recorded customer line; a missing file is skipped
  const vbuf = {}; A.voice = url => { if (!ctx || A.muted) return; (vbuf[url] || (vbuf[url] = fetch(url).then(r => r.ok ? r.arrayBuffer() : null).then(b => b ? new Promise((ok, no) => { const r = ctx.decodeAudioData(b, ok, no); if (r && r.catch) r.catch(no); }) : null).catch(() => null))).then(b => { if (!b) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = 1.15; s.connect(g); g.connect(sfx); s.start(); }); };
  A.toggle = () => { A.muted = !A.muted; if (ctx) A.g.gain.setTargetAtTime(A.muted ? 0 : 1, ctx.currentTime, .05); return A.muted; };
  for (const n of ['touchend', 'click']) document.addEventListener(n, () => { if (ctx && ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => { }); }, true); // a call or a lock screen can stop the sound: the next touch brings it back
  A.pause = h => { if (ctx) (h ? ctx.suspend() : ctx.resume()).catch(() => { }); };
};
})();
