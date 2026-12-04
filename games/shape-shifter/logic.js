(function (root) {
  'use strict';
  const shapes = {
    triangle: { name: 'Triangle', points: [[-36,28],[0,-36],[36,28]], fact: '3 straight sides and 3 corners. This triangle has one line of mirror symmetry.' },
    square: { name: 'Square', points: [[-32,-32],[32,-32],[32,32],[-32,32]], fact: '4 equal sides and 4 square corners. A square has four lines of mirror symmetry.' },
    rectangle: { name: 'Rectangle', points: [[-44,-22],[44,-22],[44,22],[-44,22]], fact: '4 sides and 4 square corners. This long rectangle has two lines of mirror symmetry.' },
    parallelogram: { name: 'Slanted parallelogram', points: [[-40,-26],[18,-26],[40,26],[-18,26]], fact: '4 sides and 4 corners. Opposite sides run in the same direction. This slanted shape has no line of mirror symmetry.' }
  };
  const levels = ['Sort by shape', 'Take a turn', 'Flip and discover', 'Build a house'];
  const puzzles = [
    { level:0, shape:'triangle', turns:0, flipped:false, clue:'Find the shape with 3 sides and 3 corners.', lesson:'A triangle stays a triangle when you turn it.' },
    { level:0, shape:'square', turns:0, flipped:false, clue:'Find 4 equal sides and 4 square corners.', lesson:'A square is also a special rectangle: all four of its sides are equal.' },
    { level:1, shape:'rectangle', turns:1, flipped:false, clue:'Make the long rectangle stand tall. Turn it a quarter turn.', lesson:'Turning changes direction, but not the number of sides or corners.' },
    { level:1, shape:'triangle', turns:2, flipped:false, clue:'Make the triangle point down. Two quarter turns make a half turn.', lesson:'A half turn is two quarter turns. This triangle still has 3 corners.' },
    { level:2, shape:'parallelogram', turns:0, flipped:true, clue:'Match the slant. Flip the parallelogram across a vertical mirror line.', lesson:'This slanted parallelogram has no mirror symmetry. Flipping changes its slant; turning alone cannot match this outline.' },
    { level:2, shape:'square', turns:1, flipped:true, clue:'Explore the square: try turning or flipping it, then check its fit.', lesson:'The square still fits after any quarter turn or flip! Mirror symmetry means the two halves match across a fold line.' },
    { level:3, shape:'square', turns:0, flipped:false, at:[160,145], clue:'Build the house walls: choose 4 equal sides and 4 square corners.', lesson:'The square makes the walls. Next, add a triangular roof.' },
    { level:3, shape:'triangle', turns:0, flipped:false, at:[160,85], clue:'Add a roof with 3 sides. Make its point face up.', lesson:'You built a house from a square and a triangle. Shapes can join to make a new picture!' }
  ];
  function freeze(value) {
    Object.values(value).forEach(v => { if (v && typeof v === 'object') freeze(v); });
    return Object.freeze(value);
  }
  freeze(shapes); freeze(levels); freeze(puzzles);
  const owns = id => Object.prototype.hasOwnProperty.call(shapes, id);
  const norm = n => ((n % 4) + 4) % 4;
  // SVG's y axis points down: (-y, x) is a clockwise quarter turn.
  function points(id, turns = 0, flipped = false) {
    if (!owns(id) || !Number.isInteger(turns)) return [];
    return shapes[id].points.map(([x,y]) => {
      if (flipped) x = -x;
      for (let i = 0; i < norm(turns); i++) [x,y] = [-y,x];
      return [x || 0,y || 0];
    });
  }
  const signature = polygon => polygon.map(p => p.join(',')).sort().join(';');
  function fits(state) {
    const p = puzzles[state.index];
    return Boolean(p && state.selected === p.shape &&
      signature(points(state.selected,state.turns,state.flipped)) === signature(points(p.shape,p.turns,p.flipped)));
  }
  function pose(id, turns, flipped) {
    if (!owns(id)) return 'No shape selected yet.';
    return `${shapes[id].name}: ${flipped ? 'flipped from its starting shape, then ' : ''}${norm(turns)} clockwise quarter turns from the starting position.`;
  }
  function initial() {
    return { index:0, selected:null, turns:0, flipped:false, solved:false, done:false, tries:0, score:0, message:'' };
  }
  function reduce(state, action) {
    if (!action || state.done) return state;
    const p = puzzles[state.index];
    if (action.type === 'next') {
      if (!state.solved) return state;
      if (state.index === puzzles.length - 1) return { ...state, done:true, message:'' };
      return { ...initial(), index:state.index + 1, score:state.score };
    }
    if (state.solved) return state;
    if (action.type === 'choose' && owns(action.id)) {
      return { ...state, selected:action.id, turns:0, flipped:false, message:`${shapes[action.id].name}. ${shapes[action.id].fact}` };
    }
    if (action.type === 'hint') return { ...state, message:`One way to fit: choose ${shapes[p.shape].name.toLowerCase()}, ${p.flipped ? 'flip first, then ' : ''}turn clockwise ${p.turns} quarter turns. Other matching positions count too.` };
    if (!state.selected) return action.type === 'check' ? { ...state, message:'Choose a shape first. Count its sides and corners.' } : state;
    if (action.type === 'rotate' || action.type === 'flip' || action.type === 'reset') {
      let turns = state.turns, flipped = state.flipped;
      if (action.type === 'rotate') turns = norm(turns + 1);
      // Screen-horizontal reflection after rotation: F R^r = R^-r F.
      if (action.type === 'flip') { turns = norm(-turns); flipped = !flipped; }
      if (action.type === 'reset') { turns = 0; flipped = false; }
      return { ...state, turns, flipped, message:pose(state.selected,turns,flipped) };
    }
    if (action.type === 'check') {
      if (fits(state)) return { ...state, solved:true, score:state.score + (state.tries ? 1 : 2), message:`It fits! ${p.lesson}` };
      return { ...state, tries:state.tries + 1, message:state.selected !== p.shape ? 'Try another shape. Count the sides and corners in the clue.' : 'Right shape! Try a turn or a flip to match the outline. You can use a hint.' };
    }
    return state;
  }
  const api = Object.freeze({ shapes, levels, puzzles, points, fits, pose, initial, reduce });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ShapeShifter = api;
})(typeof globalThis === 'object' ? globalThis : this);
