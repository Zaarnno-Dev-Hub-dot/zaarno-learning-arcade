(function () {
  'use strict';
  const game = globalThis.WeatherWizards;
  const el = id => document.getElementById(id);
  const buttons = Array.from(document.querySelectorAll('[data-choice]'));
  const rounds = Array.from(document.querySelectorAll('.route li'));
  let state = game.createGame();

  // Build from the same fixed data used by the tested answer key.
  game.forecast.forEach(row => {
    const tr = document.createElement('tr');
    [row.time, row.weather, `${row.temperature} °C`].forEach((text, i) => {
      const cell = document.createElement(i === 0 ? 'th' : 'td');
      if (i === 0) cell.setAttribute('scope', 'row');
      cell.textContent = text;
      tr.appendChild(cell);
    });
    el('forecast-rows').appendChild(tr);
  });

  function render() {
    const completed = state.complete ? game.questions.length : state.index + Number(state.solved);
    const question = game.currentQuestion(state);
    el('count').textContent = state.complete ? 'All challenges complete' : `Challenge ${state.index + 1} of ${game.questions.length}`;
    el('score').textContent = `${state.score} / ${game.maxScore} points`;
    el('progress').value = completed;
    el('exercise').hidden = state.complete;
    el('finish').hidden = !state.complete;
    rounds.forEach((round, i) => {
      round.classList.toggle('done', state.complete || i < question.level);
      if (!state.complete && question.level === i) round.setAttribute('aria-current', 'step');
      else round.removeAttribute('aria-current');
    });
    if (state.complete) {
      el('result').textContent = `You earned ${state.score} of ${game.maxScore} points. Keep watching the weather and asking questions!`;
      return;
    }
    el('round').textContent = `Round ${question.level + 1}: ${game.levels[question.level].title}`;
    el('hint').textContent = game.levels[question.level].hint;
    el('prompt').textContent = question.prompt;
    el('cycle-panel').hidden = question.level !== 2;
    el('forecast-panel').hidden = question.level !== 3;
    const cycleQuestions = game.questions.filter(q => q.level === 2);
    game.cycle.forEach((step, i) => {
      const filled = completed > cycleQuestions[i].id;
      el(`cycle-${i}`).textContent = filled ? step.label : 'Waiting for our drop';
      el(`cycle-${i}`).classList.toggle('filled', filled);
    });
    buttons.forEach((button, i) => {
      const option = question.options[i];
      button.hidden = !option;
      button.disabled = state.solved || !option;
      button.textContent = option ? option.label : '';
    });
    el('next').disabled = !state.solved;
    el('next').textContent = state.index === game.questions.length - 1 ? 'Finish adventure' : 'Next challenge';
  }

  buttons.forEach((button, i) => button.addEventListener('click', () => {
    const question = game.currentQuestion(state);
    if (!question || !question.options[i]) return;
    const previous = state;
    state = game.submitAnswer(state, question.options[i].id);
    if (state === previous) return;
    render();
    const points = state.score - previous.score;
    el('feedback').textContent = state.solved
      ? `You got it! ${question.explanation} +${points} ${points === 1 ? 'point' : 'points'}.`
      : `Try again. ${game.levels[question.level].hint}`;
    if (state.solved) el('next').focus();
  }));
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
