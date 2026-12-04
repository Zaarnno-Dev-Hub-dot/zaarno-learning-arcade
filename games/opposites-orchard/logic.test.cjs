'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const g = require('./logic.js');

test('four balanced levels contain unambiguous curated answer sets', () => {
  assert.equal(g.levels.length, 4);
  assert.equal(g.questions.length, 16);
  const expected = ['cold','down','empty','closed','tiny','glad','fast','silent','dry','start','far','big','lightweight','heavy','caring','late'];
  g.questions.forEach((q, i) => {
    assert.equal(q.id, i);
    assert.equal(q.level, Math.floor(i / 4));
    assert.equal(q.answer, expected[i]);
    assert.equal(q.choices.filter(c => c === q.answer).length, 1);
    assert.equal(new Set(q.choices).size, 3);
    assert.ok(q.sentence.includes(q.word));
    assert.ok(q.hint && q.explanation);
    assert.ok(Object.isFrozen(q) && Object.isFrozen(q.choices));
  });
  assert.deepEqual(g.questions.slice(0, 4).map(q => q.relation), Array(4).fill('antonym'));
  assert.deepEqual(g.questions.slice(4, 8).map(q => q.relation), Array(4).fill('synonym'));
  for (const level of [2, 3]) assert.equal(new Set(g.questions.filter(q => q.level === level).map(q => q.relation)).size, 2);
  assert.equal(new Set(g.questions.map(q => q.choices.indexOf(q.answer))).size, 3);
});

test('wrong answers retry, invalid inputs do nothing, first success awards once', () => {
  const start = g.createGame();
  for (const invalid of [null, undefined, '', 'toString', 'HOT', {}, 0]) assert.equal(g.pick(start, invalid), start);
  assert.equal(g.advance(start), start);
  const wrong = g.pick(start, 'warm');
  assert.equal(wrong.score, 0);
  assert.equal(wrong.solved, false);
  assert.equal(wrong.attempts, 1);
  assert.equal(g.advance(wrong), wrong);
  const solved = g.pick(wrong, 'cold');
  assert.equal(solved.score, 1);
  assert.equal(g.pick(solved, 'cold'), solved);
  assert.equal(g.reveal(solved), solved);
  assert.equal(start.attempts, 0);
  assert.ok(Object.isFrozen(solved));
});

test('free hints are idempotent, reveals teach without granting points', () => {
  let s = g.hint(g.createGame());
  assert.equal(s.hintUsed, true);
  assert.equal(g.hint(s), s);
  assert.equal(g.pick(s, 'cold').score, 2);
  s = g.reveal(s);
  assert.equal(s.revealed, true);
  assert.equal(s.solved, true);
  assert.equal(s.score, 0);
  assert.equal(g.pick(s, 'cold'), s);
  assert.equal(g.reveal(s), s);
  assert.equal(g.hint(s), s);
  const next = g.advance(s);
  assert.equal(next.index, 1);
  for (const key of ['solved','revealed','hintUsed']) assert.equal(next[key], false);
  assert.equal(next.attempts, 0);
});

test('perfect harvest reaches exactly 32 points, completion is terminal, replay is fresh', () => {
  let s = g.createGame();
  for (const q of g.questions) {
    assert.equal(g.currentQuestion(s), q);
    s = g.pick(s, q.answer);
    assert.equal(s.score, 2 * (q.id + 1));
    s = g.advance(s);
  }
  assert.equal(s.complete, true);
  assert.equal(s.score, g.maxScore);
  assert.equal(g.currentQuestion(s), null);
  for (const action of [g.advance, g.hint, g.reveal, state => g.pick(state, 'late')]) assert.equal(action(s), s);
  assert.deepEqual(g.createGame(), { index:0, score:0, attempts:0, solved:false, revealed:false, hintUsed:false, complete:false });
});

test('every distractor is rejected and every round can be revealed without score inflation', () => {
  let s = g.createGame();
  for (const q of g.questions) {
    for (const word of q.choices.filter(c => c !== q.answer)) {
      s = g.pick(s, word);
      assert.equal(s.solved, false);
      assert.equal(s.score, 0);
    }
    s = g.advance(g.reveal(s));
  }
  assert.equal(s.complete, true);
  assert.equal(s.score, 0);
});
