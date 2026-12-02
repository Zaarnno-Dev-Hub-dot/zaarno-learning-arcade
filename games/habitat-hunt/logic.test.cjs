'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const g = require('./logic.js');

test('four rounds cover 17 unique animals, five habitats, hints and facts', () => {
  assert.equal(g.levels.length, 4);
  const ids = g.levels.flatMap(level => level.animals);
  assert.equal(ids.length, 17);
  assert.equal(new Set(ids).size, 17);
  assert.deepEqual([...ids].sort(), g.animals.map(a => a.id).sort());
  assert.deepEqual(g.habitats.map(h => h.id), ['ocean', 'forest', 'desert', 'arctic', 'grassland']);
  for (const a of g.animals) {
    assert.ok(g.habitats.some(h => h.id === a.habitat));
    assert.ok(a.name.length > 3 && a.hint.length > 25 && a.fact.length > 35);
    assert.ok(Object.isFrozen(a));
  }
  assert.equal(new Set(g.animals.map(a => a.fact)).size, 17);
});

test('unselected, unknown, out-of-round and premature actions are no-ops', () => {
  const state = g.createGame();
  for (const id of ['unknown', '__proto__', 'lion', null, undefined]) assert.equal(g.select(state, id), state);
  assert.equal(g.place(state, 'ocean').state, state);
  assert.equal(g.advance(state), state);
  const selected = g.select(state, 'dolphin');
  assert.equal(g.place(selected, 'unknown').state, selected);
  assert.equal(g.place(selected, '__proto__').kind, 'ignored');
  assert.equal(g.clearSelection(state), state);
});

test('every animal rejects all four wrong habitats, keeps selection, then accepts its best match', () => {
  let state = g.createGame();
  for (const level of g.levels) {
    for (const id of level.animals) {
      const a = g.animal(id);
      state = g.select(state, id);
      for (const home of g.habitats.filter(h => h.id !== a.habitat)) {
        const before = JSON.stringify(state);
        const result = g.place(state, home.id);
        assert.equal(result.kind, 'retry');
        assert.equal(result.state.selected, id);
        assert.equal(result.state.collected.length, state.collected.length);
        assert.equal(result.state.attempts, state.attempts + 1);
        assert.equal(JSON.stringify(state), before, 'input state must not mutate');
        state = result.state;
      }
      const result = g.place(state, a.habitat);
      assert.equal(result.kind, 'correct');
      assert.equal(result.state.selected, null);
      assert.equal(result.state.collected.at(-1), id);
      state = result.state;
      assert.equal(g.select(state, id), state, 'placed animal cannot be selected twice');
      assert.equal(g.place(state, a.habitat).state, state);
    }
    assert.equal(g.roundComplete(state), true);
    const before = state;
    state = g.advance(state);
    assert.equal(state.collected.length, before.collected.length);
    if (!state.complete) assert.deepEqual(state.placed, []);
  }
  assert.equal(state.complete, true);
  assert.equal(state.collected.length, 17);
  assert.equal(state.attempts, 85);
  assert.equal(g.advance(state), state);
  assert.equal(g.select(state, 'lion'), state);
  assert.equal(g.place(state, 'grassland').state, state);
});

test('any order is allowed; clearing and replay are independent and do not erase earned facts', () => {
  let state = g.select(g.createGame(), 'fennec');
  state = g.place(state, 'desert').state;
  state = g.select(state, 'dolphin');
  const cleared = g.clearSelection(state);
  assert.equal(cleared.selected, null);
  assert.deepEqual(cleared.collected, ['fennec']);
  assert.equal(state.selected, 'dolphin');
  const replay = g.createGame();
  replay.collected.push('test');
  assert.deepEqual(g.createGame().collected, []);
  assert.equal(g.advance(cleared), cleared);
});
