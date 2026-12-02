(function (root) {
  'use strict';
  const stories = [
    { title: 'Nia builds a tower', hint: 'The tower needs a base before it can grow. The flag goes on last.', steps: [
      ['Nia puts a blue block on the mat.', 'tower-base', 'One blue block on a mat'],
      ['She stacks a red block on the blue block.', 'tower-top', 'A red block on a blue block'],
      ['She puts a flag on top of her tower.', 'tower-flag', 'The two-block tower with a yellow flag']
    ] },
    { title: 'A boat for the pond', hint: 'The paper must become a boat before it can go in the water.', steps: [
      ['Leo finds a flat sheet of paper.', 'boat-paper', 'A flat rectangular sheet of paper'],
      ['He folds the paper into a little boat.', 'boat-fold', 'A folded paper boat'],
      ['He sets the folded boat beside the pond.', 'boat-bank', 'The paper boat on the bank beside water'],
      ['He moves it onto the water, and it floats.', 'boat-float', 'The paper boat floating on the water']
    ] },
    { title: 'A thank-you card', hint: 'Sam folds, draws, colors, packs, and then delivers the card.', steps: [
      ['Sam folds a blank card.', 'card-fold', 'A folded blank card'],
      ['Sam draws a star on the front.', 'card-draw', 'The card with an outline of a star'],
      ['Sam colors the star yellow.', 'card-color', 'The card with a yellow star'],
      ['Sam puts the finished card in an envelope.', 'card-pack', 'The yellow-star card tucked into an envelope'],
      ['Sam slides the envelope into Jo\'s mail slot.', 'card-deliver', 'The envelope entering a mail slot']
    ] },
    { title: 'The toy train trip', hint: 'Build the track and train, load the block, travel, then unload.', steps: [
      ['Ari joins two pieces of toy track.', 'train-track', 'Two joined pieces of toy train track'],
      ['Ari places a toy engine on the joined track.', 'train-engine', 'A blue toy engine on the track'],
      ['Ari connects a wagon behind the engine.', 'train-wagon', 'The engine with an empty wagon attached'],
      ['Ari loads a red block into the wagon.', 'train-load', 'The engine and wagon carrying a red block'],
      ['Ari rolls the loaded train to the station.', 'train-arrive', 'The loaded train at the station'],
      ['At the station, Ari lifts the block out.', 'train-unload', 'The empty wagon at the station with its block on the platform']
    ] }
  ].map((story, level) => Object.freeze({ ...story, steps: Object.freeze(story.steps.map(([text, picture, alt], id) => Object.freeze({ id: `${level}-${id}`, text, picture, alt }))) }));
  Object.freeze(stories);

  function shuffledOrder(level, random = Math.random) {
    const order = stories[level].steps.map(step => step.id);
    for (let i = order.length - 1; i > 0; i--) {
      const sample = random();
      if (!Number.isFinite(sample) || sample < 0 || sample >= 1) throw new RangeError('Random sample must be in [0, 1).');
      const j = Math.floor(sample * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    // Even a lucky shuffle must leave a sequencing task to solve.
    if (order.every((id, i) => id === stories[level].steps[i].id)) order.push(order.shift());
    return order;
  }
  function createGame(random) {
    return { level: 0, order: shuffledOrder(0, random), solved: false, complete: false, attempts: 0, completed: 0 };
  }
  function move(state, id, direction) {
    if (state.solved || state.complete || (direction !== -1 && direction !== 1)) return state;
    const from = state.order.indexOf(id), to = from + direction;
    if (from < 0 || to < 0 || to >= state.order.length) return state;
    const order = state.order.slice();
    [order[from], order[to]] = [order[to], order[from]];
    return { ...state, order };
  }
  function check(state) {
    if (state.solved || state.complete) return state;
    const steps = stories[state.level].steps;
    const solved = state.order.length === steps.length && steps.every((step, i) => step.id === state.order[i]);
    return { ...state, solved, attempts: state.attempts + 1, completed: state.completed + Number(solved) };
  }
  function advance(state, random) {
    if (!state.solved || state.complete) return state;
    if (state.level === stories.length - 1) return { ...state, complete: true };
    const level = state.level + 1;
    return { ...state, level, order: shuffledOrder(level, random), solved: false, attempts: 0 };
  }
  const api = Object.freeze({ stories, createGame, move, check, advance });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StorySequencer = api;
})(globalThis);
