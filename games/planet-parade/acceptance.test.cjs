'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'planet-parade.html'), 'utf8');
const logic = fs.readFileSync(path.join(__dirname, 'logic.js'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');
const order = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];
const answers = [...order, ...order, 'Jupiter', 'Venus', 'Saturn', 'Mars'];
const routeMarkup = html.match(/<ol class="route"[^>]*>([\s\S]*?)<\/ol>/)?.[1] || '';
const routeLabels = [...routeMarkup.matchAll(/<li>([^<]+)<\/li>/g)].map(m => m[1]);

test('local classic scripts load in order; no network, storage or unsafe DOM APIs', () => {
  const scripts = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts, ['games/planet-parade/logic.js', 'games/planet-parade/ui.js']);
  assert.equal((html.match(/<script\b/g) || []).length, 2);
  scripts.forEach(file => assert.ok(fs.existsSync(path.join(root, file))));
  assert.match(html, /default-src 'none'; script-src 'self'/);
  assert.match(html, /connect-src 'none'; base-uri 'none'; form-action 'none'/);
  assert.doesNotMatch(html + logic + ui, /https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML|\beval\s*\(|\son\w+\s*=/i);
  for (const [, target] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (!target.startsWith('data:')) assert.ok(fs.existsSync(path.join(root, target)), target);
  }
});

test('native keyboard controls, touch sizes, feedback, guide and motion preference exist', () => {
  assert.deepEqual(routeLabels, ['1. Inner four', '2. Outer four', '3. All eight', '4. Planet clues']);
  const names = [...html.matchAll(/<button type="button" data-planet="([^"]+)">/g)].map(m => m[1]);
  assert.deepEqual(names.slice().sort(), order.slice().sort());
  for (const name of names) assert.match(html, new RegExp(`</span>${name}</button>`));
  assert.match(html, /:focus-visible/);
  assert.match(html, /min-height:48px/);
  assert.match(html, /min-width:44px/);
  assert.match(html, /prefers-reduced-motion:reduce/);
  assert.match(html, /aria-live="polite" aria-atomic="true"/);
  assert.match(html, /<fieldset aria-describedby="question"><legend>/);
  assert.match(html, /id="question"[^>]*tabindex="-1"/);
  assert.match(html, /id="finish-title"[^>]*tabindex="-1"/);
  assert.match(html, /<noscript>/);
  assert.match(html, /<details>[\s\S]*<summary>/);
  assert.match(html, /@media \(max-width:520px\)/);
  assert.match(html, /id="progress" value="0" max="20"/);
  assert.match(html, /Pluto is a dwarf planet/);
  assert.match(html, /sizes, colors and spacing are simplified/);
});

test('every baseline file including catalog and narrator stays byte-for-byte unchanged', () => {
  const baseline = 'f14784c4a256aad303c7e0fb0d80a3de89664698';
  const git = args => execFileSync('git', args, { cwd:root, maxBuffer:10*1024*1024 });
  const names = git(['ls-tree', '-r', '--name-only', baseline]).toString().trim().split('\n');
  assert.ok(names.includes('index.html'));
  for (const name of names) assert.deepEqual(fs.readFileSync(path.join(root, name)), git(['show', `${baseline}:${name}`]), name);
});

// Executes the shipped scripts in an intentionally minimal DOM adapter.
// Native layout, browser focus mechanics, CSP enforcement and assistive technology
// are NOT emulated or claimed. IDs and planet controls are derived from the HTML.
function mount() {
  const nodes = new Map();
  let focused;
  class Element {
    constructor() {
      this.textContent = ''; this.hidden = false; this.disabled = false;
      this.attributes = {}; this.handlers = {}; this.children = [];
      const classes = new Set();
      this.classList = { toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); }, contains:name => classes.has(name) };
    }
    setAttribute(key, value) { this.attributes[key] = value; }
    removeAttribute(key) { delete this.attributes[key]; }
    addEventListener(event, fn) { this.handlers[event] = fn; }
    replaceChildren(...children) { this.children = children; }
    focus() { assert.equal(this.hidden, false); focused = this; }
    click() { if (!this.disabled && !this.hidden) this.handlers.click(); }
  }
  for (const [, id] of html.matchAll(/\bid="([^"]+)"/g)) {
    assert.ok(!nodes.has(id), `duplicate id: ${id}`);
    nodes.set(id, new Element());
  }
  const buttons = [...html.matchAll(/data-planet="([^"]+)"/g)].map(m => Object.assign(new Element(), { dataset:{ planet:m[1] } }));
  const rounds = routeLabels.map(textContent => Object.assign(new Element(), { textContent }));
  const context = vm.createContext({ document:{
    getElementById(id) { assert.ok(nodes.has(id), `missing DOM id: ${id}`); return nodes.get(id); },
    createElement(tag) { assert.equal(tag, 'li'); return new Element(); },
    querySelectorAll(selector) { if (selector === '[data-planet]') return buttons; if (selector === '.route li') return rounds; throw new Error(selector); }
  } });
  vm.runInContext(logic, context);
  vm.runInContext(ui, context);
  return { nodes, buttons, rounds, focused:() => focused };
}

