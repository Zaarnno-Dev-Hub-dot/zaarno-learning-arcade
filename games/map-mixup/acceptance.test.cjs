'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'map-mixup.html'), 'utf8');
const logic = fs.readFileSync(path.join(__dirname, 'logic.js'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');

test('offline page loads the tested classic scripts in order without network or storage APIs', () => {
  const scripts = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts, ['games/map-mixup/logic.js', 'games/map-mixup/ui.js']);
  scripts.forEach(file => assert.ok(fs.existsSync(path.join(root, file))));
  assert.equal((html.match(/<script\b/g) || []).length, 2);
  assert.match(html, /default-src 'none'; script-src 'self'/);
  assert.match(html, /connect-src 'none'; base-uri 'none'; form-action 'none'/);
  // The SVG namespace is an identifier, not a request URL.
  const shipped = (html + logic + ui).replaceAll('http://www.w3.org/2000/svg', 'SVG_NAMESPACE');
  assert.doesNotMatch(shipped, /https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML|\beval\s*\(|\son\w+\s*=/i);
});

test('semantic map and keyboard, touch, feedback, responsive and reduced-motion hooks exist', () => {
  for (const hook of [/:focus-visible/, /min-height:48px/, /min-width:44px/, /prefers-reduced-motion:reduce/,
    /aria-live="polite"/, /aria-atomic="true"/, /<fieldset/, /<legend/, /<noscript>/,
    /<table aria-describedby="map-help">/, /<caption>/, /scope="col"/,
    /@media \(max-width:800px\)/, /@media \(max-width:420px\)/, /tabindex="-1"/]) assert.match(html, hook);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'no duplicate IDs');
  for (const m of html.matchAll(/aria-(?:labelledby|describedby)="([^"]+)"/g)) {
    m[1].split(' ').forEach(id => assert.ok(ids.includes(id), `missing accessible reference ${id}`));
  }
});

test('every baseline tracked file including catalog and narrators remains byte-for-byte unchanged', () => {
  const baseline = 'f14784c4a256aad303c7e0fb0d80a3de89664698';
  const names = execFileSync('git', ['ls-tree', '-r', '--name-only', baseline], { cwd:root, encoding:'utf8' }).trim().split('\n');
  for (const name of names) {
    const original = execFileSync('git', ['show', `${baseline}:${name}`], { cwd:root, maxBuffer:10*1024*1024 });
    assert.deepEqual(fs.readFileSync(path.join(root, name)), original, name);
  }
});

// Runs the shipped scripts. This adapter verifies DOM state/event wiring only;
// it does not emulate browser layout, keyboard defaults, CSP or assistive technology.
function mount() {
  const nodes = new Map();
  let focused;
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag.toUpperCase(); this.textContent = ''; this.hidden = false;
      this.disabled = false; this.attributes = {}; this.handlers = {}; this.dataset = {};
      this.children = []; this.parent = null;
      const classes = new Set();
      this.classList = { toggle(name, on) { if (on) classes.add(name); else classes.delete(name); }, contains:name => classes.has(name) };
    }
    setAttribute(key, value) { this.attributes[key] = String(value); }
    removeAttribute(key) { delete this.attributes[key]; }
    append(...children) { children.forEach(child => { child.parent = this; this.children.push(child); }); }
    replaceChildren(...children) { this.children.forEach(c => { c.parent = null; }); this.children = []; this.append(...children); }
    addEventListener(event, fn) { this.handlers[event] = fn; }
    focus() { assert.ok(!this.disabled); focused = this; }
    click() {
      for (let node = this; node; node = node.parent) if (node.hidden) return;
      if (!this.disabled) this.handlers.click?.();
    }
  }
  for (const m of html.matchAll(/<([a-z][\w-]*)\b([^>]*\bid="([^"]+)"[^>]*)>/g)) {
    const node = new Element(m[1]); node.hidden = /\bhidden\b/.test(m[2]); node.disabled = /\bdisabled\b/.test(m[2]);
    nodes.set(m[3], node);
  }
  const rounds = Array.from({ length:4 }, () => new Element('li'));
  const context = vm.createContext({ document:{
    getElementById(id) { assert.ok(nodes.has(id), `missing DOM id ${id}`); return nodes.get(id); },
    querySelectorAll(selector) { assert.equal(selector, '.route li'); return rounds; },
    createElement:tag => new Element(tag),
    createElementNS(ns, tag) { assert.equal(ns, 'http://www.w3.org/2000/svg'); return new Element(tag); }
  } });
  vm.runInContext(logic, context); vm.runInContext(ui, context);
  const map = nodes.get('map-body').children.flatMap(row => row.children.slice(1).map(td => td.children[0]));
  return { n:id => nodes.get(id), map, rounds, focused:() => focused, g:context.MapMixup };
}

