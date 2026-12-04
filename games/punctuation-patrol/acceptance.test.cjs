'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'punctuation-patrol.html'), 'utf8');
const logic = fs.readFileSync(path.join(__dirname, 'logic.js'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');

test('page uses local classic scripts in order and restricts connections', () => {
  const scripts = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts, ['games/punctuation-patrol/logic.js', 'games/punctuation-patrol/ui.js']);
  scripts.forEach(file => assert.ok(fs.existsSync(path.join(root, file))));
  assert.equal((html.match(/<script\b/g) || []).length, 2);
  assert.match(html, /default-src 'none'; script-src 'self'/);
  assert.match(html, /connect-src 'none'; base-uri 'none'; form-action 'none'/);
  assert.doesNotMatch(html + logic + ui, /https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML|\beval\s*\(|\son\w+\s*=/i);
});

test('keyboard, touch, live feedback and reduced-motion hooks exist', () => {
  for (const label of ['Period', 'Question mark', 'Exclamation mark', 'Comma']) {
    assert.ok(html.includes(`aria-label="${label}"`));
  }
  assert.match(html, /:focus-visible/);
  assert.match(html, /min-height:48px/);
  assert.match(html, /prefers-reduced-motion:reduce/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /<fieldset/);
  assert.match(html, /<legend/);
  assert.match(html, /<noscript>/);
  assert.match(html, /@media \(max-width:520px\)/);
});

test('catalog, credits, license and all baseline tracked files remain byte-for-byte unchanged', () => {
  const baseline = 'f14784c4a256aad303c7e0fb0d80a3de89664698';
  const names = execFileSync('git', ['ls-tree', '-r', '--name-only', baseline], { cwd:root, encoding:'utf8' }).trim().split('\n');
  for (const name of names) {
    const original = execFileSync('git', ['show', `${baseline}:${name}`], { cwd:root, maxBuffer:10*1024*1024 });
    assert.deepEqual(fs.readFileSync(path.join(root, name)), original, name);
  }
});

// Minimal DOM adapter exercises the actual browser scripts, not a duplicate UI.
// It deliberately does not claim to verify layout, native focus, CSP or screen readers.
function mount() {
  const nodes = new Map();
  let focused;
  class Element {
    constructor() { this.textContent = ''; this.hidden = false; this.disabled = false; this.attributes = {}; this.handlers = {}; this.classList = { toggle() {} }; }
    setAttribute(key, value) { this.attributes[key] = value; }
    removeAttribute(key) { delete this.attributes[key]; }
    addEventListener(event, fn) { this.handlers[event] = fn; }
    focus() { focused = this; }
    click() { if (!this.disabled) this.handlers.click(); }
  }
  for (const match of html.matchAll(/\bid="([^"]+)"/g)) nodes.set(match[1], new Element());
  const buttons = [...html.matchAll(/data-mark="([^"]+)"/g)].map(m => Object.assign(new Element(), { dataset:{ mark:m[1] } }));
  const rounds = Array.from({ length:4 }, () => new Element());
  const context = vm.createContext({ document:{
    getElementById(id) { assert.ok(nodes.has(id), `missing DOM id: ${id}`); return nodes.get(id); },
    querySelectorAll(selector) { if (selector === '[data-mark]') return buttons; if (selector === '.route li') return rounds; throw new Error(selector); }
  } });
  vm.runInContext(logic, context);
  vm.runInContext(ui, context);
  return { nodes, buttons, rounds, focused:() => focused, g:context.PunctuationPatrol };
}

test('actual UI scripts run first answer, retry, all rounds, finish and replay', () => {
  const { nodes:n, buttons, rounds, focused, g } = mount();
  assert.equal(n.get('game').hidden, false);
  assert.equal(n.get('next').disabled, true);
  n.get('next').click();
  assert.equal(n.get('count').textContent, 'Sentence 1 of 16');
  buttons.find(b => b.dataset.mark === '?').click();
  assert.match(n.get('feedback').textContent, /Try another mark/);
  assert.equal(n.get('score').textContent, '0 / 32 points');
  for (const q of g.questions) {
    assert.equal(n.get('before').textContent, q.before);
    assert.equal(rounds[q.level].attributes['aria-current'], 'step');
    buttons.find(b => b.dataset.mark === q.answer).click();
    assert.equal(n.get('blank').textContent, q.answer);
    assert.match(n.get('feedback').textContent, /You got it!/);
    assert.equal(n.get('progress').value, q.id + 1);
    assert.ok(buttons.every(b => b.disabled));
    assert.equal(focused(), n.get('next'));
    const score = n.get('score').textContent;
    buttons.find(b => b.dataset.mark === q.answer).click();
    assert.equal(n.get('score').textContent, score);
    n.get('next').click();
  }
  assert.equal(n.get('exercise').hidden, true);
  assert.equal(n.get('finish').hidden, false);
  assert.equal(n.get('score').textContent, '31 / 32 points');
  assert.equal(focused(), n.get('finish-title'));
  assert.ok(rounds.every(r => !r.attributes['aria-current']));
  n.get('restart').click();
  assert.equal(n.get('score').textContent, '0 / 32 points');
  assert.equal(n.get('count').textContent, 'Sentence 1 of 16');
  assert.equal(n.get('progress').value, 0);
  assert.equal(n.get('finish').hidden, true);
  assert.ok(buttons.every(b => !b.disabled));
  assert.equal(n.get('next').disabled, true);
  assert.equal(n.get('feedback').textContent, '');
  assert.equal(focused(), n.get('sentence'));
});
