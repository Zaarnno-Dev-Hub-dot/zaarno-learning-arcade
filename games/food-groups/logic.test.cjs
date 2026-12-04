'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const g = require('./logic.js');

// Expected classifications are independent of the exported answer data.
const answers = { apple:'fruit', banana:'fruit', orange:'fruit', carrot:'vegetable', broccoli:'vegetable', spinach:'vegetable', rice:'grain', bread:'grain', oats:'grain', egg:'protein', tofu:'protein', lentils:'protein', milk:'dairy', yogurt:'dairy', soy:'dairy' };
function plateRound(api = g) {
  let state = api.createGame();
  for (let i = 0; i < 13; i++) {
    const food = api.currentFood(state);
    state = api.sortFood(state, answers[food.id]);
    assert.equal(state.solved, true, food.id);
    state = api.advance(state);
  }
  return state;
}

test('four levels cover five groups with available, unambiguous examples', () => {
  assert.equal(g.levels.length, 4);
  assert.equal(g.foods.length, Object.keys(answers).length);
  assert.equal(new Set(g.foods.map(f => f.id)).size, g.foods.length);
  g.foods.forEach(f => assert.equal(f.group, answers[f.id], f.id));
  for (const level of g.levels) {
    level.foodIds.forEach(id => assert.ok(level.groupIds.includes(answers[id])));
    assert.ok(Object.isFrozen(level.foodIds));
  }
  assert.equal(g.levels.slice(0, 3).reduce((n, l) => n + l.foodIds.length, 0), 13);
  for (const group of g.groups) {
    assert.equal(g.levels[3].foodIds.filter(id => answers[id] === group.id).length, 2);
  }
});

test('fresh games are independent and immutable', () => {
  const a = g.createGame(), b = g.createGame();
  assert.notEqual(a, b);
  assert.notEqual(a.plate, b.plate);
  assert.ok(Object.isFrozen(a));
  assert.ok(Object.isFrozen(a.plate));
  assert.throws(() => { a.plate.fruit = 'apple'; }, TypeError);
  assert.throws(() => { g.foods[0].group = 'grain'; }, TypeError);
  assert.equal(a.sorted, 0);
  assert.equal(g.currentFood(a).id, 'apple');
});

test('wrong answers retry without progress; correct answers count exactly once', () => {
  const initial = g.createGame();
  const retry = g.sortFood(initial, 'vegetable');
  assert.equal(retry.feedback, 'retry');
  assert.equal(retry.sorted, 0);
  assert.equal(retry.solved, false);
  assert.equal(g.advance(retry), retry);
  let state = retry;
  for (let i = 0; i < 30; i++) state = g.sortFood(state, 'vegetable');
  assert.equal(state.sorted, 0);
  state = g.sortFood(state, 'fruit');
  assert.equal(state.sorted, 1);
  assert.equal(state.solved, true);
  assert.equal(g.sortFood(state, 'fruit'), state);
  assert.equal(g.sortFood(state, 'vegetable'), state);
  assert.equal(initial.sorted, 0);
});

test('unknown, unavailable and wrong-mode actions are no-ops', () => {
  const state = g.createGame();
  for (const id of ['bogus', 'grain', '__proto__', 'constructor', null, undefined, 0]) assert.equal(g.sortFood(state, id), state);
  assert.equal(g.chooseFood(state, 'apple'), state);
  assert.equal(g.removeGroup(state, 'fruit'), state);
  assert.equal(g.checkPlate(state), state);
  const plate = plateRound();
  for (const id of ['milk', 'bogus', '__proto__', 'constructor', null, undefined]) assert.equal(g.chooseFood(plate, id), plate);
  assert.equal(g.sortFood(plate, 'fruit'), plate);
  assert.equal(g.removeGroup(plate, 'fruit'), plate);
  assert.equal(g.advance(plate), plate);
});

