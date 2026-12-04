(function () {
  'use strict';
  const game = globalThis.MapMixup;
  const el = id => document.getElementById(id);
  const rounds = Array.from(document.querySelectorAll('.route li'));
  const mapButtons = [];
  let choices = [];
  let state = game.createGame();
  function element(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function symbol(landmark) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 32 32');
    svg.setAttribute('class', 'symbol');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', landmark.path);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2.5');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('stroke-linecap', 'round');
    svg.append(path);
    return svg;
  }
  for (let row = 1; row <= 5; row++) {
    const tr = element('tr');
    const heading = element('th', String(row));
    heading.setAttribute('scope', 'row');
    tr.append(heading);
    for (const cell of game.cells.filter(c => c.coordinate.endsWith(String(row)))) {
      const td = element('td');
      const button = element('button');
      button.type = 'button';
      button.className = `tile ${cell.terrain}`;
      button.dataset.coordinate = cell.coordinate;
      const landmark = game.landmarks.find(l => l.id === cell.landmark);
      button.setAttribute('aria-label', `${cell.coordinate}: ${landmark ? landmark.name + ', ' + landmark.symbol : cell.terrain === 'water' ? 'Sea' : 'Open land'}`);
      button.setAttribute('aria-describedby', 'prompt');
      const coordinate = element('span', cell.coordinate);
      coordinate.className = 'coordinate';
      button.append(coordinate);
      if (landmark) button.append(symbol(landmark));
      button.addEventListener('click', () => answer(cell.coordinate));
      mapButtons.push(button);
      td.append(button); tr.append(td);
    }
    el('map-body').append(tr);
  }
  game.landmarks.forEach(landmark => {
    const li = element('li');
    li.append(symbol(landmark), element('span', `${landmark.symbol}: ${landmark.name}`));
    el('map-key').append(li);
  });
  function render(newQuestion = false) {
    const q = game.currentQuestion(state);
    el('count').textContent = state.complete ? 'All 16 challenges complete' : `Challenge ${state.index + 1} of ${game.questions.length}`;
    el('score').textContent = `${state.score} / ${game.maxScore} discoveries`;
    el('progress').value = state.score;
    el('exercise').hidden = state.complete;
    el('finish').hidden = !state.complete;
    rounds.forEach((round, i) => {
      round.classList.toggle('done', state.complete || i < q.level);
      if (q && i === q.level) round.setAttribute('aria-current', 'step');
      else round.removeAttribute('aria-current');
    });
    mapButtons.forEach(button => {
      button.disabled = !q || q.mode !== 'grid' || state.solved;
      button.classList.toggle('chosen', Boolean(q && q.mode === 'grid' && state.solved && button.dataset.coordinate === q.answer));
    });
    if (state.complete) {
      el('result').textContent = `You made ${state.score} of ${game.maxScore} discoveries. Every retry helped you learn the map!`;
      return;
    }
    el('level').textContent = `Level ${q.level + 1}: ${game.levels[q.level].title}`;
    el('lesson').textContent = game.levels[q.level].help;
    el('prompt').textContent = q.prompt;
    el('answer-area').hidden = q.mode === 'grid';
    el('map-instruction').hidden = q.mode !== 'grid';
    el('choose-map').hidden = q.mode !== 'grid';
    el('choose-map').disabled = state.solved;
    el('question-symbol').hidden = !q.symbol;
    if (newQuestion) {
      el('choices').replaceChildren();
      choices = q.mode === 'choice' ? q.options.map(option => {
        const button = element('button', option);
        button.type = 'button';
        button.addEventListener('click', () => answer(option));
        el('choices').append(button);
        return button;
      }) : [];
      el('question-symbol').replaceChildren();
      if (q.symbol) el('question-symbol').append(symbol(game.landmarks.find(l => l.id === q.symbol)));
    }
    choices.forEach(button => { button.disabled = state.solved; });
    el('hint').disabled = state.solved;
    el('next').disabled = !state.solved;
    el('next').textContent = state.index === game.questions.length - 1 ? 'Finish exploring' : 'Next challenge';
  }
  function answer(value) {
    const previous = state;
    state = game.submitAnswer(state, value);
    if (state === previous) return;
    const q = game.currentQuestion(state);
    render();
    el('feedback').textContent = state.solved ? `You found it! ${q.explanation} One discovery earned.`
      : `Not quite yet. ${q.hint} Try another answer.`;
    if (state.solved) el('next').focus();
  }
  el('choose-map').addEventListener('click', () => {
    if (!state.complete && !state.solved && game.currentQuestion(state).mode === 'grid') {
      mapButtons[0].focus();
    }
  });
  el('hint').addEventListener('click', () => {
    if (!state.complete && !state.solved) el('feedback').textContent = `Hint: ${game.currentQuestion(state).hint}`;
  });
  el('next').addEventListener('click', () => {
    const previous = state;
    state = game.advance(state);
    if (previous === state) return;
    el('feedback').textContent = '';
    render(true);
    el(state.complete ? 'finish-title' : 'prompt').focus();
  });
  el('restart').addEventListener('click', () => {
    state = game.createGame();
    el('feedback').textContent = '';
    render(true);
    el('prompt').focus();
  });
  render(true);
  el('game').hidden = false;
})();
