'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'opposites-orchard.html'), 'utf8');
const logic = fs.readFileSync(path.join(__dirname, 'logic.js'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');

test('offline page loads exactly the shipped classic scripts, no network or unsafe DOM sinks', () => {
  const scripts = [...html.matchAll(/<script defer src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts, ['games/opposites-orchard/logic.js', 'games/opposites-orchard/ui.js']);
  scripts.forEach(file => assert.ok(fs.existsSync(path.join(root, file))));
  assert.equal((html.match(/<script\b/g) || []).length, 2);
  assert.match(html, /default-src 'none'; script-src 'self'/);
  assert.match(html, /connect-src 'none'; base-uri 'none'; form-action 'none'/);
  assert.doesNotMatch(html + logic + ui, /https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML|\beval\s*\(|\son\w+\s*=/i);
});

test('native controls, live feedback, tap sizes, responsive layout and reduced motion are declared', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal((html.match(/<button\b/g) || []).length, 7);
  assert.equal((html.match(/<button type="button"/g) || []).length, 7);
  for (const text of [':focus-visible','min-height:48px','prefers-reduced-motion:reduce','aria-live="polite"','aria-atomic="true"','<fieldset','<legend','<noscript>','@media (max-width:520px)','tabindex="-1"']) assert.ok(html.includes(text), text);
  assert.match(html, /id="progress" max="16"/);
  assert.match(html, /id="game" hidden/);
  assert.match(html, /class="tree"/);
  assert.match(html, /\.fruit::before/);
});

test('text colors on paper, fruit, hint and disabled surfaces have at least 4.5:1 contrast', () => {
  function luminance(hex) {
    const rgb = hex.match(/\w\w/g).map(n => parseInt(n, 16) / 255).map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
    return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
  }
  for (const [fg, bg] of [['253d2b','fff6df'],['4d624d','fff6df'],['253d2b','ffd0b4'],['253d2b','f5e38d'],['253d2b','e5edc9'],['52604e','e3e7d8']]) {
    assert.ok(html.includes(`#${fg}`) && html.includes(`#${bg}`));
    const values = [luminance(fg), luminance(bg)].sort((a,b) => a-b);
    assert.ok((values[1] + .05) / (values[0] + .05) >= 4.5, `${fg} on ${bg}`);
  }
});

test('all baseline tracked files including catalog and narrator remain byte-identical', () => {
  const baseline = 'f14784c4a256aad303c7e0fb0d80a3de89664698';
  const files = execFileSync('git', ['ls-tree', '-r', '--name-only', baseline], { cwd:root, encoding:'utf8' }).trim().split('\n');
  for (const file of files) {
    const original = execFileSync('git', ['show', `${baseline}:${file}`], { cwd:root, maxBuffer:10*1024*1024 });
    assert.deepEqual(fs.readFileSync(path.join(root, file)), original, file);
  }
});

// This adapter executes the shipped scripts; it is not a browser, CSS engine,
// accessibility tree, or proof of native focus/keyboard/screen-reader behavior.
function mount() {
  let focused;
  class Element {
    constructor(attrs = '') {
      this.textContent = ''; this.hidden = /\bhidden\b/.test(attrs); this.disabled = /\bdisabled\b/.test(attrs);
      this.attributes = {}; this.handlers = {}; this.classes = new Set();
      this.classList = { toggle:(name, on) => on ? this.classes.add(name) : this.classes.delete(name) };
    }
    setAttribute(name, value) { this.attributes[name] = value; }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(event, fn) { this.handlers[event] = fn; }
    focus() { focused = this; }
    click() { if (!this.disabled && !this.hidden) this.dispatch(); }
    dispatch() { assert.ok(this.handlers.click, 'missing click handler'); this.handlers.click(); }
  }
  const nodes = new Map([...html.matchAll(/<[^>]+\bid="([^"]+)"[^>]*>/g)].map(m => [m[1], new Element(m[0])]));
  const fruits = [...html.matchAll(/<button[^>]+data-choice="(\d+)"[^>]*>/g)].map(m => Object.assign(new Element(m[0]), { dataset:{ choice:m[1] } }));
  const route = html.match(/<ol class="route"[\s\S]*?<\/ol>/)[0];
  const levels = Array.from(route.matchAll(/<li>/g), () => new Element());
  const context = vm.createContext({ document:{
    getElementById(id) { assert.ok(nodes.has(id), `missing DOM id: ${id}`); return nodes.get(id); },
    querySelectorAll(selector) {
      if (selector === '[data-choice]') return fruits;
      if (selector === '.route li') return levels;
      throw new Error(`Unsupported selector ${selector}`);
    }
  } });
  vm.runInContext(logic, context);
  vm.runInContext(ui, context);
  return { n:nodes, fruits, levels, focused:() => focused, g:context.OppositesOrchard };
}

test('shipped UI handles hint, retry, answer lock, reveal and resets between questions', () => {
  const { n, fruits, focused } = mount();
  assert.equal(n.get('game').hidden, false);
  assert.equal(n.get('next').disabled, true);
  n.get('next').dispatch();
  assert.equal(n.get('count').textContent, 'Pair 1 of 16');
  n.get('hint').click();
  assert.equal(n.get('hint-text').hidden, false);
  assert.match(n.get('feedback').textContent, /fridge/);
  fruits[1].click();
  assert.match(n.get('feedback').textContent, /Try another fruit/);
  assert.equal(n.get('next').disabled, true);
  fruits[0].click();
  assert.equal(n.get('score').textContent, '1 / 32 points');
  assert.equal(n.get('basket').textContent, 'In your basket: hot + cold');
  assert.ok(fruits.every(f => f.disabled));
  assert.equal(focused(), n.get('next'));
  fruits[0].dispatch(); n.get('reveal').dispatch(); n.get('hint').dispatch();
  assert.equal(n.get('score').textContent, '1 / 32 points');
  n.get('next').click();
  assert.equal(focused(), n.get('prompt'));
  assert.equal(n.get('hint-text').hidden, true);
  assert.equal(n.get('feedback').textContent, '');
  assert.ok(fruits.every(f => !f.disabled && f.attributes['data-answer'] === 'false'));
  n.get('reveal').click();
  assert.equal(n.get('basket').textContent, 'Pair to remember: up + down');
  assert.equal(fruits[1].attributes['data-answer'], 'true');
  assert.equal(fruits[1].attributes['data-picked'], 'false');
  assert.equal(n.get('score').textContent, '1 / 32 points');
  assert.equal(n.get('progress').value, 2);
  assert.match(n.get('feedback').textContent, /No points this time/);
});

test('actual UI completes all four levels, mixed relations, finish and replay', () => {
  const { n, fruits, levels, focused, g } = mount();
  for (const q of g.questions) {
    assert.equal(n.get('target').textContent, q.word);
    assert.equal(n.get('context').textContent, q.sentence);
    assert.equal(levels[q.level].attributes['aria-current'], 'step');
    assert.equal(n.get('canopy').attributes['data-kind'], q.relation);
    assert.match(n.get('relation').textContent, new RegExp(q.relation));
    fruits.forEach((f, i) => assert.equal(f.attributes['aria-label'], `Pick ${q.choices[i]}`));
    fruits[q.choices.indexOf(q.answer)].click();
    assert.equal(n.get('progress').value, q.id + 1);
    assert.equal(n.get('score').textContent, `${2 * (q.id + 1)} / 32 points`);
    assert.equal(n.get('hint').disabled, true);
    assert.equal(n.get('reveal').disabled, true);
    if (q.id === 15) assert.equal(n.get('next').textContent, 'Finish harvest');
    n.get('next').click();
  }
  assert.equal(n.get('exercise').hidden, true);
  assert.equal(n.get('finish').hidden, false);
  assert.equal(focused(), n.get('finish-title'));
  assert.ok(levels.every(l => !l.attributes['aria-current'] && l.classes.has('done')));
  fruits[0].dispatch(); n.get('hint').dispatch(); n.get('reveal').dispatch(); n.get('next').dispatch();
  assert.equal(n.get('score').textContent, '32 / 32 points');
  n.get('restart').click();
  assert.equal(n.get('exercise').hidden, false);
  assert.equal(n.get('finish').hidden, true);
  assert.equal(n.get('score').textContent, '0 / 32 points');
  assert.equal(n.get('progress').value, 0);
  assert.equal(n.get('count').textContent, 'Pair 1 of 16');
  assert.equal(n.get('feedback').textContent, '');
  assert.equal(n.get('hint-text').hidden, true);
  assert.ok(fruits.every(f => !f.disabled));
  assert.equal(n.get('next').disabled, true);
  assert.equal(focused(), n.get('prompt'));
});

test('UI supports revealing every pair through completion and restarting', () => {
  const { n, g } = mount();
  for (const q of g.questions) {
    n.get('hint').click(); n.get('reveal').click();
    assert.ok(n.get('basket').textContent.includes(q.answer));
    assert.equal(n.get('score').textContent, '0 / 32 points');
    assert.equal(n.get('next').textContent, q.id === 15 ? 'Finish harvest' : 'Next pair');
    assert.ok(n.get('feedback').textContent.includes(`Choose ${n.get('next').textContent} when you are ready.`), `reveal instruction matches visible action for pair ${q.id + 1}`);
    n.get('next').click();
  }
  assert.equal(n.get('finish').hidden, false);
  n.get('restart').click();
  assert.equal(n.get('hint-text').hidden, true);
  assert.equal(n.get('progress').value, 0);
});
