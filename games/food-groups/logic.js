(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PlatePlanner = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const groups = Object.freeze([
    ['fruit', 'Fruit', 'Apples, bananas and oranges'],
    ['vegetable', 'Vegetables', 'Carrots, broccoli and spinach'],
    ['grain', 'Grains', 'Rice, bread and oats'],
    ['protein', 'Protein foods', 'Eggs, tofu and lentils'],
    ['dairy', 'Dairy & fortified soy', 'Milk, yogurt and fortified soy drink']
  ].map(([id, name, examples]) => Object.freeze({ id, name, examples })));
  const foods = Object.freeze([
    ['apple', 'Apple', 'fruit'], ['banana', 'Banana', 'fruit'], ['orange', 'Orange', 'fruit'],
    ['carrot', 'Carrot', 'vegetable'], ['broccoli', 'Broccoli', 'vegetable'], ['spinach', 'Spinach', 'vegetable'],
    ['rice', 'Rice', 'grain'], ['bread', 'Bread', 'grain'], ['oats', 'Oats', 'grain'],
    ['egg', 'Egg', 'protein'], ['tofu', 'Tofu', 'protein'], ['lentils', 'Lentils', 'protein'],
    ['milk', 'Milk', 'dairy'], ['yogurt', 'Yogurt', 'dairy'], ['soy', 'Fortified soy drink', 'dairy']
  ].map(([id, name, group]) => Object.freeze({ id, name, group })));
  const levels = Object.freeze([
    { title: 'From the garden', mode: 'sort', foodIds: ['apple', 'carrot', 'broccoli', 'banana'], groupIds: ['fruit', 'vegetable'] },
    { title: 'Grains & protein', mode: 'sort', foodIds: ['rice', 'tofu', 'egg', 'bread'], groupIds: ['grain', 'protein'] },
    { title: 'Mix it up', mode: 'sort', foodIds: ['yogurt', 'orange', 'oats', 'spinach', 'lentils'], groupIds: groups.map(g => g.id) },
    { title: 'Make your plate', mode: 'plate', foodIds: ['apple', 'carrot', 'rice', 'tofu', 'yogurt', 'banana', 'broccoli', 'bread', 'egg', 'soy'], groupIds: groups.map(g => g.id) }
  ].map(level => Object.freeze({ ...level, foodIds: Object.freeze(level.foodIds), groupIds: Object.freeze(level.groupIds) })));
  const findFood = id => foods.find(food => food.id === id);
  const freeze = state => Object.freeze({ ...state, plate: Object.freeze({ ...state.plate }) });
  const currentLevel = state => levels[state.level];
  const currentFood = state => state.complete || currentLevel(state).mode !== 'sort' ? null : findFood(currentLevel(state).foodIds[state.index]);
  const missingGroups = state => groups.filter(group => !state.plate[group.id]);
  function createGame() {
    return freeze({ level: 0, index: 0, sorted: 0, solved: false, complete: false, plate: {}, feedback: '', lastFood: null });
  }
  function sortFood(state, groupId) {
    if (state.complete || state.solved || currentLevel(state).mode !== 'sort' || !currentLevel(state).groupIds.includes(groupId)) return state;
    const correct = currentFood(state).group === groupId;
    return freeze({ ...state, solved: correct, sorted: state.sorted + Number(correct), feedback: correct ? 'sorted' : 'retry' });
  }
  function chooseFood(state, foodId) {
    if (state.complete || state.solved || currentLevel(state).mode !== 'plate' || !currentLevel(state).foodIds.includes(foodId)) return state;
    const food = findFood(foodId);
    if (state.plate[food.group] === foodId) return state;
    return freeze({ ...state, plate: { ...state.plate, [food.group]: foodId }, feedback: 'picked', lastFood: foodId });
  }
  function removeGroup(state, groupId) {
    if (state.complete || state.solved || currentLevel(state).mode !== 'plate' || !groups.some(g => g.id === groupId) || !state.plate[groupId]) return state;
    const plate = { ...state.plate };
    const lastFood = plate[groupId];
    delete plate[groupId];
    return freeze({ ...state, plate, feedback: 'removed', lastFood });
  }
  function checkPlate(state) {
    if (state.complete || state.solved || currentLevel(state).mode !== 'plate') return state;
    const balanced = missingGroups(state).length === 0;
    return freeze({ ...state, solved: balanced, feedback: balanced ? 'balanced' : 'missing' });
  }
  function advance(state) {
    if (state.complete || !state.solved) return state;
    if (state.level === levels.length - 1) return freeze({ ...state, complete: true });
    const endOfLevel = state.index === currentLevel(state).foodIds.length - 1;
    return freeze({ ...state, level: state.level + Number(endOfLevel), index: endOfLevel ? 0 : state.index + 1, solved: false, feedback: '' });
  }
  return Object.freeze({ groups, foods, levels, findFood, currentLevel, currentFood, missingGroups, createGame, sortFood, chooseFood, removeGroup, checkPlate, advance, totalSorts: 13 });
});
