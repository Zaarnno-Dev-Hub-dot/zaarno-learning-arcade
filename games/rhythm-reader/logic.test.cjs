'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const g = require('./logic.js');
const expected = ['4', '2', '1', '0.5', '2', '3', '4', '1', 'half', 'quarter', 'eighth', 'whole', '1.5', '2.5', '4', 'quarter'];

test('note lengths use exact half-beat units and reject unknown notes', () => {
  assert.deepEqual(Object.values(g.notes).map(n => n.units), [8, 4, 2, 1]);
  assert.equal(g.totalUnits([]), 0);
  assert.equal(g.totalUnits(['eighth', 'eighth']), 2);
  assert.equal(g.totalUnits(['half', 'quarter', 'eighth', 'eighth']), 8);
  for (const bad of [['rest'], ['toString'], ['__proto__'], [null]]) assert.throws(() => g.totalUnits(bad), RangeError);
  assert.throws(() => g.totalUnits('quarter'), TypeError);
  assert.equal(g.beatLabel(1), '1 beat');
  assert.equal(g.beatLabel(0.5), '0.5 beats');
});

test('four progressive levels cover all notes, fractions, and uniquely solvable four-beat bars', () => {
  assert.equal(g.levels.length, 4);
  assert.equal(g.questions.length, 16);
  assert.deepEqual(g.questions.map(q => q.answer), expected);
  assert.deepEqual(g.questions.filter(q => q.kind === 'value').map(q => q.bar[0]), ['whole', 'half', 'quarter', 'eighth']);
  for (let level = 0; level < 4; level++) assert.equal(g.questions.filter(q => q.level === level).length, 4);
  for (const q of g.questions) {
    assert.equal(q.choices.filter(c => c === q.answer).length, 1);
    assert.equal(new Set(q.choices).size, q.choices.length);
    assert.ok(g.totalUnits(q.bar) <= 8);
    if (q.kind === 'fill') assert.equal(g.totalUnits([...q.bar, q.answer]), 8);
  }
});

test('advance and invalid answers cannot skip a challenge or change score', () => {
  let state = g.createGame();
  for (const q of g.questions) {
    assert.equal(g.advance(state), state);
    for (const invalid of ['', null, undefined, 4, 'NaN', {}, '__proto__', '99']) {
      assert.equal(g.submitAnswer(state, invalid), state);
    }
    state = g.advance(g.submitAnswer(state, q.answer));
  }
});

test('perfect run awards exactly two points once per answer and seals completion', () => {
  let state = g.createGame();
  for (const [index, answer] of expected.entries()) {
    assert.equal(g.currentQuestion(state).id, index);
    const previous = state;
    state = g.submitAnswer(state, answer);
    assert.equal(previous.solved, false);
    assert.equal(state.solved, true);
    assert.equal(state.attempts, 1);
    assert.equal(state.score, (index + 1) * 2);
    for (const choice of g.questions[index].choices) assert.equal(g.submitAnswer(state, choice), state);
    state = g.advance(state);
  }
  assert.equal(state.complete, true);
  assert.equal(state.score, g.maxScore);
  assert.equal(g.currentQuestion(state), null);
  assert.equal(g.advance(state), state);
  assert.equal(g.submitAnswer(state, 'quarter'), state);
  assert.deepEqual(g.createGame(), { index:0, score:0, attempts:0, solved:false, complete:false });
});

test('every wrong choice stays retryable and lowers only that question to one point', () => {
  let state = g.createGame();
  for (const q of g.questions) {
    const before = state.score;
    let wrongCount = 0;
    for (const choice of q.choices.filter(c => c !== q.answer)) {
      state = g.submitAnswer(state, choice);
      wrongCount++;
      assert.equal(state.score, before);
      assert.equal(state.solved, false);
      assert.equal(state.index, q.id);
      assert.equal(state.attempts, wrongCount);
      assert.equal(g.advance(state), state);
    }
    state = g.submitAnswer(state, q.answer);
    assert.equal(state.score, before + 1);
    state = g.advance(state);
    if (!state.complete) assert.equal(state.attempts, 0);
  }
  assert.equal(state.complete, true);
  assert.equal(state.score, 16);
});

test('rules and session snapshots cannot be changed by callers', () => {
  const state = g.createGame();
  assert.throws(() => { state.score = 99; }, TypeError);
  assert.throws(() => { g.notes.eighth.units = 2; }, TypeError);
  assert.throws(() => { g.questions[0].bar.push('quarter'); }, TypeError);
  assert.throws(() => { g.questions[0].choices[0] = '9'; }, TypeError);
  assert.throws(() => { g.levels[0].title = 'changed'; }, TypeError);
});
