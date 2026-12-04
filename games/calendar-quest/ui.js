(function () {
  'use strict';
  const g = globalThis.CalendarQuest;
  const el = id => document.getElementById(id);
  const buttons = Array.from(document.querySelectorAll('[data-choice]'));
  const steps = Array.from(document.querySelectorAll('.route li'));
  let state = g.createGame();

  function drawCalendar(question) {
    const month = question.month ?? 3;
    el('calendar-title').textContent = `Story ${g.months[month]} - Year 1`;
    el('calendar-body').replaceChildren();
    for (const row of g.monthGrid()) {
      const tr = document.createElement('tr');
      for (const date of row) {
        const td = document.createElement('td');
        td.textContent = date === null ? '' : String(date);
        if (date === question.date) {
          td.classList.add('target-date');
          td.setAttribute('aria-label', `${date}, date to find`);
        }
        tr.appendChild(td);
      }
      el('calendar-body').appendChild(tr);
    }
  }
  function render() {
    const q = g.currentQuestion(state);
    el('count').textContent = state.complete ? 'All 16 stops complete' : `Stop ${state.index + 1} of ${g.questions.length}`;
    el('score').textContent = `${state.score} / ${g.maxScore} points`;
    el('progress').value = state.complete ? g.questions.length : state.index + Number(state.solved);
    el('exercise').hidden = state.complete;
    el('finish').hidden = !state.complete;
    steps.forEach((step, i) => {
      step.classList.toggle('done', state.complete || i < q.level);
      if (!state.complete && i === q.level) step.setAttribute('aria-current', 'step');
      else step.removeAttribute('aria-current');
    });
    if (state.complete) {
      el('result').textContent = `You earned ${state.score} of ${g.maxScore} points. You followed weekdays, months, seasons and a month grid!`;
      return;
    }
    el('round').textContent = `Round ${q.level + 1}: ${g.levels[q.level].title}`;
    el('question').textContent = q.prompt;
    el('hint').textContent = g.levels[q.level].hint;
    buttons.forEach((button, i) => {
      button.textContent = q.options[i];
      button.disabled = state.solved;
    });
    el('next').disabled = !state.solved;
    el('next').textContent = state.index === g.questions.length - 1 ? 'Finish quest' : 'Next stop';
    drawCalendar(q);
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    const old = state;
    const q = g.currentQuestion(state);
    if (!q) return;
    state = g.submitAnswer(state, q.options[i]);
    if (old === state) return;
    render();
    el('feedback').textContent = state.solved
      ? `You got it! ${q.explanation} +${state.score - old.score} ${state.score - old.score === 1 ? 'point' : 'points'}.`
      : `Try again. ${g.levels[q.level].hint} There is no hurry.`;
    if (state.solved) el('next').focus();
  }));
  el('next').addEventListener('click', () => {
    const old = state;
    state = g.advance(state);
    if (old === state) return;
    el('feedback').textContent = '';
    render();
    el(state.complete ? 'finish-title' : 'question').focus();
  });
  el('restart').addEventListener('click', () => {
    state = g.createGame();
    el('feedback').textContent = '';
    render();
    el('question').focus();
  });
  render();
  el('game').hidden = false;
})();
