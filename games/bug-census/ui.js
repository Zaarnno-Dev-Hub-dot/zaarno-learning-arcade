(function () {
  'use strict';
  const game = globalThis.BugCensus;
  const el = id => document.getElementById(id);
  const recordButtons = Array.from(document.querySelectorAll('[data-bug]'));
  const answerButtons = Array.from(document.querySelectorAll('[data-choice]'));
  const rounds = Array.from(document.querySelectorAll('.route li'));
  let state = game.createGame();

  function renderCharts() {
    game.bugs.forEach((bug, index) => {
      const count = state.counts[index];
      const tally = el(`tally-${bug.id}`);
      tally.replaceChildren();
      tally.setAttribute('aria-label', `${count} tally marks`);
      const groups = game.tallyGroups(count);
      if (!groups.length) tally.textContent = '-';
      groups.forEach(size => {
        const span = document.createElement('span');
        span.className = size === 5 ? 'tally-group tally-five' : 'tally-group';
        span.textContent = '|'.repeat(size === 5 ? 4 : size);
        span.setAttribute('aria-hidden', 'true');
        tally.appendChild(span);
      });
      el(`total-${bug.id}`).textContent = String(count);
      const bar = el(`bar-${bug.id}`);
      bar.setAttribute('aria-label', `${bug.name}: ${count} sightings`);
      bar.replaceChildren();
      for (let n = 0; n < game.maxCount; n++) {
        const cell = document.createElement('span');
        cell.className = `bar-cell${n < count ? ' filled' : ''}`;
        cell.setAttribute('aria-hidden', 'true');
        bar.appendChild(cell);
      }
    });
  }
  function render() {
    const complete = state.phase === 'complete';
    const collecting = state.phase === 'collect';
    const level = game.levels[state.level];
    el('level-count').textContent = complete ? 'All four surveys complete' : `Survey ${state.level + 1} of ${game.levels.length}`;
    el('score').textContent = `${state.score} / ${game.maxScore} chart questions solved`;
    el('progress').value = state.score;
    el('exercise').hidden = complete;
    el('finish').hidden = !complete;
    el('collection').hidden = !collecting;
    el('quiz').hidden = state.phase !== 'quiz';
    recordButtons.forEach(button => { button.disabled = !collecting; });
    answerButtons.forEach(button => { button.disabled = state.phase !== 'quiz' || state.solved; });
    el('next').disabled = state.phase !== 'quiz' || !state.solved;
    rounds.forEach((round, index) => {
      round.classList.toggle('done', complete || index < state.level);
      if (!complete && index === state.level) round.setAttribute('aria-current', 'step');
      else round.removeAttribute('aria-current');
    });
    if (complete) {
      el('result').textContent = `You finished 4 surveys and solved all ${state.score} chart questions. You read tally groups, zero sightings, and differences!`;
      return;
    }
    el('level-title').textContent = level.title;
    el('level-hint').textContent = level.hint;
    renderCharts();
    if (collecting) {
      const sighting = game.currentSighting(state);
      el('sighting-count').textContent = `Sighting ${state.cursor + 1} of ${level.sightings.length}`;
      el('sighting-name').textContent = sighting.name;
      el('sighting-clue').textContent = sighting.clue;
    } else {
      const question = game.currentQuestion(state);
      el('question-count').textContent = `Chart question ${state.question + 1} of 3`;
      el('question').textContent = question.prompt;
      answerButtons.forEach((button, index) => { button.textContent = question.options[index].label; });
      el('next').textContent = state.question < 2 ? 'Next question' : state.level < game.levels.length - 1 ? 'Next survey' : 'Finish census';
    }
  }
  recordButtons.forEach(button => button.addEventListener('click', () => {
    if (state.phase !== 'collect') return;
    const sighting = game.currentSighting(state);
    const previous = state;
    state = game.record(state, button.dataset.bug);
    if (state === previous) {
      el('feedback').textContent = `Look at the name: ${sighting.name}. Choose Record ${sighting.name}. No tally was added.`;
      return;
    }
    render();
    const count = state.counts[game.bugs.findIndex(b => b.id === sighting.id)];
    el('feedback').textContent = state.phase === 'quiz'
      ? `Recorded ${sighting.name}: ${count} sightings. Survey collected! Use your finished chart to answer three questions.`
      : `Recorded ${sighting.name}: ${count} sightings. Next sighting: ${game.currentSighting(state).name}.`;
    if (state.phase === 'quiz') el('question').focus();
  }));
  answerButtons.forEach(button => button.addEventListener('click', () => {
    if (state.phase !== 'quiz' || state.solved) return;
    const question = game.currentQuestion(state);
    state = game.answer(state, question.options[Number(button.dataset.choice)].value);
    render();
    el('feedback').textContent = state.solved ? `That's right! ${question.explanation}` : `Try again. ${question.hint}`;
    if (state.solved) el('next').focus();
  }));
  el('next').addEventListener('click', () => {
    const previous = state;
    state = game.advance(state);
    if (state === previous) return;
    el('feedback').textContent = '';
    render();
    el(state.phase === 'complete' ? 'finish-title' : state.phase === 'collect' ? 'level-title' : 'question').focus();
  });
  el('restart').addEventListener('click', () => {
    state = game.createGame();
    el('feedback').textContent = '';
    render();
    el('level-title').focus();
  });
  render();
  el('game').hidden = false;
})();
