import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const g = createRequire(import.meta.url)('./finance.js');
function ready() {
  let state = g.initial();
  for (let i = 0; i < 3; i++) state = g.transition(state, { type: 'tutorial-next' });
  return state;
}
test('tutorial has three ordered steps and does not spend money', () => {
  let s = g.initial();
  for (let i = 0; i < 3; i++) {
    assert.equal(s.tutorial, i);
    assert.ok(g.TUTORIAL[i].title && g.TUTORIAL[i].text);
    assert.throws(() => g.transition(s, { type: 'plan', save: 0, activity: 0 }));
    s = g.transition(s, { type: 'tutorial-next' });
  }
  assert.equal(s.phase, 'plan'); assert.equal(s.cash, 2000);
  assert.throws(() => g.transition(s, { type: 'tutorial-next' }));
});
test('budget uses income minus essentials and does not mutate prior state', () => {
  const start = ready(); const snapshot = structuredClone(start);
  const s = g.transition(start, { type: 'plan', save: 3000, activity: 1 });
  assert.equal(s.cash, 2000); assert.equal(s.savings, 3000); assert.equal(s.memories, 2);
  assert.deepEqual(start, snapshot);
  assert.equal(s.cash + s.savings, start.cash + 10000 - 6000 - 1000);
});
test('overspending, fractional, nonnumeric, nonfinite and negative savings are rejected', () => {
  for (const save of [-1, 1.5, '10', NaN, Infinity, 6001, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => g.transition(ready(), { type: 'plan', save, activity: 0 }));
  }
  assert.throws(() => g.transition(ready(), { type: 'plan', save: 5000, activity: 2 }));
  for (const activity of [-1, 3, 0.5, '0', null]) assert.throws(() => g.transition(ready(), { type: 'plan', save: 0, activity }));
});
test('interest rounds half cents up and compounds after withdrawals', () => {
  assert.equal(g.interest(0), 0); assert.equal(g.interest(49), 0); assert.equal(g.interest(50), 1);
  assert.equal(g.interest(10000), 100); assert.equal(g.interest(10100), 101);
  assert.equal(g.interest(12345, 0), 0);
  for (const value of [-1, 0.1, NaN, Infinity, '10']) assert.throws(() => g.interest(value));
  assert.throws(() => g.interest(100, -1));
  let s = g.transition(ready(), { type: 'plan', save: 5000, activity: 0 });
  s = g.transition(s, { type: 'choose', option: 1 });
  assert.equal(s.cash, 0); assert.equal(s.savings, 4242);
  assert.equal(s.receipts[0].withdrawn, 800); assert.equal(s.receipts[0].earned, 42);
});
test('exact-funds story choice is allowed; overspending produces a stable loss', () => {
  const s = g.transition(ready(), { type: 'plan', save: 0, activity: 2 });
  const lost = g.transition(s, { type: 'choose', option: 2 });
  assert.equal(lost.phase, 'lost'); assert.equal(lost.shortfall, 1500);
  assert.equal(lost.cash, s.cash); assert.equal(lost.savings, s.savings);
  assert.throws(() => g.transition(lost, { type: 'next-week' }));
  const exact = g.transition(g.transition(ready(), { type: 'plan', save: 5000, activity: 1 }), { type: 'choose', option: 2 });
  assert.equal(exact.cash, 0); assert.equal(exact.savings, 0); assert.equal(exact.phase, 'review');
});
test('four-week playable winning strategy reconciles every receipt', () => {
  let s = ready();
  for (let week = 0; week < 4; week++) {
    assert.equal(s.week, week);
    s = g.transition(s, { type: 'plan', save: 3000, activity: 1 });
    s = g.transition(s, { type: 'choose', option: 0 });
    const r = s.receipts.at(-1);
    assert.equal(r.openingCash + r.openingSavings + r.income - r.bills - r.activityCost - r.eventCost + r.earned, r.closingCash + r.closingSavings);
    s = g.transition(s, { type: 'next-week' });
  }
  assert.equal(s.phase, 'won'); assert.equal(s.savings, 12303); assert.equal(s.cash, 2000); assert.equal(s.memories, 13);
  assert.equal(s.receipts.length, 4);
  assert.throws(() => g.transition(s, { type: 'next-week' }));
});
test('no savings finishes with a useful retry outcome, and exact goal wins', () => {
  let s = ready();
  for (let i = 0; i < 4; i++) {
    s = g.transition(s, { type: 'plan', save: 0, activity: 0 });
    s = g.transition(s, { type: 'choose', option: 0 });
    s = g.transition(s, { type: 'next-week' });
  }
  assert.equal(s.phase, 'lost'); assert.equal(s.savings, 0); assert.equal(s.shortfall, undefined);
  assert.equal(g.transition({ ...s, phase: 'review', savings: 12000, memories: 6 }, { type: 'next-week' }).phase, 'won');
  assert.equal(g.transition({ ...s, phase: 'review', savings: 11999, memories: 6 }, { type: 'next-week' }).phase, 'lost');
  assert.equal(g.transition({ ...s, phase: 'review', savings: 12000, memories: 5 }, { type: 'next-week' }).phase, 'lost');
});
test('every event has a free path and every choice preserves nonnegative balances', () => {
  for (let week = 0; week < 4; week++) {
    assert.equal(g.EVENTS[week].options[0].cost, 0);
    for (let option = 0; option < 3; option++) {
      const s = g.transition({ ...ready(), phase: 'event', week, cash: 2000, savings: 5000, receipts: [{}] }, { type: 'choose', option });
      assert.ok(s.cash >= 0 && s.savings >= 0);
      assert.equal(s.cash + s.savings, 7000 - g.EVENTS[week].options[option].cost + s.receipts[0].earned);
    }
  }
});
test('replayed saves preserve progress and reject tampering, oversized logs and invalid order', () => {
  const actions = Array.from({ length: 3 }, () => ({ type: 'tutorial-next' }));
  actions.push({ type: 'plan', save: 3000, activity: 1 }, { type: 'choose', option: 0 });
  const restored = g.restore({ version: 1, actions, cash: 999999 });
  assert.equal(restored.state.cash, 2000); assert.equal(restored.state.savings, 3030);
  assert.equal(restored.state.phase, 'review'); assert.deepEqual(restored.actions, actions);
  for (const value of [null, {}, { version: 2, actions }, { version: 1, actions: new Array(16).fill({}) }, { version: 1, actions: [{ type: 'choose', option: 0 }] }]) assert.throws(() => g.restore(value));
  assert.throws(() => g.restore({ version: 1, actions: [...actions, { type: 'choose', option: 0 }] }));
});
test('HTML is standalone, embeds tested rules, has labels and no network features', () => {
  const html = readFileSync(new URL('../pocket-month.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /(?:https?:\/\/|<script[^>]+src=|<link[^>]+href=|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|@import|\burl\s*\()/i);
  assert.match(html, /Educational only\. Not financial advice\./);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /for="save"/);
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('./build-finance.mjs', import.meta.url)), '--check'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});

test('the longest legal save restores each intermediate step and the terminal outcome', () => {
  const actions = Array.from({ length: 3 }, () => ({ type: 'tutorial-next' }));
  for (let week = 0; week < 4; week++) actions.push(
    { type: 'plan', save: 3000, activity: 1 }, { type: 'choose', option: 0 }, { type: 'next-week' });
  let state = g.initial();
  actions.forEach((action, index) => {
    state = g.transition(state, action);
    assert.deepEqual(g.restore({ version: 1, actions: actions.slice(0, index + 1) }).state, state);
  });
  assert.equal(actions.length, 15);
  assert.equal(state.phase, 'won');
});
