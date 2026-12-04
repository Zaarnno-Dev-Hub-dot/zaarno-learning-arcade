'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname,'../..');
const html = fs.readFileSync(path.join(root,'shape-shifter.html'),'utf8');
const logic = fs.readFileSync(path.join(__dirname,'logic.js'),'utf8');
const ui = fs.readFileSync(path.join(__dirname,'ui.js'),'utf8');

test('local ordered classic scripts, restrictive CSP and no network, tracking or unsafe DOM APIs', () => {
  const scripts = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"><\/script>/g)].map(m => m[1]);
  assert.deepEqual(scripts,['games/shape-shifter/logic.js','games/shape-shifter/ui.js']);
  scripts.forEach(file => assert.ok(fs.existsSync(path.join(root,file))));
  assert.equal((html.match(/<script\b/g) || []).length,2);
  assert.match(html,/default-src 'none'; script-src 'self'/);
  assert.match(html,/connect-src 'none'; base-uri 'none'; form-action 'none'/);
  // SVG namespace syntax is not needed: all SVG nodes are in the local HTML.
  assert.doesNotMatch(html+logic+ui,/https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML|\beval\s*\(|\son\w+\s*=/i);
});
test('native keyboard controls, minimum tap targets, responsive layout and accessible descriptions exist', () => {
  assert.equal((html.match(/data-shape=/g) || []).length,4);
  for (const token of [':focus-visible','min-height:48px','min-width:48px','prefers-reduced-motion:reduce','aria-live="polite"','<fieldset','<legend','<noscript>','@media (max-width:680px)','aria-labelledby="board-title board-description"']) assert.ok(html.includes(token),token);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size,ids.length,'unique IDs');
  for (const match of html.matchAll(/aria-(?:describedby|labelledby)="([^"]+)"/g)) for (const id of match[1].split(' ')) assert.ok(ids.includes(id),id);
  assert.equal((html.match(/<button\b/g) || []).length,(html.match(/<button type="button"/g) || []).length);
});
test('catalog and every tracked baseline file remain byte-identical', () => {
  const baseline = 'f14784c4a256aad303c7e0fb0d80a3de89664698';
  const names = execFileSync('git',['ls-tree','-r','--name-only',baseline],{cwd:root,encoding:'utf8'}).trim().split('\n');
  for (const name of names) {
    const original = execFileSync('git',['show',`${baseline}:${name}`],{cwd:root,maxBuffer:10*1024*1024});
    assert.deepEqual(fs.readFileSync(path.join(root,name)),original,name);
  }
});

