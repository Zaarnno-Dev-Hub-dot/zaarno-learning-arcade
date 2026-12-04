(function (root) {
  'use strict';
  const freeze = value => {
    if (value && typeof value === 'object') {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  };
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const seasons = ['Winter', 'Spring', 'Summer', 'Autumn'];
  const levels = [
    { title: 'Weekday trail', hint: 'Read the weekday ribbon from left to right. After Sunday, start again at Monday.' },
    { title: 'Month bridge', hint: 'Follow the month guide in order. After December, the next year begins with January.' },
    { title: 'Season grove', hint: 'Use the story-season guide. These seasons belong to our imaginary island.' },
    { title: 'Calendar lookout', hint: 'Find a date in the grid. Follow its column up to the weekday heading.' }
  ];
  // A fixed story year: every month has 28 days and starts on Wednesday.
  // 28 is divisible by 7, so the next month also starts on Wednesday.
  function weekday(date) {
    if (!Number.isInteger(date) || date < 1 || date > 28) throw new RangeError('Story dates run from 1 to 28.');
    return days[(date + 1) % 7];
  }
  function season(month) {
    if (!Number.isInteger(month) || month < 0 || month > 11) throw new RangeError('Month index must be 0 to 11.');
    return seasons[Math.floor(((month + 1) % 12) / 3)];
  }
  function monthGrid() {
    return Array.from({ length: 5 }, (_, row) => Array.from({ length: 7 }, (_, col) => {
      const date = row * 7 + col - 1;
      return date >= 1 && date <= 28 ? date : null;
    }));
  }
  const questions = [
    { level: 0, prompt: 'Which day comes after Monday?', options: ['Sunday', 'Tuesday', 'Friday', 'Wednesday'], answer: 'Tuesday', explanation: 'Monday is followed by Tuesday.' },
    { level: 0, prompt: 'Which day comes just before Friday?', options: ['Saturday', 'Monday', 'Thursday', 'Sunday'], answer: 'Thursday', explanation: 'Thursday comes just before Friday.' },
    { level: 0, prompt: 'Which day comes after Sunday?', options: ['Monday', 'Saturday', 'Wednesday', 'Tuesday'], answer: 'Monday', explanation: 'The week repeats: Sunday is followed by Monday.' },
    { level: 0, prompt: 'Today is Saturday. What day will it be in two days?', options: ['Sunday', 'Tuesday', 'Friday', 'Monday'], answer: 'Monday', explanation: 'One day after Saturday is Sunday; two days after is Monday.' },
    { level: 1, prompt: 'Which month comes after March?', options: ['May', 'February', 'April', 'June'], answer: 'April', explanation: 'March is month 3, and April is month 4.' },
    { level: 1, prompt: 'Which month comes just before September?', options: ['August', 'October', 'July', 'December'], answer: 'August', explanation: 'August comes just before September.' },
    { level: 1, prompt: 'Which month comes after December?', options: ['November', 'February', 'March', 'January'], answer: 'January', explanation: 'After December, a new year begins with January.' },
    { level: 1, prompt: 'What is the sixth month of the year?', options: ['July', 'June', 'May', 'April'], answer: 'June', explanation: 'Count from January: January, February, March, April, May, June.' },
    { level: 2, prompt: 'On Story Island, which season includes January?', options: ['Winter', 'Spring', 'Summer', 'Autumn'], answer: 'Winter', explanation: 'Our story winter includes December, January and February.' },
    { level: 2, prompt: 'On Story Island, which season begins in March?', options: ['Winter', 'Spring', 'Summer', 'Autumn'], answer: 'Spring', explanation: 'Our story spring includes March, April and May.' },
    { level: 2, prompt: 'On Story Island, which season includes August?', options: ['Winter', 'Spring', 'Summer', 'Autumn'], answer: 'Summer', explanation: 'Our story summer includes June, July and August.' },
    { level: 2, prompt: 'On Story Island, which season begins in September?', options: ['Winter', 'Spring', 'Summer', 'Autumn'], answer: 'Autumn', explanation: 'Our story autumn includes September, October and November.' },
    { level: 3, month: 3, date: 15, prompt: 'Look at story April. What weekday is the 15th?', options: ['Monday', 'Friday', 'Wednesday', 'Sunday'], answer: 'Wednesday', explanation: 'Find 15, then read the heading above its column: Wednesday.' },
    { level: 3, month: 3, date: 28, prompt: 'What weekday is the last day of story April?', options: ['Tuesday', 'Wednesday', 'Monday', 'Saturday'], answer: 'Tuesday', explanation: 'Story April ends on 28. The 28th is in the Tuesday column.' },
    { level: 3, month: 4, date: 1, prompt: 'Now look at story May. What weekday is the 1st?', options: ['Sunday', 'Monday', 'Tuesday', 'Wednesday'], answer: 'Wednesday', explanation: 'After Tuesday, April 28, comes Wednesday, May 1. Each story month lasts exactly four weeks.' },
    { level: 3, month: 4, prompt: 'What date is the third Friday in story May?', options: ['10', '17', '24', '19'], answer: '17', explanation: 'Read down the Friday column: 3 is the first Friday, 10 is the second, and 17 is the third.' }
  ].map((q, id) => ({ ...q, id }));
  function createGame() { return freeze({ index: 0, score: 0, mistakes: 0, solved: false, complete: false }); }
  function currentQuestion(state) { return state.complete ? null : questions[state.index]; }
  function submitAnswer(state, answer) {
    const q = currentQuestion(state);
    if (!q || state.solved || !q.options.includes(answer)) return state;
    if (answer !== q.answer) return freeze({ ...state, mistakes: state.mistakes + 1 });
    return freeze({ ...state, solved: true, score: state.score + (state.mistakes === 0 ? 2 : 1) });
  }
  function advance(state) {
    if (state.complete || !state.solved) return state;
    if (state.index === questions.length - 1) return freeze({ ...state, complete: true });
    return freeze({ ...state, index: state.index + 1, solved: false, mistakes: 0 });
  }
  const api = freeze({ days, months, seasons, levels, questions, weekday, season, monthGrid, createGame, currentQuestion, submitAnswer, advance, maxScore: questions.length * 2 });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CalendarQuest = api;
})(globalThis);
