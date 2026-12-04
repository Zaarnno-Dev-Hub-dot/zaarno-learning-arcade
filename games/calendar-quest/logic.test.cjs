'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const g = require('./logic.js');

test('four balanced rounds have unambiguous choices and immutable lesson data', () => {
  assert.equal(g.levels.length, 4);
  assert.equal(g.questions.length, 16);
  assert.equal(g.maxScore, 32);
  for (let level = 0; level < 4; level++) assert.equal(g.questions.filter(q => q.level === level).length, 4);
  g.questions.forEach((q, id) => {
    assert.equal(q.id, id);
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.equal(q.options.filter(a => a === q.answer).length, 1);
    assert.ok(q.prompt.length && q.explanation.length);
    assert.ok(Object.isFrozen(q) && Object.isFrozen(q.options));
  });
  assert.throws(() => { g.questions[0].answer = 'wrong'; }, TypeError);
});

test('answers match an independent lesson oracle, including wraparound and reverse lookup', () => {
  assert.deepEqual(g.questions.map(q => q.answer), [
    'Tuesday', 'Thursday', 'Monday', 'Monday', 'April', 'August', 'January', 'June',
    'Winter', 'Spring', 'Summer', 'Autumn', 'Wednesday', 'Tuesday', 'Wednesday', '17'
  ]);
  assert.deepEqual(g.days, ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
  assert.deepEqual(g.months, ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']);
});

test('all 28 days line up under independently specified weekday columns', () => {
  const byDate = ['Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Monday', 'Tuesday'];
  for (let date = 1; date <= 28; date++) assert.equal(g.weekday(date), byDate[(date - 1) % 7]);
  const grid = g.monthGrid();
  assert.deepEqual(grid, [
    [null, null, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11, 12],
    [13, 14, 15, 16, 17, 18, 19], [20, 21, 22, 23, 24, 25, 26],
    [27, 28, null, null, null, null, null]
  ]);
  assert.deepEqual(grid.flat().filter(Number.isInteger), Array.from({ length:28 }, (_, i) => i + 1));
  grid[0][2] = 999;
  assert.equal(g.monthGrid()[0][2], 1, 'grids must not share mutable rows');
});

test('story season boundaries cover every month, including December wraparound', () => {
  assert.deepEqual(Array.from({ length:12 }, (_, i) => g.season(i)), [
    'Winter', 'Winter', 'Spring', 'Spring', 'Spring', 'Summer', 'Summer', 'Summer', 'Autumn', 'Autumn', 'Autumn', 'Winter'
  ]);
});

test('calendar helpers reject fractional, string and out-of-range input', () => {
  for (const value of [0, -1, 29, 1.5, '15', null, undefined, NaN, Infinity]) assert.throws(() => g.weekday(value), RangeError);
  for (const value of [-1, 12, 0.5, '0', null, undefined, NaN, Infinity]) assert.throws(() => g.season(value), RangeError);
});

test('invalid answers and premature advancement cannot change score or progress', () => {
  const state = g.createGame();
  assert.equal(g.advance(state), state);
  for (const answer of ['', null, undefined, {}, 0, 'tuesday']) assert.equal(g.submitAnswer(state, answer), state);
  assert.deepEqual(state, { index:0, score:0, mistakes:0, solved:false, complete:false });
});

test('wrong answers allow unlimited practice and award exactly one point on success', () => {
  const start = g.createGame();
  let state = start;
  for (let i = 0; i < 50; i++) state = g.submitAnswer(state, 'Sunday');
  assert.equal(state.index, 0);
  assert.equal(state.score, 0);
  assert.equal(state.mistakes, 50);
  assert.equal(g.advance(state), state);
  const solved = g.submitAnswer(state, 'Tuesday');
  assert.equal(solved.score, 1);
  assert.equal(solved.solved, true);
  assert.equal(g.submitAnswer(solved, 'Tuesday'), solved);
  assert.equal(g.submitAnswer(solved, 'Sunday'), solved);
  const next = g.advance(solved);
  assert.equal(next.index, 1);
  assert.equal(next.mistakes, 0);
  assert.equal(next.solved, false);
  assert.equal(start.score, 0, 'earlier state must stay unchanged');
  assert.ok(Object.isFrozen(solved));
});

test('perfect and practice-only routes both finish; final state is inert and replay is fresh', () => {
  for (const practice of [false, true]) {
    let state = g.createGame();
    for (const q of g.questions) {
      assert.equal(g.currentQuestion(state), q);
      if (practice) state = g.submitAnswer(state, q.options.find(a => a !== q.answer));
      state = g.submitAnswer(state, q.answer);
      assert.equal(state.score, (q.id + 1) * (practice ? 1 : 2));
      assert.equal(state.complete, false, 'finish must require Next');
      state = g.advance(state);
    }
    assert.equal(state.complete, true);
    assert.equal(g.currentQuestion(state), null);
    assert.equal(g.advance(state), state);
    assert.equal(g.submitAnswer(state, '17'), state);
    const fresh = g.createGame();
    assert.equal(fresh.score, 0);
    assert.equal(fresh.index, 0);
    assert.equal(fresh.complete, false);
  }
});
