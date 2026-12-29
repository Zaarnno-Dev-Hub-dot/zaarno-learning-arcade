// The sample records and every change you can make to them. No drawing here, so it can be tested by itself.
const MIN = 60e3, HOUR = 60 * MIN;
export const STATES = { working: 'Working', review: 'Waiting on you', stuck: 'Stuck', paused: 'Paused', queued: 'Up next', done: 'Finished' };
export const PRIORITIES = ['High', 'Normal', 'Low'];
export const OLD_AFTER = 3 * HOUR;

const HALLS = [
  // id, name, colour, side, row, team, representative
  ['aspen', 'Aspen Hall', '#8f5bd6', -1, 0, 'Picture books', 'Juniper'],
  ['birch', 'Birch Hall', '#3f8fe0', 1, 0, 'Web shop', 'Tolliver'],
  ['cedar', 'Cedar Hall', '#e8785a', -1, 1, 'Kids’ videos', 'Marlow'],
  ['dogwood', 'Dogwood Hall', '#1f9a6b', 1, 1, 'Research desk', 'Pepper'],
  ['elm', 'Elm Hall', '#17a99a', -1, 2, 'Puzzle books', 'Clementine'],
  ['fir', 'Fir Hall', '#f08a24', 1, 2, 'House and errands', 'Bramble'],
];
const TEMPS = [
  ['nib', 'Nib', 'Line art'], ['tally', 'Tally', 'Sums and sorting'], ['echo', 'Echo', 'Transcripts'], ['sprocket', 'Sprocket', 'Small code fixes'],
  ['quill', 'Quill', 'Proofreading'], ['dabble', 'Dabble', 'Color fills'], ['ferret', 'Ferret', 'Looking things up'], ['stamp', 'Stamp', 'File names and folders'],
];
const CONDUCTORS = [['finch', 'Finch'], ['overture', 'Overture'], ['sable', 'Sable']];
// id, hall, title, driver, state, priority, steps, steps finished, minutes since update, what it waits on
const TASKS = [
  ['t1', 'aspen', 'Harbor coloring book, 24 pages', 'juniper', 'working', 'High', ['Sketch all pages', 'Ink pages 1 to 12', 'Ink pages 13 to 24', 'Check line weight', 'Make the print file'], 2, 4],
  ['t2', 'aspen', 'Cover for the lighthouse story', 'dabble', 'review', 'Normal', ['Three rough covers', 'Color the best one', 'Add the title'], 3, 11, 'Pick the blue cover or the yellow one'],
  ['t3', 'aspen', 'Alphabet animals, letters A to H', 'juniper', 'queued', 'Low', ['List the animals', 'Draw A to D', 'Draw E to H'], 0, 52],
  ['t4', 'birch', 'Fix the slow checkout page', 'sprocket', 'working', 'High', ['Find the slow part', 'Shrink the images', 'Test on a phone'], 1, 2],
  ['t5', 'birch', 'Write listings for five prints', 'tolliver', 'working', 'Normal', ['Measure the prints', 'Write five listings', 'Check the prices'], 1, 7],
  ['t6', 'cedar', 'Tortoise episode, 50 seconds', 'marlow', 'working', 'Normal', ['Script', 'Voices', 'Animation', 'Music', 'Final check'], 2, 5],
  ['t7', 'cedar', 'Captions for last week’s videos', 'echo', 'working', 'Low', ['Transcribe', 'Time the lines', 'Check spelling'], 1, 9],
  ['t8', 'cedar', 'Thumbnail for the crow episode', 'marlow', 'stuck', 'Normal', ['Choose a frame', 'Add the title'], 1, 41, 'The crow pictures are missing from the shared folder'],
  ['t9', 'dogwood', 'Compare three photo scanners', 'ferret', 'working', 'Normal', ['Collect the specs', 'Read the reviews', 'Write one page'], 1, 6],
  ['t10', 'dogwood', 'List of craft fairs this spring', 'pepper', 'review', 'Normal', ['Search by town', 'Check the dates', 'Sort by cost'], 3, 18, 'Two fairs fall on the same day, so choose one'],
  ['t11', 'dogwood', 'Which printer paper is thickest?', 'pepper', 'working', 'Low', ['Check the makers’ pages', 'Make a short table'], 0, 312],
  ['t12', 'elm', 'Mazes for the spring puzzle book', 'clementine', 'working', 'Normal', ['Plan 30 mazes', 'Draw mazes 1 to 15', 'Draw mazes 16 to 30', 'Test every maze', 'Lay out the book'], 1, 3],
  ['t13', 'elm', 'Answer key for word searches', 'tally', 'working', 'Normal', ['Solve all 40', 'Mark the answers', 'Second check'], 1, 8],
  ['t14', 'fir', 'Plan the garage clear-out', 'bramble', 'working', 'Normal', ['List what is in there', 'Sort keep and give away', 'Pick a weekend'], 1, 12],
  ['t15', 'fir', 'Quotes for the back fence', 'bramble', 'paused', 'Low', ['Measure the fence', 'Ask three builders', 'Compare the quotes'], 1, 95],
  ['t16', 'elm', 'Dot-to-dot whales', 'clementine', 'done', 'Normal', ['Draw', 'Number the dots', 'Test'], 3, 140],
  ['t17', 'birch', 'New photo for the shop’s front page', 'tolliver', 'done', 'Normal', ['Choose', 'Crop', 'Upload'], 3, 180],
];

