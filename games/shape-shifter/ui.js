(function () {
  'use strict';
  const g = globalThis.ShapeShifter;
  const el = id => document.getElementById(id);
  const choices = [...document.querySelectorAll('[data-shape]')];
  const routes = [...document.querySelectorAll('.route li')];
  let state = g.initial();
  function polygon(id, shape, turns, flipped, at) {
    el(id).setAttribute('points',g.points(shape,turns,flipped).map(([x,y]) => `${x+at[0]},${y+at[1]}`).join(' '));
  }
  function hidePolygon(id, hidden) {
    if (hidden) el(id).setAttribute('hidden','');
    else el(id).removeAttribute('hidden');
  }
  function render() {
    const p = g.puzzles[state.index];
    const at = p.at || [160,110];
    el('game').hidden = false;
    el('exercise').hidden = state.done;
    el('finish').hidden = !state.done;
    el('count').textContent = state.done ? 'All 8 shapes fitted' : `Shape ${state.index+1} of 8`;
    el('score').textContent = `${state.score} / 16 points`;
    el('progress').value = state.index + (state.solved ? 1 : 0);
    el('level').textContent = `Level ${p.level+1}: ${g.levels[p.level]}`;
    el('clue').textContent = p.clue;
    routes.forEach((node,i) => {
      if (!state.done && p.level === i) node.setAttribute('aria-current','step');
      else node.removeAttribute('aria-current');
    });
    const targetText = `Outline: ${g.pose(p.shape,p.turns,p.flipped)} Matching positions count too.`;
    el('target-description').textContent = targetText;
    el('pose').textContent = g.pose(state.selected,state.turns,state.flipped);
    el('board-description').textContent = `${targetText} Your piece: ${g.pose(state.selected,state.turns,state.flipped)}${state.index === 7 ? ' The square walls are already placed below the roof.' : ''}`;
    polygon('target',p.shape,p.turns,p.flipped,at);
    hidePolygon('piece',!state.selected);
    if (state.selected) polygon('piece',state.selected,state.turns,state.flipped,at);
    el('piece').setAttribute('class',state.solved ? 'placed' : 'piece');
    hidePolygon('house-base',state.index !== 7);
    polygon('house-base','square',0,false,[160,145]);
    choices.forEach(button => {
      button.disabled = state.solved;
      button.setAttribute('aria-pressed',String(state.selected === button.dataset.shape));
    });
    for (const id of ['rotate','flip','reset','check']) el(id).disabled = !state.selected || state.solved;
    el('hint').disabled = state.solved;
    el('next').disabled = !state.solved;
    el('next').textContent = state.index === 7 ? 'See my house' : 'Next shape';
    el('feedback').textContent = state.message;
    el('result').textContent = `${state.score} / 16 points. You explored sides, corners, turns and mirror symmetry.`;
  }
  function dispatch(action) {
    const before = state;
    state = g.reduce(state,action);
    render();
    if (state.done && !before.done) el('finish-title').focus();
    else if (state.index !== before.index) el('level').focus();
    else if (state.solved && !before.solved) el('next').focus();
  }
  choices.forEach(button => button.addEventListener('click',() => dispatch({ type:'choose', id:button.dataset.shape })));
  for (const type of ['rotate','flip','reset','hint','check','next']) el(type).addEventListener('click',() => dispatch({ type }));
  el('restart').addEventListener('click',() => { state = g.initial(); render(); el('level').focus(); });
  render();
})();
