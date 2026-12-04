'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'weather-wizards.html'), 'utf8');
const logic = fs.readFileSync(path.join(__dirname, 'logic.js'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');

test('local classic scripts run in order, with no network, storage or unsafe DOM APIs', () => {
  const scripts = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts, ['games/weather-wizards/logic.js', 'games/weather-wizards/ui.js']);
  scripts.forEach(file => assert.ok(fs.existsSync(path.join(root, file))));
  assert.equal((html.match(/<script\b/g) || []).length, 2);
  assert.match(html, /default-src 'none'; script-src 'self'/);
  assert.match(html, /connect-src 'none'; base-uri 'none'; form-action 'none'/);
  assert.doesNotMatch(html + logic + ui, /https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML|\beval\s*\(|\son\w+\s*=/i);
});

test('keyboard, large targets, live feedback, reduced motion and fictional-data labels exist', () => {
  for (const pattern of [/:focus-visible/, /min-height:48px/, /prefers-reduced-motion:reduce/,
    /aria-live="polite"/, /aria-atomic="true"/, /<fieldset aria-describedby="prompt hint">/,
    /<legend>/, /<noscript>/, /@media \(max-width:520px\)/, /<html lang="en">/,
    /<caption>Pretend forecast/, /Made-up data for this game, not a real weather report/,
    /scope="col"/, /°C means degrees Celsius/, /<progress[^>]+max="16"/]) assert.match(html, pattern);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'IDs are unique');
  assert.equal((html.match(/<button type="button"/g) || []).length, 6);
  assert.match(html, /id="prompt"[^>]+tabindex="-1"/);
  assert.match(html, /id="finish-title"[^>]+tabindex="-1"/);
});

test('all baseline files including catalog, license and narrator remain byte-identical', () => {
  const baseline = 'f14784c4a256aad303c7e0fb0d80a3de89664698';
  const names = execFileSync('git', ['ls-tree', '-r', '--name-only', baseline], { cwd:root, encoding:'utf8' }).trim().split('\n');
  for (const name of names) {
    const original = execFileSync('git', ['show', `${baseline}:${name}`], { cwd:root, maxBuffer:10*1024*1024 });
    assert.deepEqual(fs.readFileSync(path.join(root, name)), original, name);
  }
});

// Runs the shipped scripts, not a duplicate UI. This adapter cannot verify
// browser layout, native keyboard activation, CSP enforcement or screen readers.
function mount() {
  const nodes = new Map();
  let focused;
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag; this.textContent = ''; this.hidden = false; this.disabled = false;
      this.attributes = {}; this.handlers = {}; this.children = []; this.classes = new Set();
      this.classList = { toggle:(name, on) => on ? this.classes.add(name) : this.classes.delete(name) };
    }
    setAttribute(key, value) { this.attributes[key] = value; }
    removeAttribute(key) { delete this.attributes[key]; }
    appendChild(child) { this.children.push(child); }
    addEventListener(event, fn) { this.handlers[event] = fn; }
    focus() { focused = this; }
    click() { if (!this.disabled && !this.hidden) this.handlers.click(); }
  }
  for (const match of html.matchAll(/<([a-z][a-z0-9]*)\b[^>]*\bid="([^"]+)"[^>]*>/g)) {
    const node = new Element(match[1]);
    node.hidden = /\shidden(?:\s|>)/.test(match[0]);
    node.disabled = /\sdisabled(?:\s|>)/.test(match[0]);
    nodes.set(match[2], node);
  }
  const buttons = [...html.matchAll(/data-choice="(\d)"/g)].map(() => new Element('button'));
  const rounds = Array.from({ length:4 }, () => new Element('li'));
  const context = vm.createContext({ document:{
    getElementById(id) { assert.ok(nodes.has(id), `missing DOM id: ${id}`); return nodes.get(id); },
    createElement(tag) { return new Element(tag); },
    querySelectorAll(selector) {
      if (selector === '[data-choice]') return buttons;
      if (selector === '.route li') return rounds;
      throw new Error(selector);
    }
  } });
  vm.runInContext(logic, context);
  vm.runInContext(ui, context);
  return { n:nodes, buttons, rounds, focused:() => focused, g:context.WeatherWizards };
}

