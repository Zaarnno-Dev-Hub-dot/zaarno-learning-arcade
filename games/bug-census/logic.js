(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BugCensus = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const bugs = Object.freeze([
    Object.freeze({ id: 'glow', name: 'Glowbug', clue: 'A tiny lantern on six legs.' }),
    Object.freeze({ id: 'stripe', name: 'Stripebug', clue: 'A little bug in a striped coat.' }),
    Object.freeze({ id: 'tuft', name: 'Tuftbug', clue: 'A soft tuft on a tiny head.' })
  ]);
  const maxCount = 10;
  const levels = Object.freeze([
    ['Daisy patch', [3, 1, 2], 'Start small. One sighting makes one tally mark.'],
    ['Clover corner', [2, 5, 1], 'Watch for five: four marks with a line across them.'],
    ['Quiet pond', [6, 0, 3], 'A zero means we did not see that kind of bug here.'],
    ['Moonlit meadow', [4, 7, 10], 'Two groups of five make ten. Compare your biggest chart!']
  ].map(([title, counts, hint]) => {
    const sightings = [];
    for (let n = 0; n < maxCount; n++) {
      bugs.forEach((bug, i) => { if (n < counts[i]) sightings.push(bug.id); });
    }
    return Object.freeze({ title, counts: Object.freeze(counts), hint, sightings: Object.freeze(sightings) });
  }));
  function tallyGroups(count) {
    if (!Number.isInteger(count) || count < 0 || count > maxCount) throw new RangeError('Count must be a whole number from 0 to 10.');
    const groups = [];
    while (count >= 5) { groups.push(5); count -= 5; }
    if (count) groups.push(count);
    return Object.freeze(groups);
  }
  function createGame() {
    return Object.freeze({ level: 0, cursor: 0, counts: Object.freeze([0, 0, 0]), phase: 'collect', question: 0, solved: false, score: 0 });
  }
  function currentSighting(state) {
    return state.phase === 'collect' ? bugs.find(b => b.id === levels[state.level].sightings[state.cursor]) : null;
  }
  function record(state, id) {
    if (state.phase !== 'collect' || currentSighting(state).id !== id) return state;
    const counts = state.counts.slice();
    counts[bugs.findIndex(b => b.id === id)]++;
    const cursor = state.cursor + 1;
    return Object.freeze({ ...state, counts: Object.freeze(counts), cursor,
      phase: cursor === levels[state.level].sightings.length ? 'quiz' : 'collect' });
  }
  function currentQuestion(state) {
    if (state.phase !== 'quiz') return null;
    const counts = levels[state.level].counts;
    const high = counts.indexOf(Math.max(...counts));
    const low = counts.indexOf(Math.min(...counts));
    if (state.question < 2) {
      const most = state.question === 0;
      const index = most ? high : low;
      return Object.freeze({ prompt: `Which bug has the ${most ? 'most' : 'fewest'} sightings?`,
        options: Object.freeze(bugs.map(b => Object.freeze({ value: b.id, label: b.name }))),
        answer: bugs[index].id,
        hint: most ? 'Find the longest bar and the largest total.' : 'Find the shortest bar and the smallest total. Zero counts too!',
        explanation: `${bugs[index].name} has ${counts[index]} sightings, the ${most ? 'largest' : 'smallest'} total.` });
    }
    const difference = counts[high] - counts[low];
    const values = [difference - 1, difference, difference + 1];
    const offset = state.level % values.length;
    const ordered = values.slice(offset).concat(values.slice(0, offset));
    return Object.freeze({ prompt: `How many more ${bugs[high].name} sightings than ${bugs[low].name} sightings?`,
      options: Object.freeze(ordered.map(n => Object.freeze({ value: String(n), label: String(n) }))),
      answer: String(difference), hint: 'Subtract the smaller total from the larger total. Or count the extra bar squares.',
      explanation: `${counts[high]} minus ${counts[low]} is ${difference}. There are ${difference} more ${bugs[high].name} sightings.` });
  }
  function answer(state, value) {
    const question = currentQuestion(state);
    if (!question || state.solved || value !== question.answer) return state;
    return Object.freeze({ ...state, solved: true, score: state.score + 1 });
  }
  function advance(state) {
    if (state.phase !== 'quiz' || !state.solved) return state;
    if (state.question < 2) return Object.freeze({ ...state, question: state.question + 1, solved: false });
    if (state.level === levels.length - 1) return Object.freeze({ ...state, phase: 'complete' });
    return Object.freeze({ ...state, level: state.level + 1, cursor: 0, counts: Object.freeze([0, 0, 0]), phase: 'collect', question: 0, solved: false });
  }
  return Object.freeze({ bugs, levels, maxCount, maxScore: levels.length * 3, tallyGroups, createGame, currentSighting, currentQuestion, record, answer, advance });
});
