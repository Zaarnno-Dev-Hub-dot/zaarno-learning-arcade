'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const g = require('./logic.js');

const expected = [
  ['kind', 'un-', 'unkind', 'not kind'], ['fair', 'un-', 'unfair', 'not fair'], ['safe', 'un-', 'unsafe', 'not safe'],
  ['read', 're-', 'reread', 'read again'], ['paint', 're-', 'repaint', 'paint again'], ['pack', 're-', 'repack', 'pack again'],
  ['help', '-ful', 'helpful', 'full of help; giving help'], ['hope', '-ful', 'hopeful', 'full of hope'], ['joy', '-ful', 'joyful', 'full of joy'],
  ['cloud', '-less', 'cloudless', 'without clouds'], ['harm', '-less', 'harmless', 'causing no harm'], ['fear', '-less', 'fearless', 'without fear'],
  ['help', '-er', 'helper', 'a person who helps'], ['read', '-er', 'reader', 'a person who reads'], ['paint', '-er', 'painter', 'a person who paints']
];
const answer = q => q.choices.indexOf(q.meaning);

test('five distinct levels teach fifteen real words with unambiguous meanings', () => {
  assert.deepEqual(g.affixes, ['un-', 're-', '-ful', '-less', '-er']);
  assert.equal(g.levels.length, 5);
  assert.deepEqual(g.questions.map(q => [q.base, q.affix, q.word, q.meaning]), expected);
  assert.equal(new Set(g.questions.map(q => q.word)).size, 15);
  for (const [id, q] of g.questions.entries()) {
    assert.equal(q.id, id);
    assert.equal(q.level, Math.floor(id / 3));
    assert.equal(g.levels[q.level].affix, q.affix);
    assert.ok(q.clue.length > 15);
    assert.equal(q.choices.length, 3);
    assert.equal(new Set(q.choices).size, 3);
    assert.equal(q.choices.filter(c => c === q.meaning).length, 1);
  }
  assert.deepEqual([...new Set(g.questions.map(answer))].sort(), [0, 1, 2]);
});

test('new state and data are immutable; separate games do not share progress', () => {
  const state = g.createGame();
  const snapshot = JSON.stringify(state);
  g.submitAffix(state, 're-');
  assert.equal(JSON.stringify(state), snapshot);
  assert.notEqual(state, g.createGame());
  for (const value of [g, state, g.affixes, g.levels, g.questions, ...g.levels, ...g.questions, ...g.questions.map(q => q.choices)]) {
    assert.ok(Object.isFrozen(value));
  }
});

test('invalid inputs and wrong-phase actions cannot advance or earn points', () => {
  const start = g.createGame();
  assert.equal(g.advance(start), start);
  assert.equal(g.submitMeaning(start, 0), start);
  for (const value of [undefined, null, '', 'un', 'UN-', 0, {}, ['un-']]) assert.equal(g.submitAffix(start, value), start);
  const meaning = g.submitAffix(start, 'un-');
  assert.equal(meaning.phase, 'meaning');
  assert.equal(meaning.score, 0);
  assert.equal(g.advance(meaning), meaning);
  assert.equal(g.submitAffix(meaning, 're-'), meaning);
  for (const value of [undefined, null, '0', -1, 3, 0.5, NaN, Infinity, {}, []]) assert.equal(g.submitMeaning(meaning, value), meaning);
  const solved = g.submitMeaning(meaning, answer(g.currentQuestion(meaning)));
  assert.equal(solved.score, 2);
  assert.equal(g.submitMeaning(solved, 0), solved);
  assert.equal(g.submitAffix(solved, 'un-'), solved);
});

test('every wrong affix and wrong meaning permits retry; points depend on both stages', () => {
  for (const q of g.questions) {
    for (const wrong of g.affixes.filter(a => a !== q.affix)) {
      const start = Object.freeze({ ...g.createGame(), index:q.id });
      const retry = g.submitAffix(start, wrong);
      assert.equal(retry.phase, 'build');
      assert.equal(retry.index, q.id);
      assert.equal(retry.attempts, 1);
      assert.equal(retry.score, 0);
      const built = g.submitAffix(retry, q.affix);
      for (const choice of [0, 1, 2].filter(c => c !== answer(q))) {
        const wrongMeaning = g.submitMeaning(built, choice);
        assert.equal(wrongMeaning.phase, 'meaning');
        assert.equal(wrongMeaning.attempts, 2);
        assert.equal(wrongMeaning.score, 0);
        const solved = g.submitMeaning(wrongMeaning, answer(q));
        assert.equal(solved.phase, 'solved');
        assert.equal(solved.score, 1);
      }
      assert.equal(g.submitMeaning(built, answer(q)).score, 1);
    }
    let state = g.submitAffix({ ...g.createGame(), index:q.id }, q.affix);
    state = g.submitMeaning(state, (answer(q) + 1) % 3);
    assert.equal(g.submitMeaning(state, answer(q)).score, 1, 'meaning-only error reduces points');
  }
});

test('full perfect and retry games complete only after all meanings; reset is fresh', () => {
  for (const retry of [false, true]) {
    let state = g.createGame();
    for (const q of g.questions) {
      assert.equal(g.currentQuestion(state), q);
      assert.equal(state.attempts, 0);
      assert.equal(state.complete, false);
      if (retry) for (let i = 0; i < 5; i++) state = g.submitAffix(state, g.affixes.find(a => a !== q.affix));
      state = g.submitAffix(state, q.affix);
      state = g.submitMeaning(state, answer(q));
      assert.equal(state.score, (q.id + 1) * (retry ? 1 : 2));
      assert.equal(state.complete, false);
      state = g.advance(state);
    }
    assert.equal(state.complete, true);
    assert.equal(g.currentQuestion(state), null);
    assert.equal(state.score, retry ? 15 : g.maxScore);
    assert.equal(g.maxScore, 30);
    assert.equal(g.advance(state), state);
    assert.equal(g.submitAffix(state, 'un-'), state);
    assert.equal(g.submitMeaning(state, 0), state);
  }
  assert.deepEqual(g.createGame(), { index:0, phase:'build', attempts:0, score:0, complete:false });
});
