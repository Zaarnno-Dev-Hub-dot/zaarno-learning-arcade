(function () {
  'use strict';
  const g = globalThis.ColorLab;
  const byId = id => document.getElementById(id);
  const buttons = [...document.querySelectorAll('[data-paint]')];
  let state = g.create();

  function render() {
    const level = g.levels[state.level];
    const finished = state.status === 'finished';
    const solved = state.status === 'solved';
    const mix = g.mix(state.drops);
    byId('game').hidden = false;
    byId('exercise').hidden = finished;
    byId('finish').hidden = !finished;
    byId('round-count').textContent = finished ? 'Lab complete' : `Round ${state.level + 1} of ${g.levels.length}`;
    byId('score').textContent = `${state.completed} / ${g.levels.length} discoveries`;
    byId('progress').value = state.completed;
    byId('round-title').textContent = level.title;
    byId('instruction').textContent = `Make ${level.target.toLowerCase()} using exactly two drops.${state.level === 3 ? ' White and black are now on the table. Try white for a tint.' : state.level === 4 ? ' Try black for a shade.' : ''}`;
    byId('target-name').textContent = level.target;
    byId('target-swatch').style.backgroundColor = g.mix(level.recipe).css;
    byId('mix-name').textContent = mix.name;
    byId('mix-swatch').style.backgroundColor = mix.css;
    byId('recipe').textContent = `${state.drops.length} / 2 drops${state.drops.length ? ': ' + state.drops.map(p => g.paints[p].name).join(' + ') : ' - choose your first paint'}`;
    for (const button of buttons) {
      button.hidden = !level.allowed.includes(button.dataset.paint);
      button.disabled = button.hidden || solved || finished || state.drops.length === 2;
    }
    byId('check').disabled = state.drops.length !== 2 || state.status !== 'mixing';
    byId('clear').disabled = !state.drops.length || solved || finished;
    byId('next').hidden = !solved;
    byId('next').disabled = !solved;
    byId('next').textContent = state.level === g.levels.length - 1 ? 'Finish the lab' : 'Next color';
    byId('feedback').textContent = `${mix.name}. ${state.message}`;
  }
  for (const button of buttons) button.addEventListener('click', () => {
    const previous = state;
    state = g.add(state, button.dataset.paint);
    render();
    if (state !== previous && state.drops.length === 2) byId('check').focus();
  });
  byId('clear').addEventListener('click', () => {
    state = g.clear(state);
    render();
    buttons.find(button => !button.hidden && !button.disabled)?.focus();
  });
  byId('check').addEventListener('click', () => {
    state = g.check(state);
    render();
    byId(state.status === 'solved' ? 'next' : 'clear').focus();
  });
  byId('next').addEventListener('click', () => {
    state = g.next(state);
    render();
    byId(state.status === 'finished' ? 'finish-title' : 'round-title').focus();
  });
  byId('restart').addEventListener('click', () => {
    state = g.create();
    render();
    byId('round-title').focus();
  });
  render();
})();
