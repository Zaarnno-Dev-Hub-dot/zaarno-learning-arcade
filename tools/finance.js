/* Pocket Month: deterministic fictional game rules. All amounts are integer cents. */
(function (root) {
  'use strict';
  const GOAL = 12000;
  const MEMORY_GOAL = 6;
  const INCOME = 10000;
  const BILLS = 6000;
  const RATE_BPS = 100; // A fictional 1% per week, exaggerated for teaching.
  const TUTORIAL = [
    { title: 'Give your money a job', text: 'You have $20 in play money. Each week brings $100, then $60 goes to pretend essentials. Divide what remains between savings, an activity, and a cash cushion.' },
    { title: 'Leave room for surprises', text: 'After your plan, a story choice arrives. Costs come from cash first, then savings if needed. You can always choose a free option. Read the trade-offs before deciding.' },
    { title: 'Make room for tomorrow and today', text: 'Finish four weeks with at least $120 saved and 6 memories. Savings earn a fictional 1% each week, rounded to the nearest cent. Real rates and real life work differently. Try a plan, read the receipt, then replay.' }
  ];
  const ACTIVITIES = [
    { name: 'Park walk', cost: 0, memories: 1, detail: 'A little fresh air, at no cost.' },
    { name: 'Shared picnic', cost: 1000, memories: 2, detail: 'Bring a snack and make an afternoon of it.' },
    { name: 'Movie afternoon', cost: 2500, memories: 3, detail: 'A bigger treat leaves a smaller cushion.' }
  ];
  const EVENTS = [
    { title: 'The bike needs a repair', text: 'Your pretend bike has a flat tire. How will you get around this week?', options: [
      { name: 'Walk with a friend', cost: 0, memories: 1, lesson: 'A free alternative keeps your cushion intact. In real life, time and access also matter.' },
      { name: 'Use a repair kit', cost: 1800, memories: 0, lesson: 'An $18 repair fits some plans. Small costs still change what is left.' },
      { name: 'Choose the full tune-up', cost: 5000, memories: 0, lesson: 'A $50 cost can use up savings when cash is low.' }
    ] },
    { title: 'A Saturday invitation', text: 'Friends are planning time together. Pick the version that fits your month.', options: [
      { name: 'Host a free game day', cost: 0, memories: 2, lesson: 'Good memories do not always need spending.' },
      { name: 'Bring craft supplies', cost: 1500, memories: 3, lesson: 'A planned treat can fit alongside saving.' },
      { name: 'Visit the theme park', cost: 4500, memories: 4, lesson: 'A larger experience uses money that cannot also stay saved.' }
    ] },
    { title: 'Rain changes the plan', text: 'Your outing gets rained out. There is more than one way to make a good day.', options: [
      { name: 'Read at the library', cost: 0, memories: 1, lesson: 'Adjusting a plan is a skill, not a failure.' },
      { name: 'Try a cafe board game', cost: 1200, memories: 2, lesson: 'Compare the new cost with your remaining goal.' },
      { name: 'Buy an indoor activity set', cost: 3500, memories: 3, lesson: 'A surprise purchase can make next week tighter.' }
    ] },
    { title: 'The month-end celebration', text: 'You made it to the last week. How would you like to celebrate?', options: [
      { name: 'Make a memory scrapbook', cost: 0, memories: 1, lesson: 'Celebrating progress can be free.' },
      { name: 'Bake with friends', cost: 1000, memories: 2, lesson: 'Look at the goal before spending the last part of your cushion.' },
      { name: 'Plan a big party', cost: 4000, memories: 4, lesson: 'Choosing one thing means setting aside another. That trade-off is called opportunity cost.' }
    ] }
  ];
  function integer(value, min, max, label) {
    if (!Number.isSafeInteger(value) || value < min || value > max) throw new RangeError(label);
    return value;
  }
  function interest(cents, bps = RATE_BPS) {
    integer(cents, 0, 100000000, 'Invalid savings');
    integer(bps, 0, 10000, 'Invalid rate');
    return Math.floor((cents * bps + 5000) / 10000);
  }
  function initial() {
    return { phase: 'tutorial', tutorial: 0, week: 0, cash: 2000, savings: 0, memories: 0, receipts: [], reason: '' };
  }
  function available(state) { return state.cash + INCOME - BILLS; }
  function transition(state, action) {
    if (!action || typeof action !== 'object') throw new TypeError('Choose an action');
    const next = { ...state, receipts: state.receipts.slice() };
    if (state.phase === 'tutorial' && action.type === 'tutorial-next') {
      if (state.tutorial === TUTORIAL.length - 1) next.phase = 'plan';
      else next.tutorial++;
    } else if (state.phase === 'plan' && action.type === 'plan') {
      const activity = ACTIVITIES[integer(action.activity, 0, ACTIVITIES.length - 1, 'Choose an activity')];
      integer(action.save, 0, available(state), 'Savings must fit this week');
      if (action.save + activity.cost > available(state)) throw new RangeError('Your plan costs more than you have. Lower savings or choose another activity.');
      next.cash = available(state) - action.save - activity.cost;
      next.savings += action.save;
      next.memories += activity.memories;
      next.phase = 'event';
      next.receipts.push({ week: state.week, openingCash: state.cash, openingSavings: state.savings,
        income: INCOME, bills: BILLS, saved: action.save, activity: activity.name,
        activityCost: activity.cost, activityMemories: activity.memories });
    } else if (state.phase === 'event' && action.type === 'choose') {
      const option = EVENTS[state.week].options[integer(action.option, 0, 2, 'Choose a story option')];
      if (option.cost > state.cash + state.savings) {
        next.phase = 'lost';
        next.reason = `That choice needs ${option.cost - state.cash - state.savings} more cents than your cash and savings together. No money was spent on it.`;
        next.shortfall = option.cost - state.cash - state.savings;
        return next;
      }
      const withdrawn = Math.max(0, option.cost - state.cash);
      next.cash = Math.max(0, state.cash - option.cost);
      next.savings -= withdrawn;
      const earned = interest(next.savings);
      next.savings += earned;
      next.memories += option.memories;
      next.receipts[next.receipts.length - 1] = { ...next.receipts.at(-1), event: option.name, eventCost: option.cost,
        withdrawn, earned, closingCash: next.cash, closingSavings: next.savings, lesson: option.lesson };
      next.phase = 'review';
    } else if (state.phase === 'review' && action.type === 'next-week') {
      if (state.week === 3) {
        next.phase = state.savings >= GOAL && state.memories >= MEMORY_GOAL ? 'won' : 'lost';
        next.reason = next.phase === 'won' ? 'You made room for your goal and good memories.' : 'The month is complete. Try another mix of saving and activities to reach both goals.';
      } else {
        next.week++;
        next.phase = 'plan';
      }
    } else throw new Error('That action is not available now');
    return next;
  }
  function restore(value) {
    if (!value || value.version !== 1 || !Array.isArray(value.actions) || value.actions.length > 15) throw new Error('Save not recognized');
    let state = initial();
    const actions = [];
    for (const action of value.actions) {
      state = transition(state, action);
      // Keep only supported fields; saved input never becomes display text.
      actions.push(action.type === 'plan' ? { type: action.type, save: action.save, activity: action.activity }
        : action.type === 'choose' ? { type: action.type, option: action.option } : { type: action.type });
    }
    return { state, actions };
  }
  const api = { GOAL, MEMORY_GOAL, INCOME, BILLS, RATE_BPS, TUTORIAL, ACTIVITIES, EVENTS, initial, available, interest, transition, restore };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PocketMonth = api;
})(globalThis);
