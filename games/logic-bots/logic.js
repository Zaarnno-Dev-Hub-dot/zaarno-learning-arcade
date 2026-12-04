/* Original Logic Bots engine. MIT; see ../../LICENSE. Classic script + Node export
   so the exact same pure engine works from file:// and in node --test. */
(function (root) {
  'use strict';
  const COMMANDS = Object.freeze({
    forward: 'Forward', left: 'Turn left', right: 'Turn right',
    repeat2: 'Repeat 2 times', repeat3: 'Repeat 3 times', end: 'End repeat',
    safe: 'If clear: forward'
  });
  const route = (width, height, start, goal, path) => ({ width, height, start, goal, path });
  const LEVELS = [
    { title: 'First delivery', concept: 'Sequence', limit: 5, par: 3,
      lesson: 'A program is a list of instructions. Add three Forward blocks, then Run to take Dot to the flag.',
      hint: 'Dot starts facing east (right). Each Forward moves one tile.',
      commands: ['forward', 'left', 'right'],
      routes: [route(4, 3, [0, 1, 1], [3, 1], ['0,1', '1,1', '2,1', '3,1'])] },
    { title: 'Around the corner', concept: 'Direction', limit: 9, par: 7,
      lesson: 'Turns change the way Dot faces, without moving. Travel to the corner, turn left, then head to the flag.',
      hint: 'Try three Forward blocks, Turn left, then three more Forward blocks.',
      commands: ['forward', 'left', 'right'],
      routes: [route(4, 4, [0, 3, 1], [3, 0], ['0,3', '1,3', '2,3', '3,3', '3,2', '3,1', '3,0'])] },
    { title: 'The repeat staircase', concept: 'Loops', limit: 6, par: 6,
      lesson: 'A repeat runs the blocks inside it again. Climb three steps using only six blocks, including End repeat.',
      hint: 'Repeat 3 times: Forward, Turn right, Forward, Turn left. Finish with End repeat.',
      commands: ['forward', 'left', 'right', 'repeat2', 'repeat3', 'end'],
      routes: [route(4, 4, [0, 0, 1], [3, 3], ['0,0', '1,0', '1,1', '2,1', '2,2', '3,2', '3,3'])] },
    { title: 'Think before you move', concept: 'Conditionals', limit: 7, par: 7,
      lesson: 'Make ONE program that reaches both flags. If clear moves only when the next tile is a path. Otherwise, it waits safely.',
      hint: 'Repeat 3 times: If clear. End repeat. Turn left. Repeat 3 times: If clear. End repeat.',
      commands: ['forward', 'left', 'right', 'repeat2', 'repeat3', 'end', 'safe'],
      routes: [
        route(4, 4, [0, 3, 1], [3, 0], ['0,3', '1,3', '2,3', '3,3', '3,2', '3,1', '3,0']),
        route(4, 4, [0, 3, 1], [2, 1], ['0,3', '1,3', '2,3', '2,2', '2,1'])
      ] }
  ];
  const freeze = value => {
    if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
    return value;
  };
  freeze(LEVELS);
  const DIRECTIONS = Object.freeze(['north', 'east', 'south', 'west']);
  const DELTAS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  function compile(program, allowed = Object.keys(COMMANDS), limit = 16) {
    if (!Array.isArray(program) || program.length === 0) throw new Error('Add a block before running your program.');
    if (program.length > limit) throw new Error(`Use at most ${limit} blocks. Try a repeat to save space.`);
    let cursor = 0;
    function group(depth) {
      const expanded = [];
      while (cursor < program.length) {
        const source = cursor;
        const command = program[cursor++];
        if (!Object.hasOwn(COMMANDS, command) || !allowed.includes(command)) throw new Error('That block is not available in this level.');
        if (command === 'end') {
          if (!depth) throw new Error('End repeat needs a Repeat block before it.');
          if (!expanded.length) throw new Error('Put at least one block inside the repeat.');
          return expanded;
        }
        if (command === 'repeat2' || command === 'repeat3') {
          if (depth >= 2) throw new Error('Use at most two repeats inside each other.');
          const body = group(depth + 1);
          for (let i = 0; i < Number(command.slice(-1)); i++) expanded.push(...body);
        } else expanded.push({ command, source });
        if (expanded.length > 64) throw new Error('That program is too long when repeated. Keep it to 64 actions.');
      }
      if (depth) throw new Error('Add End repeat to close your Repeat block.');
      return expanded;
    }
    return group(0);
  }

  function simulate(map, actions) {
    let [x, y, facing] = map.start;
    const path = new Set(map.path);
    const trace = [{ x, y, facing, source: -1, message: 'Ready at the start.' }];
    let won = x === map.goal[0] && y === map.goal[1];
    let reason = 'short';
    for (const { command, source } of actions) {
      if (won) break;
      let message = COMMANDS[command];
      if (command === 'left') facing = (facing + 3) % 4;
      else if (command === 'right') facing = (facing + 1) % 4;
      else {
        const nx = x + DELTAS[facing][0], ny = y + DELTAS[facing][1];
        const clear = nx >= 0 && nx < map.width && ny >= 0 && ny < map.height && path.has(`${nx},${ny}`);
        if (!clear && command === 'forward') {
          trace.push({ x, y, facing, source, message: 'Path blocked. Dot stayed on the safe tile.' });
          return { won: false, reason: 'blocked', trace };
        }
        if (clear) { x = nx; y = ny; message = command === 'safe' ? 'Path clear: moved forward.' : 'Moved forward.'; }
        else message = 'Path blocked: skipped Forward safely.';
      }
      won = x === map.goal[0] && y === map.goal[1];
      trace.push({ x, y, facing, source, message });
    }
    if (won) reason = 'goal';
    return { won, reason, trace };
  }

  function evaluate(levelIndex, program) {
    const level = LEVELS[levelIndex];
    if (!level || !Number.isInteger(levelIndex)) throw new RangeError('Unknown level.');
    let actions;
    try { actions = compile(program, level.commands, level.limit); }
    catch (error) { return { won: false, error: error.message, results: [], stars: 0 }; }
    const results = level.routes.map(map => simulate(map, actions));
    const won = results.every(result => result.won);
    return { won, results, stars: won ? (program.length <= level.par ? 3 : 2) : 0 };
  }

  function recordScore(scores, levelIndex, stars) {
    if (!Array.isArray(scores) || scores.length !== LEVELS.length || scores.some(s => !Number.isInteger(s) || s < 0 || s > 3)) throw new TypeError('Invalid score list.');
    if (!Number.isInteger(levelIndex) || !LEVELS[levelIndex] || !Number.isInteger(stars) || stars < 0 || stars > 3) throw new RangeError('Invalid score.');
    return scores.map((score, i) => i === levelIndex ? Math.max(score, stars) : score);
  }
  const api = Object.freeze({ COMMANDS, LEVELS, DIRECTIONS, compile, simulate, evaluate, recordScore });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LogicBots = api;
})(typeof globalThis === 'object' ? globalThis : this);
