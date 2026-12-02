(function () {
  'use strict';
  const game = globalThis.RhythmReader;
  const el = id => document.getElementById(id);
  const rounds = Array.from(document.querySelectorAll('.route li'));
  let state = game.createGame();
  function make(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function noteTile(key, showLength) {
    const note = game.notes[key];
    const tile = make('div', 'note-tile');
    const symbol = make('span', `notation ${key}`);
    symbol.setAttribute('aria-hidden', 'true');
    symbol.append(make('i', 'head'), make('i', 'stem'), make('i', 'flag'));
    tile.append(symbol, make('span', 'note-name', note.name));
    if (showLength) {
      const strip = make('span', 'duration');
      strip.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < note.units; i++) strip.append(make('span', 'half-beat'));
      tile.append(strip, make('span', 'duration-label', game.beatLabel(note.units / 2)));
    }
    return tile;
  }
  function render() {
    el('count').textContent = state.complete ? 'All rhythms complete' : `Challenge ${state.index + 1} of ${game.questions.length}`;
    el('score').textContent = `${state.score} / ${game.maxScore} points`;
    el('progress').value = state.complete ? game.questions.length : state.index + Number(state.solved);
    el('exercise').hidden = state.complete;
    el('finish').hidden = !state.complete;
    const q = game.currentQuestion(state);
    rounds.forEach((round, index) => {
      round.classList.toggle('done', state.complete || index < q.level);
      if (!state.complete && index === q.level) round.setAttribute('aria-current', 'step');
      else round.removeAttribute('aria-current');
    });
    if (state.complete) {
      el('result').textContent = `You earned ${state.score} of ${game.maxScore} points. You matched notes, counted beats, and completed four-beat bars!`;
      return;
    }
    el('round').textContent = `Level ${q.level + 1}: ${game.levels[q.level].title}`;
    el('hint').textContent = game.levels[q.level].hint;
    el('prompt').textContent = q.kind === 'fill' ? 'Which note completes this four-beat bar?'
      : q.kind === 'value' ? 'How many beats does this note last?' : 'How many beats are in this rhythm?';
    el('legend').textContent = q.kind === 'fill' ? 'Choose the missing note' : 'Choose the total number of beats';
    el('bar').replaceChildren();
    q.bar.forEach(key => el('bar').append(noteTile(key, q.kind !== 'value')));
    if (q.kind === 'fill') {
      const blank = state.solved ? noteTile(q.answer, true) : make('div', 'missing', '?');
      blank.setAttribute('aria-label', state.solved ? `Added ${game.notes[q.answer].name}` : 'One missing note');
      el('bar').append(blank);
    }
    el('choices').replaceChildren();
    q.choices.forEach(answer => {
      const label = q.kind === 'fill' ? game.notes[answer].name : game.beatLabel(Number(answer));
      const button = make('button', 'answer', label);
      button.type = 'button';
      button.dataset.answer = answer;
      button.disabled = state.solved;
      button.addEventListener('click', () => {
        const previous = state;
        state = game.submitAnswer(state, answer);
        if (state === previous) return;
        // Keep the focused answer in the DOM after a retry.
        if (state.solved) render();
        el('feedback').textContent = state.solved
          ? `That's it! ${q.explanation} +${state.score - previous.score} ${state.score - previous.score === 1 ? 'point' : 'points'}.`
          : `Try again. ${game.levels[q.level].hint} The note guide below can help.`;
        if (state.solved) el('next').focus();
      });
      el('choices').append(button);
    });
    el('next').disabled = !state.solved;
    el('next').textContent = state.index === game.questions.length - 1 ? 'Finish rhythm trail' : 'Next challenge';
  }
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
  Object.keys(game.notes).forEach(key => el('note-guide').append(noteTile(key, true)));
  render();
  el('game').hidden = false;
})();
