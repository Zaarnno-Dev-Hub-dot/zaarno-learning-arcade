'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const g = require('./logic.js');

test('four rounds contain four complete questions each and all four marks', () => {
  assert.equal(g.levels.length, 4);
  assert.equal(g.questions.length, 16);
  assert.deepEqual([...new Set(g.questions.map(q => q.answer))].sort(), [...g.marks].sort());
  g.levels.forEach((level, i) => {
    assert.equal(g.questions.filter(q => q.level === i).length, 4);
    assert.ok(level.title && level.hint);
  });
  g.questions.forEach((q, i) => {
    assert.equal(q.id, i);
    assert.ok(q.before && q.clue && q.explanation);
    assert.ok(g.marks.includes(q.answer));
    assert.equal(Boolean(q.after), q.answer === ',');
    assert.ok(Object.isFrozen(q));
  });
});

test('start is fresh; an unanswered sentence cannot be skipped', () => {
  const start = g.createGame();
  assert.deepEqual(start, { index:0, score:0, attempts:0, solved:false, complete:false });
  assert.equal(g.advance(start), start);
  assert.notEqual(g.createGame(), start);
});

test('every question accepts only its intended mark and is immutable', () => {
  for (const question of g.questions) for (const mark of g.marks) {
    const state = Object.freeze({ ...g.createGame(), index:question.id });
    const next = g.submitAnswer(state, mark);
    assert.equal(next.solved, mark === question.answer);
    assert.equal(next.score, mark === question.answer ? 2 : 0);
    assert.equal(next.attempts, 1);
    assert.equal(state.attempts, 0);
    assert.ok(Object.isFrozen(next));
  }
});

test('unknown input neither scores nor consumes a try', () => {
  const start = g.createGame();
  for (const invalid of [null, undefined, '', 'period', ' .', 0, {}, '<script>']) {
    assert.equal(g.submitAnswer(start, invalid), start);
  }
});

test('retries award one point; solved questions cannot be farmed', () => {
  let state = g.createGame();
  for (let i = 0; i < 20; i++) state = g.submitAnswer(state, '?');
  assert.equal(state.score, 0);
  assert.equal(g.advance(state), state);
  state = g.submitAnswer(state, '.');
  assert.equal(state.score, 1);
  assert.equal(state.attempts, 21);
  for (const mark of g.marks) assert.equal(g.submitAnswer(state, mark), state);
  const next = g.advance(state);
  assert.equal(next.index, 1);
  assert.equal(next.attempts, 0);
  assert.equal(next.score, 1);
  assert.equal(next.solved, false);
});

for (const retry of [false, true]) test(`full patrol ${retry ? 'with retries' : 'perfect'} ends only after final advance`, () => {
  let state = g.createGame();
  for (let i = 0; i < 16; i++) {
    assert.equal(state.complete, false);
    const question = g.currentQuestion(state);
    assert.equal(question.id, i);
    if (retry) state = g.submitAnswer(state, g.marks.find(m => m !== question.answer));
    state = g.submitAnswer(state, question.answer);
    assert.equal(state.complete, false);
    state = g.advance(state);
  }
  assert.equal(state.complete, true);
  assert.equal(state.score, retry ? 16 : g.maxScore);
  assert.equal(g.currentQuestion(state), null);
  assert.equal(g.advance(state), state);
  for (const mark of g.marks) assert.equal(g.submitAnswer(state, mark), state);
  assert.equal(g.createGame().score, 0);
});
