'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const g = require('./logic.js');
const act = (s, type, id) => g.reduce(s, { type, id });
function answer(s) {
  const p = g.puzzles[s.index];
  s = act(s,'choose',p.shape);
  if (p.flipped) s = act(s,'flip');
  for (let i=0; i<p.turns; i++) s = act(s,'rotate');
  return act(s,'check');
}

test('four teaching levels cover sides, corners, turns, mirror symmetry and a two-piece house', () => {
  assert.equal(g.levels.length,4);
  assert.deepEqual(g.puzzles.map(p => p.level),[0,0,1,1,2,2,3,3]);
  assert.equal(g.shapes.triangle.points.length,3);
  for (const id of ['square','rectangle','parallelogram']) assert.equal(g.shapes[id].points.length,4);
  assert.deepEqual(g.puzzles[6].at,[160,145]);
  assert.deepEqual(g.puzzles[7].at,[160,85]);
  assert.ok(Object.isFrozen(g.shapes.square.points[0]));
});
test('integer geometry rotates clockwise and reflects horizontally, with full-turn identity', () => {
  assert.deepEqual(g.points('triangle',1),[[-28,-36],[36,0],[-28,36]]);
  assert.deepEqual(g.points('parallelogram',0,true),[[40,-26],[-18,-26],[-40,26],[18,26]]);
  for (const id of Object.keys(g.shapes)) {
    assert.deepEqual(g.points(id,4),g.points(id));
    assert.deepEqual(g.points(id,-1),g.points(id,3));
  }
  assert.deepEqual(g.points('constructor'),[]);
  assert.deepEqual(g.points('triangle',0.5),[]);
});
test('flip button reflects current screen coordinates even after rotating', () => {
  for (const id of Object.keys(g.shapes)) for (let r=0;r<4;r++) for (const f of [false,true]) {
    const s = { ...g.initial(), selected:id, turns:r, flipped:f };
    const next = act(s,'flip');
    const expected = g.points(id,r,f).map(([x,y]) => [-x || 0,y]);
    assert.deepEqual(g.points(id,next.turns,next.flipped),expected);
    const twice = act(next,'flip');
    assert.deepEqual(g.points(id,twice.turns,twice.flipped),g.points(id,r,f));
  }
});
test('matching accepts geometric symmetry, rejects wrong poses and requires a mirror for the slanted puzzle', () => {
  for (let r=0;r<4;r++) for (const f of [false,true]) {
    assert.equal(g.fits({ ...g.initial(), index:5, selected:'square', turns:r, flipped:f }),true);
    assert.equal(g.fits({ ...g.initial(), index:2, selected:'rectangle', turns:r, flipped:f }),r % 2 === 1);
    assert.equal(g.fits({ ...g.initial(), index:4, selected:'parallelogram', turns:r, flipped:f }),f && r % 2 === 0);
  }
  assert.equal(g.fits({ ...g.initial(), selected:'square' }),false);
});
test('retries give one point, hints do not penalize, solved puzzles cannot award twice', () => {
  let s = g.initial();
  assert.equal(act(s,'next'),s);
  assert.equal(act(s,'rotate'),s);
  assert.equal(act(s,'choose','__proto__'),s);
  assert.equal(act(s,'check').tries,0);
  s = act(act(s,'choose','square'),'check');
  assert.equal(s.tries,1); assert.equal(s.score,0);
  s = answer(act(s,'hint'));
  assert.equal(s.score,1); assert.equal(s.solved,true);
  for (const type of ['check','rotate','flip','reset','choose','hint']) assert.equal(act(s,type,'rectangle'),s);
  s = act(s,'next');
  assert.equal(s.tries,0); assert.equal(s.selected,null);
  assert.equal(answer(act(s,'hint')).score,3);
});
test('every puzzle is solvable, input states stay immutable, finish and restart are fresh', () => {
  let s = g.initial();
  for (let i=0;i<8;i++) {
    const saved = JSON.stringify(s);
    const solved = answer(s);
    assert.equal(JSON.stringify(s),saved);
    assert.equal(solved.solved,true); assert.equal(solved.score,(i+1)*2);
    s = act(solved,'next');
  }
  assert.equal(s.done,true); assert.equal(s.score,16);
  assert.equal(act(s,'check'),s); assert.equal(act(s,'next'),s);
  assert.deepEqual(g.initial(),{ index:0, selected:null, turns:0, flipped:false, solved:false, done:false, tries:0, score:0, message:'' });
});
