(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MapMixup = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const freeze = value => {
    if (value && typeof value === 'object') {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  };
  const columns = ['A', 'B', 'C', 'D', 'E'];
  const landmarks = freeze([
    { id:'light', name:'Lighthouse', cell:'B1', symbol:'Circle', path:'M16 5a11 11 0 1 0 0 22a11 11 0 1 0 0-22' },
    { id:'grove', name:'Tree grove', cell:'D2', symbol:'Triangle', path:'M16 4L29 27H3Z' },
    { id:'camp', name:'Camp', cell:'B3', symbol:'Tent', path:'M3 27L16 5L29 27ZM11 27L16 17L21 27' },
    { id:'pond', name:'Pond', cell:'D4', symbol:'Waves', path:'M3 10Q9 3 16 10T29 10M3 22Q9 15 16 22T29 22' },
    { id:'dock', name:'Dock', cell:'C5', symbol:'Rectangle', path:'M5 10H27V22H5Z' }
  ]);
  const cells = freeze(Array.from({ length:25 }, (_, i) => {
    const coordinate = columns[i % 5] + (Math.floor(i / 5) + 1);
    return { coordinate, terrain:['A1', 'E1', 'A5', 'E5'].includes(coordinate) ? 'water' : 'land',
      landmark:landmarks.find(l => l.cell === coordinate)?.id || null };
  }));
  const levels = freeze([
    { title:'Find your bearings', help:'North is up, south is down, east is right, and west is left on this map.' },
    { title:'Read the map key', help:'A map key tells you what each symbol means. Match the challenge symbol to the key.' },
    { title:'Find a square', help:'Read the column letter first, then the row number. Rows start at 1 at the top.' },
    { title:'Follow a route', help:'Start at the named square. Move one square for each step. North goes toward row 1.' }
  ]);
  const directions = ['North', 'East', 'South', 'West'];
  const choices = ['Lighthouse', 'Tree grove', 'Camp', 'Pond'];
  const rows = [
    [0, 'choice', 'From camp at B3, which direction leads to the lighthouse at B1?', 'North', 'B1 is above B3, so you travel north.', 'Compare the row numbers: 3 to 1 moves up.'],
    [0, 'choice', 'From the tree grove at D2, which direction leads to the pond at D4?', 'South', 'D4 is below D2, so you travel south.', 'Compare the row numbers: 2 to 4 moves down.'],
    [0, 'choice', 'Start at B2. Which direction leads to the tree grove at D2?', 'East', 'D2 is to the right of B2, so you travel east.', 'The row stays 2. Columns B to D move right.'],
    [0, 'choice', 'Start at D3. Which direction leads to camp at B3?', 'West', 'B3 is to the left of D3, so you travel west.', 'The row stays 3. Columns D to B move left.'],
    [1, 'choice', 'What does the circle symbol mean on this island?', 'Lighthouse', 'The circle in the key stands for the lighthouse.', 'Look for the circle in the map key.', 'light'],
    [1, 'choice', 'What does the triangle symbol mean on this island?', 'Tree grove', 'The triangle in the key stands for the tree grove.', 'Compare the simple triangle with the tent: the tent has an opening.', 'grove'],
    [1, 'choice', 'What does the tent symbol mean on this island?', 'Camp', 'The tent in the key stands for camp.', 'Find the triangle with a small opening in the map key.', 'camp'],
    [1, 'choice', 'What do the wave symbols mean on this island?', 'Pond', 'The waves in the key stand for the pond.', 'Find the pair of curved lines in the map key.', 'pond'],
    [2, 'grid', 'Find the lighthouse. Choose its square on the map.', 'B1', 'The lighthouse is in column B, row 1: B1.', 'Find the circle, then read its column and row.'],
    [2, 'grid', 'Find the tree grove. Choose its square on the map.', 'D2', 'The tree grove is in column D, row 2: D2.', 'Find the triangle, then read its column and row.'],
    [2, 'grid', 'Find the dock. Choose its square on the map.', 'C5', 'The dock is in column C, row 5: C5.', 'The rectangle is the dock. Read the column letter before the row number.'],
    [2, 'grid', 'Find column E, row 3. Choose that square.', 'E3', 'Column E and row 3 meet at E3.', 'Trace down from E and across from 3.'],
    [3, 'grid', 'Start at camp, B3. Go 2 squares north, then 1 square east. Where do you finish?', 'C1', 'B3 to B2 to B1, then east to C1. You arrived!', 'North makes the row number smaller. East moves to the next letter.'],
    [3, 'grid', 'Start at the tree grove, D2. Go 2 squares south, then 2 squares west. Where do you finish?', 'B4', 'D2 to D3 to D4, then west to C4 and B4.', 'South makes the row number larger. West moves toward column A.'],
    [3, 'grid', 'Start at the dock, C5. Go 1 square north, then 1 square east. Where do you finish?', 'D4', 'C5 to C4, then east to the pond at D4.', 'Move up one row, then right one column.'],
    [3, 'grid', 'Start at the lighthouse, B1. Go 2 squares south. Where do you finish?', 'B3', 'B1 to B2 to camp at B3. Your island journey is complete!', 'Stay in column B and count two rows down.']
  ];
  const questions = freeze(rows.map(([level, mode, prompt, answer, explanation, hint, symbol], id) =>
    ({ id, level, mode, prompt, answer, explanation, hint, symbol:symbol || null,
      options:mode === 'grid' ? cells.map(c => c.coordinate) : (level === 0 ? directions.slice() : choices.slice()) })));
  function createGame() { return freeze({ index:0, score:0, attempts:0, solved:false, complete:false }); }
  function currentQuestion(state) { return state.complete ? null : questions[state.index]; }
  function submitAnswer(state, answer) {
    if (state.complete || state.solved || !currentQuestion(state).options.includes(answer)) return state;
    const solved = answer === currentQuestion(state).answer;
    return freeze({ ...state, attempts:state.attempts + 1, solved, score:state.score + Number(solved) });
  }
  function advance(state) {
    if (state.complete || !state.solved) return state;
    return state.index === questions.length - 1 ? freeze({ ...state, complete:true })
      : freeze({ ...state, index:state.index + 1, attempts:0, solved:false });
  }
  return freeze({ columns, landmarks, cells, levels, questions, createGame, currentQuestion, submitAnswer, advance, maxScore:questions.length });
});
