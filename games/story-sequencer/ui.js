(function () {
  'use strict';
  const game = globalThis.StorySequencer;
  const el = id => document.getElementById(id);
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  let state = game.createGame();

  // Original geometric diagrams, drawn locally. No image or font downloads.
  function picture(step) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 120 90');
    svg.setAttribute('class', 'picture');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', step.alt);
    svg.setAttribute('focusable', 'false');
    const shape = (tag, attrs) => {
      const node = document.createElementNS(ns, tag);
      for (const [key, value] of Object.entries({ stroke:'#2f2a4a', 'stroke-width':2, 'stroke-linejoin':'round', ...attrs })) node.setAttribute(key, value);
      svg.appendChild(node);
    };
    const rect = (x, y, width, height, fill) => shape('rect', { x, y, width, height, fill });
    const line = (x1, y1, x2, y2) => shape('line', { x1, y1, x2, y2 });
    const poly = (points, fill) => shape('polygon', { points, fill });
    const key = step.picture;
    if (key.startsWith('tower-')) {
      rect(15, 76, 90, 5, '#c4eae1'); rect(35, 52, 50, 24, '#76b5da');
      if (key !== 'tower-base') rect(41, 28, 38, 24, '#df8879');
      if (key === 'tower-flag') { line(60, 28, 60, 5); poly('60,5 87,12 60,19', '#f2b84b'); }
    } else if (key.startsWith('boat-')) {
      if (key === 'boat-paper') rect(24, 18, 72, 54, '#fffaf0');
      else {
        const floating = key === 'boat-float', bank = key === 'boat-bank';
        if (floating || bank) rect(0, 65, 120, 25, '#76b5da');
        if (bank) rect(0, 63, 73, 27, '#c4b791');
        const x = bank ? 5 : 20, y = floating ? 18 : 5;
        poly(`${x},${y+42} ${x+80},${y+42} ${x+62},${y+60} ${x+18},${y+60}`, '#fffaf0');
        poly(`${x+17},${y+42} ${x+40},${y+12} ${x+63},${y+42}`, '#f2b84b');
        line(x+40, y+12, x+40, y+42);
      }
    } else if (key.startsWith('card-')) {
      if (key === 'card-deliver') {
        rect(12, 9, 96, 72, '#c4b791'); rect(20, 27, 80, 13, '#2f2a4a');
        poly('30,33 88,33 83,70 25,70', '#fffaf0'); line(30, 36, 57, 55); line(57, 55, 86, 36);
      } else {
        poly('27,17 35,12 94,12 94,72 27,77', '#c4eae1'); rect(27, 17, 59, 60, '#fffaf0');
        if (key !== 'card-fold') poly('57,26 63,40 78,40 66,49 71,64 57,55 43,64 48,49 36,40 51,40', key === 'card-draw' ? 'none' : '#f2b84b');
        if (key === 'card-pack') { rect(15, 48, 90, 34, '#fffaf0'); poly('15,48 60,72 105,48', '#c4eae1'); }
      }
    } else if (key.startsWith('train-')) {
      for (let x = 9; x <= 112; x += 13) rect(x, 69, 4, 15, '#c4b791');
      line(4, 72, 116, 72); line(4, 81, 116, 81);
      if (key !== 'train-track') {
        rect(13, 45, 32, 22, '#76b5da'); rect(27, 31, 18, 14, '#76b5da'); rect(31, 35, 9, 8, '#fffaf0');
        for (const cx of [21, 38]) shape('circle', { cx, cy:69, r:5, fill:'#2f2a4a' });
      }
      if (!['train-track', 'train-engine'].includes(key)) {
        line(45, 61, 54, 61); rect(54, 49, 37, 17, '#f2b84b');
        for (const cx of [62, 83]) shape('circle', { cx, cy:69, r:5, fill:'#2f2a4a' });
      }
      if (['train-load', 'train-arrive'].includes(key)) rect(64, 32, 18, 17, '#df8879');
      if (['train-arrive', 'train-unload'].includes(key)) { rect(96, 19, 16, 48, '#c4eae1'); poly('90,19 104,6 118,19', '#df8879'); }
      if (key === 'train-unload') rect(94, 49, 18, 18, '#df8879');
    } else throw new Error(`Unknown picture: ${key}`);
    return svg;
  }

  function render(focusMove) {
    const story = game.stories[state.level];
    el('game').hidden = false;
    el('count').textContent = state.complete ? 'All four stories complete' : `Story ${state.level + 1} of ${game.stories.length} · ${story.steps.length} steps`;
    el('score').textContent = `${state.completed} of ${game.stories.length} stories told`;
    el('progress').value = state.completed;
    el('exercise').hidden = state.complete;
    el('finish').hidden = !state.complete;
    el('check').disabled = state.solved;
    el('hint').disabled = state.solved;
    el('next').disabled = !state.solved;
    el('next').textContent = state.level === game.stories.length - 1 ? 'Finish story time' : 'Next story';
    el('story-title').textContent = story.title;
    if (state.complete) { el('result').textContent = '4 of 4 stories told. Ready for another story time?'; return; }
    el('steps').replaceChildren();
    let focusTarget;
    state.order.forEach((id, index) => {
      const step = story.steps.find(s => s.id === id);
      const row = make('li', '', 'step'); row.dataset.step = id;
      const number = make('span', String(index + 1), 'position'); number.setAttribute('aria-hidden', 'true');
      const sentence = make('p');
      const position = index === 0 ? 'Beginning' : index === state.order.length - 1 ? 'End' : 'Middle';
      sentence.appendChild(make('span', `Position ${index + 1} · ${position}`, 'place'));
      sentence.appendChild(make('span', step.text));
      const moves = make('div', '', 'moves');
      const buttons = [-1, 1].map(direction => {
        const label = direction === -1 ? 'Earlier' : 'Later';
        const button = make('button', label); button.type = 'button';
        button.dataset.step = id; button.dataset.direction = String(direction);
        button.setAttribute('aria-label', `${label}: ${step.text}`);
        button.disabled = state.solved || index + direction < 0 || index + direction >= state.order.length;
        button.addEventListener('click', () => {
          const previous = state;
          state = game.move(state, id, direction);
          if (state === previous) return;
          render({ id, direction });
          el('feedback').textContent = `Moved “${step.text}” to position ${state.order.indexOf(id) + 1}. Check your story when you are ready.`;
        });
        moves.appendChild(button); return button;
      });
      if (focusMove && focusMove.id === id) focusTarget = buttons.find(b => Number(b.dataset.direction) === focusMove.direction && !b.disabled) || buttons.find(b => !b.disabled);
      row.appendChild(number); row.appendChild(picture(step)); row.appendChild(sentence); row.appendChild(moves);
      el('steps').appendChild(row);
    });
    if (focusTarget) focusTarget.focus();
  }
  el('check').addEventListener('click', () => {
    const previous = state; state = game.check(state);
    if (state === previous) return;
    render();
    el('feedback').textContent = state.solved ? 'You told the story in order! Read it from beginning to end, then go on.' : 'Not quite yet. Look for what must happen first, then move a step and try again. You can also ask for a hint.';
    if (state.solved) el('next').focus();
  });
  el('hint').addEventListener('click', () => { if (!state.solved && !state.complete) el('feedback').textContent = game.stories[state.level].hint; });
  el('next').addEventListener('click', () => {
    const previous = state; state = game.advance(state);
    if (state === previous) return;
    el('feedback').textContent = ''; render();
    el(state.complete ? 'finish-title' : 'story-title').focus();
  });
  el('restart').addEventListener('click', () => {
    state = game.createGame(); el('feedback').textContent = ''; render(); el('story-title').focus();
  });
  render();
})();
