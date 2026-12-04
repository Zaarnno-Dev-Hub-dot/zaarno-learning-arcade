'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'calendar-quest.html'), 'utf8');
const logic = fs.readFileSync(path.join(__dirname, 'logic.js'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');

test('offline page loads only the two tested classic scripts, in order', () => {
  const scripts = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts, ['games/calendar-quest/logic.js', 'games/calendar-quest/ui.js']);
  scripts.forEach(file => assert.ok(fs.existsSync(path.join(root, file))));
  assert.equal((html.match(/<script\b/g) || []).length, 2);
  assert.match(html, /default-src 'none'; script-src 'self'/);
  assert.match(html, /connect-src 'none'; base-uri 'none'; form-action 'none'/);
  assert.doesNotMatch(html + logic + ui, /https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML|\beval\s*\(|\son\w+\s*=/i);
  assert.doesNotMatch(logic + ui, /\bDate\b|Math\.random|setInterval|setTimeout/);
});

test('page exposes story caveats, semantic grid, native controls and accessibility hooks', () => {
  for (const text of ['Every month has 28 days and starts on Wednesday', 'not a real year', 'Real months can have 28, 29, 30 or 31 days', 'Seasons differ around the real world', 'Enter or Space']) assert.ok(html.includes(text), text);
  assert.equal((html.match(/<th scope="col">/g) || []).length, 7);
  for (const name of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) assert.ok(html.includes(`title="${name}"`));
  for (const pattern of [/:focus-visible/, /min-height:48px/, /min-width:48px/, /prefers-reduced-motion:reduce/, /aria-live="polite"/, /aria-atomic="true"/, /<fieldset/, /<legend/, /<noscript>/, /<caption id="calendar-title">/, /@media \(max-width:760px\)/, /@media \(max-width:520px\)/]) assert.match(html, pattern);
  assert.equal((html.match(/<button type="button"/g) || []).length, 6);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'HTML IDs must be unique');
  for (const match of html.matchAll(/aria-describedby="([^"]+)"/g)) for (const id of match[1].split(' ')) assert.ok(ids.includes(id), id);
});

test('every baseline tracked file, including catalog and narrators, is byte-for-byte unchanged', () => {
  const baseline = 'f14784c4a256aad303c7e0fb0d80a3de89664698';
  const names = execFileSync('git', ['ls-tree', '-r', '--name-only', baseline], { cwd:root, encoding:'utf8' }).trim().split('\n');
  for (const name of names) {
    const original = execFileSync('git', ['show', `${baseline}:${name}`], { cwd:root, maxBuffer:10 * 1024 * 1024 });
    assert.deepEqual(fs.readFileSync(path.join(root, name)), original, name);
  }
});

// This adapter executes shipped scripts and checks events and rendered data.
// It does not emulate layout, native keyboard activation, CSP or assistive tech.
function mount() {
  const nodes = new Map();
  let focused;
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag; this.textContent = ''; this.hidden = false; this.disabled = false;
      this.attributes = {}; this.handlers = {}; this.children = []; this.classes = new Set();
      this.classList = { add: name => this.classes.add(name), toggle: (name, on) => on ? this.classes.add(name) : this.classes.delete(name) };
    }
    setAttribute(key, value) { this.attributes[key] = value; }
    removeAttribute(key) { delete this.attributes[key]; }
    addEventListener(event, fn) { this.handlers[event] = fn; }
    appendChild(node) { this.children.push(node); }
    replaceChildren(...children) { this.children = children; }
    focus() { focused = this; }
    click() { if (!this.disabled) this.handlers.click(); }
  }
  for (const match of html.matchAll(/\bid="([^"]+)"/g)) nodes.set(match[1], new Element());
  const buttons = [...html.matchAll(/data-choice="([^"]+)"/g)].map(m => Object.assign(new Element('button'), { dataset:{ choice:m[1] } }));
  const route = html.match(/<ol class="route"[^>]*>(.*?)<\/ol>/s)[1];
  const steps = [...route.matchAll(/<li>/g)].map(() => new Element('li'));
  const context = vm.createContext({ document: {
    getElementById(id) { assert.ok(nodes.has(id), `missing DOM id: ${id}`); return nodes.get(id); },
    createElement(tag) { return new Element(tag); },
    querySelectorAll(selector) { if (selector === '[data-choice]') return buttons; if (selector === '.route li') return steps; throw new Error(selector); }
  } });
  vm.runInContext(logic, context);
  vm.runInContext(ui, context);
  return { nodes, buttons, steps, focused:() => focused, g:context.CalendarQuest };
}

