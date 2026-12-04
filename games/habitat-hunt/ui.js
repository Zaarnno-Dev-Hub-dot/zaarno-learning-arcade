(function () {
  'use strict';
  const g = globalThis.HabitatHunt;
  const el = id => document.getElementById(id);
  const homes = Array.from(document.querySelectorAll('[data-habitat]'));
  let state = g.createGame();
  let renderedLevel = -1;
  let cards = [];
  let dragId = null;
  const announce = text => { el('feedback').textContent = text; };
  function choose(id) {
    const next = g.select(state, id);
    if (next === state) return;
    state = next;
    render();
    announce(`${g.animal(id).name} selected. Choose a habitat, or ask for a hint.`);
  }
  function render() {
    el('round').textContent = `Round ${state.level + 1} of ${g.levels.length}: ${g.levels[state.level].title}`;
    el('count').textContent = `${state.collected.length} of ${g.animals.length} animals placed`;
    el('progress').value = state.collected.length;
    el('exercise').hidden = state.complete;
    el('finish').hidden = !state.complete;
    el('selection').textContent = state.selected ? `Selected: ${g.animal(state.selected).name}` : 'Choose an animal, then choose its habitat.';
    el('hint').disabled = !state.selected;
    el('clear').disabled = !state.selected;
    el('next').disabled = !g.roundComplete(state);
    el('next').textContent = state.level === g.levels.length - 1 ? 'Finish expedition' : 'Next round';
    if (renderedLevel !== state.level) {
      cards = g.currentAnimals(state).map(entry => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.animal = entry.id;
        button.addEventListener('click', () => choose(entry.id));
        button.addEventListener('dragstart', event => {
          if (state.complete || state.placed.includes(entry.id)) { event.preventDefault(); return; }
          dragId = entry.id;
          event.dataTransfer.setData('text/plain', entry.id);
          event.dataTransfer.effectAllowed = 'move';
          choose(entry.id);
        });
        button.addEventListener('dragend', () => { dragId = null; });
        return button;
      });
      el('animals').replaceChildren(...cards);
      renderedLevel = state.level;
    }
    cards.forEach(button => {
      const placed = state.placed.includes(button.dataset.animal);
      button.textContent = `${g.animal(button.dataset.animal).name}${placed ? ' — placed' : ''}`;
      button.disabled = placed || state.complete;
      button.draggable = !button.disabled;
      button.setAttribute('aria-pressed', String(state.selected === button.dataset.animal));
    });
    homes.forEach(button => {
      button.disabled = !state.selected || state.complete;
      const residents = state.placed.map(g.animal).filter(entry => entry.habitat === button.dataset.habitat).map(entry => entry.name);
      el(`residents-${button.dataset.habitat}`).textContent = residents.length ? residents.join(', ') : 'No animals placed yet';
    });
    el('journal-count').textContent = `Your field notes (${state.collected.length} facts)`;
    el('facts').replaceChildren(...state.collected.map(id => {
      const entry = g.animal(id);
      const item = document.createElement('li');
      const title = document.createElement('h3');
      title.textContent = entry.name;
      const fact = document.createElement('p');
      fact.textContent = entry.fact;
      item.append(title, fact);
      return item;
    }));
    el('journal-empty').hidden = state.collected.length > 0;
    el('result').textContent = `You matched all ${g.animals.length} animals across ${g.levels.length} rounds. Your field notes are ready to explore below.`;
  }
  function place(habitat) {
    const result = g.place(state, habitat);
    if (result.kind === 'ignored') return;
    state = result.state;
    render();
    if (result.kind === 'retry') {
      announce(`Try another habitat for ${result.animal.name}. Hint: ${result.animal.hint}`);
      return;
    }
    const name = g.habitats.find(home => home.id === habitat).name;
    announce(`${result.animal.name} belongs in ${name} for this hunt. ${result.animal.fact}${g.roundComplete(state) ? ' Round complete! Choose ' + el('next').textContent.toLowerCase() + '.' : ' Choose another animal.'}`);
    (g.roundComplete(state) ? el('next') : cards.find(button => !button.disabled)).focus();
  }
  homes.forEach(button => {
    button.addEventListener('click', () => place(button.dataset.habitat));
    button.addEventListener('dragover', event => { if (dragId && !button.disabled) event.preventDefault(); });
    button.addEventListener('drop', event => {
      event.preventDefault();
      const id = event.dataTransfer.getData('text/plain');
      if (!dragId || id !== dragId || state.selected !== id) return;
      dragId = null;
      place(button.dataset.habitat);
    });
  });
  el('hint').addEventListener('click', () => { if (state.selected) announce(`Hint for ${g.animal(state.selected).name}: ${g.animal(state.selected).hint}`); });
  function clear() {
    if (!state.selected) return;
    const button = cards.find(card => card.dataset.animal === state.selected);
    state = g.clearSelection(state);
    dragId = null;
    render();
    announce('Selection cleared. Choose any unplaced animal.');
    button.focus();
  }
  el('clear').addEventListener('click', clear);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') clear(); });
  el('next').addEventListener('click', () => {
    const next = g.advance(state);
    if (next === state) return;
    state = next;
    dragId = null;
    render();
    announce('');
    el(state.complete ? 'finish-title' : 'round').focus();
  });
  el('restart').addEventListener('click', () => {
    state = g.createGame();
    renderedLevel = -1;
    dragId = null;
    el('journal').open = false;
    render();
    announce('New expedition. Choose your first animal.');
    el('round').focus();
  });
  render();
  el('game').hidden = false;
})();
