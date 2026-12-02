(function (root) {
  'use strict';
  const planets = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];
  const choiceOrder = ['Saturn', 'Earth', 'Neptune', 'Venus', 'Jupiter', 'Mercury', 'Uranus', 'Mars'];
  const levels = [
    { title: 'The inner four', kind: 'order', offset: 0, answers: planets.slice(0, 4) },
    { title: 'The outer four', kind: 'order', offset: 4, answers: planets.slice(4) },
    { title: 'The whole parade', kind: 'order', offset: 0, answers: planets.slice() },
    { title: 'Planet detectives', kind: 'facts', offset: 0, answers: ['Jupiter', 'Venus', 'Saturn', 'Mars'] }
  ];
  const hints = [
    'Mercury is closest to the Sun.',
    'Venus comes between Mercury and Earth.',
    'Earth, our home, is the third planet from the Sun.',
    'Mars follows Earth and comes before Jupiter.',
    'Jupiter follows Mars. It begins the outer group.',
    'Saturn comes between Jupiter and Uranus.',
    'Uranus comes after Saturn and before Neptune.',
    'Neptune is the farthest of the eight planets from the Sun.'
  ];
  const facts = [
    { label: 'Biggest', prompt: 'Which is the biggest planet in our solar system?', hint: 'Look for Jupiter, the giant of the planets.', explanation: 'Jupiter is the biggest planet in our solar system.' },
    { label: 'Hottest', prompt: 'Which planet has the hottest surface?', hint: 'Venus has a thick atmosphere that traps heat.', explanation: 'Venus is hottest at the surface. Its thick atmosphere traps heat, even though Mercury is closer to the Sun.' },
    { label: 'Bright rings', prompt: 'Which planet is famous for its wide, bright rings?', hint: 'Saturn has the most easy-to-see ring system.', explanation: 'Saturn is famous for its bright rings. Jupiter, Uranus and Neptune have rings too!' },
    { label: 'Red', prompt: 'Which planet is called the Red Planet?', hint: 'Mars has rusty dust on its surface.', explanation: 'Mars is called the Red Planet because rusty material colors its surface.' }
  ];
  const questions = levels.flatMap((level, round) => level.answers.map((answer, slot) => {
    const position = level.offset + slot + 1;
    const fact = facts[slot];
    return {
      round, slot, answer,
      label: level.kind === 'order' ? String(position) : fact.label,
      prompt: level.kind === 'order' ? `Which planet is number ${position} from the Sun?` : fact.prompt,
      hint: level.kind === 'order' ? hints[position - 1] : fact.hint,
      explanation: level.kind === 'order' ? hints[position - 1] : fact.explanation,
      choices: choiceOrder.filter(name => level.kind === 'facts' || level.answers.includes(name))
    };
  }));
  function freeze(value) {
    if (value && typeof value === 'object') {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  }
  function start() { return freeze({ index: 0, score: 0, mistakes: 0, solved: false, finished: false }); }
  function current(state) { return state.finished ? null : questions[state.index]; }
  function submit(state, answer) {
    const q = current(state);
    if (!q || state.solved || !q.choices.includes(answer)) return state;
    if (answer !== q.answer) return freeze({ ...state, mistakes: state.mistakes + 1 });
    return freeze({ ...state, solved: true, score: state.score + (state.mistakes === 0 ? 2 : 1) });
  }
  function next(state) {
    if (!state.solved || state.finished) return state;
    if (state.index === questions.length - 1) return freeze({ ...state, finished: true });
    return freeze({ ...state, index: state.index + 1, solved: false, mistakes: 0 });
  }
  const api = freeze({ planets, choiceOrder, levels, facts, questions, maxScore: questions.length * 2, start, current, submit, next });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PlanetParade = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