export function fresh(now = Date.now()) {
  return {
    v: 3, conductor: 'finch', conductorSince: now - 96 * MIN,
    halls: HALLS.map(([id, name, color, side, row, team, rep]) => ({ id, name, color, side, row, team, rep: rep.toLowerCase() })),
    agents: [...HALLS.map(h => ({ id: h[6].toLowerCase(), name: h[6], kind: 'rep', hall: h[0] })), ...TEMPS.map(([id, name, skill]) => ({ id, name, kind: 'temp', skill })), ...CONDUCTORS.map(([id, name]) => ({ id, name, kind: 'conductor' }))],
    tasks: TASKS.map(([id, hall, title, driver, state, priority, steps, done, ago, wait]) => ({ id, hall, title, driver, state, priority, steps, done, updated: now - ago * MIN, wait: wait || '' })),
    changes: [], n: 0, asked: {},
  };
}

export class Records {
  constructor(state) { this.s = state || fresh(); this.on = new Set(); this.undoStack = []; }
  emit(e) { for (const f of this.on) f(e); }
  task(id) { return this.s.tasks.find(t => t.id === id); }
  hall(id) { return this.s.halls.find(h => h.id === id); }
  agent(id) { return this.s.agents.find(a => a.id === id); }
  name(id) { return this.agent(id)?.name ?? '?'; }
  repOf(t) { return this.agent(this.hall(t.hall).rep); }
  tasksIn(hall) { const r = t => PRIORITIES.indexOf(t.priority) + ({ review: -.5, done: 9, paused: 3, queued: 2.5 }[t.state] || 0); return this.s.tasks.filter(t => t.hall === hall && t.state !== 'done').sort((a, b) => r(a) - r(b)); }
  waiting() { return this.s.tasks.filter(t => t.state === 'review'); }
  finished() { return this.s.tasks.filter(t => t.state === 'done').sort((a, b) => b.updated - a.updated); }
  isOld(t, now = Date.now()) { return t.state !== 'done' && t.state !== 'paused' && t.state !== 'queued' && now - t.updated > OLD_AFTER; }
  /** a temp belongs to the hall whose task it holds */
  hallOfAgent(id) { const a = this.agent(id); if (a.kind === 'rep') return a.hall; const t = this.s.tasks.find(t => t.driver === id && t.state !== 'done'); return t ? t.hall : null; }
  freeTemps() { return this.s.agents.filter(a => a.kind === 'temp' && !this.hallOfAgent(a.id)); }
  tempsIn(hall) { return this.s.agents.filter(a => a.kind === 'temp' && this.hallOfAgent(a.id) === hall); }

