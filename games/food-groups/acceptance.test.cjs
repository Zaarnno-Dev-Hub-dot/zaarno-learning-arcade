'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'plate-planner.html'), 'utf8');
const logic = fs.readFileSync(path.join(__dirname, 'logic.js'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');
function assertFriendly(source) {
  // Ignore the CSS property, not the word in copy or generated content.
  const copy = source.replace(/\bfont-weight\s*:\s*(?:normal|bold|[1-9]00)\s*;/g, '');
  assert.doesNotMatch(copy, /\b(calories?|diet|weight|fat|skinny|bad food|good food)\b/i);
}

test('page loads only the tested local classic scripts in order; no external APIs', () => {
  const scripts = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts, ['games/food-groups/logic.js', 'games/food-groups/ui.js']);
  scripts.forEach(file => assert.ok(fs.existsSync(path.join(root, file))));
  assert.equal((html.match(/<script\b/g) || []).length, 2);
  assert.match(html, /default-src 'none'; script-src 'self'/);
  assert.match(html, /connect-src 'none'; base-uri 'none'; form-action 'none'/);
  assert.doesNotMatch(html + logic + ui, /https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML|\beval\s*\(|\son\w+\s*=/i);
  const links = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]);
  links.filter(p => !p.startsWith('data:')).forEach(p => assert.ok(fs.existsSync(path.join(root, p)), p));
});

