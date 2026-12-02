(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RhythmReader = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  // Integer half-beat units keep eighth-note arithmetic exact.
  const notes = Object.freeze({
    whole: Object.freeze({ name: 'Whole note', units: 8 }),
    half: Object.freeze({ name: 'Half note', units: 4 }),
    quarter: Object.freeze({ name: 'Quarter note', units: 2 }),
    eighth: Object.freeze({ name: 'Eighth note', units: 1 })
  });
  const levels = Object.freeze([
    Object.freeze({ title: 'Meet the notes', hint: 'Match each note to its length. A quarter note is one beat here.' }),
    Object.freeze({ title: 'Count the beats', hint: 'Add the lengths, not the number of notes. Each small box is half a beat.' }),
    Object.freeze({ title: 'Make four beats', hint: 'Find the missing note that brings the bar to exactly four beats.' }),
    Object.freeze({ title: 'Read the rhythm', hint: 'Mix your skills. Two eighth notes together last one beat.' })
  ]);
  function totalUnits(bar) {
    if (!Array.isArray(bar)) throw new TypeError('A rhythm must be an array.');
    return bar.reduce((sum, key) => {
      if (!Object.hasOwn(notes, key)) throw new RangeError('Unknown note.');
      return sum + notes[key].units;
    }, 0);
  }
  const rows = [
    [0, 'value', ['whole']], [0, 'value', ['half']],
    [0, 'value', ['quarter']], [0, 'value', ['eighth']],
    [1, 'count', ['quarter', 'quarter']], [1, 'count', ['half', 'quarter']],
    [1, 'count', ['half', 'half']], [1, 'count', ['eighth', 'eighth']],
    [2, 'fill', ['half']], [2, 'fill', ['half', 'quarter']],
    [2, 'fill', ['quarter', 'quarter', 'quarter', 'eighth']], [2, 'fill', []],
    [3, 'count', ['quarter', 'eighth']], [3, 'count', ['half', 'eighth']],
    [3, 'count', ['half', 'quarter', 'eighth', 'eighth']],
    [3, 'fill', ['eighth', 'eighth', 'half']]
  ];
  const choices = Object.freeze({
    value: Object.freeze(['0.5', '1', '2', '4']),
    count: Object.freeze(['1', '1.5', '2', '2.5', '3', '4']),
    fill: Object.freeze(Object.keys(notes))
  });
  function beatLabel(beats) { return `${beats} ${beats === 1 ? 'beat' : 'beats'}`; }
  const questions = Object.freeze(rows.map(([level, kind, bar], id) => {
    const total = totalUnits(bar);
    const answer = kind === 'fill'
      ? Object.keys(notes).find(key => notes[key].units === 8 - total)
      : String(total / 2);
    const explanation = kind === 'fill'
      ? `${beatLabel(total / 2)} + ${beatLabel(notes[answer].units / 2)} = 4 beats.`
      : `${bar.map(key => notes[key].units / 2).join(' + ')} = ${beatLabel(total / 2)}.`;
    return Object.freeze({ id, level, kind, bar: Object.freeze(bar), answer, explanation, choices: choices[kind] });
  }));
  function createGame() { return Object.freeze({ index: 0, score: 0, attempts: 0, solved: false, complete: false }); }
  function currentQuestion(state) { return state.complete ? null : questions[state.index]; }
  function submitAnswer(state, answer) {
    if (state.complete || state.solved || !currentQuestion(state).choices.includes(answer)) return state;
    const correct = answer === currentQuestion(state).answer;
    return Object.freeze({ ...state, attempts: state.attempts + 1, solved: correct,
      score: state.score + (correct ? (state.attempts === 0 ? 2 : 1) : 0) });
  }
  function advance(state) {
    if (state.complete || !state.solved) return state;
    if (state.index === questions.length - 1) return Object.freeze({ ...state, complete: true });
    return Object.freeze({ ...state, index: state.index + 1, attempts: 0, solved: false });
  }
  return Object.freeze({ notes, levels, questions, totalUnits, beatLabel, createGame, currentQuestion,
    submitAnswer, advance, maxScore: questions.length * 2 });
});
