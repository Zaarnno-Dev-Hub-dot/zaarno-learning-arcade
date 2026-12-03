(function () {
  'use strict';
  const game = globalThis.WordBuilder;
  const el = id => document.getElementById(id);
  const affixes = Array.from(document.querySelectorAll('[data-affix]'));
  const meanings = Array.from(document.querySelectorAll('[data-meaning]'));
  const levels = Array.from(document.querySelectorAll('.route li'));
  let state = game.createGame();
  function render() {
    const q = game.currentQuestion(state);
    el('count').textContent = state.complete ? 'All 15 words built' : `Word ${state.index + 1} of 15`;
    el('score').textContent = `${state.score} / ${game.maxScore} points`;
    el('progress').value = state.complete ? 15 : state.index + Number(state.phase === 'solved');
    el('exercise').hidden = state.complete;
    el('finish').hidden = !state.complete;
    levels.forEach((level, i) => {
      level.classList.toggle('done', state.complete || i < q.level);
      if (!state.complete && i === q.level) level.setAttribute('aria-current', 'step');
      else level.removeAttribute('aria-current');
    });
    if (state.complete) {
      el('result').textContent = `You built 15 words and earned ${state.score} of ${game.maxScore} points. Small word parts can make big changes!`;
      return;
    }
    const built = state.phase !== 'build';
    el('level').textContent = `Level ${q.level + 1}: ${game.levels[q.level].title}`;
    el('hint').textContent = game.levels[q.level].hint;
    el('clue').textContent = q.clue;
    el('base').textContent = q.base;
    el('prefix').textContent = built && q.affix.endsWith('-') ? q.affix.slice(0, -1) : '';
    el('suffix').textContent = built && q.affix.startsWith('-') ? q.affix.slice(1) : '';
    el('word-parts').setAttribute('aria-label', built ? `Built word: ${q.word}` : `Base word: ${q.base}`);
    el('build-label').textContent = built ? `Built: ${q.word}` : '1. Choose a word part';
    affixes.forEach(button => {
      button.disabled = built;
      button.setAttribute('aria-pressed', String(built && button.dataset.affix === q.affix));
    });
    el('meaning-step').hidden = !built;
    el('meaning-title').textContent = `2. What does ${q.word} mean?`;
    meanings.forEach((button, i) => { button.textContent = q.choices[i]; button.disabled = state.phase !== 'meaning'; });
    el('next').disabled = state.phase !== 'solved';
    el('next').textContent = state.index === 14 ? 'Finish building' : 'Next word';
  }
  affixes.forEach(button => button.addEventListener('click', () => {
    const previous = state;
    state = game.submitAffix(state, button.dataset.affix);
    if (previous === state) return;
    render();
    const q = game.currentQuestion(state);
    el('feedback').textContent = state.phase === 'meaning'
      ? `${q.word}! Now choose what your new word means.`
      : `Try another word part. ${game.levels[q.level].hint}`;
    if (state.phase === 'meaning') el('meaning-title').focus();
  }));
  meanings.forEach(button => button.addEventListener('click', () => {
    const previous = state;
    state = game.submitMeaning(state, Number(button.dataset.meaning));
    if (previous === state) return;
    render();
    const q = game.currentQuestion(state);
    el('feedback').textContent = state.phase === 'solved'
      ? `You got it! ${q.word} means ${q.meaning}. +${state.score - previous.score} ${state.score - previous.score === 1 ? 'point' : 'points'}.`
      : `Try another meaning. ${game.levels[q.level].hint} Read the clue again.`;
    if (state.phase === 'solved') el('next').focus();
  }));
  el('next').addEventListener('click', () => {
    const previous = state;
    state = game.advance(state);
    if (previous === state) return;
    el('feedback').textContent = '';
    render();
    el(state.complete ? 'finish-title' : 'level').focus();
  });
  el('restart').addEventListener('click', () => {
    state = game.createGame();
    el('feedback').textContent = '';
    render();
    el('level').focus();
  });
  render();
  el('game').hidden = false;
})();
