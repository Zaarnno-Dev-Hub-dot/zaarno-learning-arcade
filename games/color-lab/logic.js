(function (root) {
  'use strict';
  const paints = Object.freeze({
    red: Object.freeze({ name: 'Red', rgb: Object.freeze([220, 55, 65]) }),
    yellow: Object.freeze({ name: 'Yellow', rgb: Object.freeze([250, 204, 55]) }),
    blue: Object.freeze({ name: 'Blue', rgb: Object.freeze([45, 100, 205]) }),
    white: Object.freeze({ name: 'White', rgb: Object.freeze([255, 255, 255]) }),
    black: Object.freeze({ name: 'Black', rgb: Object.freeze([0, 0, 0]) })
  });
  const secondary = Object.freeze({
    'red+yellow': Object.freeze({ name: 'Orange', rgb: Object.freeze([239, 130, 40]) }),
    'blue+yellow': Object.freeze({ name: 'Green', rgb: Object.freeze([65, 151, 83]) }),
    'blue+red': Object.freeze({ name: 'Purple', rgb: Object.freeze([137, 77, 183]) })
  });
  const levels = Object.freeze([
    { title: 'A sunny orange', target: 'Orange', recipe: ['red', 'yellow'], hint: 'Try one drop of red and one drop of yellow.', lesson: 'Red + yellow makes orange in our paint model.' },
    { title: 'A leafy green', target: 'Green', recipe: ['yellow', 'blue'], hint: 'Try one drop of yellow and one drop of blue.', lesson: 'Yellow + blue makes green in our paint model.' },
    { title: 'A playful purple', target: 'Purple', recipe: ['blue', 'red'], hint: 'Try one drop of blue and one drop of red.', lesson: 'Blue + red makes purple in our paint model.' },
    { title: 'Make a tint', target: 'Pink', recipe: ['red', 'white'], hint: 'White makes a tint. Try red + white.', lesson: 'Adding white makes red lighter. A lighter paint color is called a tint.' },
    { title: 'Make a shade', target: 'Dark blue', recipe: ['blue', 'black'], hint: 'Black makes a shade. Try blue + black.', lesson: 'Adding black makes blue darker. A darker paint color is called a shade.' }
  ].map((level, index) => Object.freeze({ ...level, recipe: Object.freeze(level.recipe), allowed: Object.freeze(index < 3 ? ['red', 'yellow', 'blue'] : ['red', 'yellow', 'blue', 'white', 'black']) })));

  const validPaint = color => typeof color === 'string' && Object.hasOwn(paints, color);
  function mix(drops) {
    if (!Array.isArray(drops) || drops.length > 2 || !drops.every(validPaint)) throw new TypeError('Use zero, one, or two known paint drops.');
    let color;
    if (!drops.length) color = { name: 'Empty bowl', rgb: [245, 247, 250] };
    else if (drops.length === 1 || drops[0] === drops[1]) color = paints[drops[0]];
    else {
      const key = [...drops].sort().join('+');
      if (secondary[key]) color = secondary[key];
      else {
        const rgb = paints[drops[0]].rgb.map((value, i) => Math.round((value + paints[drops[1]].rgb[i]) / 2));
        const base = drops.find(p => p !== 'white' && p !== 'black');
        const name = !base ? 'Gray' : drops.includes('white') ? (base === 'red' ? 'Pink' : `Light ${base}`) : `Dark ${base}`;
        color = { name, rgb };
      }
    }
    return Object.freeze({ name: color.name, css: `rgb(${color.rgb.join(', ')})` });
  }
  const seal = state => Object.freeze({ ...state, drops: Object.freeze([...state.drops]) });
  const create = () => seal({ level: 0, drops: [], status: 'mixing', completed: 0, attempts: 0, message: 'Choose two paint drops. You can choose the same paint twice.' });
  function add(state, paint) {
    if (state.status === 'solved' || state.status === 'finished' || state.drops.length === 2 || !levels[state.level].allowed.includes(paint)) return state;
    const drops = [...state.drops, paint];
    return seal({ ...state, drops, status: 'mixing', message: drops.length === 2 ? 'Your mix is ready. Check it against the target!' : 'One drop in. Choose one more.' });
  }
  function clear(state) {
    if (state.status === 'solved' || state.status === 'finished') return state;
    return seal({ ...state, drops: [], status: 'mixing', message: 'A fresh bowl! Choose two paint drops.' });
  }
  function check(state) {
    if (state.status !== 'mixing' || state.drops.length !== 2) return state;
    const level = levels[state.level];
    const correct = [...state.drops].sort().join('+') === [...level.recipe].sort().join('+');
    return seal({ ...state, attempts: state.attempts + 1, completed: state.completed + (correct ? 1 : 0), status: correct ? 'solved' : 'retry',
      message: correct ? `You made ${level.target.toLowerCase()}! ${level.lesson}` : `You made ${mix(state.drops).name.toLowerCase()}. ${level.hint} Clear the bowl to try again.` });
  }
  function next(state) {
    if (state.status !== 'solved') return state;
    if (state.level === levels.length - 1) return seal({ ...state, status: 'finished' });
    return seal({ ...state, level: state.level + 1, drops: [], status: 'mixing', message: 'New target! Choose two paint drops.' });
  }
  const api = Object.freeze({ paints, levels, mix, create, add, clear, check, next });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ColorLab = api;
})(typeof globalThis === 'object' ? globalThis : this);
