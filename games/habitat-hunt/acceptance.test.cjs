'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'habitat-hunt.html'), 'utf8');
const logic = fs.readFileSync(path.join(__dirname, 'logic.js'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');

test('page loads only the tested local classic scripts; no network, storage or unsafe injection', () => {
  const scripts = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts, ['games/habitat-hunt/logic.js', 'games/habitat-hunt/ui.js']);
  scripts.forEach(file => assert.ok(fs.existsSync(path.join(root, file))));
  assert.equal((html.match(/<script\b/g) || []).length, 2);
  assert.match(html, /default-src 'none'; script-src 'self'/);
  assert.match(html, /connect-src 'none'; base-uri 'none'; form-action 'none'/);
  assert.doesNotMatch(html + logic + ui, /https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML|\beval\s*\(|\son\w+\s*=/i);
});

test('native buttons, named habitat targets, accessible feedback and responsive/reduced-motion hooks', () => {
  assert.equal((html.match(/<button\b[^>]*\bdata-habitat=/g) || []).length, 5);
  for (const text of [':focus-visible', 'min-height:48px', 'min-width:48px', 'prefers-reduced-motion:reduce', 'aria-live="polite"', 'aria-atomic="true"', '<fieldset', '<legend>', '<noscript>', '(max-width:520px)', 'grid-template-columns:repeat(2,minmax(0,1fr))']) assert.ok(html.includes(text), text);
  assert.match(html, /id="round" tabindex="-1"/);
  assert.match(html, /id="finish-title" tabindex="-1"/);
  assert.match(html, /Escape clears your selection/);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'unique DOM ids');
  const g = require('./logic.js');
  for (const home of g.habitats) {
    assert.ok(html.includes(`<strong>${home.name}</strong>`));
    assert.ok(html.includes(home.clue));
  }
  assert.match(html, new RegExp(`max="${g.animals.length}"`));
});

test('catalog and all baseline tracked files remain unchanged', () => {
  const baseline = 'f14784c4a256aad303c7e0fb0d80a3de89664698';
  const names = execFileSync('git', ['ls-tree', '-r', '--name-only', baseline], { cwd:root, encoding:'utf8' }).trim().split('\n');
  for (const name of names) {
    const original = execFileSync('git', ['show', `${baseline}:${name}`], { cwd:root, maxBuffer:10*1024*1024 });
    assert.deepEqual(fs.readFileSync(path.join(root, name)), original, name);
  }
});

// Runs the actual shipped logic/UI in an isolated context. This adapter verifies
// event wiring and focus requests, not browser layout, native keys, drag or speech.
function mount() {
  const nodes = new Map();
  let focused;
  class Element {
    constructor() { this.textContent = ''; this.hidden = false; this.disabled = false; this.dataset = {}; this.attributes = {}; this.handlers = {}; this.children = []; }
    setAttribute(key, value) { this.attributes[key] = value; }
    addEventListener(event, fn) { this.handlers[event] = fn; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    focus() { focused = this; }
    emit(event, data = {}) { this.handlers[event]?.(data); }
    click() { if (!this.disabled) this.emit('click'); }
  }
  for (const match of html.matchAll(/\bid="([^"]+)"/g)) nodes.set(match[1], new Element());
  const homes = [...html.matchAll(/<button\b[^>]*\bdata-habitat="([^"]+)"/g)].map(m => Object.assign(new Element(), { dataset:{ habitat:m[1] } }));
  const doc = new Element();
  doc.getElementById = id => { assert.ok(nodes.has(id), `missing DOM id ${id}`); return nodes.get(id); };
  doc.querySelectorAll = selector => { assert.equal(selector, '[data-habitat]'); return homes; };
  doc.createElement = tag => { assert.ok(['button', 'li', 'h3', 'p'].includes(tag)); return new Element(); };
  const context = vm.createContext({ document:doc });
  vm.runInContext(logic, context);
  vm.runInContext(ui, context);
  return { n:Object.fromEntries(nodes), homes, doc, focused:() => focused, g:context.HabitatHunt, card:id => nodes.get('animals').children.find(c => c.dataset.animal === id), home:id => homes.find(h => h.dataset.habitat === id) };
}

test('tap/keyboard click route: choose, hint, retry, every round, facts, finish and replay', () => {
  const { n, homes, focused, g, card, home } = mount();
  assert.equal(n.game.hidden, false);
  assert.equal(n.next.disabled, true);
  assert.ok(homes.every(h => h.disabled));
  n.next.click();
  assert.match(n.round.textContent, /Round 1 of 4/);
  card('dolphin').click();
  assert.equal(card('dolphin').attributes['aria-pressed'], 'true');
  n.hint.click();
  assert.ok(n.feedback.textContent.includes(g.animal('dolphin').hint));
  home('forest').click();
  assert.match(n.feedback.textContent, /Try another habitat/);
  assert.equal(n.facts.children.length, 0);
  assert.equal(card('dolphin').disabled, false);
  for (const level of g.levels) {
    for (const id of level.animals) {
      const a = g.animal(id);
      card(id).click();
      home(a.habitat).click();
      assert.ok(n.feedback.textContent.includes(a.fact));
      assert.ok(n[`residents-${a.habitat}`].textContent.includes(a.name));
      assert.equal(card(id).disabled, true);
      assert.equal(card(id).draggable, false);
      assert.equal(n.facts.children.at(-1).children[0].textContent, a.name);
      assert.equal(n.facts.children.at(-1).children[1].textContent, a.fact);
      const count = n.facts.children.length;
      card(id).click(); home(a.habitat).click();
      assert.equal(n.facts.children.length, count);
      assert.equal(n.progress.value, count);
      assert.ok(homes.every(h => h.disabled));
      assert.equal(n.hint.disabled, true);
    }
    assert.equal(n.next.disabled, false);
    assert.equal(focused(), n.next);
    n.next.click();
  }
  assert.equal(n.exercise.hidden, true);
  assert.equal(n.finish.hidden, false);
  assert.equal(n.facts.children.length, 17);
  assert.equal(focused(), n['finish-title']);
  n.restart.click();
  assert.equal(n.exercise.hidden, false);
  assert.equal(n.finish.hidden, true);
  assert.equal(n.facts.children.length, 0);
  assert.equal(n.progress.value, 0);
  assert.equal(n.journal.open, false);
  assert.equal(n.next.disabled, true);
  assert.equal(focused(), n.round);
  assert.equal(n.animals.children.length, 3);
});

test('selection can switch and clear by button or Escape without awarding facts', () => {
  const { n, homes, card, doc, focused } = mount();
  card('dolphin').click();
  card('fennec').click();
  assert.equal(card('dolphin').attributes['aria-pressed'], 'false');
  assert.equal(card('fennec').attributes['aria-pressed'], 'true');
  doc.emit('keydown', { key:'Escape' });
  assert.ok(homes.every(h => h.disabled));
  assert.equal(focused(), card('fennec'));
  card('squirrel').click();
  n.clear.click();
  assert.equal(focused(), card('squirrel'));
  assert.equal(n.facts.children.length, 0);
  assert.equal(n.hint.disabled, true);
});

test('actual drag handlers place valid cards, allow retry and reject external/stale drops', () => {
  const { n, card, home } = mount();
  let payload = 'dolphin';
  let prevented = false;
  const event = { preventDefault() { prevented = true; }, dataTransfer:{ setData(type, value) { assert.equal(type, 'text/plain'); payload = value; }, getData() { return payload; } } };
  home('ocean').emit('drop', event);
  assert.equal(n.facts.children.length, 0);
  card('dolphin').emit('dragstart', event);
  assert.equal(event.dataTransfer.effectAllowed, 'move');
  prevented = false;
  home('forest').emit('dragover', event);
  assert.equal(prevented, true);
  home('forest').emit('drop', event);
  assert.match(n.feedback.textContent, /Try another habitat/);
  card('dolphin').emit('dragend');
  home('ocean').emit('drop', event);
  assert.equal(n.facts.children.length, 0);
  card('dolphin').emit('dragstart', event);
  payload = 'squirrel';
  home('ocean').emit('drop', event);
  assert.equal(n.facts.children.length, 0);
  payload = 'dolphin';
  home('ocean').emit('drop', event);
  assert.equal(n.facts.children.length, 1);
  card('dolphin').emit('dragend');
  home('ocean').emit('drop', event);
  assert.equal(n.facts.children.length, 1);
  assert.equal(n.animals.children.find(c => c.dataset.animal === 'squirrel'), card('squirrel'));
});
