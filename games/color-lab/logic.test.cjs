'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const g = require('./logic.js');
const fill = (state, recipe) => recipe.reduce(g.add, state);

test('paint model produces the three secondary colors in either order', () => {
  for (const [a, b, name, css] of [['red', 'yellow', 'Orange', 'rgb(239, 130, 40)'], ['yellow', 'blue', 'Green', 'rgb(65, 151, 83)'], ['blue', 'red', 'Purple', 'rgb(137, 77, 183)']]) {
    assert.deepEqual(g.mix([a, b]), { name, css });
    assert.deepEqual(g.mix([a, b]), g.mix([b, a]));
  }
});
test('tint, shade, same-color, empty and all paint pairs are deterministic', () => {
  assert.deepEqual(g.mix(['red', 'white']), { name: 'Pink', css: 'rgb(238, 155, 160)' });
  assert.deepEqual(g.mix(['blue', 'black']), { name: 'Dark blue', css: 'rgb(23, 50, 103)' });
  assert.equal(g.mix(['white', 'black']).name, 'Gray');
  assert.equal(g.mix([]).name, 'Empty bowl');
  for (const a of Object.keys(g.paints)) {
    assert.deepEqual(g.mix([a]), g.mix([a, a]));
    for (const b of Object.keys(g.paints)) assert.deepEqual(g.mix([a, b]), g.mix([b, a]));
  }
  for (const invalid of [null, 'red', ['red', 'blue', 'yellow'], ['__proto__'], ['constructor'], [null]]) assert.throws(() => g.mix(invalid), TypeError);
});
test('two-drop limit, locked paints and early checks cannot advance or mutate state', () => {
  const initial = g.create();
  assert.equal(g.next(initial), initial);
  assert.equal(g.check(initial), initial);
  for (const bad of ['white', 'black', '__proto__', undefined]) assert.equal(g.add(initial, bad), initial);
  const one = g.add(initial, 'red');
  assert.equal(g.check(one), one);
  const two = g.add(one, 'yellow');
  assert.equal(g.add(two, 'blue'), two);
  assert.deepEqual(initial.drops, []);
  assert.deepEqual(one.drops, ['red']);
  assert.ok(Object.isFrozen(two) && Object.isFrozen(two.drops));
  assert.throws(() => g.levels[0].recipe.push('black'), TypeError);
});
test('wrong mixes give recovery hints, no points, and cannot spam attempts', () => {
  let state = g.check(fill(g.create(), ['blue', 'blue']));
  assert.equal(state.status, 'retry');
  assert.equal(state.completed, 0);
  assert.match(state.message, /red.*yellow.*Clear/);
  assert.equal(g.check(state), state);
  assert.equal(g.next(state), state);
  state = g.clear(state);
  assert.equal(state.attempts, 1);
  state = g.check(fill(state, ['yellow', 'red']));
  assert.equal(state.completed, 1);
  assert.equal(state.attempts, 2);
});
test('every allowed two-drop recipe accepts only the intended target', () => {
  let start = g.create();
  for (const level of g.levels) {
    for (const a of level.allowed) for (const b of level.allowed) {
      const state = g.check(fill(start, [a, b]));
      const expected = [...level.recipe].sort().join('+') === [a, b].sort().join('+');
      assert.equal(state.status === 'solved', expected, `${level.target}: ${a} + ${b}`);
    }
    start = g.next(g.check(fill(start, level.recipe)));
  }
});
test('five-level win, repeated actions and replay preserve score invariants', () => {
  let state = g.create();
  for (let i = 0; i < 5; i++) {
    assert.equal(state.level, i);
    state = g.check(fill(state, [...g.levels[i].recipe].reverse()));
    assert.equal(state.completed, i + 1);
    assert.equal(g.check(state), state);
    assert.equal(g.add(state, 'red'), state);
    assert.equal(g.clear(state), state);
    state = g.next(state);
  }
  assert.equal(state.status, 'finished');
  assert.equal(state.completed, 5);
  assert.equal(state.attempts, 5);
  for (const action of [g.check, g.next, g.clear]) assert.equal(action(state), state);
  assert.equal(g.add(state, 'red'), state);
  assert.equal(g.create().completed, 0);
});
