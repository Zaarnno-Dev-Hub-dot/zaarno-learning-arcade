(function () {
  'use strict';
  const game = globalThis.PunctuationPatrol;
  const el = id => document.getElementById(id);
  const buttons = Array.from(document.querySelectorAll('[data-mark]'));
  const rounds = Array.from(document.querySelectorAll('.route li'));
  let state = game.createGame();
  function render() {
    const completed = state.complete ? game.questions.length : state.index + Number(state.solved);
    el('count').textContent = state.complete ? 'All sentences complete' : `Sentence ${state.index + 1} of ${game.questions.length}`;
    el('score').textContent = `${state.score} / ${game.maxScore} points`;
    el('progress').value = completed;
    el('exercise').hidden = state.complete;
    el('finish').hidden = !state.complete;
    const question = game.currentQuestion(state);
    rounds.forEach((round, i) => {
      round.classList.toggle('done', state.complete || i < question.level);
      if (!state.complete && i === question.level) round.setAttribute('aria-current', 'step');
      else round.removeAttribute('aria-current');
    });
    if (state.complete) {
      el('result').textContent = `You earned ${state.score} of ${game.maxScore} points. Keep noticing punctuation in the stories you read!`;
      return;
    }
    el('round').textContent = `Round ${question.level + 1}: ${game.levels[question.level].title}`;
    el('clue').textContent = question.clue;
    el('before').textContent = question.before;
    el('after').textContent = question.after;
    el('blank').textContent = state.solved ? question.answer : '_';
    el('blank').setAttribute('aria-label', state.solved ? game.names[question.answer] : 'missing punctuation');
    buttons.forEach(button => { button.disabled = state.solved; });
    el('next').disabled = !state.solved;
    el('next').textContent = state.index === game.questions.length - 1 ? 'Finish patrol' : 'Next sentence';
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    const previous = state;
    state = game.submitAnswer(state, button.dataset.mark);
    if (state === previous) return;
    const question = game.currentQuestion(state);
    render();
    el('feedback').textContent = state.solved
      ? `You got it! ${question.explanation} +${state.score - previous.score} ${state.score - previous.score === 1 ? 'point' : 'points'}.`
      : `Try another mark. ${game.levels[question.level].hint} Clue: ${question.clue}`;
    if (state.solved) el('next').focus();
  }));
  el('next').addEventListener('click', () => {
    const previous = state;
    state = game.advance(state);
    if (state === previous) return;
    el('feedback').textContent = '';
    render();
    el(state.complete ? 'finish-title' : 'sentence').focus();
  });
  el('restart').addEventListener('click', () => {
    state = game.createGame();
    el('feedback').textContent = '';
    render();
    el('sentence').focus();
  });
  render();
  el('game').hidden = false;
})();