test('map builds 25 labelled squares, row headings and a matching five-symbol key', () => {
  const { n, map, g } = mount();
  assert.equal(n('game').hidden, false); assert.equal(map.length, 25);
  assert.deepEqual(map.map(b => b.dataset.coordinate), Array.from(g.cells, c => c.coordinate));
  assert.ok(map.every(b => b.tagName === 'BUTTON' && b.type === 'button' && b.disabled));
  n('map-body').children.forEach((row, i) => {
    assert.equal(row.children[0].attributes.scope, 'row'); assert.equal(row.children[0].textContent, String(i + 1));
  });
  assert.equal(n('map-key').children.length, 5);
  for (const landmark of g.landmarks) {
    const button = map.find(b => b.dataset.coordinate === landmark.cell);
    assert.equal(button.attributes['aria-label'], `${landmark.cell}: ${landmark.name}, ${landmark.symbol}`);
    assert.equal(button.children[1].children[0].attributes.d, landmark.path);
    assert.ok(n('map-key').children.some(li => li.children[1].textContent === `${landmark.symbol}: ${landmark.name}`));
  }
});

test('actual UI supports hints, retries, single awards, four levels, finish and a fresh replay', () => {
  const { n, map, rounds, focused, g } = mount();
  n('next').click(); assert.equal(n('count').textContent, 'Challenge 1 of 16');
  for (const q of g.questions) {
    assert.equal(n('prompt').textContent, q.prompt);
    assert.equal(n('level').textContent, `Level ${q.level + 1}: ${g.levels[q.level].title}`);
    assert.equal(rounds[q.level].attributes['aria-current'], 'step');
    assert.equal(rounds.filter(r => r.attributes['aria-current']).length, 1);
    assert.equal(n('answer-area').hidden, q.mode === 'grid');
    assert.equal(n('map-instruction').hidden, q.mode !== 'grid');
    assert.equal(n('question-symbol').hidden, !q.symbol);
    if (q.symbol) assert.equal(n('question-symbol').children[0].children[0].attributes.d, g.landmarks.find(l => l.id === q.symbol).path);
    assert.equal(n('next').disabled, true);
    n('hint').click(); assert.equal(n('feedback').textContent, `Hint: ${q.hint}`);
    assert.equal(n('score').textContent, `${q.id} / 16 discoveries`);
    const buttons = q.mode === 'grid' ? map : n('choices').children;
    const value = b => q.mode === 'grid' ? b.dataset.coordinate : b.textContent;
    buttons.find(b => value(b) !== q.answer).click();
    assert.match(n('feedback').textContent, /Not quite yet.*Try another answer/);
    assert.equal(n('score').textContent, `${q.id} / 16 discoveries`);
    assert.equal(n('next').disabled, true);
    buttons.find(b => value(b) === q.answer).click();
    assert.equal(n('score').textContent, `${q.id + 1} / 16 discoveries`);
    assert.equal(n('progress').value, q.id + 1);
    assert.match(n('feedback').textContent, /One discovery earned/);
    assert.ok(buttons.every(b => b.disabled)); assert.equal(n('hint').disabled, true);
    assert.equal(focused(), n('next'));
    const feedback = n('feedback').textContent;
    buttons.find(b => value(b) === q.answer).click(); n('hint').click();
    assert.equal(n('feedback').textContent, feedback);
    assert.equal(n('score').textContent, `${q.id + 1} / 16 discoveries`);
    assert.equal(map.filter(b => b.classList.contains('chosen')).length, q.mode === 'grid' ? 1 : 0);
    n('next').click(); assert.equal(n('feedback').textContent, '');
    assert.equal(focused(), n(q.id === 15 ? 'finish-title' : 'prompt'));
  }
  assert.equal(n('exercise').hidden, true); assert.equal(n('finish').hidden, false);
  assert.equal(n('count').textContent, 'All 16 challenges complete');
  assert.match(n('result').textContent, /16 of 16 discoveries/);
  assert.ok(rounds.every(r => r.classList.contains('done') && !r.attributes['aria-current']));
  assert.ok(map.every(b => b.disabled));
  n('next').click(); assert.equal(n('score').textContent, '16 / 16 discoveries');
  n('restart').click();
  assert.equal(n('count').textContent, 'Challenge 1 of 16'); assert.equal(n('score').textContent, '0 / 16 discoveries');
  assert.equal(n('progress').value, 0); assert.equal(n('finish').hidden, true); assert.equal(n('exercise').hidden, false);
  assert.equal(n('next').disabled, true); assert.equal(n('hint').disabled, false);
  assert.equal(n('feedback').textContent, ''); assert.equal(focused(), n('prompt'));
  assert.ok(rounds.every(r => !r.classList.contains('done')));
  assert.ok(map.every(b => !b.classList.contains('chosen')));
  n('choices').children.find(b => b.textContent === 'North').click();
  assert.equal(n('score').textContent, '1 / 16 discoveries');
});

test('every grid question has a forward keyboard path from the prompt to the map', () => {
  const { n, map, g, focused } = mount();
  assert.ok(n('choose-map'), 'missing Choose on map button after prompt');
  assert.ok(html.indexOf('id="choose-map"') > html.indexOf('id="prompt"'));
  for (const q of g.questions) {
    assert.equal(n('choose-map').hidden, q.mode !== 'grid');
    if (q.mode === 'grid') {
      n('choose-map').click();
      assert.equal(focused(), map[0]);
      assert.ok(map.every(b => b.attributes['aria-describedby'] === 'prompt'));
    }
    const button = q.mode === 'grid' ? map.find(b => b.dataset.coordinate === q.answer)
      : n('choices').children.find(b => b.textContent === q.answer);
    button.click(); assert.equal(n('choose-map').disabled, true);
    n('next').click();
  }
});
