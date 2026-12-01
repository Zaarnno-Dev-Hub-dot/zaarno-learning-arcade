const { test } = require('node:test');
const assert = require('node:assert/strict');
const { LEVELS, compile, evaluate, simulate, recordScore } = require('./logic.js');
const solutions = [
  ['forward', 'forward', 'forward'],
  ['forward', 'forward', 'forward', 'left', 'forward', 'forward', 'forward'],
  ['repeat3', 'forward', 'right', 'forward', 'left', 'end'],
  ['repeat3', 'safe', 'end', 'left', 'repeat3', 'safe', 'end']
];

test('four complete levels teach sequence, direction, loops and conditionals', () => {
  assert.equal(LEVELS.length, 4);
  assert.deepEqual(LEVELS.map(l => l.concept), ['Sequence', 'Direction', 'Loops', 'Conditionals']);
  LEVELS.forEach((level, i) => {
    const outcome = evaluate(i, solutions[i]);
    assert.equal(outcome.won, true, level.title);
    assert.equal(outcome.stars, 3);
    assert.equal(outcome.results.length, level.routes.length);
    outcome.results.forEach((result, j) => {
      const end = result.trace.at(-1);
      assert.deepEqual([end.x, end.y], level.routes[j].goal);
      for (const step of result.trace) assert.ok(level.routes[j].path.includes(`${step.x},${step.y}`));
    });
  });
});
test('wrong order, collision and incomplete programs lose with actionable reasons', () => {
  assert.equal(evaluate(0, ['forward']).results[0].reason, 'short');
  const bad = evaluate(0, ['left', 'forward']);
  assert.equal(bad.won, false);
  assert.equal(bad.stars, 0);
  assert.equal(bad.results[0].reason, 'blocked');
  assert.deepEqual(bad.results[0].trace.at(-1), { x: 0, y: 1, facing: 0, source: 1, message: 'Path blocked. Dot stayed on the safe tile.' });
});
test('all four directions rotate and boundary movement stays on the board', () => {
  const map = { width: 1, height: 1, start: [0, 0, 0], goal: [5, 5], path: ['0,0'] };
  for (let facing = 0; facing < 4; facing++) {
    const current = { ...map, start: [0, 0, facing] };
    assert.equal(simulate(current, compile(['forward'])).reason, 'blocked');
    const safe = simulate(current, compile(['safe']));
    assert.equal(safe.trace.at(-1).x, 0);
    assert.equal(safe.trace.at(-1).y, 0);
    assert.match(safe.trace.at(-1).message, /skipped/);
    assert.equal(simulate(current, compile(['right'])).trace.at(-1).facing, (facing + 1) % 4);
    assert.equal(simulate(current, compile(['left'])).trace.at(-1).facing, (facing + 3) % 4);
  }
});
test('conditional program wins both layouts; blind movement fails the shorter layout', () => {
  const blind = solutions[3].map(c => c === 'safe' ? 'forward' : c);
  const outcome = evaluate(3, blind);
  assert.equal(outcome.results[0].won, true);
  assert.equal(outcome.results[1].reason, 'blocked');
  assert.equal(outcome.won, false);
  assert.equal(outcome.stars, 0);
  assert.ok(evaluate(3, solutions[3]).results[1].trace.some(s => s.message.includes('skipped')));
});
test('parser handles repeats, source indexes, nested loops and rejects malformed programs', () => {
  assert.deepEqual(compile(['repeat2', 'left', 'end']).map(a => a.source), [1, 1]);
  assert.equal(compile(['repeat2', 'repeat3', 'forward', 'end', 'end']).length, 6);
  for (const program of [[], null, ['end'], ['repeat2'], ['repeat2', 'end'], ['repeat2', 'forward'], ['wat'], ['toString'], ['__proto__']]) {
    assert.throws(() => compile(program));
  }
  assert.throws(() => compile(['repeat2', 'repeat2', 'repeat2', 'forward', 'end', 'end', 'end']), /two repeats/);
  assert.throws(() => compile(['repeat3', 'repeat3', ...Array(8).fill('forward'), 'end', 'end']), /64 actions/);
  assert.throws(() => compile(Array(17).fill('forward')), /at most/);
  assert.match(evaluate(0, ['safe']).error, /not available/);
  assert.match(evaluate(2, Array(7).fill('forward')).error, /at most 6/);
  assert.throws(() => evaluate(-1, []), /Unknown/);
});
test('program stops at the goal, with no post-win collision', () => {
  const result = evaluate(0, [...solutions[0], 'forward']);
  assert.equal(result.won, true);
  assert.equal(result.results[0].trace.length, 4);
  assert.equal(result.stars, 2);
});
test('score is best per level, cannot be farmed, and replay does not mutate inputs', () => {
  const before = [0, 0, 0, 0];
  const first = recordScore(before, 0, 3);
  assert.deepEqual(before, [0, 0, 0, 0]);
  assert.deepEqual(recordScore(first, 0, 2), [3, 0, 0, 0]);
  assert.deepEqual(recordScore(first, 0, 3), first);
  assert.throws(() => recordScore(first, 4, 3));
  assert.throws(() => recordScore(first, 0, 4));
  assert.throws(() => recordScore([NaN, 0, 0, 0], 0, 1));
  const original = JSON.stringify(LEVELS);
  const program = [...solutions[2]];
  evaluate(2, program);
  assert.deepEqual(program, solutions[2]);
  assert.equal(JSON.stringify(LEVELS), original);
  assert.ok(Object.isFrozen(LEVELS[0].routes[0].path));
});
