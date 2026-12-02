'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const g = require('./logic.js');
const order = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];
const answers = [...order, ...order, 'Jupiter', 'Venus', 'Saturn', 'Mars'];

test('four rounds cover inner, outer, all eight and unambiguous planet facts', () => {
  assert.deepEqual(g.planets, order);
  assert.equal(g.levels.length, 4);
  assert.deepEqual(g.levels.map(l => l.kind), ['order', 'order', 'order', 'facts']);
  assert.deepEqual(g.levels.map(l => l.answers.length), [4, 4, 8, 4]);
  assert.deepEqual(g.questions.map(q => q.answer), answers);
  assert.deepEqual(g.questions.slice(8, 16).map(q => q.label), ['1','2','3','4','5','6','7','8']);
  assert.match(g.questions[17].explanation, /Venus.*hottest.*Mercury/);
  assert.match(g.questions[18].prompt, /wide, bright rings/);
  assert.match(g.questions[18].explanation, /Jupiter, Uranus and Neptune have rings too/);
  assert.equal(g.maxScore, 40);
  for (const q of g.questions) {
    assert.equal(new Set(q.choices).size, q.choices.length);
    assert.ok(q.choices.includes(q.answer));
    assert.ok(q.hint.length > 10 && q.explanation.length > 10);
  }
});

test('definitions and states cannot be accidentally mutated', () => {
  assert.throws(() => { g.questions[0].answer = 'Mars'; }, TypeError);
  assert.throws(() => { g.levels[0].answers.push('Pluto'); }, TypeError);
  assert.throws(() => { g.questions[0].choices.reverse(); }, TypeError);
  const state = g.start();
  assert.throws(() => { state.score = 100; }, TypeError);
  const wrong = g.submit(state, 'Mars');
  assert.notEqual(wrong, state);
  assert.deepEqual(state, { index:0, score:0, mistakes:0, solved:false, finished:false });
});

test('invalid inputs and premature next do not alter the current state', () => {
  const state = g.start();
  for (const value of ['', null, undefined, 1, {}, 'Pluto', 'mercury', 'Jupiter']) {
    assert.equal(g.submit(state, value), state);
  }
  assert.equal(g.next(state), state);
});

test('all wrong answers at every step preserve position and award no points', () => {
  let state = g.start();
  for (const answer of answers) {
    const q = g.current(state);
    for (const wrong of q.choices.filter(name => name !== answer)) {
      const before = state;
      state = g.submit(state, wrong);
      assert.equal(state.index, before.index);
      assert.equal(state.score, before.score);
      assert.equal(state.solved, false);
      assert.equal(state.mistakes, before.mistakes + 1);
      assert.equal(g.next(state), state);
    }
    const score = state.score;
    state = g.submit(state, answer);
    assert.equal(state.score, score + 1);
    assert.equal(g.submit(state, answer), state);
    state = g.next(state);
  }
  assert.equal(state.finished, true);
  assert.equal(state.score, 20);
});

test('perfect play earns 40 once; final answer waits for explicit finish', () => {
  let state = g.start();
  answers.forEach((answer, index) => {
    assert.equal(state.index, index);
    assert.equal(state.mistakes, 0);
    const previous = state;
    state = g.submit(state, answer);
    assert.equal(state.solved, true);
    assert.equal(state.finished, false);
    assert.equal(state.score, (index + 1) * 2);
    assert.equal(previous.score, index * 2);
    assert.equal(g.submit(state, 'Mars'), state);
    state = g.next(state);
    if (index < 19) assert.equal(g.next(state), state);
  });
  assert.equal(state.finished, true);
  assert.equal(state.score, 40);
  assert.equal(g.current(state), null);
  assert.equal(g.next(state), state);
  assert.equal(g.submit(state, 'Jupiter'), state);
  assert.equal(g.start().score, 0);
});

test('one retry costs one point only and does not penalize the next question', () => {
  let state = g.start();
  for (let i = 0; i < 10; i++) state = g.submit(state, 'Mars');
  state = g.submit(state, 'Mercury');
  assert.equal(state.score, 1);
  state = g.next(state);
  assert.equal(state.mistakes, 0);
  state = g.submit(state, 'Venus');
  assert.equal(state.score, 3);
});
