'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'bug-census.html'), 'utf8');
const logic = fs.readFileSync(path.join(__dirname, 'logic.js'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');

test('offline page loads only its two classic local scripts and has no active network or storage APIs', () => {
  const scripts = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts, ['games/bug-census/logic.js', 'games/bug-census/ui.js']);
  scripts.forEach(file => assert.ok(fs.existsSync(path.join(root, file))));
  assert.equal((html.match(/<script\b/g) || []).length, 2);
  assert.match(html, /default-src 'none'; script-src 'self'/);
  assert.match(html, /connect-src 'none'; base-uri 'none'; form-action 'none'/);
  assert.doesNotMatch(html + logic + ui, /https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML|\beval\s*\(|\son\w+\s*=/i);
  assert.doesNotMatch(html, /<iframe|<form|<audio|<video/i);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'unique IDs');
  for (const match of html.matchAll(/aria-(?:labelledby|describedby)="([^"]+)"/g)) {
    match[1].split(' ').forEach(id => assert.ok(ids.includes(id), `missing label target ${id}`));
  }
});
test('semantic controls, table, graph labels, touch sizing and reduced-motion styles exist', () => {
  assert.match(html, /<html lang="en">/);
  assert.match(html, /:focus-visible/);
  assert.match(html, /min-height:48px/);
  assert.match(html, /min-width:48px/);
  assert.match(html, /prefers-reduced-motion:reduce/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /<caption>Tally chart<\/caption>/);
  assert.equal((html.match(/scope="row"/g) || []).length, 3);
  assert.equal((html.match(/scope="col"/g) || []).length, 3);
  assert.equal((html.match(/role="img"/g) || []).length, 3);
  assert.match(html, /Each filled square = 1 sighting/);
  assert.match(html, /<noscript>/);
  assert.match(html, /@media \(max-width:720px\)/);
  assert.match(html, /\.tally-five::after/);
});
test('every baseline tracked file, including catalog and narrator code, is unchanged', () => {
  const baseline = 'f14784c4a256aad303c7e0fb0d80a3de89664698';
  const names = execFileSync('git', ['ls-tree', '-r', '--name-only', baseline], { cwd: root, encoding: 'utf8' }).trim().split('\n');
  for (const name of names) {
    const original = execFileSync('git', ['show', `${baseline}:${name}`], { cwd: root, maxBuffer: 10 * 1024 * 1024 });
    assert.deepEqual(fs.readFileSync(path.join(root, name)), original, name);
  }
});