test('actual UI supports retry, every round, calendar changes, finish and replay', () => {
  const { nodes:n, buttons, steps, focused, g } = mount();
  assert.equal(n.get('game').hidden, false);
  assert.equal(n.get('next').disabled, true);
  assert.equal(n.get('finish').hidden, true);
  n.get('next').click();
  assert.equal(n.get('count').textContent, 'Stop 1 of 16');
  buttons[0].click();
  assert.match(n.get('feedback').textContent, /Try again/);
  assert.equal(n.get('score').textContent, '0 / 32 points');
  assert.equal(n.get('next').disabled, true);
  for (const q of g.questions) {
    assert.equal(n.get('question').textContent, q.prompt);
    assert.deepEqual(buttons.map(b => b.textContent), Array.from(q.options));
    assert.equal(steps[q.level].attributes['aria-current'], 'step');
    assert.equal(steps.filter(s => s.attributes['aria-current']).length, 1);
    const rows = n.get('calendar-body').children;
    assert.equal(rows.length, 5, 'grid must replace, not accumulate rows');
    assert.ok(rows.every(r => r.children.length === 7));
    assert.equal(rows[0].children[2].textContent, '1');
    assert.equal(rows[2].children[2].textContent, '15');
    assert.equal(rows[4].children[1].textContent, '28');
    const targets = rows.flatMap(r => r.children).filter(c => c.classes.has('target-date'));
    assert.equal(targets.length, q.date ? 1 : 0);
    if (q.date) assert.equal(targets[0].textContent, String(q.date));
    assert.equal(n.get('calendar-title').textContent, `Story ${q.month === 4 ? 'May' : 'April'} - Year 1`);
    buttons.find(b => b.textContent === q.answer).click();
    assert.match(n.get('feedback').textContent, /You got it!/);
    assert.ok(n.get('feedback').textContent.includes(q.explanation));
    assert.equal(n.get('progress').value, q.id + 1);
    assert.ok(buttons.every(b => b.disabled));
    assert.equal(focused(), n.get('next'));
    const score = n.get('score').textContent;
    buttons.find(b => b.textContent === q.answer).click();
    assert.equal(n.get('score').textContent, score);
    n.get('next').click();
    assert.equal(n.get('feedback').textContent, '');
    assert.equal(focused(), n.get(q.id === 15 ? 'finish-title' : 'question'));
  }
  assert.equal(n.get('exercise').hidden, true);
  assert.equal(n.get('finish').hidden, false);
  assert.equal(n.get('score').textContent, '31 / 32 points');
  assert.equal(n.get('progress').value, 16);
  assert.match(n.get('result').textContent, /31 of 32/);
  assert.ok(steps.every(s => s.classes.has('done') && !s.attributes['aria-current']));
  n.get('restart').click();
  assert.equal(n.get('score').textContent, '0 / 32 points');
  assert.equal(n.get('count').textContent, 'Stop 1 of 16');
  assert.equal(n.get('progress').value, 0);
  assert.equal(n.get('finish').hidden, true);
  assert.equal(n.get('exercise').hidden, false);
  assert.equal(n.get('next').disabled, true);
  assert.ok(buttons.every(b => !b.disabled));
  assert.equal(n.get('calendar-title').textContent, 'Story April - Year 1');
  assert.equal(n.get('feedback').textContent, '');
  assert.equal(focused(), n.get('question'));
  buttons[1].click();
  assert.equal(n.get('score').textContent, '2 / 32 points', 'replay must clear previous mistakes');
});

test('all first-try UI answers reach maximum score without stale question handlers', () => {
  const { nodes:n, buttons, g } = mount();
  for (const q of g.questions) {
    buttons.find(b => b.textContent === q.answer).click();
    assert.equal(n.get('score').textContent, `${(q.id + 1) * 2} / 32 points`);
    n.get('next').click();
  }
  assert.equal(n.get('finish').hidden, false);
  assert.match(n.get('result').textContent, /32 of 32/);
});
