'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const g = require('./logic.js');
const solve = state => ({ ...state, order: g.stories[state.level].steps.map(s => s.id) });

test('four original stories increase from three to six uniquely illustrated steps', () => {
  assert.deepEqual(g.stories.map(s => s.steps.length), [3, 4, 5, 6]);
  assert.equal(new Set(g.stories.flatMap(s => s.steps.map(p => p.picture))).size, 18);
  assert.equal(new Set(g.stories.flatMap(s => s.steps.map(p => p.id))).size, 18);
  for (const story of g.stories) {
    assert.ok(Object.isFrozen(story) && Object.isFrozen(story.steps));
    for (const step of story.steps) assert.ok(step.text.length && step.alt.length && Object.isFrozen(step));
  }
});

test('all levels start unsolved and preserve every step across 100 seeded shuffles', () => {
  for (let seed = 1; seed <= 100; seed++) {
    let x = seed;
    const random = () => ((x = (1664525 * x + 1013904223) >>> 0) / 4294967296);
    let state = g.createGame(random);
    for (let level = 0; level < 4; level++) {
      const ids = g.stories[level].steps.map(s => s.id);
      assert.deepEqual([...state.order].sort(), [...ids].sort());
      assert.notDeepEqual(state.order, ids);
      assert.equal(g.check(state).solved, false);
      state = g.advance(g.check(solve(state)), random);
    }
    assert.equal(state.complete, true);
  }
});

test('identity shuffle is repaired and invalid random inputs fail explicitly', () => {
  assert.notDeepEqual(g.createGame(() => 0.99999).order, g.stories[0].steps.map(s => s.id));
  for (const value of [-1, 1, NaN, Infinity]) assert.throws(() => g.createGame(() => value), RangeError);
});

test('moves swap adjacent cards immutably; edges and invalid requests do nothing', () => {
  const state = g.createGame(() => 0);
  const original = state.order.slice();
  Object.freeze(state.order); Object.freeze(state);
  const moved = g.move(state, original[1], -1);
  assert.deepEqual(moved.order, [original[1], original[0], original[2]]);
  assert.deepEqual(g.move(moved, original[1], 1).order, original);
  assert.deepEqual(state.order, original);
  for (const [id, direction] of [[original[0], -1], [original[2], 1], ['missing', 1], [original[1], 0], [original[1], '1'], [original[1], 2]]) {
    assert.equal(g.move(state, id, direction), state);
  }
});

function permutations(values) {
  if (!values.length) return [[]];
  return values.flatMap((v, i) => permutations(values.filter((_, j) => i !== j)).map(rest => [v, ...rest]));
}
test('only the intended order passes among every permutation of every story', () => {
  for (let level = 0; level < 4; level++) {
    const ids = g.stories[level].steps.map(s => s.id);
    for (const order of permutations(ids)) {
      const checked = g.check({ ...g.createGame(() => 0), level, order });
      assert.equal(checked.solved, order.every((id, i) => id === ids[i]));
      assert.equal(checked.completed, Number(checked.solved));
    }
  }
});

test('missing, duplicate, extra and unknown cards cannot pass', () => {
  const state = solve(g.createGame(() => 0)), ids = state.order;
  for (const order of [ids.slice(1), [...ids, ids[0]], [ids[0], ids[0], ids[2]], [ids[0], 'unknown', ids[2]]]) {
    assert.equal(g.check({ ...state, order }).solved, false);
  }
});

test('retry, no skipping, locked solved state, finish and clean replay', () => {
  let state = g.createGame(() => 0);
  assert.equal(g.advance(state), state);
  state = g.check(state);
  assert.equal(state.attempts, 1); assert.equal(state.completed, 0);
  for (let level = 0; level < 4; level++) {
    state = g.check(solve(state));
    assert.equal(state.completed, level + 1);
    assert.equal(g.check(state), state);
    assert.equal(g.move(state, state.order[1], -1), state);
    state = g.advance(state, () => 0);
    if (!state.complete) assert.equal(state.attempts, 0);
  }
  assert.equal(state.complete, true);
  assert.equal(g.advance(state), state);
  assert.equal(g.check(state), state);
  assert.deepEqual(g.createGame(() => 0), { level: 0, order: ['0-1', '0-2', '0-0'], solved: false, complete: false, attempts: 0, completed: 0 });
});
