(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.OppositesOrchard = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const levels = Object.freeze(['Opposite apples', 'Similar pears', 'Two kinds of fruit', 'Harvest challenge']);
  // A sentence fixes the meaning; the answer is the only valid choice in that context.
  const rows = [
    [0, 'antonym', 'hot', 'The soup is hot.', ['cold', 'warm', 'tasty'], 'Think of soup that has just come out of the fridge.', 'Hot and cold describe opposite temperatures.'],
    [0, 'antonym', 'up', 'The balloon goes up.', ['away', 'down', 'high'], 'Think of the direction toward the ground.', 'Up and down are opposite directions.'],
    [0, 'antonym', 'full', 'The basket is full.', ['heavy', 'large', 'empty'], 'Imagine taking every apple out of the basket.', 'Full means filled; empty means there is nothing inside.'],
    [0, 'antonym', 'open', 'The gate is open.', ['closed', 'wide', 'wooden'], 'Think of a gate that you cannot walk through yet.', 'Open and closed describe opposite states of the gate.'],
    [1, 'synonym', 'small', 'We found a small seed.', ['huge', 'tiny', 'round'], 'Think of a seed that takes up very little space.', 'Small and tiny both describe little size; tiny means very small.'],
    [1, 'synonym', 'happy', 'I feel happy today.', ['sad', 'sleepy', 'glad'], 'Think of the feeling when a friend comes to play.', 'Happy and glad both describe a pleased feeling.'],
    [1, 'synonym', 'quick', 'The rabbit is quick.', ['fast', 'slow', 'soft'], 'This rabbit can get across the field in very little time.', 'Quick and fast both describe moving at a high speed.'],
    [1, 'synonym', 'quiet', 'The room is quiet.', ['noisy', 'silent', 'bright'], 'Listen: there is no sound in the room.', 'Quiet and silent both describe little or no sound; silent means no sound.'],
    [2, 'antonym', 'wet', 'The towel is wet.', ['soft', 'damp', 'dry'], 'Think of a towel with no water in it.', 'Wet and dry describe opposite amounts of moisture.'],
    [2, 'synonym', 'begin', 'We will begin the game.', ['start', 'finish', 'watch'], 'What do we do at the very first moment of a game?', 'Begin and start both mean to get going.'],
    [2, 'antonym', 'near', 'The tree is near our house.', ['close', 'far', 'green'], 'Imagine a tree that is a long way from the house.', 'Near and far describe opposite distances.'],
    [2, 'synonym', 'large', 'That is a large pumpkin.', ['little', 'orange', 'big'], 'This pumpkin takes up lots of space.', 'Large and big both describe great size.'],
    [3, 'synonym', 'light', 'The empty bag is light to carry.', ['bright', 'heavy', 'lightweight'], 'Here, light describes weight, not sunshine.', 'In this sentence, light and lightweight both mean not heavy.'],
    [3, 'antonym', 'light', 'The empty bag is light to carry.', ['heavy', 'bright', 'lightweight'], 'Think of a bag filled with many heavy books.', 'For weight, light is the opposite of heavy.'],
    [3, 'synonym', 'kind', 'Our kind neighbor helps us.', ['rude', 'caring', 'tall'], 'Think of someone who cares about other people.', 'Here, kind and caring both describe a thoughtful, helpful person.'],
    [3, 'antonym', 'early', 'We arrived early for the picnic.', ['soon', 'ready', 'late'], 'Think of arriving after the picnic has already started.', 'Early and late describe opposite sides of an expected time.']
  ];
  const answers = ['cold', 'down', 'empty', 'closed', 'tiny', 'glad', 'fast', 'silent', 'dry', 'start', 'far', 'big', 'lightweight', 'heavy', 'caring', 'late'];
  const questions = Object.freeze(rows.map(([level, relation, word, sentence, choices, hint, explanation], id) =>
    Object.freeze({ id, level, relation, word, sentence, choices:Object.freeze(choices), hint, explanation, answer:answers[id] })));
  const freeze = Object.freeze;
  function createGame() { return freeze({ index:0, score:0, attempts:0, solved:false, revealed:false, hintUsed:false, complete:false }); }
  function currentQuestion(state) { return state.complete ? null : questions[state.index]; }
  function pick(state, word) {
    if (state.complete || state.solved || !currentQuestion(state).choices.includes(word)) return state;
    const correct = word === currentQuestion(state).answer;
    return freeze({ ...state, attempts:state.attempts + 1, solved:correct,
      score:state.score + (correct ? (state.attempts === 0 ? 2 : 1) : 0) });
  }
  function hint(state) {
    return state.complete || state.solved || state.hintUsed ? state : freeze({ ...state, hintUsed:true });
  }
  function reveal(state) {
    return state.complete || state.solved ? state : freeze({ ...state, solved:true, revealed:true });
  }
  function advance(state) {
    if (state.complete || !state.solved) return state;
    if (state.index === questions.length - 1) return freeze({ ...state, complete:true });
    return freeze({ ...state, index:state.index + 1, attempts:0, solved:false, revealed:false, hintUsed:false });
  }
  return freeze({ levels, questions, maxScore:questions.length * 2, createGame, currentQuestion, pick, hint, reveal, advance });
});
