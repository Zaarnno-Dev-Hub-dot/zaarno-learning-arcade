'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const g = require('./logic.js');

test('fictional island has unique coordinates, five usable landmarks and four levels', () => {
  assert.equal(g.cells.length, 25);
  assert.equal(new Set(g.cells.map(c => c.coordinate)).size, 25);
  assert.deepEqual(g.cells.map(c => c.coordinate), ['A','B','C','D','E'].flatMap(() => []).concat(
    Array.from({length:25}, (_, i) => 'ABCDE'[i % 5] + (Math.floor(i / 5) + 1))));
  assert.equal(g.landmarks.length, 5);
  for (const l of g.landmarks) {
    const c = g.cells.find(c => c.coordinate === l.cell);
    assert.equal(c.terrain, 'land'); assert.equal(c.landmark, l.id);
  }
  assert.deepEqual(g.levels.map((_, level) => g.questions.filter(q => q.level === level).length), [4,4,4,4]);
  for (const q of g.questions) assert.equal(q.options.filter(a => a === q.answer).length, 1);
});

test('compass and key answers match independent map expectations', () => {
  assert.deepEqual(g.questions.slice(0, 4).map(q => q.answer), ['North', 'South', 'East', 'West']);
  assert.deepEqual(g.questions.slice(4, 8).map(q => [q.symbol, q.answer]),
    [['light','Lighthouse'], ['grove','Tree grove'], ['camp','Camp'], ['pond','Pond']]);
  assert.deepEqual(g.questions.slice(8, 12).map(q => q.answer), ['B1','D2','C5','E3']);
});

test('route answers are independently calculated step by step and stay on land', () => {
  const routes = [['B3', [[0,-2],[1,0]]], ['D2', [[0,2],[-2,0]]], ['C5', [[0,-1],[1,0]]], ['B1', [[0,2]]]];
  routes.forEach(([start, moves], i) => {
    let x = 'ABCDE'.indexOf(start[0]), y = Number(start[1]);
    for (const [dx, dy] of moves) {
      const count = Math.abs(dx || dy);
      for (let step = 0; step < count; step++) {
        x += Math.sign(dx); y += Math.sign(dy);
        assert.equal(g.cells.find(c => c.coordinate === 'ABCDE'[x] + y)?.terrain, 'land');
      }
    }
    assert.equal(g.questions[12 + i].answer, 'ABCDE'[x] + y);
  });
});

test('invalid answers and premature advance are no-ops; retry does not skip or penalize', () => {
  let s = g.createGame();
  for (const answer of [undefined, null, '', 'north', 'A1', {}, 0]) assert.equal(g.submitAnswer(s, answer), s);
  assert.equal(g.advance(s), s);
  const initial = s;
  s = g.submitAnswer(s, 'West');
  assert.equal(s.index, 0); assert.equal(s.score, 0); assert.equal(s.solved, false);
  assert.equal(s.attempts, 1); assert.equal(initial.attempts, 0);
  s = g.submitAnswer(s, 'North');
  assert.equal(s.score, 1); assert.equal(s.attempts, 2); assert.ok(s.solved);
  assert.equal(g.submitAnswer(s, 'North'), s);
});

test('all questions support retry, award once, progress in order and finish', () => {
  let s = g.createGame();
  for (const q of g.questions) {
    assert.equal(g.currentQuestion(s), q);
    s = g.submitAnswer(s, q.options.find(a => a !== q.answer));
    assert.equal(g.advance(s), s);
    s = g.submitAnswer(s, q.answer);
    assert.equal(s.score, q.id + 1);
    assert.equal(g.submitAnswer(s, q.answer), s);
    s = g.advance(s);
    if (!s.complete) { assert.equal(s.attempts, 0); assert.equal(s.solved, false); }
  }
  assert.equal(s.score, 16); assert.ok(s.complete); assert.equal(g.currentQuestion(s), null);
  assert.equal(g.advance(s), s); assert.equal(g.submitAnswer(s, 'North'), s);
  assert.deepEqual(g.createGame(), { index:0, score:0, attempts:0, solved:false, complete:false });
});

test('definitions and states are deeply immutable', () => {
  assert.throws(() => { g.questions[0].answer = 'West'; }, TypeError);
  assert.throws(() => { g.questions[0].options.push('Up'); }, TypeError);
  assert.throws(() => { g.landmarks[0].cell = 'A5'; }, TypeError);
  assert.throws(() => { g.createGame().score = 99; }, TypeError);
});
