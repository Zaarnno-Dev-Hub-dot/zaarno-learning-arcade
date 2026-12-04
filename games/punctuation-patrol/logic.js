(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PunctuationPatrol = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const marks = Object.freeze(['.', '?', '!', ',']);
  const names = Object.freeze({ '.': 'period', '?': 'question mark', '!': 'exclamation mark', ',': 'comma' });
  const levels = Object.freeze([
    Object.freeze({ title: 'Tell or ask', hint: 'A period ends a telling sentence. A question mark ends a question.' }),
    Object.freeze({ title: 'Show excitement', hint: 'An exclamation mark shows a strong feeling. Use the clue to hear the voice.' }),
    Object.freeze({ title: 'Make a list', hint: 'A comma separates items in a list. Fill only the missing mark.' }),
    Object.freeze({ title: 'Patrol the picnic', hint: 'Use what you know: telling, asking, excitement, and lists.' })
  ]);
  const rows = [
    [0, 'The cat is asleep', '', '.', 'Tell this calmly.', 'This calm telling sentence ends with a period.'],
    [0, 'Where is my hat', '', '?', 'Ask where the hat is.', 'A sentence asking where something is ends with a question mark.'],
    [0, 'We walk to school', '', '.', 'Tell this calmly.', 'This tells what we do. A period finishes the thought.'],
    [0, 'Can you see the moon', '', '?', 'Ask a question.', 'This asks for an answer, so it needs a question mark.'],
    [1, 'Hooray, our seeds are growing', '', '!', 'Cheer with excitement!', 'An exclamation mark makes this cheer sound excited.'],
    [1, 'The seed is in the pot', '', '.', 'Tell this calmly.', 'This is a calm fact, so choose a period.'],
    [1, 'Wow, that rainbow is huge', '', '!', 'Show a big feeling of surprise!', 'An exclamation mark shows the surprised voice in this clue.'],
    [1, 'Did you water the flowers', '', '?', 'Ask a question.', 'This asks someone for an answer. Use a question mark.'],
    [2, 'We packed apples', ' crackers, and water.', ',', 'Separate the first two items in this list.', 'A comma separates apples from crackers in the list.'],
    [2, 'I see red', ' blue, and yellow kites.', ',', 'Separate the color words in this list.', 'A comma separates red from blue in the list.'],
    [2, 'Bring paper', ' pencils, and glue.', ',', 'Separate the supplies in this list.', 'A comma separates paper from pencils in the list.'],
    [2, 'The garden has peas', ' beans, and carrots.', ',', 'Separate the vegetables in this list.', 'A comma separates peas from beans in the list.'],
    [3, 'Where shall we put the blanket', '', '?', 'Ask a question at the picnic.', 'This asks where to put something. Use a question mark.'],
    [3, 'We brought cups', ' plates, and napkins.', ',', 'Separate the picnic supplies in this list.', 'The comma belongs between cups and plates.'],
    [3, 'Hooray, everyone is here', '', '!', 'Cheer with excitement!', 'An exclamation mark shows how happy the speaker sounds.'],
    [3, 'The picnic is under the tree', '', '.', 'Tell this calmly.', 'This calm telling sentence finishes with a period.']
  ];
  const questions = Object.freeze(rows.map(([level, before, after, answer, clue, explanation], id) =>
    Object.freeze({ id, level, before, after, answer, clue, explanation })));
  function createGame() {
    return Object.freeze({ index: 0, score: 0, attempts: 0, solved: false, complete: false });
  }
  function currentQuestion(state) { return state.complete ? null : questions[state.index]; }
  function submitAnswer(state, mark) {
    if (state.complete || state.solved || !marks.includes(mark)) return state;
    const correct = mark === currentQuestion(state).answer;
    return Object.freeze({ ...state, attempts: state.attempts + 1, solved: correct,
      score: state.score + (correct ? (state.attempts === 0 ? 2 : 1) : 0) });
  }
  function advance(state) {
    if (state.complete || !state.solved) return state;
    if (state.index === questions.length - 1) return Object.freeze({ ...state, complete: true });
    return Object.freeze({ ...state, index: state.index + 1, attempts: 0, solved: false });
  }
  return Object.freeze({ marks, names, levels, questions, createGame, currentQuestion, submitAnswer, advance,
    maxScore: questions.length * 2 });
});