test('native controls, tap targets, focus, reduced motion and live feedback are declared', () => {
  assert.match(html, /<html lang="en">/);
  assert.match(html, /:focus-visible/);
  assert.match(html, /button \{ min-height:48px; min-width:48px;/);
  assert.match(html, /prefers-reduced-motion:reduce/);
  assert.match(html, /aria-live="polite" aria-atomic="true"/);
  assert.match(html, /<fieldset[^>]*><legend>/);
  assert.match(html, /<noscript>/);
  assert.match(html, /@media \(max-width:700px\)/);
  assert.match(html, /@media \(max-width:520px\)/);
  assert.match(html, /\[hidden\] \{ display:none !important;/);
  assert.match(html, /not serving sizes/);
  assert.match(html, /you do not need to taste anything/);
  assertFriendly(html + logic + ui);
  for (const match of html.matchAll(/<button\b([^>]*)>/g)) assert.match(match[1], /type="button"/);
});

test('copy guard ignores typography but rejects prohibited player-facing messages', () => {
  assertFriendly('button { font-weight:bold; }');
  for (const word of ['calorie', 'calories', 'diet', 'weight', 'fat', 'skinny', 'bad food', 'good food']) {
    assert.throws(() => assertFriendly(`<p>${word}</p>`), assert.AssertionError);
    assert.throws(() => assertFriendly(`p::after { content:'${word}'; }`), assert.AssertionError);
  }
});

test('all baseline tracked files are byte-for-byte unchanged', () => {
  const baseline = 'f14784c4a256aad303c7e0fb0d80a3de89664698';
  const files = execFileSync('git', ['ls-tree', '-r', '--name-only', baseline], { cwd:root, encoding:'utf8' }).trim().split('\n');
  for (const file of files) {
    const original = execFileSync('git', ['show', `${baseline}:${file}`], { cwd:root, maxBuffer:20*1024*1024 });
    assert.deepEqual(fs.readFileSync(path.join(root, file)), original, file);
  }
});

// The adapter executes both shipped browser scripts and parses static IDs and
// hidden/disabled state from the page. It cannot verify native layout or speech.
function mount(uiSource = ui) {
  const nodes = new Map();
  let focused;
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag.toUpperCase(); this.textContent = ''; this.hidden = false; this.disabled = false;
      this.attributes = {}; this.dataset = {}; this.handlers = {}; this.children = []; this.parent = null;
      this.classes = new Set();
      this.classList = { toggle: (name, yes) => yes ? this.classes.add(name) : this.classes.delete(name) };
    }
    setAttribute(key, value) { this.attributes[key] = String(value); }
    removeAttribute(key) { delete this.attributes[key]; }
    appendChild(child) { this.children.push(child); child.parent = this; return child; }
    addEventListener(event, fn) { this.handlers[event] = fn; }
    isHidden() { return this.hidden || Boolean(this.parent && this.parent.isHidden()); }
    focus() { assert.equal(this.isHidden(), false, 'cannot focus hidden content'); focused = this; }
    click() { if (!this.disabled && !this.isHidden()) { assert.equal(typeof this.handlers.click, 'function'); this.handlers.click(); } }
  }
  const stack = [];
  for (const match of html.matchAll(/<(\/?)([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
    const [, closing, tag, attrs] = match;
    if (closing) { if (stack.at(-1)?.tagName === tag.toUpperCase()) stack.pop(); continue; }
    const node = new Element(tag);
    node.hidden = /\bhidden\b/.test(attrs);
    node.disabled = /\bdisabled\b/.test(attrs);
    const id = /\bid="([^"]+)"/.exec(attrs)?.[1];
    if (id) { assert.equal(nodes.has(id), false, `duplicate id ${id}`); nodes.set(id, node); }
    if (stack.length) stack.at(-1).appendChild(node);
    if (!['meta', 'link', 'br', 'hr', 'img', 'input'].includes(tag)) stack.push(node);
  }
  const rounds = Array.from({ length:4 }, () => new Element('li'));
  const context = vm.createContext({ document: {
    getElementById(id) { assert.ok(nodes.has(id), `missing DOM id: ${id}`); return nodes.get(id); },
    createElement(tag) { return new Element(tag); },
    querySelectorAll(selector) { assert.equal(selector, '.route li'); return rounds; }
  } });
  vm.runInContext(logic, context);
  vm.runInContext(uiSource, context);
  const group = id => nodes.get('groups').children.find(b => b.dataset.group === id);
  const food = id => nodes.get('pantry').children.find(b => b.dataset.food === id);
  return { n: nodes, rounds, group, food, focused: () => focused };
}

const sequence = ['fruit','vegetable','vegetable','fruit','grain','protein','protein','grain','dairy','fruit','grain','vegetable','protein'];
function reachPlate(app) {
  sequence.forEach((answer, i) => {
    app.group(answer).click();
    assert.equal(app.n.get('next').disabled, false, `answer ${i}`);
    app.n.get('next').click();
  });
  assert.equal(app.n.get('build-area').hidden, false);
}

test('actual scripts handle wrong answers, round boundaries and focus handoffs', () => {
  const app = mount(), { n, group, rounds, focused } = app;
  assert.equal(n.get('game').hidden, false);
  assert.equal(n.get('finish').hidden, true);
  assert.equal(n.get('next').disabled, true);
  assert.equal(group('grain').hidden, true);
  n.get('next').click();
  assert.equal(n.get('food-name').textContent, 'Apple');
  group('vegetable').click();
  assert.match(n.get('feedback').textContent, /Apple belongs with Fruit/);
  assert.equal(n.get('progress').value, 0);
  assert.equal(n.get('next').disabled, true);
  sequence.forEach((answer, i) => {
    assert.equal(rounds[i < 4 ? 0 : i < 8 ? 1 : 2].attributes['aria-current'], 'step');
    group(answer).click();
    assert.equal(n.get('progress').value, i + 1);
    assert.equal(focused(), n.get('next'));
    group(answer).click();
    assert.equal(n.get('progress').value, i + 1, 'duplicate click cannot count twice');
    n.get('next').click();
    assert.equal(n.get('feedback').textContent, '');
    assert.equal(focused(), n.get(i === 12 ? 'round' : 'food-name'));
  });
  assert.equal(n.get('sort-area').hidden, true);
  assert.equal(n.get('count').textContent, 'Round 4 of 4');
});

test('actual plate UI supports missing-group hints, swaps, removals, finish and clean replay', () => {
  const app = mount(), { n, food, rounds, focused } = app;
  reachPlate(app);
  n.get('check').click();
  assert.match(n.get('feedback').textContent, /Still to add: Fruit, Vegetables, Grains, Protein foods, Dairy & fortified soy/);
  assert.equal(n.get('next').disabled, true);
  food('apple').click();
  food('banana').click();
  assert.equal(food('apple').attributes['aria-pressed'], 'false');
  assert.equal(food('banana').attributes['aria-pressed'], 'true');
  const fruitSlot = n.get('plate').children[0];
  assert.equal(fruitSlot.children[1].textContent, 'Banana');
  fruitSlot.children[2].click();
  assert.equal(fruitSlot.children[1].textContent, 'Choose a food');
  assert.equal(fruitSlot.children[2].hidden, true);
  assert.equal(focused(), n.get('pantry-title'));
  assert.equal(n.get('progress').value, 13);
  ['banana', 'broccoli', 'bread', 'tofu', 'soy'].forEach(id => food(id).click());
  assert.equal(n.get('progress').value, 18);
  assert.equal(n.get('next').disabled, true, 'must check before finishing');
  n.get('check').click();
  assert.match(n.get('feedback').textContent, /all five groups/);
  assert.equal(focused(), n.get('next'));
  assert.equal(n.get('check').disabled, true);
  assert.equal(food('apple').disabled, true);
  n.get('next').click();
  assert.equal(n.get('finish').hidden, false);
  assert.equal(n.get('exercise').hidden, true);
  assert.equal(focused(), n.get('finish-title'));
  assert.match(n.get('result').textContent, /banana, broccoli, bread, tofu, fortified soy drink/);
  assert.ok(rounds.every(r => r.classes.has('done') && !r.attributes['aria-current']));
  n.get('restart').click();
  assert.equal(n.get('finish').hidden, true);
  assert.equal(n.get('exercise').hidden, false);
  assert.equal(n.get('food-name').textContent, 'Apple');
  assert.equal(n.get('progress').value, 0);
  assert.equal(n.get('feedback').textContent, '');
  assert.equal(focused(), n.get('food-name'));
  assert.ok(n.get('pantry').children.every(b => b.attributes['aria-pressed'] === 'false'));
  reachPlate(app);
  assert.ok(n.get('plate').children.every(slot => slot.children[1].textContent === 'Choose a food'));
  assert.equal(n.get('next').disabled, true);
});

test('negative control: unwired group buttons fail the actual UI journey', () => {
  const mutation = ui.replace('change(g.sortFood(state, group.id))', 'change(state)');
  assert.notEqual(mutation, ui);
  assert.throws(() => reachPlate(mount(mutation)), /answer 0/);
});
