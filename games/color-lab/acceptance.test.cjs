'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'color-lab.html'), 'utf8');
const logic = fs.readFileSync(path.join(__dirname, 'logic.js'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');

test('offline page loads the shipped classic scripts in order with no external resources', () => {
  const scripts = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts, ['games/color-lab/logic.js', 'games/color-lab/ui.js']);
  scripts.forEach(file => assert.ok(fs.existsSync(path.join(root, file))));
  assert.equal((html.match(/<script\b/g) || []).length, 2);
  assert.match(html, /default-src 'none'; script-src 'self'/);
  assert.match(html, /connect-src 'none'; base-uri 'none'; form-action 'none'/);
  assert.doesNotMatch(html + logic + ui, /https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML|\beval\s*\(|\son\w+\s*=/i);
  for (const [, resource] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (!resource.startsWith('data:')) assert.ok(fs.existsSync(path.join(root, resource)), resource);
  }
});

test('native controls, named colors, feedback, motion and small-screen hooks exist', () => {
  for (const color of ['red', 'yellow', 'blue', 'white', 'black']) assert.ok(html.includes(`aria-label="Add ${color} paint"`));
  for (const pattern of [/:focus-visible/, /min-height:48px/, /min-width:48px/, /prefers-reduced-motion:reduce/, /aria-live="polite"/, /aria-atomic="true"/, /<fieldset/, /<legend/, /<noscript>/, /@media \(max-width:520px\)/, /not a real-paint recipe/]) assert.match(html, pattern);
  const controls = [...html.matchAll(/<button\b[^>]*>/g)];
  assert.equal(controls.length, 9);
  controls.forEach(([tag]) => assert.match(tag, /type="button"/));
});

test('every baseline file, including the catalog, remains byte-identical', () => {
  const baseline = 'f14784c4a256aad303c7e0fb0d80a3de89664698';
  const names = execFileSync('git', ['ls-tree', '-r', '--name-only', baseline], { cwd:root, encoding:'utf8' }).trim().split('\n');
  for (const name of names) {
    const original = execFileSync('git', ['show', `${baseline}:${name}`], { cwd:root, maxBuffer:10*1024*1024 });
    assert.deepEqual(fs.readFileSync(path.join(root, name)), original, name);
  }
});

// Executes the real scripts against elements derived from the real HTML.
// This is not a browser: layout, native keyboard behavior, CSP and assistive
// technology must be checked separately if browser review is performed.
function mount() {
  const nodes = new Map();
  let focused;
  class Element {
    constructor(tag) {
      this.textContent = ''; this.hidden = /\shidden(?:\s|>)/.test(tag);
      this.disabled = /\sdisabled(?:\s|>)/.test(tag);
      this.style = {}; this.handlers = {}; this.dataset = {};
    }
    addEventListener(name, handler) { this.handlers[name] = handler; }
    focus() { focused = this; }
    click() { if (!this.disabled && !this.hidden) this.handlers.click(); }
  }
  for (const [tag, id] of html.matchAll(/<[^>]+\bid="([^"]+)"[^>]*>/g)) {
    assert.ok(!nodes.has(id), `duplicate id: ${id}`);
    nodes.set(id, new Element(tag));
  }
  const buttons = [...html.matchAll(/<button\b[^>]*data-paint="([^"]+)"[^>]*>/g)].map(([tag, paint]) => Object.assign(new Element(tag), { dataset:{ paint } }));
  const context = vm.createContext({ document:{
    getElementById(id) { assert.ok(nodes.has(id), `missing element: ${id}`); return nodes.get(id); },
    querySelectorAll(selector) { assert.equal(selector, '[data-paint]'); return buttons; }
  } });
  vm.runInContext(logic, context);
  vm.runInContext(ui, context);
  return { n:id => nodes.get(id), paint:color => buttons.find(b => b.dataset.paint === color), buttons, focused:() => focused, g:context.ColorLab };
}

test('actual UI handles empty, partial, full, wrong, clear and corrected mixes', () => {
  const { n, paint, focused } = mount();
  assert.equal(n('game').hidden, false);
  assert.equal(n('mix-name').textContent, 'Empty bowl');
  assert.equal(n('check').disabled, true);
  assert.equal(n('clear').disabled, true);
  assert.equal(n('next').hidden, true);
  assert.equal(paint('white').hidden, true);
  assert.equal(paint('black').hidden, true);
  paint('white').click();
  assert.match(n('recipe').textContent, /^0 \/ 2/);
  paint('blue').click();
  assert.equal(n('check').disabled, true);
  assert.equal(n('clear').disabled, false);
  n('clear').click();
  assert.equal(focused(), paint('red'));
  assert.equal(n('mix-name').textContent, 'Empty bowl');
  paint('blue').click(); paint('blue').click();
  assert.equal(focused(), n('check'));
  paint('red').click();
  assert.equal(n('recipe').textContent, '2 / 2 drops: Blue + Blue');
  n('check').click();
  assert.match(n('feedback').textContent, /red.*yellow.*Clear/);
  assert.equal(n('score').textContent, '0 / 5 discoveries');
  assert.equal(n('check').disabled, true);
  assert.equal(focused(), n('clear'));
  n('clear').click(); paint('yellow').click(); paint('red').click(); n('check').click();
  assert.equal(n('score').textContent, '1 / 5 discoveries');
  assert.equal(n('mix-name').textContent, 'Orange');
  assert.equal(n('mix-swatch').style.backgroundColor, n('target-swatch').style.backgroundColor);
  assert.equal(n('clear').disabled, true);
  assert.equal(focused(), n('next'));
});

test('actual UI completes all five targets, unlocks tints/shades, prevents duplicate awards and replays', () => {
  const { n, paint, buttons, focused, g } = mount();
  for (let i = 0; i < 5; i++) {
    const level = g.levels[i];
    assert.equal(n('round-count').textContent, `Round ${i + 1} of 5`);
    assert.equal(n('target-name').textContent, level.target);
    assert.equal(paint('white').hidden, i < 3);
    assert.equal(paint('black').hidden, i < 3);
    for (const color of [...level.recipe].reverse()) paint(color).click();
    n('check').click();
    assert.equal(n('mix-name').textContent, level.target);
    assert.equal(n('progress').value, i + 1);
    assert.equal(n('score').textContent, `${i + 1} / 5 discoveries`);
    assert.ok(buttons.every(b => b.disabled));
    n('check').click(); n('clear').click(); paint('red').click();
    assert.equal(n('score').textContent, `${i + 1} / 5 discoveries`);
    if (i === 4) assert.equal(n('next').textContent, 'Finish the lab');
    n('next').click();
    assert.equal(focused(), n(i === 4 ? 'finish-title' : 'round-title'));
  }
  assert.equal(n('exercise').hidden, true);
  assert.equal(n('finish').hidden, false);
  assert.equal(n('round-count').textContent, 'Lab complete');
  n('restart').click();
  assert.equal(n('score').textContent, '0 / 5 discoveries');
  assert.equal(n('progress').value, 0);
  assert.equal(n('exercise').hidden, false);
  assert.equal(n('finish').hidden, true);
  assert.equal(n('mix-name').textContent, 'Empty bowl');
  assert.equal(n('check').disabled, true);
  assert.equal(n('next').hidden, true);
  assert.equal(paint('white').hidden, true);
  assert.equal(paint('red').disabled, false);
  assert.equal(focused(), n('round-title'));
});
