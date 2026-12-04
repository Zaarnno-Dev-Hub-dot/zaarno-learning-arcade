(function () {
  'use strict';
  const g = globalThis.PlatePlanner;
  const el = id => document.getElementById(id);
  let state = g.createGame();
  const groupButtons = [];
  const foodButtons = [];
  const slots = [];
  const rounds = Array.from(document.querySelectorAll('.route li'));
  function button(text, action) {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = text;
    node.addEventListener('click', action);
    return node;
  }
  function change(nextState) {
    if (nextState === state) return;
    state = nextState;
    render();
    if (state.solved) el('next').focus();
  }
  g.groups.forEach(group => {
    const choice = button(group.name, () => change(g.sortFood(state, group.id)));
    choice.dataset.group = group.id;
    el('groups').appendChild(choice);
    groupButtons.push(choice);
    const item = document.createElement('li');
    item.className = `slot ${group.id}`;
    const label = document.createElement('strong');
    label.textContent = group.name;
    const food = document.createElement('span');
    const remove = button('Remove', () => {
      const before = state;
      change(g.removeGroup(state, group.id));
      if (state !== before) el('pantry-title').focus();
    });
    remove.setAttribute('aria-label', `Remove ${group.name} choice`);
    item.appendChild(label);
    item.appendChild(food);
    item.appendChild(remove);
    el('plate').appendChild(item);
    slots.push({ group, food, remove, item });
  });
  g.levels[3].foodIds.forEach(id => {
    const food = g.findFood(id);
    const choice = button(food.name, () => change(g.chooseFood(state, id)));
    choice.dataset.food = id;
    choice.setAttribute('aria-pressed', 'false');
    el('pantry').appendChild(choice);
    foodButtons.push(choice);
  });
  function feedback() {
    const food = g.currentFood(state);
    const group = food && g.groups.find(group => group.id === food.group);
    switch (state.feedback) {
      case 'retry': return `${food.name} belongs with ${group.name}. Try that group. You can try as often as you like.`;
      case 'sorted': return `That's it! ${food.name} belongs with ${group.name}.`;
      case 'picked': return `${g.findFood(state.lastFood).name} is on your plate. Choose another food from the same group to swap it.`;
      case 'removed': return `${g.findFood(state.lastFood).name} is back in the pantry. Pick another when you are ready.`;
      case 'missing': return `Keep exploring! Still to add: ${g.missingGroups(state).map(group => group.name).join(', ')}.`;
      case 'balanced': return 'You made a balanced practice plate with all five groups! Different foods bring variety.';
      default: return '';
    }
  }
  function render() {
    const level = g.currentLevel(state);
    const building = level.mode === 'plate';
    el('exercise').hidden = state.complete;
    el('finish').hidden = !state.complete;
    el('count').textContent = state.complete ? 'Four rounds complete' : `Round ${state.level + 1} of 4`;
    const filled = g.groups.length - g.missingGroups(state).length;
    el('progress').value = state.sorted + filled;
    el('collected').textContent = building ? `${filled} of 5 groups on your plate` : `${state.sorted} of ${g.totalSorts} foods sorted`;
    rounds.forEach((round, i) => {
      round.classList.toggle('done', state.complete || i < state.level);
      if (!state.complete && i === state.level) round.setAttribute('aria-current', 'step');
      else round.removeAttribute('aria-current');
    });
    if (state.complete) {
      el('result').textContent = `You sorted ${state.sorted} foods and made a plate with ${g.groups.map(group => g.findFood(state.plate[group.id]).name.toLowerCase()).join(', ')}.`;
      return;
    }
    el('round').textContent = level.title;
    el('sort-area').hidden = building;
    el('build-area').hidden = !building;
    if (!building) {
      el('food-name').textContent = g.currentFood(state).name;
      el('food-count').textContent = `Food ${state.index + 1} of ${level.foodIds.length}`;
      groupButtons.forEach(choice => {
        choice.hidden = !level.groupIds.includes(choice.dataset.group);
        choice.disabled = state.solved;
      });
    }
    slots.forEach(({ group, food, remove, item }) => {
      const picked = state.plate[group.id];
      food.textContent = picked ? g.findFood(picked).name : 'Choose a food';
      item.classList.toggle('filled', Boolean(picked));
      remove.hidden = !picked;
      remove.disabled = state.solved;
    });
    foodButtons.forEach(choice => {
      const food = g.findFood(choice.dataset.food);
      choice.setAttribute('aria-pressed', String(state.plate[food.group] === food.id));
      choice.disabled = state.solved;
    });
    el('check').disabled = state.solved;
    el('next').disabled = !state.solved;
    el('next').textContent = building ? 'Finish planning' : state.index === level.foodIds.length - 1 ? 'Next round' : 'Next food';
    el('feedback').textContent = feedback();
  }
  el('check').addEventListener('click', () => change(g.checkPlate(state)));
  el('next').addEventListener('click', () => {
    const next = g.advance(state);
    if (next === state) return;
    state = next;
    render();
    el(state.complete ? 'finish-title' : g.currentLevel(state).mode === 'plate' ? 'round' : 'food-name').focus();
  });
  el('restart').addEventListener('click', () => {
    state = g.createGame();
    render();
    el('food-name').focus();
  });
  render();
  el('game').hidden = false;
})();
