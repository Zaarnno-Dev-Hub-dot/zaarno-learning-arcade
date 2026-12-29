// Starts everything, listens to fingers and keys, and runs the clock.
import { THREE, World, load, HALL_AT } from './world.js';
import { Records } from './data.js';
import { Life } from './life.js';
import { View } from './view.js';
import { UI, $ } from './ui.js';
const KEY = 'sunken-garden-sample-3', store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: play on without saving */ } } };
const wait = s => new Promise(r => setTimeout(r, s * 1000));
export async function start(canvas) {
  const fonts = document.fonts ? Promise.race([Promise.all(['700 48px "Libre Caslon Text"', '600 32px Figtree', '700 36px Figtree'].map(f => document.fonts.load(f).catch(() => 0))), wait(3)]) : 0;
  await Promise.all([load('./a/', k => { const p = Math.round(k * 100); $('bar').style.width = p + '%'; $('pct').textContent = p + '%'; }), fonts]);
  const saved = store.get(KEY); if (saved?.savedAt && Array.isArray(saved.tasks)) { const away = Date.now() - saved.savedAt; for (const t of saved.tasks) t.updated += away; saved.conductorSince += away; } // the sample’s clock stands still while the page is closed
  const R = new Records(saved && saved.v === 3 && Array.isArray(saved.tasks) ? saved : null);
  const opt = { moves: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, sound: false, ...(store.get(KEY + '-opt') || {}) };
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.toneMapping = THREE.NoToneMapping; const W = new World(R), L = new Life(W, R), V = new View(W, L, R, canvas); W.calm = opt.calm; let ui, sel = null, demo = null, tickAt = 7, last = 0, ratio = Math.min(2, devicePixelRatio || 1), slow = 0;
  const wide = () => innerWidth >= 860;
  // ---- sound, only after it is switched on
  let ac = null; const ding = () => { if (!opt.sound) return; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const t = ac.currentTime; for (const [f, g, d] of [[523, .22, 2.4], [1046, .1, 1.6], [1568, .06, 1.1], [2637, .03, .6]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = f; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .006); a.gain.exponentialRampToValueAtTime(.0005, t + d); o.connect(a).connect(ac.destination); o.start(t); o.stop(t + d); } } catch { /* no sound here */ } }; L.onBell = ding;
  const windows = () => { for (const h of R.s.halls) { const T = R.tasksIn(h.id), who = new Set(T.filter(t => t.state === 'working' && !R.isOld(t)).map(t => t.driver)); W.light(W.halls[h.id].win, Math.min(13, who.size * 4 + (who.size ? 1 : 0)), h.color); const g = W.halls[h.id]; g.starOn = T.some(t => t.priority === 'High'); if (W.lift.id !== h.id) g.star.visible = g.starOn; } W.light(W.shed.win, Math.min(2, R.freeTemps().length), '#ffd890'); };
  const enter = id => { if (W.lift.id !== id) { W.open(id); L.youIn(id); } V.board(id); }, say = t => { $('live').textContent = t; };
  const act = {
    opt, layout() { const s = $('sheet'), open = !s.hidden; if (!open) V.setPad({ l: 0, r: 0, t: 64, b: innerWidth < 561 ? 112 : 84 }); else if (wide()) V.setPad({ l: 0, r: 420, t: 64, b: 0 }); else { const H = innerHeight * (s.classList.contains('tall') ? .86 : innerHeight <= 480 ? .62 : .5); V.setPad({ l: 0, r: 0, t: 56, b: Math.min(H, innerHeight * .62) }); } if (V.mode.k === 'campus' && V.goal) V.home(); },
    open(kind, id) { if (demo) act.endDemo(); sel = kind === 'task' ? id : null; if (kind === 'task') { const t = R.task(id); if (!t) return; ui.show(kind, id); if (t.state === 'review') { enter(null); V.spot('bell'); } else if (t.state === 'done') { enter(null); V.spot('swem'); } else { enter(t.hall); V.desk(t.hall, t.driver); } } else if (kind === 'hall') { ui.show(kind, id); enter(id); V.hall(id); } else { ui.show(kind, id); if (['bell', 'wren', 'shed', 'swem'].includes(kind)) { enter(null); V.spot(kind); } } },
    home() { if (demo) act.endDemo(); sel = null; ui.hide(); enter(null); V.home(); },
    do(f) { const r = f(); if (!r) { ui.draw(true); say('That could not be changed.'); return null; } say(r.text + '. Sample only, nothing was sent.'); act.toast(r.text); return r; },
    toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(act.tt); act.tt = setTimeout(() => e.classList.remove('on'), 3600); },
    undo() { const c = R.undo(); if (c) act.toast('Undone: ' + c.kind.toLowerCase()); },
    reset() { R.reset(); act.home(); act.toast('The sample is back to the start'); },
    set(k, v) { opt[k] = v; store.set(KEY + '-opt', opt); W.calm = opt.calm; if (k === 'sound' && v) ding(); },
    ask(id, q) { const t = R.task(id), r = R.ask(id, q), b = L.by[t.driver]; if (b && !b.busy && !b.q.length) b.q.push({ wait: 1.6, mode: 'wave', face: 'talk' }); say(r.a); },
    demo: () => runDemo(), endDemo() { if (demo) demo.stop = true; demo = null; $('cap').hidden = true; for (const b of L.b) b.tired = false; act.layout(); },
  };
  ui = new UI(R, act);
  const save = () => store.set(KEY, { ...R.s, asked: {}, savedAt: Date.now() }); addEventListener('pagehide', save);
  R.on.add(e => { if (e.type !== 'ask') { L.onEvent(e); windows(); save(); if (W.lift.id) V.board(W.lift.id); if (e.what === 'conductor') L.by[e.from].tired = !!demo; } ui.refresh(); if (sel && (e.what === 'approve' || e.what === 'back') && ui.at?.kind === 'task') { const t = R.task(sel); if (t.state === 'done') V.spot('swem'); } });
  // ---- a guided hand-off: one card, one accountable agent, a new holder and a new conductor
  async function runDemo() {
    act.home(); const me = demo = { stop: false }, cap = async (n, text, s) => { if (me.stop) return; $('cap').hidden = false; $('capN').textContent = `${n} of 3`; $('capT').textContent = text; $('capX').textContent = 'Skip'; say(text); act.layout(); V.setPad({ l: 0, r: 0, t: 64, b: ($('cap').offsetHeight || 130) + 24 }); await wait(s); }; $('strip').hidden = true;
    let t = R.s.tasks.find(t => t.id === 't12' && t.state === 'working' && R.agent(t.driver).kind === 'rep') || R.s.tasks.find(t => t.state === 'working' && R.agent(t.driver).kind === 'rep' && !L.by[t.driver].busy), temp = R.freeTemps().find(a => a.id === 'nib') || R.freeTemps()[0]; if (!t || !temp) { act.endDemo(); $('strip').hidden = false; act.toast('Every temp worker is busy. Start the sample over from the menu to watch this.'); return; }
    const rep = R.repOf(t), c0 = R.s.conductor, C = R.s.agents.filter(a => a.kind === 'conductor'), c1 = C[(C.findIndex(a => a.id === c0) + 1) % C.length].id, h = R.hall(t.hall), p = HALL_AT(h); me.hold = t.id;
    V.goto(p.x, 4.2, p.z + 4, 22, 15, .4); await cap(1, `${rep.name} in ${h.name} has “${t.title}”, and answers for it.`, 4.2); if (me.stop) return;
    V.spot('wren'); await cap(2, `${R.name(c0)}, the conductor, hits a usage limit. ${R.name(c1)} takes the podium, and every task stays where it is.`, 1.6); if (me.stop) return; R.setConductor(c1); L.by[c0].tired = true; await wait(5.4); if (me.stop) return;
    V.goto(p.x, 2.4, p.z + 11, 13, 9, .34); await cap(3, `Now ${rep.name} hits a limit too. The task goes to ${temp.name}, a temp worker, on the same card.`, 1.4); if (me.stop) return; R.setDriver(t.id, temp.id); const T = L.by[temp.id]; for (let i = 0; i < 60 && !me.stop; i++) { await wait(.25); if (T.carry === 'parcel') break; } await wait(2.2); if (me.stop) return;
    ui.show('task', t.id); enter(t.hall); V.hall(t.hall); sel = t.id; $('cap').hidden = true; act.layout(); demo = null; for (const b of L.b) b.tired = false; act.toast(`${temp.name} has it now. ${rep.name} still answers for it.`);
  }
  $('capX').onclick = () => { act.endDemo(); act.home(); };
  // ---- fingers, mouse and keys
  const P = new Map(); let moved = 0, two = null, btn = 0; canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture?.(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) { moved = 0; btn = e.button; } else { moved = 99; two = null; } });
  canvas.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; if (P.size === 1) { moved += Math.abs(dx) + Math.abs(dy); p[0] = e.clientX; p[1] = e.clientY; if (moved > 8 && !demo) { if (btn === 2 || e.shiftKey) { V.turn(-dx * .005); V.tilt(dy * .004); } else V.pan(dx, dy); } return; } p[0] = e.clientX; p[1] = e.clientY; const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = Math.atan2(b[1] - a[1], b[0] - a[0]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2; if (two && !demo) { V.zoom(two[0] / Math.max(20, d)); const q = r - two[1]; if (Math.abs(q) < .5) V.turn(q); V.pan(cx - two[2], cy - two[3]); } two = [d, r, cx, cy]; });
  const up = e => { const had = P.delete(e.pointerId); two = null; if (!had || P.size || moved > 8 || e.type === 'pointercancel' || demo) return; tap(e.clientX, e.clientY); }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (!demo) V.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0022)); }, { passive: false });
  function tap(x, y) { const k = V.pick(x, y); if (!k) return; if (k.k === 'agent') { const a = R.agent(k.id); if (a.kind === 'conductor') return act.open('wren'); const T = R.s.tasks.filter(t => t.driver === a.id && t.state !== 'done'), t = T.find(t => t.state === 'working' || t.state === 'stuck') || T[0]; return t ? act.open('task', t.id) : act.open(a.kind === 'rep' ? 'hall' : 'shed', a.hall); } if (k.k === 'task') return act.open('task', k.id); if (k.k === 'room') { if (ui.at?.kind === 'task') act.open('hall', W.lift.id); return; } if (k.k === 'outside') return act.home(); if (k.k === 'ground') { if (ui.at && !wide()) return act.home(); L.walkTo(k.x, k.z); return; } act.open(k.k, k.id); }
  const keys = new Set(), typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || ''); addEventListener('keydown', e => { if (e.key === 'Escape' && (ui.at || demo)) { act.endDemo(); act.home(); return; } if (typing() || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) { if (document.activeElement && document.activeElement !== document.body && document.activeElement !== canvas) return; keys.add(k); e.preventDefault(); } if (k === '+' || k === '=') V.zoom(.85); if (k === '-') V.zoom(1.18); }); addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
  const stick = () => { const x = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0), z = (keys.has('arrowdown') || keys.has('s') ? 1 : 0) - (keys.has('arrowup') || keys.has('w') ? 1 : 0); L.you.stick = x || z ? [x, z] : null; if (L.you.stick && !L.you.inside && !ui.at) { const y = L.you; V.goal = { x: y.x, y: 1.5, z: y.z, w: 46, h: 30, pit: .62, yaw: 0, quick: .8 }; } };
  function size() { const w = innerWidth, H = innerHeight; gl.setPixelRatio(ratio); gl.setSize(w, H, false); V.size(w, H, ratio); act.layout(); if (V.mode.k === 'campus') V.home(); }
  addEventListener('resize', size); size();
  function tick(dt) {
    stick(); if (opt.moves && !demo) { tickAt -= dt; if (tickAt <= 0) { tickAt = 9; if (!typing()) R.tick(); } } L.update(dt, W.lift.id); W.update(dt); V.update(dt, opt.calm); W.clear(V.cam.position, V.t); W.scene.fog.near = Math.max(110, V.d * 1.3); W.scene.fog.far = W.scene.fog.near + 260; V.cardsStep(dt, opt.calm, sel); ui.placeTags(V, V.mode.k === 'campus' && !W.lift.id && !demo); gl.render(W.scene, V.cam);
  }
  function loop(ms) { const dt = Math.min(.05, (ms - last) / 1000 || .016); if (last && ms - last > 34 && ms - last < 400) slow++; else slow = Math.max(0, slow - .5); if (slow > 50 && ratio > 1) { ratio = Math.max(1, ratio - .35); slow = 0; size(); } last = ms; tick(dt); requestAnimationFrame(loop); }
  windows(); W.open(null); setInterval(() => { if (!typing()) ui.refresh(); }, 30000); $('load').hidden = true; document.body.classList.add('ready'); requestAnimationFrame(loop); return { R, W, L, V, ui, act, tick, tap, size, gl };
}