test('forecast renders the exact fictional table with semantic row headers', () => {
  const { n, g } = mount();
  const rows = n.get('forecast-rows').children;
  assert.equal(rows.length, 3);
  rows.forEach((row, i) => {
    assert.deepEqual(row.children.map(cell => cell.textContent), [g.forecast[i].time, g.forecast[i].weather, `${g.forecast[i].temperature} °C`]);
    assert.equal(row.children[0].tagName, 'th');
    assert.equal(row.children[0].attributes.scope, 'row');
  });
});

for (const retry of [false, true]) test(`actual UI: ${retry ? 'retry every question' : 'perfect play'}, cycle, forecast, completion and replay`, () => {
  const { n, buttons, rounds, focused, g } = mount();
  assert.equal(n.get('game').hidden, false);
  assert.equal(n.get('next').disabled, true);
  n.get('next').click();
  assert.equal(n.get('count').textContent, 'Challenge 1 of 16');
  for (const q of g.questions) {
    assert.equal(n.get('prompt').textContent, q.prompt);
    assert.equal(n.get('hint').textContent, g.levels[q.level].hint);
    assert.equal(rounds[q.level].attributes['aria-current'], 'step');
    assert.equal(n.get('cycle-panel').hidden, q.level !== 2);
    assert.equal(n.get('forecast-panel').hidden, q.level !== 3);
    assert.equal(n.get('next').disabled, true);
    buttons.forEach((b, i) => {
      assert.equal(b.hidden, i >= q.options.length);
      if (q.options[i]) assert.equal(b.textContent, q.options[i].label);
    });
    if (retry) {
      buttons[q.options.findIndex(o => o.id !== q.answer)].click();
      assert.match(n.get('feedback').textContent, /Try again/);
      assert.equal(n.get('score').textContent, `${q.id} / 32 points`);
      assert.equal(n.get('next').disabled, true);
      assert.equal(n.get('progress').value, q.id);
    }
    const correct = buttons[q.options.findIndex(o => o.id === q.answer)];
    correct.click();
    assert.ok(n.get('feedback').textContent.includes(q.explanation));
    assert.equal(n.get('score').textContent, `${(q.id + 1) * (retry ? 1 : 2)} / 32 points`);
    assert.equal(n.get('progress').value, q.id + 1);
    assert.ok(buttons.every(b => b.disabled));
    assert.equal(focused(), n.get('next'));
    if (q.level === 2) g.cycle.forEach((step, i) => {
      assert.equal(n.get(`cycle-${i}`).textContent, i <= q.id - 8 ? step.label : 'Waiting for our drop');
      assert.equal(n.get(`cycle-${i}`).classes.has('filled'), i <= q.id - 8);
    });
    const score = n.get('score').textContent;
    correct.handlers.click(); // Programmatic repeated activation must also be harmless.
    assert.equal(n.get('score').textContent, score);
    n.get('next').click();
    assert.equal(focused(), n.get(q.id === 15 ? 'finish-title' : 'prompt'));
    assert.equal(n.get('feedback').textContent, '');
  }
  assert.equal(n.get('exercise').hidden, true);
  assert.equal(n.get('finish').hidden, false);
  assert.equal(n.get('result').textContent.includes(`${retry ? 16 : 32} of 32`), true);
  assert.ok(rounds.every(r => !r.attributes['aria-current'] && r.classes.has('done')));
  n.get('restart').click();
  assert.equal(n.get('score').textContent, '0 / 32 points');
  assert.equal(n.get('progress').value, 0);
  assert.equal(n.get('count').textContent, 'Challenge 1 of 16');
  assert.equal(n.get('finish').hidden, true);
  assert.equal(n.get('exercise').hidden, false);
  assert.equal(n.get('cycle-panel').hidden, true);
  assert.equal(n.get('forecast-panel').hidden, true);
  assert.equal(n.get('next').disabled, true);
  assert.equal(focused(), n.get('prompt'));
  assert.equal(n.get('forecast-rows').children.length, 3, 'replay must not duplicate forecast rows');
  assert.ok(rounds.every(r => !r.classes.has('done')));
  buttons[g.questions[0].options.findIndex(o => o.id === g.questions[0].answer)].click();
  assert.equal(n.get('score').textContent, '2 / 32 points', 'replay accepts answers');
});
