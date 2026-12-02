(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WeatherWizards = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const freeze = value => {
    if (value && typeof value === 'object') {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  };
  const levels = freeze([
    { title: 'Dress for the day', hint: 'Read the weather clue. Choose what helps with that weather.' },
    { title: 'Make a weather plan', hint: 'Match the activity to the conditions in the clue.' },
    { title: 'Follow a water drop', hint: 'Start at the lake: evaporation, condensation, precipitation, collection.' },
    { title: 'Read the forecast', hint: 'Use the pretend forecast below. Larger Celsius numbers mean warmer air.' }
  ]);
  const cycle = freeze([
    { id: 'evaporation', label: 'Evaporation', detail: 'Liquid water changes into water vapor and enters the air.' },
    { id: 'condensation', label: 'Condensation', detail: 'Water vapor cools and forms tiny liquid drops in clouds.' },
    { id: 'precipitation', label: 'Precipitation', detail: 'Water falls from clouds as rain or snow.' },
    { id: 'collection', label: 'Collection', detail: 'Water gathers in places such as lakes. The cycle can keep going!' }
  ]);
  const forecast = freeze([
    { time: 'Morning', weather: 'Sunny', temperature: 18 },
    { time: 'Afternoon', weather: 'Rainy', temperature: 14 },
    { time: 'Evening', weather: 'Cloudy', temperature: 12 }
  ]);
  const choice = (id, label) => ({ id, label });
  const times = forecast.map(row => choice(row.time.toLowerCase(), row.time));
  const rows = [
    [0, 'Rain is falling on your short walk. What helps keep your feet dry?', [choice('boots', 'Waterproof boots'), choice('sandals', 'Open sandals'), choice('slippers', 'Indoor slippers')], 'boots', 'Waterproof boots help keep rainwater away from your feet.'],
    [0, 'Snow is falling and the air is very cold. What helps keep your body warm?', [choice('swimsuit', 'A swimsuit'), choice('coat', 'A warm coat'), choice('shorts', 'Light shorts')], 'coat', 'A warm coat helps your body keep its heat in cold weather.'],
    [0, 'The sky is clear and sunny. What shades your face on a walk?', [choice('mittens', 'Thick mittens'), choice('boots', 'Rain boots'), choice('hat', 'A wide-brimmed hat')], 'hat', 'A wide-brimmed hat gives your face shade on a sunny day.'],
    [0, 'A cool breeze is blowing. What can you wear over your shirt to block some wind?', [choice('jacket', 'A light wind jacket'), choice('goggles', 'Swimming goggles'), choice('sandals', 'Open sandals')], 'jacket', 'A light wind jacket helps block a cool breeze.'],
    [1, 'Rain is pouring outside. Which plan keeps your book and you dry?', [choice('outside', 'Read on an open lawn'), choice('inside', 'Read indoors'), choice('puddle', 'Read beside a puddle')], 'inside', 'Reading indoors keeps your book out of the rain.'],
    [1, 'Fresh snow covers the yard. An adult says it is okay to play there. What can you build with the snow?', [choice('sand', 'A sandcastle from dry sand'), choice('leaves', 'A pile of autumn leaves'), choice('snow', 'A small snow person')], 'snow', 'Snow can be packed together to build a small snow person. Wear warm clothes!'],
    [1, 'It is dry with a gentle breeze. Which activity uses the moving air?', [choice('pinwheel', 'Watch a pinwheel turn'), choice('puzzle', 'Solve an indoor puzzle'), choice('book', 'Read a book indoors')], 'pinwheel', 'The breeze can turn a pinwheel. Wind is moving air.'],
    [1, 'You hear thunder while playing outside. Which plan should you choose?', [choice('tree', 'Wait under a tree'), choice('indoors', 'Go inside a sturdy building with an adult'), choice('field', 'Keep playing in an open field')], 'indoors', 'Pause outdoor play and go inside a sturdy building with an adult when you hear thunder.'],
    ...cycle.map((step, i) => [2, [
      'Start at a lake. The sun warms the water. Which step changes liquid water into water vapor?',
      'Next, water vapor cools. Which step makes tiny water drops that form clouds?',
      'Next, drops grow and water falls from the clouds. Which step is this?',
      'Finally, water gathers in a lake again. Which step completes our simple loop?'
    ][i], cycle.map(item => choice(item.id, item.label)), step.id, step.detail]),
    [3, 'What weather is shown for the afternoon?', [choice('rainy', 'Rainy'), choice('snowy', 'Snowy'), choice('sunny', 'Sunny')], 'rainy', 'The afternoon row says Rainy.'],
    [3, 'Which part of the day has the highest temperature?', times, 'morning', 'Morning is 18 degrees Celsius, higher than 14 and 12.'],
    [3, 'Which part of the day has the lowest temperature?', times, 'evening', 'Evening is 12 degrees Celsius, lower than 14 and 18.'],
    [3, 'When does this forecast suggest bringing rain gear?', times, 'afternoon', 'The afternoon is the rainy part of this pretend forecast.']
  ];
  const questions = freeze(rows.map(([level, prompt, options, answer, explanation], id) => {
    // Account for the authored answer position so rotation cannot cancel it.
    const target = id % options.length;
    const offset = (options.findIndex(option => option.id === answer) - target + options.length) % options.length;
    return { id, level, prompt, options: [...options.slice(offset), ...options.slice(0, offset)], answer, explanation };
  }));
  function createGame() { return Object.freeze({ index: 0, attempts: 0, score: 0, solved: false, complete: false }); }
  function currentQuestion(state) { return state.complete ? null : questions[state.index]; }
  function submitAnswer(state, answer) {
    if (state.complete || state.solved) return state;
    const question = currentQuestion(state);
    if (!question.options.some(option => option.id === answer)) return state;
    const solved = answer === question.answer;
    return Object.freeze({ ...state, attempts: state.attempts + 1, solved,
      score: state.score + (solved ? (state.attempts === 0 ? 2 : 1) : 0) });
  }
  function advance(state) {
    if (state.complete || !state.solved) return state;
    if (state.index === questions.length - 1) return Object.freeze({ ...state, complete: true });
    return Object.freeze({ ...state, index: state.index + 1, attempts: 0, solved: false });
  }
  return Object.freeze({ levels, cycle, forecast, questions, createGame, currentQuestion, submitAnswer, advance, maxScore: questions.length * 2 });
});
