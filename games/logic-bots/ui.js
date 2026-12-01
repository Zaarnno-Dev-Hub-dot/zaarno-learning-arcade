/* Original Logic Bots UI. MIT; see ../../LICENSE. No storage or network APIs. */
(() => {
  'use strict';
  const { LEVELS, COMMANDS, DIRECTIONS, evaluate, recordScore } = window.LogicBots;
  const $ = id => document.getElementById(id);
  let levelIndex = 0, mapIndex = 0, program = [], scores = [0, 0, 0, 0];
  let outcome = null, cursor = 0, completedRun = false;
  const robot = '<svg class="robot" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 1 24 11h16Z" fill="currentColor"/><rect x="8" y="16" width="48" height="40" rx="13" fill="currentColor"/><rect x="15" y="23" width="34" height="16" rx="6" fill="#fffcf3"/><circle cx="24" cy="31" r="3" fill="#213e38"/><circle cx="40" cy="31" r="3" fill="#213e38"/><path d="M24 46h16" stroke="#fffcf3" stroke-width="4" stroke-linecap="round"/></svg>';
  const flag = '<svg class="tile-art" viewBox="0 0 48 48" aria-hidden="true"><path d="M13 40V7m1 1h22l-6 9 6 9H14" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  const element = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  function status(message, error = false) {
    $('status').textContent = message;
    $('status').dataset.tone = error ? 'error' : 'normal';
  }
  function currentState() {
    if (outcome?.results.length) {
      const trace = outcome.results[mapIndex].trace;
      return trace[Math.min(cursor, trace.length - 1)];
    }
    const [x, y, facing] = LEVELS[levelIndex].routes[mapIndex].start;
    return { x, y, facing, source: -1 };
  }
  function renderBoard() {
    const map = LEVELS[levelIndex].routes[mapIndex], state = currentState();
    $('board').replaceChildren();
    $('board').style.gridTemplateColumns = `repeat(${map.width},1fr)`;
    $('board').style.aspectRatio = `${map.width} / ${map.height}`;
    for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
      const isPath = map.path.includes(`${x},${y}`), isGoal = x === map.goal[0] && y === map.goal[1];
      const tile = element('div', '', `cell${isPath ? ' path' : ''}${isGoal ? ' goal' : ''}`);
      tile.setAttribute('aria-hidden', 'true');
      if (x === state.x && y === state.y) {
        // Only fixed original SVG literals enter innerHTML; no user or URL content.
        tile.innerHTML = robot;
        tile.firstElementChild.style.transform = `rotate(${state.facing * 90}deg)`;
      } else if (isGoal) tile.innerHTML = flag;
      if (isGoal) tile.append(element('span', 'Finish', 'tile-label'));
      else if (x === map.start[0] && y === map.start[1]) tile.append(element('span', 'Start', 'tile-label'));
      $('board').append(tile);
    }
    const location = `Dot: row ${state.y + 1}, column ${state.x + 1}, facing ${DIRECTIONS[state.facing]}.`;
    $('position').textContent = location;
    const description = `${map.width} columns by ${map.height} rows. Rows count from the top; columns from the left. ${location} Finish: row ${map.goal[1] + 1}, column ${map.goal[0] + 1}. Path tiles: ${map.path.map(p => { const [x, y] = p.split(',').map(Number); return `row ${y + 1} column ${x + 1}`; }).join('; ')}. All other tiles are blocked.`;
    $('board').setAttribute('aria-label', description);
    $('map-text').textContent = description;
    document.querySelectorAll('#maps button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === mapIndex)));
    document.querySelectorAll('#program button').forEach((b, i) => b.classList.toggle('active', i === state.source));
  }
  function renderTrace() {
    $('trace').replaceChildren();
    if (!outcome?.results.length) {
      $('trace').append(element('li', 'Run or step through a program to see each action.'));
      return;
    }
    const trace = outcome.results[mapIndex].trace;
    trace.slice(1, cursor + 1).forEach(s => $('trace').append(element('li', `Block ${s.source + 1}: ${s.message} Row ${s.y + 1}, column ${s.x + 1}, facing ${DIRECTIONS[s.facing]}.`)));
  }
  function renderLevels() {
    $('levels').replaceChildren();
    LEVELS.forEach((level, i) => {
      const button = element('button', `${i + 1}. ${level.concept}`);
      button.append(element('small', scores[i] ? `${scores[i]} / 3 stars earned` : 'Ready to explore'));
      if (i === levelIndex) button.setAttribute('aria-current', 'step');
      button.addEventListener('click', () => loadLevel(i));
      $('levels').append(button);
    });
    $('score').textContent = `${scores.reduce((a, b) => a + b, 0)} / 12 stars`;
  }
  function resetRun(message = 'Robot reset. Your program is ready to try again.') {
    outcome = null; cursor = 0; completedRun = false;
    $('next').hidden = true;
    $('results').replaceChildren();
    $('step').disabled = false;
    status(message);
    renderBoard(); renderTrace();
  }
  function renderProgram() {
    $('program').replaceChildren();
    let depth = 0;
    program.forEach((command, index) => {
      if (command === 'end') depth = Math.max(0, depth - 1);
      const li = element('li');
      li.style.marginLeft = `${Math.min(depth, 2) * 14}px`;
      li.append(element('span', String(index + 1), 'block-number'));
      const button = element('button', COMMANDS[command]);
      button.setAttribute('aria-label', `Remove block ${index + 1}: ${COMMANDS[command]}`);
      button.append(element('span', 'Remove', 'remove'));
      button.addEventListener('click', () => {
        program.splice(index, 1); renderProgram(); resetRun('Block removed. Check the new sequence.');
        const remaining = $('program').querySelectorAll('button');
        (remaining[Math.min(index, remaining.length - 1)] || $('palette').firstElementChild).focus();
      });
      li.append(button); $('program').append(li);
      if (command.startsWith('repeat')) depth++;
    });
    $('empty').hidden = program.length > 0;
    $('count').textContent = `${program.length} / ${LEVELS[levelIndex].limit} blocks`;
    $('undo').disabled = $('clear').disabled = program.length === 0;
    // Keep palette buttons focusable at the limit; a press explains how to recover.
  }
  function loadLevel(index) {
    levelIndex = index; mapIndex = 0; program = [];
    const level = LEVELS[index];
    $('finish').hidden = true; $('workspace').hidden = false;
    $('level-title').textContent = `${index + 1}. ${level.title}`;
    $('lesson').textContent = level.lesson;
    $('hint-text').textContent = level.hint;
    $('hint').open = false;
    $('trace-details').open = false;
    $('palette').replaceChildren();
    level.commands.forEach(command => {
      const button = element('button', COMMANDS[command]);
      button.dataset.command = command;
      button.addEventListener('click', () => {
        if (program.length >= level.limit) { status(`Your ${level.limit} blocks are full. Remove a block or use a repeat.`, true); return; }
        program.push(command); renderProgram(); resetRun(`${COMMANDS[command]} added. ${program.length} of ${level.limit} blocks.`);
      });
      $('palette').append(button);
    });
    $('maps').replaceChildren();
    $('maps').hidden = level.routes.length < 2;
    level.routes.forEach((map, i) => {
      const button = element('button', `Path ${i + 1}`);
      button.addEventListener('click', () => {
        mapIndex = i; renderBoard(); renderTrace();
        status(`Showing path ${i + 1}. ${$('position').textContent}${completedRun ? ' Results for both paths are below.' : ''}`);
      });
      $('maps').append(button);
    });
    renderLevels(); renderProgram(); resetRun('Add instructions, then run your program.');
    $('level-title').focus();
  }
  function prepare() {
    if (outcome) return true;
    outcome = evaluate(levelIndex, program);
    if (outcome.error) { status(outcome.error, true); outcome = null; return false; }
    cursor = 0;
    return true;
  }
  function finishRun() {
    completedRun = true;
    $('step').disabled = true;
    $('results').replaceChildren();
    outcome.results.forEach((result, i) => {
      const why = result.won ? 'Flag reached.' : result.reason === 'blocked' ? 'Path blocked. Turn, or use If clear when available.' : 'Program ended before the flag. Add a move or change a turn.';
      $('results').append(element('p', `${outcome.results.length > 1 ? `Path ${i + 1}: ` : ''}${why}`));
    });
    if (outcome.won) {
      scores = recordScore(scores, levelIndex, outcome.stars);
      renderLevels();
      status(`Delivery complete! ${outcome.stars} of 3 stars. ${outcome.stars === 3 ? 'A compact, clever program.' : 'Try fewer blocks for the third star.'}`);
      $('next').hidden = false;
      $('next').textContent = scores.every(s => s > 0) ? 'Finish adventure' : levelIndex < LEVELS.length - 1 ? 'Next level' : 'Try an unfinished level';
    } else status('Not there yet. Use the trace to find the block to change, then try again.', true);
  }
  $('run').addEventListener('click', () => {
    if (!prepare()) return;
    cursor = Math.max(...outcome.results.map(r => r.trace.length - 1));
    renderBoard(); renderTrace(); finishRun();
  });
  $('step').addEventListener('click', () => {
    if (!prepare()) return;
    cursor++;
    renderBoard(); renderTrace();
    const state = currentState();
    status(`Step ${cursor}. ${state.message} ${$('position').textContent}`);
    if (cursor >= Math.max(...outcome.results.map(r => r.trace.length - 1))) finishRun();
  });
  $('reset').addEventListener('click', () => resetRun());
  $('undo').addEventListener('click', () => {
    program.pop(); renderProgram(); resetRun('Last block removed.');
    if (!program.length) $('palette').firstElementChild.focus();
  });
  $('clear').addEventListener('click', () => {
    program = []; renderProgram(); resetRun('Program cleared. Choose a block to start again.');
    $('palette').firstElementChild.focus();
  });
  $('next').addEventListener('click', () => {
    if (scores.every(s => s > 0)) {
      $('workspace').hidden = true; $('finish').hidden = false;
      $('finish-score').textContent = `${scores.reduce((a, b) => a + b, 0)} of 12 stars earned. Replay any level to practice a shorter program.`;
      $('finish-title').focus();
    } else loadLevel(levelIndex < LEVELS.length - 1 ? levelIndex + 1 : scores.findIndex(s => !s));
  });
  $('replay').addEventListener('click', () => { scores = [0, 0, 0, 0]; loadLevel(0); });
  loadLevel(0);
})();
