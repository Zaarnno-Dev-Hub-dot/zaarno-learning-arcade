'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const g = require('./logic.js');
const expected = [[3, 1, 2], [2, 5, 1], [6, 0, 3], [4, 7, 10]];

test('four fixed surveys have unique extrema, zero, five and ten; immutable content', () => {
  assert.equal(g.levels.length, 4);
  g.levels.forEach((level, i) => {
    assert.deepEqual(level.counts, expected[i]);
    assert.deepEqual(g.bugs.map(b => level.sightings.filter(id => id === b.id).length), expected[i]);
    assert.equal(new Set(level.counts).size, 3);
    assert.ok(Object.isFrozen(level) && Object.isFrozen(level.counts) && Object.isFrozen(level.sightings));
  });
});
test('tally groups preserve each count, including empty, five and ten', () => {
  for (let count = 0; count <= 10; count++) {
    const groups = g.tallyGroups(count);
    assert.equal(groups.reduce((a, b) => a + b, 0), count);
    assert.ok(groups.every(n => n > 0 && n <= 5));
  }
  assert.deepEqual(g.tallyGroups(0), []);
  assert.deepEqual(g.tallyGroups(5), [5]);
  assert.deepEqual(g.tallyGroups(6), [5, 1]);
  assert.deepEqual(g.tallyGroups(10), [5, 5]);
  for (const n of [-1, 11, 1.5, '5', null, NaN, Infinity]) assert.throws(() => g.tallyGroups(n), RangeError);
});
test('difference answers use every button position instead of a fixed middle answer', () => {
  const positions = g.levels.map((_, level) => {
    const question = g.currentQuestion({ phase: 'quiz', level, question: 2 });
    return question.options.findIndex(option => option.value === question.answer);
  });
  assert.deepEqual([...new Set(positions)].sort(), [0, 1, 2], `answer positions: ${positions}`);
});
test('complete survey cycle: wrong choices, immutable state, chart questions, guarded progress, replay', () => {
  let state = g.createGame();
  const initial = state;
  for (let level = 0; level < 4; level++) {
    assert.equal(state.level, level);
    assert.deepEqual(state.counts, [0, 0, 0]);
    assert.equal(g.currentQuestion(state), null);
    for (const id of g.levels[level].sightings) {
      const previous = state;
      assert.equal(g.advance(state), state);
      assert.equal(g.answer(state, 'glow'), state);
      assert.equal(g.record(state, 'unknown'), state);
      assert.equal(g.record(state, g.bugs.find(b => b.id !== id).id), state);
      assert.equal(g.currentSighting(state).id, id);
      state = g.record(state, id);
      assert.equal(state.cursor, previous.cursor + 1);
      assert.equal(previous.counts.reduce((a, b) => a + b, 0), previous.cursor);
      assert.equal(state.counts.reduce((a, b) => a + b, 0), state.cursor);
      assert.ok(Object.isFrozen(state) && Object.isFrozen(state.counts));
    }
    assert.deepEqual(state.counts, expected[level]);
    assert.equal(state.phase, 'quiz');
    assert.equal(g.currentSighting(state), null);
    assert.equal(g.record(state, 'glow'), state);
    const sorted = expected[level].map((count, i) => ({ count, id: g.bugs[i].id })).sort((a, b) => a.count - b.count);
    const answers = [sorted[2].id, sorted[0].id, String(sorted[2].count - sorted[0].count)];
    for (let q = 0; q < 3; q++) {
      const question = g.currentQuestion(state);
      assert.equal(question.answer, answers[q]);
      assert.equal(new Set(question.options.map(o => o.value)).size, 3);
      assert.equal(question.options.filter(o => o.value === question.answer).length, 1);
      assert.equal(g.advance(state), state);
      for (const value of ['', null, undefined, {}, 'bad', ...question.options.filter(o => o.value !== question.answer).map(o => o.value)]) {
        assert.equal(g.answer(state, value), state);
      }
      state = g.answer(state, answers[q]);
      assert.equal(state.score, level * 3 + q + 1);
      assert.equal(g.answer(state, answers[q]), state, 'duplicate answer cannot award twice');
      state = g.advance(state);
    }
  }
  assert.equal(state.phase, 'complete');
  assert.equal(state.score, 12);
  assert.equal(g.currentQuestion(state), null);
  assert.equal(g.currentSighting(state), null);
  assert.equal(g.advance(state), state);
  assert.equal(g.record(state, 'glow'), state);
  assert.equal(g.answer(state, '6'), state);
  assert.deepEqual(g.createGame(), initial);
});