test('all sorting rounds transition exactly at 4, 8 and 13 correct answers', () => {
  let state = g.createGame();
  for (let i = 0; i < 13; i++) {
    assert.equal(state.level, i < 4 ? 0 : i < 8 ? 1 : 2);
    const old = state;
    state = g.sortFood(state, answers[g.currentFood(state).id]);
    assert.equal(state.sorted, i + 1);
    assert.equal(old.sorted, i);
    state = g.advance(state);
    assert.equal(state.feedback, '');
    assert.equal(state.solved, false);
  }
  assert.equal(state.level, 3);
  assert.equal(state.index, 0);
  assert.equal(g.currentFood(state), null);
});

test('plate feedback identifies missing groups and cannot unlock an incomplete plate', () => {
  let state = plateRound();
  assert.deepEqual(g.missingGroups(state).map(x => x.id), ['fruit', 'vegetable', 'grain', 'protein', 'dairy']);
  state = g.checkPlate(state);
  assert.equal(state.feedback, 'missing');
  assert.equal(state.solved, false);
  state = g.chooseFood(state, 'apple');
  state = g.checkPlate(state);
  assert.equal(g.missingGroups(state).length, 4);
  assert.equal(state.solved, false);
  assert.equal(g.advance(state), state);
});

test('plate choice replaces only its own group; removal permits another choice', () => {
  let state = g.chooseFood(plateRound(), 'apple');
  state = g.chooseFood(state, 'rice');
  const before = state;
  state = g.chooseFood(state, 'banana');
  assert.deepEqual(state.plate, { fruit:'banana', grain:'rice' });
  assert.deepEqual(before.plate, { fruit:'apple', grain:'rice' });
  assert.equal(g.chooseFood(state, 'banana'), state);
  const filled = state;
  state = g.removeGroup(state, 'fruit');
  assert.deepEqual(state.plate, { grain:'rice' });
  assert.equal(state.lastFood, 'banana');
  assert.equal(state.feedback, 'removed');
  assert.equal(filled.plate.fruit, 'banana');
  for (const id of ['constructor', '__proto__', 'bogus']) assert.equal(g.removeGroup(state, id), state);
});

test('every one of 32 pantry combinations is accepted; omitting each group is rejected', () => {
  const alternatives = [['apple','banana'], ['carrot','broccoli'], ['rice','bread'], ['tofu','egg'], ['yogurt','soy']];
  for (let mask = 0; mask < 32; mask++) {
    let state = plateRound();
    alternatives.forEach((pair, i) => { state = g.chooseFood(state, pair[(mask >> i) & 1]); });
    assert.equal(state.solved, false, 'explicit check is required');
    for (const group of g.groups) {
      const incomplete = g.checkPlate(g.removeGroup(state, group.id));
      assert.equal(incomplete.solved, false, `${mask} without ${group.id}`);
      assert.equal(g.missingGroups(incomplete)[0].id, group.id);
    }
    state = g.checkPlate(state);
    assert.equal(state.solved, true, String(mask));
    assert.equal(state.feedback, 'balanced');
    assert.equal(g.chooseFood(state, 'apple'), state);
    assert.equal(g.removeGroup(state, 'fruit'), state);
    assert.equal(g.checkPlate(state), state);
    const done = g.advance(state);
    assert.equal(done.complete, true);
    assert.equal(done.sorted, 13);
    assert.equal(g.advance(done), done);
    assert.equal(g.currentFood(done), null);
    assert.equal(g.sortFood(done, 'fruit'), done);
    assert.equal(g.chooseFood(done, 'banana'), done);
    assert.equal(g.removeGroup(done, 'fruit'), done);
    assert.equal(g.checkPlate(done), done);
  }
});

test('negative control: altered classification is caught by the independent answer oracle', () => {
  const source = fs.readFileSync(require.resolve('./logic.js'), 'utf8');
  const mutation = source.replace("['apple', 'Apple', 'fruit']", "['apple', 'Apple', 'vegetable']");
  assert.notEqual(source, mutation);
  const context = vm.createContext({});
  vm.runInContext(mutation, context);
  assert.throws(() => plateRound(context.PlatePlanner), /apple/);
});
