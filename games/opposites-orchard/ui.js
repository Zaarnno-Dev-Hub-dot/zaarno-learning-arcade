(function () {
  'use strict';
  const game = globalThis.OppositesOrchard;
  const el = id => document.getElementById(id);
  const fruits = Array.from(document.querySelectorAll('[data-choice]'));
  const levels = Array.from(document.querySelectorAll('.route li'));
  let state = game.createGame();
  function render() {
    const q = game.currentQuestion(state);
    const completed = state.complete ? game.questions.length : state.index + Number(state.solved);
    el('count').textContent = state.complete ? 'All 16 pairs explored' : `Pair ${state.index + 1} of ${game.questions.length}`;
    el('score').textContent = `${state.score} / ${game.maxScore} points`;
    el('progress').value = completed;
    el('exercise').hidden = state.complete;
    el('finish').hidden = !state.complete;
    levels.forEach((level, i) => {
      level.classList.toggle('done', state.complete || i < q.level);
      if (!state.complete && i === q.level) level.setAttribute('aria-current', 'step');
      else level.removeAttribute('aria-current');
    });
    if (state.complete) {
      el('result').textContent = `You earned ${state.score} of ${game.maxScore} points. Look for word pairs in the next story you read!`;
      return;
    }
    el('level').textContent = `Level ${q.level + 1}: ${game.levels[q.level]}`;
    el('relation').textContent = q.relation === 'antonym' ? 'Pick an antonym: an opposite of' : 'Pick a synonym: a word nearly like';
    el('target').textContent = q.word;
    el('context').textContent = q.sentence;
    el('canopy').setAttribute('data-kind', q.relation);
    el('hint-text').hidden = !state.hintUsed;
    el('hint-text').textContent = state.hintUsed ? q.hint : '';
    fruits.forEach((fruit, i) => {
      fruit.textContent = q.choices[i];
      fruit.setAttribute('aria-label', `Pick ${q.choices[i]}`);
      fruit.disabled = state.solved;
      fruit.setAttribute('data-answer', String(state.solved && q.choices[i] === q.answer));
      fruit.setAttribute('data-picked', String(state.solved && !state.revealed && q.choices[i] === q.answer));
    });
    el('basket').textContent = state.solved ? `${state.revealed ? 'Pair to remember' : 'In your basket'}: ${q.word} + ${q.answer}` : 'Your basket is ready.';
    el('hint').disabled = state.solved;
    el('reveal').disabled = state.solved;
    el('next').disabled = !state.solved;
    el('next').textContent = state.index === game.questions.length - 1 ? 'Finish harvest' : 'Next pair';
  }
  fruits.forEach((fruit, i) => fruit.addEventListener('click', () => {
    if (state.complete) return;
    const q = game.currentQuestion(state);
    const previous = state;
    state = game.pick(state, q.choices[i]);
    if (state === previous) return;
    render();
    const points = state.score - previous.score;
    el('feedback').textContent = state.solved ? `Picked! ${q.explanation} +${points} ${points === 1 ? 'point' : 'points'}.`
      : `Try another fruit. Look for ${q.relation === 'antonym' ? 'an opposite' : 'a similar meaning'} of "${q.word}" in this sentence. You can use Hint or Reveal pair.`;
    if (state.solved) el('next').focus();
  }));
  el('hint').addEventListener('click', () => {
    if (state.complete || state.solved) return;
    state = game.hint(state);
    render();
    el('feedback').textContent = `Hint: ${game.currentQuestion(state).hint}`;
  });
  el('reveal').addEventListener('click', () => {
    const previous = state;
    state = game.reveal(state);
    if (state === previous) return;
    render();
    el('feedback').textContent = `Pair revealed: ${game.currentQuestion(state).explanation} No points this time. Choose ${el('next').textContent} when you are ready.`;
    el('next').focus();
  });
  el('next').addEventListener('click', () => {
    const previous = state;
    state = game.advance(state);
    if (state === previous) return;
    el('feedback').textContent = '';
    render();
    el(state.complete ? 'finish-title' : 'prompt').focus();
  });
  el('restart').addEventListener('click', () => {
    state = game.createGame();
    el('feedback').textContent = '';
    render();
    el('prompt').focus();
  });
  render();
  el('game').hidden = false;
})();
