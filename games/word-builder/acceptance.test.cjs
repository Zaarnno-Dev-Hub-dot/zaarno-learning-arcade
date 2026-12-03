'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'word-builder.html'), 'utf8');
const logic = fs.readFileSync(path.join(__dirname, 'logic.js'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');

test('only local classic scripts, no requests, storage, unsafe DOM or inline events', () => {
  const scripts = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts, ['games/word-builder/logic.js', 'games/word-builder/ui.js']);
  scripts.forEach(file => assert.ok(fs.existsSync(path.join(root, file))));
  assert.equal((html.match(/<script\b/g) || []).length, 2);
  assert.match(html, /default-src 'none'; script-src 'self'/);
  assert.match(html, /connect-src 'none'; base-uri 'none'; form-action 'none'/);
  assert.doesNotMatch(html + logic + ui, /https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML|\beval\s*\(|\son\w+\s*=/i);
  for (const [, attr, value] of html.matchAll(/\b(src|href)="([^"]+)"/g)) {
    assert.ok(value === 'data:,' || ['index.html', ...scripts].includes(value), `${attr}: ${value}`);
  }
});

test('native controls, live feedback, focus, touch targets, motion and mobile hooks', () => {
  assert.match(html, /<html lang="en">/);
  assert.match(html, /name="viewport"/);
  assert.match(html, /:focus-visible/);
  assert.match(html, /min-height:48px/);
  assert.match(html, /min-width:44px/);
  assert.match(html, /prefers-reduced-motion:reduce/);
  assert.match(html, /@media \(max-width:520px\)/);
  assert.match(html, /aria-live="polite" aria-atomic="true"/);
  assert.match(html, /<noscript>/);
  assert.match(html, /\[hidden\] \{ display:none !important;/);
  assert.match(html, /<progress[^>]+max="15"[^>]+aria-label="Words completed"/);
  assert.equal((html.match(/<fieldset\b/g) || []).length, 2);
  assert.equal((html.match(/<legend\b/g) || []).length, 2);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'no duplicate IDs');
  for (const [, refs] of html.matchAll(/aria-(?:describedby|labelledby)="([^"]+)"/g)) {
    for (const id of refs.split(' ')) assert.ok(ids.includes(id), `missing aria reference ${id}`);
  }
  for (const id of ['level', 'meaning-title', 'finish-title']) {
    assert.match(html, new RegExp(`id="${id}" tabindex="-1"`));
  }
  for (const label of ['Prefix un', 'Prefix re', 'Suffix ful', 'Suffix less', 'Suffix er']) assert.ok(html.includes(`aria-label="${label}"`));
  const buttons = [...html.matchAll(/<button\b([^>]*)>/g)];
  assert.equal(buttons.length, 10);
  assert.ok(buttons.every(m => m[1].includes('type="button"')));
});

test('pre-existing catalog and games are byte-for-byte unchanged', () => {
  const baseline = 'f14784c4a256aad303c7e0fb0d80a3de89664698';
  const git = args => execFileSync('git', args, { cwd:root, encoding:'utf8' }).trim();
  const names = git(['ls-tree', '-r', '--name-only', baseline]).split('\n');
  for (const name of names) {
    // Hash only this game's baseline source assets, never configuration or secrets.
    const current = git(['hash-object', '--no-filters', '--', name]);
    const original = git(['rev-parse', `${baseline}:${name}`]);
    assert.equal(current, original, name);
  }
});

