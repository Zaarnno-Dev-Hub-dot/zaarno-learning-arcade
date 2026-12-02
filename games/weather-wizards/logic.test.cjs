'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const g = require('./logic.js');

test('each round uses every available correct-answer position', () => {
  for (let level = 0; level < 4; level++) {
    const questions = g.questions.filter(q => q.level === level);
    const positions = new Set(questions.map(q => q.options.findIndex(o => o.id === q.answer)));
    assert.equal(positions.size, level === 2 ? 4 : 3, `round ${level + 1} must vary correct-answer positions`);
  }
});

test('four balanced rounds with unique, valid choices and immutable data', () => {
  assert.equal(g.levels.length, 4);
  assert.equal(g.questions.length, 16);
  for (let level = 0; level < 4; level++) assert.equal(g.questions.filter(q => q.level === level).length, 4);
  for (const q of g.questions) {
    assert.equal(new Set(q.options.map(o => o.id)).size, q.options.length);
    assert.equal(q.options.filter(o => o.id === q.answer).length, 1);
    assert.ok(q.prompt && q.explanation && q.options.every(o => o.label));
    assert.ok(Object.isFrozen(q) && Object.isFrozen(q.options) && q.options.every(Object.isFrozen));
  }
  assert.throws(() => { g.forecast[0].temperature = 99; }, TypeError);
});

test('content oracle: clothing, activities and water-cycle answers', () => {
  assert.deepEqual(g.questions.slice(0, 8).map(q => q.answer), ['boots', 'coat', 'hat', 'jacket', 'inside', 'snow', 'pinwheel', 'indoors']);
  assert.deepEqual(g.questions.slice(8, 12).map(q => q.answer), ['evaporation', 'condensation', 'precipitation', 'collection']);
  assert.match(g.questions[8].prompt, /lake/);
  assert.match(g.questions[11].explanation, /cycle can keep going/);
});

test('forecast answer key agrees with fixed fictional data, including units ordering', () => {
  assert.deepEqual(g.forecast, [
    { time: 'Morning', weather: 'Sunny', temperature: 18 },
    { time: 'Afternoon', weather: 'Rainy', temperature: 14 },
    { time: 'Evening', weather: 'Cloudy', temperature: 12 }
  ]);
  const rows = g.forecast;
  assert.equal(g.questions[12].answer, rows.find(r => r.time === 'Afternoon').weather.toLowerCase());
  assert.equal(g.questions[13].answer, rows.reduce((a, b) => a.temperature > b.temperature ? a : b).time.toLowerCase());
  assert.equal(g.questions[14].answer, rows.reduce((a, b) => a.temperature < b.temperature ? a : b).time.toLowerCase());
  assert.equal(g.questions[15].answer, rows.find(r => r.weather === 'Rainy').time.toLowerCase());
});

test('every wrong answer can be retried; every correct answer scores once', () => {
  let state = g.createGame();
  for (const q of g.questions) {
    assert.equal(g.advance(state), state, 'cannot skip an unanswered question');
    for (const option of q.options.filter(o => o.id !== q.answer)) {
      const before = state;
      state = g.submitAnswer(state, option.id);
      assert.equal(state.solved, false);
      assert.equal(state.score, before.score);
      assert.equal(state.index, q.id);
      assert.equal(state.attempts, before.attempts + 1);
    }
    state = g.submitAnswer(state, q.answer);
    assert.equal(state.score, q.id + 1);
    assert.equal(g.submitAnswer(state, q.answer), state);
    assert.equal(g.submitAnswer(state, q.options.find(o => o.id !== q.answer).id), state);
    state = g.advance(state);
  }
  assert.equal(state.complete, true);
  assert.equal(state.score, 16);
  assert.equal(g.currentQuestion(state), null);
  assert.equal(g.advance(state), state);
  assert.equal(g.submitAnswer(state, 'morning'), state);
});

test('perfect play reaches exactly 32, resets retries between questions, preserves prior states', () => {
  let state = g.createGame();
  const first = state;
  for (const q of g.questions) {
    assert.equal(state.attempts, 0);
    state = g.submitAnswer(state, q.answer);
    assert.ok(Object.isFrozen(state));
    assert.equal(state.score, 2 * (q.id + 1));
    state = g.advance(state);
  }
  assert.equal(state.score, g.maxScore);
  assert.equal(state.complete, true);
  assert.deepEqual(first, g.createGame());
});

test('invalid input cannot consume attempts, award points or advance', () => {
  const state = g.createGame();
  for (const input of [undefined, null, '', 0, {}, [], 'not-an-option', 'BOOTS']) assert.equal(g.submitAnswer(state, input), state);
  assert.equal(g.advance(state), state);
});
