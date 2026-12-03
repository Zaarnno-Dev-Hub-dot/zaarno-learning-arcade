(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WordBuilder = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const affixes = Object.freeze(['un-', 're-', '-ful', '-less', '-er']);
  const levels = Object.freeze([
    { title: 'Change to not', affix: 'un-', hint: 'In these words, un- goes before the base and means not.' },
    { title: 'Do it again', affix: 're-', hint: 'Put re- before the base to mean again.' },
    { title: 'Full of something', affix: '-ful', hint: 'Put -ful after the base to mean full of something.' },
    { title: 'Without something', affix: '-less', hint: 'Put -less after the base to mean without something.' },
    { title: 'A person who does', affix: '-er', hint: 'In these words, -er goes after the base and means a person who does something.' }
  ].map(Object.freeze));
  const rows = [
    [0, 'kind', 'Leaving someone out on purpose is not kind.', 'not kind', 'kind again', 'full of kindness'],
    [0, 'fair', 'One player takes every turn. That is not fair.', 'not fair', 'fair again', 'a person who plays fairly'],
    [0, 'safe', 'A broken swing is not safe to use.', 'not safe', 'safe again', 'a person who keeps things safe'],
    [1, 'read', 'You enjoyed the story and want to read it again.', 'read again', 'not read', 'a person who reads'],
    [1, 'paint', 'The wall needs a new coat. Paint it again.', 'paint again', 'without paint', 'a person who paints'],
    [1, 'pack', 'Your bag is too full. Take things out and pack it again.', 'pack again', 'not packed', 'a person who packs'],
    [2, 'help', 'Carrying a bag for someone is full of help.', 'full of help; giving help', 'without help', 'help again'],
    [2, 'hope', 'You feel full of hope that your seeds will grow.', 'full of hope', 'without hope', 'hope again'],
    [2, 'joy', 'The happy reunion is full of joy.', 'full of joy', 'without joy', 'not joyful'],
    [3, 'cloud', 'The blue sky is without a single cloud.', 'without clouds', 'full of clouds', 'cloudy again'],
    [3, 'harm', 'This pretend paper sword causes no harm.', 'causing no harm', 'full of harm', 'harm again'],
    [3, 'fear', 'The story hero faces a dragon without fear.', 'without fear', 'full of fear', 'fear again'],
    [4, 'help', 'Name a person who helps tidy the room.', 'a person who helps', 'full of help', 'without help'],
    [4, 'read', 'Name a person who reads a book.', 'a person who reads', 'read again', 'not read'],
    [4, 'paint', 'Name a person who paints a picture.', 'a person who paints', 'paint again', 'without paint']
  ];
  const questions = Object.freeze(rows.map(([level, base, clue, meaning, otherA, otherB], id) => {
    const affix = levels[level].affix;
    const word = affix.endsWith('-') ? affix.slice(0, -1) + base : base + affix.slice(1);
    const choices = [otherA, otherB];
    choices.splice(id % 3, 0, meaning);
    return Object.freeze({ id, level, base, clue, affix, word, meaning, choices: Object.freeze(choices) });
  }));
  function createGame() {
    return Object.freeze({ index: 0, phase: 'build', attempts: 0, score: 0, complete: false });
  }
  function currentQuestion(state) { return state.complete ? null : questions[state.index]; }
  function submitAffix(state, affix) {
    if (state.complete || state.phase !== 'build' || !affixes.includes(affix)) return state;
    const correct = affix === currentQuestion(state).affix;
    return Object.freeze({ ...state, phase: correct ? 'meaning' : 'build', attempts: state.attempts + Number(!correct) });
  }
  function submitMeaning(state, choice) {
    if (state.complete || state.phase !== 'meaning' || !Number.isInteger(choice) || choice < 0 || choice > 2) return state;
    const question = currentQuestion(state);
    const correct = question.choices[choice] === question.meaning;
    return Object.freeze({ ...state, phase: correct ? 'solved' : 'meaning',
      attempts: state.attempts + Number(!correct), score: state.score + (correct ? (state.attempts === 0 ? 2 : 1) : 0) });
  }
  function advance(state) {
    if (state.complete || state.phase !== 'solved') return state;
    if (state.index === questions.length - 1) return Object.freeze({ ...state, complete: true });
    return Object.freeze({ ...state, index: state.index + 1, phase: 'build', attempts: 0 });
  }
  return Object.freeze({ affixes, levels, questions, createGame, currentQuestion, submitAffix, submitMeaning, advance, maxScore: questions.length * 2 });
});
