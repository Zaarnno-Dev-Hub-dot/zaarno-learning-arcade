(function () {
  'use strict';
  const g = globalThis.PlanetParade;
  const el = id => document.getElementById(id);
  const buttons = Array.from(document.querySelectorAll('[data-planet]'));
  const rounds = Array.from(document.querySelectorAll('.route li'));
  let state = g.start();

  function render() {
    el('game').hidden = false;
    el('exercise').hidden = state.finished;
    el('finish').hidden = !state.finished;
    el('score').textContent = `${state.score} / ${g.maxScore} points`;
    const completed = state.finished ? g.questions.length : state.index + (state.solved ? 1 : 0);
    el('progress').value = completed;
    el('count').textContent = `${completed} of ${g.questions.length} discoveries`;
    const q = g.current(state);
    rounds.forEach((node, index) => {
      node.classList.toggle('done', state.finished || index < q.round);
      if (!state.finished && index === q.round) node.setAttribute('aria-current', 'step');
      else node.removeAttribute('aria-current');
    });
    if (state.finished) {
      el('finish-score').textContent = `You placed all eight planets and solved four planet clues. You earned ${state.score} out of ${g.maxScore} points.`;
      return;
    }
    const level = g.levels[q.round];
    el('round-title').textContent = `Round ${q.round + 1}: ${level.title}`;
    el('question').textContent = q.prompt;
    el('instruction').textContent = level.kind === 'order'
      ? 'Build the parade from nearer to farther from the Sun. Choose the next planet below.'
      : 'Match each clue to a planet. Choose from all eight planets below.';
    el('board-label').textContent = level.kind === 'facts' ? 'Your matched clues' : q.round === 1 ? 'Beyond Mars: positions 5 to 8 from the Sun' : 'Your parade, starting nearest the Sun';
    const slots = g.questions.filter(item => item.round === q.round).map(item => {
      const node = document.createElement('li');
      const placed = item.slot < q.slot || (item.slot === q.slot && state.solved);
      node.textContent = `${item.label}. ${placed ? item.answer : 'Not placed yet'}`;
      node.classList.toggle('placed', placed);
      if (item.slot === q.slot && !state.solved) node.setAttribute('aria-current', 'step');
      return node;
    });
    el('parade').replaceChildren(...slots);
    buttons.forEach(button => {
      const name = button.dataset.planet;
      const alreadyPlaced = level.kind === 'order' && level.answers.indexOf(name) < q.slot;
      button.hidden = !q.choices.includes(name);
      button.disabled = state.solved || alreadyPlaced;
    });
    el('next').disabled = !state.solved;
    const lastInRound = q.slot === level.answers.length - 1;
    el('next').textContent = state.index === g.questions.length - 1 ? 'Finish parade' : lastInRound ? 'Next round' : level.kind === 'facts' ? 'Next clue' : 'Next planet';
  }

  buttons.forEach(button => button.addEventListener('click', () => {
    const q = g.current(state);
    const updated = g.submit(state, button.dataset.planet);
    if (updated === state) return;
    state = updated;
    render();
    el('feedback').textContent = state.solved ? `You got it! ${q.explanation}` : `Try another planet. ${q.hint}`;
    if (state.solved) el('next').focus();
  }));
  el('next').addEventListener('click', () => {
    const updated = g.next(state);
    if (updated === state) return;
    state = updated;
    el('feedback').textContent = '';
    render();
    el(state.finished ? 'finish-title' : 'question').focus();
  });
  el('restart').addEventListener('click', () => {
    state = g.start();
    el('feedback').textContent = '';
    render();
    el('question').focus();
  });
  render();
})();