// Executes the shipped scripts. This adapter does not emulate layout, native
// keyboard activation, a screen reader, CSS painting, or CSP enforcement.
function mount() {
  const nodes = new Map();
  let focused;
  class Element {
    constructor() {
      this.children = []; this.attributes = {}; this.handlers = {}; this.dataset = {};
      this.hidden = false; this.disabled = false; this.className = ''; this._text = '';
      this.classList = { toggle: (name, enabled) => {
        const classes = new Set(this.className.split(' ').filter(Boolean));
        if (enabled) classes.add(name); else classes.delete(name);
        this.className = [...classes].join(' ');
      } };
    }
    set textContent(value) { this._text = String(value); this.children = []; }
    get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
    replaceChildren(...children) { this._text = ''; this.children = children; }
    appendChild(child) { this.children.push(child); return child; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(name, handler) { this.handlers[name] = handler; }
    focus() { focused = this; }
    click() { if (!this.disabled) this.dispatch(); }
    dispatch() { assert.equal(typeof this.handlers.click, 'function'); this.handlers.click(); }
  }
  for (const m of html.matchAll(/<[^>]*\bid="([^"]+)"[^>]*>/g)) {
    const node = new Element();
    node.hidden = /\bhidden\b/.test(m[0]); node.disabled = /\bdisabled\b/.test(m[0]);
    nodes.set(m[1], node);
  }
  const records = [...html.matchAll(/data-bug="([^"]+)"/g)].map(m => Object.assign(new Element(), { dataset: { bug: m[1] } }));
  const choices = [...html.matchAll(/data-choice="([^"]+)"/g)].map(m => Object.assign(new Element(), { dataset: { choice: m[1] } }));
  const route = html.match(/<ol class="route"[^>]*>([\s\S]*?)<\/ol>/)[1];
  const rounds = [...route.matchAll(/<li>/g)].map(() => new Element());
  const context = vm.createContext({ document: {
    getElementById(id) { assert.ok(nodes.has(id), `missing DOM id: ${id}`); return nodes.get(id); },
    createElement(tag) { assert.equal(tag, 'span'); return new Element(); },
    querySelectorAll(selector) {
      if (selector === '[data-bug]') return records;
      if (selector === '[data-choice]') return choices;
      if (selector === '.route li') return rounds;
      throw new Error(`unexpected selector ${selector}`);
    }
  } });
  vm.runInContext(logic, context);
  vm.runInContext(ui, context);
  return { nodes, records, choices, rounds, focused: () => focused, g: context.BugCensus };
}
function checkChart(n, counts, bugs) {
  bugs.forEach((bug, index) => {
    const count = counts[index];
    assert.equal(n.get(`total-${bug.id}`).textContent, String(count));
    const bar = n.get(`bar-${bug.id}`);
    assert.equal(bar.attributes['aria-label'], `${bug.name}: ${count} sightings`);
    assert.equal(bar.children.length, 10);
    assert.deepEqual(bar.children.map(c => c.className.includes('filled')), Array.from({ length: 10 }, (_, i) => i < count));
    assert.ok(bar.children.every(c => c.attributes['aria-hidden'] === 'true'));
    const tally = n.get(`tally-${bug.id}`);
    assert.equal(tally.attributes['aria-label'], `${count} tally marks`);
    if (!count) assert.equal(tally.textContent, '-');
    else {
      assert.equal(tally.children.filter(c => c.className.includes('tally-five')).length, Math.floor(count / 5));
      const represented = tally.children.reduce((sum, c) => sum + (c.className.includes('tally-five') ? 5 : c.textContent.length), 0);
      assert.equal(represented, count);
    }
  });
}
test('actual UI: wrong recording, every chart update, retries, all levels, focus, terminal guards and replay', () => {
  const { nodes: n, records, choices, rounds, focused, g } = mount();
  assert.equal(n.get('game').hidden, false);
  assert.equal(n.get('collection').hidden, false);
  assert.equal(n.get('quiz').hidden, true);
  assert.equal(n.get('finish').hidden, true);
  let score = 0;
  const answers = [['Glowbug', 'Stripebug', '2'], ['Stripebug', 'Tuftbug', '4'], ['Glowbug', 'Stripebug', '6'], ['Tuftbug', 'Glowbug', '6']];
  for (let level = 0; level < 4; level++) {
    assert.equal(n.get('level-title').textContent, g.levels[level].title);
    assert.equal(rounds[level].attributes['aria-current'], 'step');
    assert.equal(n.get('next').disabled, true);
    n.get('next').dispatch(); // Even a forced event cannot skip collection.
    choices[0].dispatch();
    const counts = [0, 0, 0];
    checkChart(n, counts, g.bugs);
    for (const [cursor, id] of g.levels[level].sightings.entries()) {
      const sighting = g.bugs.find(b => b.id === id);
      assert.equal(n.get('sighting-name').textContent, sighting.name);
      assert.equal(n.get('sighting-count').textContent, `Sighting ${cursor + 1} of ${g.levels[level].sightings.length}`);
      records.find(b => b.dataset.bug !== id).click();
      assert.match(n.get('feedback').textContent, /No tally was added/);
      checkChart(n, counts, g.bugs);
      records.find(b => b.dataset.bug === id).click();
      counts[g.bugs.findIndex(b => b.id === id)]++;
      checkChart(n, counts, g.bugs);
    }
    assert.equal(n.get('collection').hidden, true);
    assert.equal(n.get('quiz').hidden, false);
    assert.equal(focused(), n.get('question'));
    assert.ok(records.every(b => b.disabled));
    records[0].dispatch();
    checkChart(n, counts, g.bugs);
    for (let q = 0; q < 3; q++) {
      assert.match(n.get('question').textContent, [ /most/, /fewest/, /How many more/ ][q]);
      assert.equal(n.get('question-count').textContent, `Chart question ${q + 1} of 3`);
      assert.equal(n.get('next').disabled, true);
      n.get('next').dispatch();
      choices.find(b => b.textContent !== answers[level][q]).click();
      assert.match(n.get('feedback').textContent, /Try again/);
      assert.equal(n.get('progress').value, score);
      const correct = choices.find(b => b.textContent === answers[level][q]);
      assert.ok(correct);
      correct.click(); score++;
      assert.match(n.get('feedback').textContent, /That's right!/);
      assert.equal(n.get('score').textContent, `${score} / 12 chart questions solved`);
      assert.equal(n.get('progress').value, score);
      assert.ok(choices.every(b => b.disabled));
      correct.dispatch(); // A repeated event cannot award another point.
      assert.equal(n.get('progress').value, score);
      assert.equal(focused(), n.get('next'));
      assert.equal(n.get('next').textContent, q < 2 ? 'Next question' : level < 3 ? 'Next survey' : 'Finish census');
      n.get('next').click();
      assert.equal(n.get('feedback').textContent, '');
      assert.equal(focused(), n.get(q < 2 ? 'question' : level < 3 ? 'level-title' : 'finish-title'));
    }
  }
  assert.equal(n.get('exercise').hidden, true);
  assert.equal(n.get('finish').hidden, false);
  assert.match(n.get('result').textContent, /4 surveys and solved all 12/);
  assert.ok(rounds.every(r => !r.attributes['aria-current'] && r.className.includes('done')));
  n.get('next').dispatch(); records[0].dispatch(); choices[0].dispatch();
  assert.equal(n.get('progress').value, 12);
  n.get('restart').click();
  assert.equal(n.get('progress').value, 0);
  assert.equal(n.get('level-count').textContent, 'Survey 1 of 4');
  assert.equal(n.get('finish').hidden, true);
  assert.equal(n.get('exercise').hidden, false);
  assert.equal(n.get('collection').hidden, false);
  assert.equal(n.get('quiz').hidden, true);
  assert.equal(n.get('next').disabled, true);
  assert.ok(records.every(b => !b.disabled));
  assert.ok(choices.every(b => b.disabled));
  assert.ok(rounds.every(r => !r.className.includes('done')));
  assert.equal(focused(), n.get('level-title'));
  checkChart(n, [0, 0, 0], g.bugs);
});
