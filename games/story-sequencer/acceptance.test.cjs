'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'story-sequencer.html'), 'utf8');
const logic = fs.readFileSync(path.join(__dirname, 'logic.js'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');

test('local ordered scripts, no dependencies, no network or persistence APIs', () => {
  const scripts = [...html.matchAll(/<script defer src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts, ['games/story-sequencer/logic.js', 'games/story-sequencer/ui.js']);
  scripts.forEach(file => assert.ok(fs.existsSync(path.join(root, file))));
  assert.equal((html.match(/<script\b/g) || []).length, 2);
  assert.match(html, /default-src 'none'; script-src 'self'/);
  assert.match(html, /connect-src 'none'; base-uri 'none'; form-action 'none'/);
  const source = (html + logic + ui).replaceAll('http://www.w3.org/2000/svg', 'SVG_NAMESPACE');
  assert.doesNotMatch(source, /https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML|\beval\s*\(|\son\w+\s*=/i);
  assert.doesNotMatch(source, /speechSynthesis|AudioContext|new Audio|setInterval|setTimeout/);
});

test('static keyboard, touch, responsive and live-feedback affordances', () => {
  assert.match(html, /:focus-visible/);
  assert.match(html, /min-height:48px/);
  assert.match(html, /min-width:48px/);
  assert.match(html, /prefers-reduced-motion:reduce/);
  assert.match(html, /aria-live="polite" aria-atomic="true"/);
  assert.match(html, /<ol id="steps"/);
  assert.match(html, /@media \(max-width:640px\)/);
  assert.match(html, /@media \(max-width:380px\)/);
  assert.match(html, /<noscript>/);
  assert.match(html, /Enter or Space/);
  assert.match(html, /\[hidden\] \{ display:none !important/);
});

test('every tracked baseline file, including catalog and narrators, is byte-identical', () => {
  const baseline = 'f14784c4a256aad303c7e0fb0d80a3de89664698';
  const names = execFileSync('git', ['ls-tree', '-r', '--name-only', baseline], { cwd:root, encoding:'utf8' }).trim().split('\n');
  for (const name of names) {
    const original = execFileSync('git', ['show', `${baseline}:${name}`], { cwd:root, maxBuffer:10*1024*1024 });
    assert.deepEqual(fs.readFileSync(path.join(root, name)), original, name);
  }
});

// This adapter runs the shipped scripts and honors disabled/hidden/detached nodes.
// It cannot measure layout or emulate native browser keyboard/CSP/screen-reader behavior.
function mount() {
  let focused;
  const nodes = new Map();
  class Element {
    constructor(tag) { this.tagName = tag; this.children = []; this.parent = null; this.attributes = {}; this.dataset = {}; this.handlers = {}; this.hidden = false; this.disabled = false; this._text = ''; }
    set textContent(text) { this.replaceChildren(); this._text = String(text); }
    get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
    setAttribute(key, value) { this.attributes[key] = String(value); }
    appendChild(node) { node.parent = this; this.children.push(node); return node; }
    replaceChildren() { this.children.forEach(c => { c.parent = null; }); this.children = []; this._text = ''; }
    addEventListener(event, fn) { this.handlers[event] = fn; }
    available() { let node = this; while (node) { if (node.hidden) return false; if (node === documentRoot) return true; node = node.parent; } return false; }
    focus() { assert.ok(!this.disabled && this.available(), 'focus target must be enabled, visible and attached'); focused = this; }
    click() { if (!this.disabled && this.available()) { this.focus(); this.handlers.click?.(); } }
  }
  const documentRoot = new Element('document');
  const stack = [documentRoot];
  const markup = html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
  for (const match of markup.matchAll(/<(\/?)([a-z][\w-]*)\b([^>]*)>/g)) {
    const [, closing, tag, attrs] = match;
    if (closing) { assert.equal(stack.pop().tagName, tag); continue; }
    const node = new Element(tag);
    node.hidden = /\bhidden\b/.test(attrs); node.disabled = /\bdisabled\b/.test(attrs);
    const id = attrs.match(/\bid="([^"]+)"/);
    if (id) { assert.ok(!nodes.has(id[1]), 'duplicate id'); nodes.set(id[1], node); }
    stack.at(-1).appendChild(node);
    if (!['meta', 'link', 'br', 'hr', 'img', 'input'].includes(tag)) stack.push(node);
  }
  assert.equal(stack.length, 1);
  const randomMath = Object.create(Math); randomMath.random = () => 0;
  const context = vm.createContext({ Math: randomMath, document: {
    getElementById(id) { assert.ok(nodes.has(id), `missing id: ${id}`); return nodes.get(id); },
    createElement(tag) { return new Element(tag); },
    createElementNS(ns, tag) { assert.equal(ns, 'http://www.w3.org/2000/svg'); return new Element(tag); }
  } });
  vm.runInContext(logic, context); vm.runInContext(ui, context);
  const rows = () => nodes.get('steps').children;
  const button = (id, direction) => rows().find(r => r.dataset.step === id).children.at(-1).children.find(b => b.dataset.direction === String(direction));
  const solve = level => {
    for (const [target, step] of Array.from(context.StorySequencer.stories[level].steps).entries()) {
      let safety = 6;
      while (rows().findIndex(r => r.dataset.step === step.id) > target) {
        assert.ok(safety-- > 0, 'UI move must change order'); button(step.id, -1).click();
      }
    }
  };
  return { n:nodes, g:context.StorySequencer, rows, button, solve, focused:() => focused };
}

test('actual UI retries, hints and every story through finish and replay', () => {
  const { n, g, rows, button, solve, focused } = mount();
  assert.equal(n.get('game').hidden, false);
  assert.equal(n.get('next').disabled, true);
  assert.equal(n.get('finish').hidden, true);
  n.get('next').click(); assert.match(n.get('count').textContent, /Story 1 of 4/);
  n.get('check').click();
  assert.match(n.get('feedback').textContent, /Not quite yet/);
  assert.equal(n.get('progress').value, 0);
  assert.equal(focused(), n.get('check'));
  n.get('hint').click(); assert.equal(n.get('feedback').textContent, g.stories[0].hint);
  for (let level = 0; level < 4; level++) {
    assert.equal(n.get('story-title').textContent, g.stories[level].title);
    assert.equal(rows().length, level + 3);
    for (const row of rows()) {
      const step = g.stories[level].steps.find(s => s.id === row.dataset.step);
      assert.equal(row.children[1].tagName, 'svg');
      assert.equal(row.children[1].attributes['aria-label'], step.alt);
      assert.equal(row.children[1].attributes.role, 'img');
      assert.ok(row.children[1].children.length >= 1, 'picture has drawn content');
      assert.ok(row.children[2].textContent.includes(step.text));
      assert.ok(button(step.id, -1).attributes['aria-label'].includes(step.text));
    }
    n.get('hint').click(); assert.equal(n.get('feedback').textContent, g.stories[level].hint);
    solve(level); n.get('check').click();
    assert.match(n.get('feedback').textContent, /You told the story in order/);
    assert.equal(n.get('progress').value, level + 1);
    assert.equal(n.get('check').disabled, true); assert.equal(n.get('hint').disabled, true);
    assert.ok(rows().every(r => r.children.at(-1).children.every(b => b.disabled)));
    assert.equal(focused(), n.get('next'));
    n.get('check').click(); assert.equal(n.get('progress').value, level + 1);
    n.get('next').click();
    assert.equal(focused(), n.get(level === 3 ? 'finish-title' : 'story-title'));
  }
  assert.equal(n.get('exercise').hidden, true); assert.equal(n.get('finish').hidden, false);
  assert.equal(n.get('score').textContent, '4 of 4 stories told');
  assert.match(n.get('result').textContent, /4 of 4/);
  n.get('restart').click();
  assert.equal(n.get('progress').value, 0); assert.equal(n.get('finish').hidden, true);
  assert.equal(n.get('exercise').hidden, false); assert.equal(n.get('feedback').textContent, '');
  assert.equal(n.get('next').disabled, true); assert.equal(n.get('check').disabled, false);
  assert.equal(focused(), n.get('story-title')); assert.equal(rows().length, 3);
  n.get('check').click(); assert.match(n.get('feedback').textContent, /Not quite yet/);
});

test('moving in both directions retains focus on the same card, including boundaries', () => {
  const { n, rows, button, focused } = mount();
  const id = rows()[1].dataset.step;
  button(id, -1).click();
  assert.equal(rows()[0].dataset.step, id); assert.equal(button(id, -1).disabled, true);
  assert.equal(focused(), button(id, 1));
  button(id, -1).click(); assert.equal(rows()[0].dataset.step, id);
  button(id, 1).click(); assert.equal(focused(), button(id, 1));
  button(id, 1).click();
  assert.equal(rows()[2].dataset.step, id); assert.equal(button(id, 1).disabled, true);
  assert.equal(focused(), button(id, -1));
  assert.match(n.get('feedback').textContent, /position 3/);
  assert.match(rows()[0].children[2].textContent, /Position 1 · Beginning/);
  assert.match(rows()[2].children[2].textContent, /Position 3 · End/);
  n.get('check').click();
  if (!n.get('check').disabled) { button(id, -1).click(); assert.match(n.get('feedback').textContent, /Check your story when you are ready/); }
});

test('every illustrated story step renders distinctly and stays inside its SVG viewport', () => {
  const { n, rows, solve } = mount();
  const pictures = new Set();
  function serialize(node) { return [node.tagName, node.attributes, node.children.map(serialize)]; }
  for (let level = 0; level < 4; level++) {
    for (const row of rows()) {
      const svg = row.children[1];
      const drawing = svg.children.map(serialize);
      pictures.add(JSON.stringify(drawing));
      for (const shape of svg.children) {
        const a = shape.attributes;
        if (shape.tagName === 'rect') {
          assert.ok(+a.x >= 0 && +a.y >= 0);
          assert.ok(+a.x + +a.width <= 120 && +a.y + +a.height <= 90);
        }
        if (shape.tagName === 'polygon') {
          for (const point of a.points.split(' ')) {
            const [x, y] = point.split(',').map(Number);
            assert.ok(x >= 0 && x <= 120 && y >= 0 && y <= 90);
          }
        }
      }
    }
    solve(level); n.get('check').click(); n.get('next').click();
  }
  assert.equal(pictures.size, 18);
});