// A deliberately small DOM adapter. Parses the actual page's elements, attributes
// and ancestry; checks visibility and disabled controls before dispatching clicks.
// It does not emulate CSS layout, a browser's native focus or screen readers.
function mount() {
  const nodes = new Map();
  const elements = [];
  const stack = [];
  let focused;
  class Element {
    constructor(tag, attrs, parent) {
      this.tag = tag; this.attributes = attrs; this.parent = parent;
      this.textContent = ''; this.hidden = 'hidden' in attrs; this.disabled = 'disabled' in attrs;
      this.value = Number(attrs.value || 0); this.handlers = {};
      this.dataset = {};
      for (const key of Object.keys(attrs)) if (key.startsWith('data-')) this.dataset[key.slice(5)] = attrs[key];
      const classes = new Set((attrs.class || '').split(' ').filter(Boolean));
      this.classList = { contains:c => classes.has(c), toggle(c, on) { if (on) classes.add(c); else classes.delete(c); } };
    }
    setAttribute(key, value) { this.attributes[key] = String(value); }
    removeAttribute(key) { delete this.attributes[key]; }
    addEventListener(event, fn) { assert.equal(this.handlers[event], undefined); this.handlers[event] = fn; }
    visible() { return !this.hidden && (!this.parent || this.parent.visible()); }
    focus() { assert.ok(this.visible(), 'cannot focus hidden element'); focused = this; }
    click() { if (!this.disabled && this.visible()) { assert.equal(this.tag, 'button'); this.handlers.click(); } }
  }
  const markup = html.replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/g, '');
  for (const [, close, rawTag, text] of markup.matchAll(/<(\/)?([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
    const tag = rawTag.toLowerCase();
    if (close) { assert.equal(stack.pop().tag, tag, 'balanced markup'); continue; }
    const attrs = {};
    for (const [, key, value] of text.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) attrs[key] = value ?? '';
    const node = new Element(tag, attrs, stack.at(-1));
    elements.push(node);
    if (attrs.id) nodes.set(attrs.id, node);
    if (!['meta', 'link', 'br', 'hr', 'img', 'input'].includes(tag)) stack.push(node);
  }
  assert.equal(stack.length, 0);
  const affixes = elements.filter(n => 'affix' in n.dataset);
  const meanings = elements.filter(n => 'meaning' in n.dataset);
  const levels = elements.filter(n => n.tag === 'li' && n.parent.classList.contains('route'));
  assert.equal(affixes.length, 5); assert.equal(meanings.length, 3); assert.equal(levels.length, 5);
  const context = vm.createContext({ document:{
    getElementById(id) { assert.ok(nodes.has(id), `missing DOM id: ${id}`); return nodes.get(id); },
    querySelectorAll(selector) {
      if (selector === '[data-affix]') return affixes;
      if (selector === '[data-meaning]') return meanings;
      if (selector === '.route li') return levels;
      throw new Error(`unsupported selector: ${selector}`);
    }
  } });
  vm.runInContext(logic, context, { filename:'logic.js' });
  vm.runInContext(ui, context, { filename:'ui.js' });
  return { nodes, affixes, meanings, levels, focused:() => focused, g:context.WordBuilder };
}

test('actual UI completes all five levels, retries both stages, locks scores and replays', () => {
  const { nodes:n, affixes, meanings, levels, focused, g } = mount();
  assert.equal(n.get('game').hidden, false);
  assert.equal(n.get('finish').hidden, true);
  assert.equal(n.get('meaning-step').hidden, true);
  assert.equal(n.get('next').disabled, true);
  n.get('next').click();
  assert.equal(n.get('count').textContent, 'Word 1 of 15');
  // Also simulate stale/dispatched events bypassing native disabled buttons.
  n.get('next').handlers.click();
  meanings[0].handlers.click();
  assert.equal(n.get('count').textContent, 'Word 1 of 15');
  assert.equal(n.get('score').textContent, '0 / 30 points');
  let expectedScore = 0;
  for (const q of g.questions) {
    assert.equal(n.get('base').textContent, q.base);
    assert.equal(n.get('clue').textContent, q.clue);
    assert.equal(n.get('count').textContent, `Word ${q.id + 1} of 15`);
    assert.equal(n.get('level').textContent, `Level ${q.level + 1}: ${g.levels[q.level].title}`);
    assert.equal(levels[q.level].attributes['aria-current'], 'step');
    assert.equal(levels.filter(l => l.attributes['aria-current']).length, 1);
    assert.ok(levels.slice(0, q.level).every(l => l.classList.contains('done')));
    assert.equal(n.get('prefix').textContent, '');
    assert.equal(n.get('suffix').textContent, '');
    if (q.id === 0) {
      affixes.find(b => b.dataset.affix === 're-').click();
      assert.match(n.get('feedback').textContent, /Try another word part/);
      assert.equal(n.get('meaning-step').hidden, true);
      assert.equal(n.get('score').textContent, '0 / 30 points');
    }
    const correctAffix = affixes.find(b => b.dataset.affix === q.affix);
    correctAffix.click();
    assert.equal(n.get('word-parts').attributes['aria-label'], `Built word: ${q.word}`);
    assert.equal(n.get('prefix').textContent, q.affix.endsWith('-') ? q.affix.slice(0, -1) : '');
    assert.equal(n.get('suffix').textContent, q.affix.startsWith('-') ? q.affix.slice(1) : '');
    assert.equal(n.get('meaning-step').hidden, false);
    assert.equal(n.get('next').disabled, true);
    assert.ok(affixes.every(b => b.disabled));
    assert.equal(correctAffix.attributes['aria-pressed'], 'true');
    assert.equal(focused(), n.get('meaning-title'));
    assert.equal(n.get('meaning-title').textContent, `2. What does ${q.word} mean?`);
    assert.deepEqual(meanings.map(b => b.textContent), Array.from(q.choices));
    n.get('next').handlers.click();
    assert.equal(n.get('count').textContent, `Word ${q.id + 1} of 15`);
    const answer = q.choices.indexOf(q.meaning);
    if (q.id < 2) {
      meanings[(answer + 1) % 3].click();
      assert.match(n.get('feedback').textContent, /Try another meaning/);
      assert.equal(n.get('next').disabled, true);
      assert.equal(n.get('score').textContent, `${expectedScore} / 30 points`);
    }
    meanings[answer].click();
    expectedScore += q.id < 2 ? 1 : 2;
    assert.equal(n.get('score').textContent, `${expectedScore} / 30 points`);
    assert.match(n.get('feedback').textContent, /You got it!/);
    assert.ok(meanings.every(b => b.disabled));
    assert.equal(n.get('progress').value, q.id + 1);
    assert.equal(focused(), n.get('next'));
    correctAffix.handlers.click();
    meanings[answer].handlers.click();
    assert.equal(n.get('score').textContent, `${expectedScore} / 30 points`);
    if (q.id === 14) assert.equal(n.get('next').textContent, 'Finish building');
    n.get('next').click();
    assert.equal(n.get('feedback').textContent, '');
    assert.equal(focused(), n.get(q.id === 14 ? 'finish-title' : 'level'));
  }
  assert.equal(n.get('exercise').hidden, true);
  assert.equal(n.get('finish').hidden, false);
  assert.equal(n.get('count').textContent, 'All 15 words built');
  assert.match(n.get('result').textContent, /15 words.*28 of 30 points/);
  assert.ok(levels.every(l => l.classList.contains('done') && !l.attributes['aria-current']));
  n.get('next').handlers.click();
  meanings[0].handlers.click();
  assert.equal(n.get('score').textContent, '28 / 30 points');
  n.get('restart').click();
  assert.equal(n.get('count').textContent, 'Word 1 of 15');
  assert.equal(n.get('score').textContent, '0 / 30 points');
  assert.equal(n.get('progress').value, 0);
  assert.equal(n.get('finish').hidden, true);
  assert.equal(n.get('exercise').hidden, false);
  assert.equal(n.get('meaning-step').hidden, true);
  assert.equal(n.get('next').disabled, true);
  assert.ok(affixes.every(b => !b.disabled && b.attributes['aria-pressed'] === 'false'));
  assert.ok(levels.every(l => !l.classList.contains('done')));
  assert.equal(levels[0].attributes['aria-current'], 'step');
  assert.equal(focused(), n.get('level'));
  affixes[0].click();
  meanings[0].click();
  assert.equal(n.get('score').textContent, '2 / 30 points');
});