  // ---- changes a person makes. Each one is written down the way it would be sent to the board.
  change(kind, text, task, field, from, to, apply, event = {}) {
    const before = JSON.stringify({ tasks: this.s.tasks, conductor: this.s.conductor, conductorSince: this.s.conductorSince });
    apply(); const c = { id: ++this.s.n, kind, text, task: task?.id || null, field, from, to, at: Date.now() };
    this.s.changes.unshift(c); this.undoStack.push({ id: c.id, before }); this.emit({ type: 'change', change: c, task: task?.id, ...event }); return c;
  }
  setPriority(id, p) { const t = this.task(id); if (t.priority === p || !PRIORITIES.includes(p)) return null; return this.change('Priority', `“${t.title}” goes from ${t.priority} to ${p}`, t, 'priority', t.priority, p, () => { t.priority = p; t.updated = Date.now(); }, { what: 'priority' }); }
  setDriver(id, who) {
    const t = this.task(id), a = this.agent(who); if (!a || t.driver === who || a.kind === 'conductor') return null; const from = t.driver;
    if (a.kind === 'temp' && this.hallOfAgent(who)) return null; // a temp holds one task at a time
    if (a.kind === 'rep' && a.hall !== t.hall) return null; // another hall's rep takes a task by moving it to that hall
    return this.change('Who has it', `“${t.title}” moves from ${this.name(from)} to ${a.name}. ${this.repOf(t).name} still answers for it`, t, 'driver', from, who, () => { t.driver = who; t.updated = Date.now(); if (t.state === 'queued') t.state = 'working'; }, { what: 'driver', from, to: who });
  }
  setHall(id, hall) {
    const t = this.task(id), h = this.hall(hall); if (!h || t.hall === hall) return null; const from = t.hall, wasRep = this.agent(t.driver).kind === 'rep', old = t.driver;
    return this.change('Team', `“${t.title}” moves from ${this.hall(from).name} to ${h.name}. ${this.name(h.rep)} answers for it now`, t, 'team', from, hall, () => { t.hall = hall; if (wasRep) t.driver = h.rep; t.updated = Date.now(); }, { what: 'hall', from: old, fromHall: from, to: t.driver });
  }
  setPaused(id, yes) { const t = this.task(id); if (yes ? t.state !== 'working' : t.state !== 'paused') return null; return this.change(yes ? 'Pause' : 'Resume', `“${t.title}” is ${yes ? 'paused' : 'moving again'}`, t, 'state', t.state, yes ? 'paused' : 'working', () => { t.state = yes ? 'paused' : 'working'; t.updated = Date.now(); }, { what: 'state' }); }
  approve(id) { const t = this.task(id); if (t.state !== 'review') return null; return this.change('Approve', `“${t.title}” is approved`, t, 'state', 'review', 'done', () => { t.state = 'done'; t.done = t.steps.length; t.wait = ''; t.updated = Date.now(); }, { what: 'approve' }); }
  sendBack(id, note) { const t = this.task(id); if (t.state !== 'review' || !note.trim()) return null; return this.change('Send back', `“${t.title}” goes back with your note: ${note.trim()}`, t, 'state', 'review', 'working', () => { t.state = 'working'; t.steps = [...t.steps.slice(0, t.done), `Your note: ${note.trim()}`]; t.wait = ''; t.updated = Date.now(); }, { what: 'back' }); }
  answerStuck(id, note) { const t = this.task(id); if (t.state !== 'stuck' || !note.trim()) return null; return this.change('Answer', `“${t.title}” gets your answer: ${note.trim()}`, t, 'state', 'stuck', 'working', () => { t.state = 'working'; t.wait = ''; t.updated = Date.now(); }, { what: 'state' }); }
  addTask(hall, title, priority = 'Normal') {
    title = title.trim().slice(0, 80); if (!title) return null; const h = this.hall(hall), t = { id: 'n' + (this.s.n + 1), hall, title, driver: h.rep, state: 'queued', priority, steps: ['Plan it', 'Do it', 'Show you'], done: 0, updated: Date.now(), wait: '' };
    return this.change('New task', `“${title}” goes to ${h.name}`, t, 'task', null, title, () => { this.s.tasks.push(t); }, { what: 'new' });
  }
  setConductor(id) { const a = this.agent(id); if (!a || a.kind !== 'conductor' || id === this.s.conductor) return null; const from = this.s.conductor; return this.change('Conductor', `${a.name} takes over from ${this.name(from)}`, null, 'conductor', from, id, () => { this.s.conductor = id; this.s.conductorSince = Date.now(); }, { what: 'conductor', from, to: id }); }
  undo() { const u = this.undoStack.pop(); if (!u) return null; const b = JSON.parse(u.before); Object.assign(this.s, b); const c = this.s.changes.find(c => c.id === u.id); this.s.changes = this.s.changes.filter(c => c.id !== u.id); this.emit({ type: 'undo', change: c }); return c; }
  reset() { this.s = fresh(); this.undoStack = []; this.emit({ type: 'reset' }); }