// This small adapter executes the shipped scripts. It checks state and event wiring;
// it does not emulate layout, native keyboard events, CSP or screen-reader speech.
function mount() {
  const nodes = new Map();
  let focused;
  class Element {
    constructor(attrs = '') {
      this.textContent = ''; this.handlers = {}; this.attributes = {};
      if (/\bhidden\b/.test(attrs)) this.attributes.hidden = '';
      // SVG has no HTMLElement.hidden reflection; assigning .hidden is only an expando.
      if (!/^<(?:svg|polygon|title|desc)\b/.test(attrs)) Object.defineProperty(this,'hidden',{
        get:() => this.hasAttribute('hidden'),
        set:value => { if (value) this.setAttribute('hidden',''); else this.removeAttribute('hidden'); }
      });
      this.disabled = /\bdisabled\b/.test(attrs);
    }
    setAttribute(k,v) { this.attributes[k] = String(v); }
    removeAttribute(k) { delete this.attributes[k]; }
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes,k); }
    addEventListener(event,fn) { this.handlers[event] = fn; }
    focus() { focused = this; }
    click() { if (!this.disabled) { assert.equal(typeof this.handlers.click,'function'); this.handlers.click(); } }
  }
  for (const m of html.matchAll(/<[^>]+\bid="([^"]+)"[^>]*>/g)) nodes.set(m[1],new Element(m[0]));
  const buttons = [...html.matchAll(/data-shape="([^"]+)"/g)].map(m => Object.assign(new Element(),{ dataset:{shape:m[1]} }));
  const routes = Array.from({length:4},() => new Element());
  const context = vm.createContext({document:{
    getElementById(id) { assert.ok(nodes.has(id),`missing DOM id ${id}`); return nodes.get(id); },
    querySelectorAll(selector) {
      if (selector === '[data-shape]') return buttons;
      if (selector === '.route li') return routes;
      throw new Error(`Unexpected selector: ${selector}`);
    }
  }});
  vm.runInContext(logic,context); vm.runInContext(ui,context);
  return {n:nodes,buttons,routes,g:context.ShapeShifter,focused:() => focused};
}
const clickShape = (app,id) => app.buttons.find(b => b.dataset.shape === id).click();
function solve(app,p) {
  clickShape(app,p.shape);
  if (p.flipped) app.n.get('flip').click();
  for (let i=0;i<p.turns;i++) app.n.get('rotate').click();
  app.n.get('check').click();
}
test('real UI handles all puzzles, wrong shape, progress, placed house, finish and replay', () => {
  const app = mount(), {n,g,routes,buttons,focused} = app;
  assert.equal(n.get('game').hidden,false);
  for (const id of ['check','rotate','flip','reset','next']) assert.equal(n.get(id).disabled,true);
  n.get('next').click(); assert.equal(n.get('count').textContent,'Shape 1 of 8');
  clickShape(app,'rectangle'); n.get('check').click();
  assert.match(n.get('feedback').textContent,/Try another shape/);
  assert.equal(n.get('score').textContent,'0 / 16 points');
  for (let i=0;i<8;i++) {
    const p = g.puzzles[i];
    assert.equal(n.get('clue').textContent,p.clue);
    assert.equal(routes[p.level].attributes['aria-current'],'step');
    assert.equal(n.get('house-base').hasAttribute('hidden'),i !== 7);
    n.get('hint').click(); assert.match(n.get('feedback').textContent,/One way to fit/);
    solve(app,p);
    assert.match(n.get('feedback').textContent,/It fits!/);
    assert.equal(n.get('progress').value,i+1);
    assert.equal(n.get('piece').attributes.class,'placed');
    assert.equal(n.get('piece').hasAttribute('hidden'),false);
    assert.equal(n.get('piece').attributes.points,n.get('target').attributes.points);
    assert.ok(buttons.every(b => b.disabled));
    assert.equal(n.get('hint').disabled,true);
    assert.equal(focused(),n.get('next'));
    const score = n.get('score').textContent;
    n.get('check').click(); n.get('rotate').click(); assert.equal(n.get('score').textContent,score);
    n.get('next').click();
    assert.equal(focused(),n.get(i === 7 ? 'finish-title' : 'level'));
  }
  assert.equal(n.get('exercise').hidden,true); assert.equal(n.get('finish').hidden,false);
  assert.equal(n.get('count').textContent,'All 8 shapes fitted');
  assert.equal(n.get('score').textContent,'15 / 16 points');
  assert.equal(n.get('house-base').attributes.points,'128,113 192,113 192,177 128,177');
  assert.equal(n.get('target').attributes.points,'124,113 160,49 196,113');
  assert.ok(routes.every(r => !r.attributes['aria-current']));
  n.get('restart').click();
  assert.equal(n.get('score').textContent,'0 / 16 points'); assert.equal(n.get('progress').value,0);
  assert.equal(n.get('finish').hidden,true); assert.equal(n.get('exercise').hidden,false);
  assert.equal(n.get('piece').hasAttribute('hidden'),true); assert.equal(n.get('house-base').hasAttribute('hidden'),true);
  assert.equal(n.get('feedback').textContent,''); assert.equal(focused(),n.get('level'));
  assert.ok(buttons.every(b => !b.disabled && b.attributes['aria-pressed'] === 'false'));
});
test('actual rotation, reflection, reset and selection handlers change the visible polygon and text', () => {
  const app = mount(), {n,buttons} = app;
  clickShape(app,'parallelogram');
  assert.equal(buttons[3].attributes['aria-pressed'],'true');
  assert.equal(n.get('piece').attributes.points,'120,84 178,84 200,136 142,136');
  assert.equal(n.get('piece').hasAttribute('hidden'),false,'valid polygon must become visible after selection');
  n.get('rotate').click();
  assert.equal(n.get('piece').attributes.points,'186,70 186,128 134,150 134,92');
  n.get('flip').click();
  assert.equal(n.get('piece').attributes.points,'134,70 134,128 186,150 186,92');
  assert.match(n.get('pose').textContent,/flipped.*3 clockwise quarter turns/);
  assert.match(n.get('board-description').textContent,/Your piece: Slanted parallelogram/);
  n.get('reset').click();
  assert.equal(n.get('piece').attributes.points,'120,84 178,84 200,136 142,136');
  clickShape(app,'triangle');
  assert.equal(buttons[3].attributes['aria-pressed'],'false');
  assert.equal(n.get('piece').attributes.points,'124,138 160,74 196,138');
});
test('right shape in wrong pose stays playable; hint leads to a matching pose without losing progress', () => {
  const app = mount(), {n,g} = app;
  for (let i=0;i<2;i++) { solve(app,g.puzzles[i]); n.get('next').click(); }
  clickShape(app,'rectangle'); n.get('check').click();
  assert.match(n.get('feedback').textContent,/Right shape!/);
  assert.equal(n.get('next').disabled,true); assert.equal(n.get('progress').value,2);
  n.get('hint').click(); assert.match(n.get('feedback').textContent,/turn clockwise 1 quarter turns/);
  n.get('rotate').click(); n.get('check').click();
  assert.equal(n.get('score').textContent,'5 / 16 points');
  assert.equal(n.get('progress').value,3); assert.equal(n.get('next').disabled,false);
});
