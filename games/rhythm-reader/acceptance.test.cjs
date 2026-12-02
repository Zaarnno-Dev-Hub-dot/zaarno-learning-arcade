'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'rhythm-reader.html'), 'utf8');
const logic = fs.readFileSync(path.join(__dirname, 'logic.js'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');
const expected = ['4', '2', '1', '0.5', '2', '3', '4', '1', 'half', 'quarter', 'eighth', 'whole', '1.5', '2.5', '4', 'quarter'];

test('page loads only the tested local scripts, with no network or storage APIs', () => {
  const scripts = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts, ['games/rhythm-reader/logic.js', 'games/rhythm-reader/ui.js']);
  scripts.forEach(file => assert.ok(fs.existsSync(path.join(root, file))));
  assert.equal((html.match(/<script\b/g) || []).length, 2);
  assert.match(html, /default-src 'none'; script-src 'self'/);
  assert.match(html, /connect-src 'none'; base-uri 'none'; form-action 'none'/);
  assert.doesNotMatch(html + logic + ui, /https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML|\beval\s*\(|\son\w+\s*=/i);
  const resources = [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(resources, ['data:,', ...scripts, 'index.html']);
});

test('accessibility and responsive rules have explicit hooks; rhythm assumptions are visible', () => {
  for (const pattern of [/:focus-visible/, /min-height:48px/, /min-width:48px/, /prefers-reduced-motion:reduce/,
    /aria-live="polite"/, /aria-atomic="true"/, /<fieldset/, /<legend/, /<noscript>/,
    /@media \(max-width:520px\)/, /quarter note equals 1 beat/, /half a beat \(0.5\)/,
    /Each small green box is half a beat/, /Tab.*Enter or Space/, /\[hidden\] \{ display:none !important/]) assert.match(html, pattern);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const attr of html.matchAll(/aria-(?:labelledby|describedby)="([^"]+)"/g)) {
    attr[1].split(' ').forEach(id => assert.ok(ids.includes(id), id));
  }
});

test('baseline tracked files including catalog are unchanged', () => {
  const result = execFileSync('git', ['diff', '--name-status', '--diff-filter=DMRTUXB', 'f14784c4a256aad303c7e0fb0d80a3de89664698', '--'], { cwd:root, encoding:'utf8' });
  assert.equal(result, '');
});

// Minimal DOM adapter: actual classic scripts execute unchanged. Not a browser:
// layout, native keyboard events, CSP enforcement and assistive tech are not simulated.
function mount() {
  const nodes = new Map();
  let focused;
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag; this.children = []; this.textContent = ''; this.hidden = false;
      this.disabled = false; this.attributes = {}; this.handlers = {}; this.dataset = {};
      this.classes = new Set();
      this.classList = { toggle: (name, on) => on ? this.classes.add(name) : this.classes.delete(name) };
    }
    setAttribute(name, value) { this.attributes[name] = value; }
    removeAttribute(name) { delete this.attributes[name]; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    addEventListener(event, fn) { this.handlers[event] = fn; }
    focus() { focused = this; }
    click() { if (!this.disabled) { this.focus(); assert.ok(this.handlers.click, 'missing click handler'); this.handlers.click(); } }
  }
  for (const m of html.matchAll(/<([a-z][a-z0-9]*)\b([^>]*\bid="([^"]+)"[^>]*)>/g)) {
    const node = new Element(m[1]);
    node.hidden = /\bhidden\b/.test(m[2]); node.disabled = /\bdisabled\b/.test(m[2]);
    nodes.set(m[3], node);
  }
  const route = html.match(/<ol class="route"[^>]*>(.*?)<\/ol>/s)[1];
  const rounds = [...route.matchAll(/<li>/g)].map(() => new Element('li'));
  const context = vm.createContext({ document: {
    getElementById(id) { assert.ok(nodes.has(id), `missing DOM id: ${id}`); return nodes.get(id); },
    createElement(tag) { return new Element(tag); },
    querySelectorAll(selector) { assert.equal(selector, '.route li'); return rounds; }
  } });
  vm.runInContext(logic, context);
  vm.runInContext(ui, context);
  return { n:nodes, rounds, focused:() => focused };
}
function descendants(node) { return [node, ...node.children.flatMap(descendants)]; }
function choose(n, answer) {
  const button = n.get('choices').children.find(b => b.dataset.answer === answer);
  assert.ok(button, `answer choice ${answer} is missing`);
  button.click(); return button;
}

test('actual UI: retry preserves focus, all four levels finish, double answers do not score, replay resets', () => {
  const { n, rounds, focused } = mount();
  assert.equal(n.get('game').hidden, false);
  assert.equal(n.get('finish').hidden, true);
  assert.equal(n.get('next').disabled, true);
  n.get('next').click();
  assert.equal(n.get('count').textContent, 'Challenge 1 of 16');
  const wrong = choose(n, '1');
  assert.equal(focused(), wrong);
  assert.ok(n.get('choices').children.includes(wrong));
  assert.match(n.get('feedback').textContent, /Try again/);
  assert.equal(n.get('score').textContent, '0 / 32 points');
  assert.equal(n.get('next').disabled, true);
  for (const [i, answer] of expected.entries()) {
    assert.equal(n.get('count').textContent, `Challenge ${i + 1} of 16`);
    assert.equal(rounds[Math.floor(i / 4)].attributes['aria-current'], 'step');
    choose(n, answer);
    assert.match(n.get('feedback').textContent, /That's it!/);
    assert.equal(n.get('progress').value, i + 1);
    assert.equal(n.get('score').textContent, `${(i + 1) * 2 - 1} / 32 points`);
    assert.ok(n.get('choices').children.every(b => b.disabled));
    assert.equal(focused(), n.get('next'));
    if ([8, 9, 10, 11, 15].includes(i)) {
      assert.equal(n.get('bar').children.at(-1).attributes['aria-label'], `Added ${answer[0].toUpperCase() + answer.slice(1)} note`);
    }
    const score = n.get('score').textContent;
    choose(n, answer);
    assert.equal(n.get('score').textContent, score);
    n.get('next').click();
    assert.equal(focused(), n.get(i === 15 ? 'finish-title' : 'prompt'));
    assert.equal(n.get('feedback').textContent, '');
  }
  assert.equal(n.get('exercise').hidden, true);
  assert.equal(n.get('finish').hidden, false);
  assert.match(n.get('result').textContent, /31 of 32/);
  assert.ok(rounds.every(r => r.classes.has('done') && !r.attributes['aria-current']));
  n.get('restart').click();
  assert.equal(n.get('finish').hidden, true);
  assert.equal(n.get('exercise').hidden, false);
  assert.equal(n.get('score').textContent, '0 / 32 points');
  assert.equal(n.get('progress').value, 0);
  assert.equal(n.get('count').textContent, 'Challenge 1 of 16');
  assert.equal(n.get('next').disabled, true);
  assert.equal(focused(), n.get('prompt'));
  assert.ok(rounds.every(r => !r.classes.has('done')));
  choose(n, '4');
  assert.equal(n.get('score').textContent, '2 / 32 points');
});

test('actual UI guide draws exact durations; no duration answer revealed on first-level tiles', () => {
  const { n } = mount();
  assert.deepEqual(n.get('note-guide').children.map(tile => descendants(tile).filter(c => c.className === 'half-beat').length), [8, 4, 2, 1]);
  assert.equal(n.get('note-guide').children.length, 4);
  for (let i = 0; i < 4; i++) {
    assert.equal(descendants(n.get('bar')).filter(c => c.className === 'duration-label').length, 0);
    assert.equal(descendants(n.get('bar')).filter(c => c.className === 'note-name').length, 1);
    choose(n, expected[i]); n.get('next').click();
  }
  assert.equal(descendants(n.get('bar')).filter(c => c.className === 'half-beat').length, 4);
  const symbols = descendants(n.get('note-guide')).filter(c => c.className && c.className.startsWith('notation '));
  assert.equal(symbols.length, 4);
  assert.ok(symbols.every(s => s.attributes['aria-hidden'] === 'true'));
});

test('actual UI supports a perfect run and repeated retries on every challenge', () => {
  for (const retries of [false, true]) {
    const { n } = mount();
    expected.forEach(answer => {
      if (retries) {
        const wrong = n.get('choices').children.find(b => b.dataset.answer !== answer);
        wrong.click(); wrong.click();
        assert.equal(n.get('next').disabled, true);
      }
      choose(n, answer); n.get('next').click();
    });
    assert.equal(n.get('score').textContent, `${retries ? 16 : 32} / 32 points`);
    assert.equal(n.get('finish').hidden, false);
  }
});