for (const retry of [false, true]) test(`actual scripts: complete all four rounds, finish and replay; retries=${retry}`, () => {
  const { nodes:n, buttons, rounds, focused } = mount();
  const choose = name => buttons.find(b => b.dataset.planet === name);
  assert.equal(n.get('game').hidden, false);
  assert.equal(n.get('finish').hidden, true);
  assert.equal(n.get('next').disabled, true);
  n.get('next').click();
  assert.equal(n.get('count').textContent, '0 of 20 discoveries');
  assert.equal(buttons.filter(b => !b.hidden).length, 4);
  assert.equal(choose('Jupiter').hidden, true);
  let points = 0;
  answers.forEach((answer, index) => {
    const round = index < 4 ? 0 : index < 8 ? 1 : index < 16 ? 2 : 3;
    const slot = index < 4 ? index : index < 8 ? index - 4 : index < 16 ? index - 8 : index - 16;
    assert.equal(rounds[round].attributes['aria-current'], 'step');
    assert.equal(n.get('parade').children.length, round === 2 ? 8 : 4);
    assert.equal(n.get('parade').children.filter(node => node.classList.contains('placed')).length, slot);
    assert.equal(choose(answer).hidden, false);
    assert.equal(choose(answer).disabled, false);
    assert.equal(buttons.filter(b => !b.hidden).length, round < 2 ? 4 : 8);
    if (retry) {
      // The last slot of an ordering round has only one unplaced choice.
      const wrong = buttons.find(b => !b.hidden && !b.disabled && b.dataset.planet !== answer);
      if (wrong) {
        const question = n.get('question').textContent;
        wrong.click();
        assert.match(n.get('feedback').textContent, /Try another planet/);
        assert.equal(n.get('question').textContent, question);
        assert.equal(n.get('score').textContent, `${points} / 40 points`);
        assert.equal(n.get('next').disabled, true);
        points -= 1;
      }
    }
    choose(answer).click();
    points += 2;
    assert.match(n.get('feedback').textContent, /You got it!/);
    assert.equal(n.get('score').textContent, `${points} / 40 points`);
    assert.equal(n.get('progress').value, index + 1);
    assert.equal(n.get('parade').children[slot].textContent.split('. ')[1], answer);
    assert.ok(buttons.every(b => b.hidden || b.disabled));
    assert.equal(focused(), n.get('next'));
    choose(answer).click();
    assert.equal(n.get('score').textContent, `${points} / 40 points`);
    if ([3, 7, 15].includes(index)) assert.equal(n.get('next').textContent, 'Next round');
    if (index === 19) assert.equal(n.get('next').textContent, 'Finish parade');
    n.get('next').click();
    if (index < 19) {
      assert.equal(focused(), n.get('question'));
      assert.equal(n.get('feedback').textContent, '');
      assert.equal(n.get('next').disabled, true);
      if (round < 3 && ![3, 7, 15].includes(index)) assert.equal(choose(answer).disabled, true);
    }
  });
  assert.equal(n.get('exercise').hidden, true);
  assert.equal(n.get('finish').hidden, false);
  assert.equal(focused(), n.get('finish-title'));
  assert.equal(n.get('score').textContent, retry ? '23 / 40 points' : '40 / 40 points');
  assert.match(n.get('finish-score').textContent, /placed all eight planets and solved four planet clues/);
  assert.ok(rounds.every(r => !r.attributes['aria-current'] && r.classList.contains('done')));
  n.get('restart').click();
  assert.equal(n.get('score').textContent, '0 / 40 points');
  assert.equal(n.get('progress').value, 0);
  assert.equal(n.get('finish').hidden, true);
  assert.equal(n.get('exercise').hidden, false);
  assert.equal(n.get('next').disabled, true);
  assert.equal(n.get('feedback').textContent, '');
  assert.equal(focused(), n.get('question'));
  assert.equal(n.get('parade').children.filter(node => node.classList.contains('placed')).length, 0);
  assert.ok(rounds.every(r => !r.classList.contains('done')));
  assert.ok(buttons.filter(b => !b.hidden).every(b => !b.disabled));
});

test('restart during a retry or solved question clears progress, score and feedback', () => {
  const { nodes:n, buttons } = mount();
  const click = name => buttons.find(b => b.dataset.planet === name).click();
  click('Mars');
  n.get('restart').click();
  click('Mercury');
  assert.equal(n.get('score').textContent, '2 / 40 points');
  n.get('restart').click();
  assert.equal(n.get('score').textContent, '0 / 40 points');
  assert.equal(n.get('next').disabled, true);
  assert.equal(n.get('feedback').textContent, '');
});