  /** who could take this task now */
  takers(id) { const t = this.task(id), rep = this.repOf(t); return [rep, ...this.freeTemps(), ...(t.driver !== rep.id ? [this.agent(t.driver)] : [])]; }
  // ---- questions. Answers come only from the record on screen; anything else is left open on purpose.
  ask(id, q) {
    const t = this.task(id), k = q.toLowerCase(), who = this.name(t.driver), rep = this.repOf(t).name; let a = null; const step = t.steps[Math.min(t.done, t.steps.length - 1)], left = t.steps.slice(t.done);
    if (/who|answers? for|in charge|respons/.test(k)) a = `${who} has it. ${rep} answers for it.`;
    else if (/stuck|block|wait|need|why|hold|in the way|missing/.test(k)) a = t.wait ? `${t.wait}.` : t.state === 'paused' ? 'It is paused.' : 'Nothing is listed as in the way.';
    else if (/next|after|left|remain/.test(k)) a = left.length > 1 ? `After “${step}” comes “${left[1]}”.` : left.length ? `“${step}” is the last step.` : 'All the steps are finished.';
    else if (/last|update|old|recent/.test(k)) a = `The last update came ${ago(t.updated)}.`;
    else if (/doing|status|now|where|progress|far/.test(k)) a = t.state === 'review' ? `All ${t.steps.length} steps are finished, and it is waiting on you.` : t.state === 'done' ? 'It is finished.' : `Step ${t.done + 1} of ${t.steps.length}: “${step}”. ${STATES[t.state]}.`;
    const r = { q, a: a || `The sample record doesn’t say. In the live game this would go to ${who}, and the reply would show here.`, known: !!a, at: Date.now() }; (this.s.asked[id] ||= []).push(r); this.emit({ type: 'ask', task: id }); return r;
  }
  // ---- the sample moves by itself, one small step at a time
  tick(pick = Math.random()) {
    const L = this.s.tasks.filter(t => t.state === 'working' && !this.isOld(t)); if (!L.length) { const q = this.s.tasks.find(t => t.state === 'queued'); if (!q) return null; q.state = 'working'; q.updated = Date.now(); this.emit({ type: 'tick', task: q.id, what: 'start' }); return q; }
    const t = L[Math.floor(pick * L.length) % L.length]; t.done++; t.updated = Date.now(); let what = 'step';
    if (t.done >= t.steps.length) { t.done = t.steps.length; if (this.waiting().length < 4) { t.state = 'review'; t.wait = 'Look it over'; what = 'review'; } else { t.state = 'done'; what = 'done'; } }
    this.emit({ type: 'tick', task: t.id, what }); return t;
  }
}
export function ago(ms, now = Date.now()) { const m = Math.max(0, Math.round((now - ms) / MIN)); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; }
