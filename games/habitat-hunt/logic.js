(function (root) {
  'use strict';
  const habitats = [
    { id:'ocean', name:'Ocean', clue:'Salt water, waves and reefs' },
    { id:'forest', name:'Forest', clue:'Trees, leaves and shady branches' },
    { id:'desert', name:'Desert', clue:'Dry land with very little rain' },
    { id:'arctic', name:'Arctic', clue:'The far north: tundra, snow and sea ice' },
    { id:'grassland', name:'Grassland', clue:'Wide, grassy spaces with scattered trees' }
  ];
  const animals = [
    { id:'dolphin', name:'Bottlenose dolphin', habitat:'ocean', hint:'I swim in salty water and come up to breathe.', fact:'Bottlenose dolphins breathe air through a blowhole on top of their heads.' },
    { id:'squirrel', name:'Red squirrel', habitat:'forest', hint:'Tree branches are my climbing paths.', fact:'Red squirrels use their bushy tails to help them balance as they move through trees.' },
    { id:'fennec', name:'Fennec fox', habitat:'desert', hint:'My sandy home is dry. My big ears help me lose heat.', fact:'Fennec foxes have fur on the soles of their feet that helps protect them from hot sand.' },
    { id:'bear', name:'Polar bear', habitat:'arctic', hint:'I hunt from sea ice in the far north.', fact:'Polar bears use Arctic sea ice as a platform for hunting seals.' },
    { id:'zebra', name:'Plains zebra', habitat:'grassland', hint:'I graze in a herd on open, grassy land.', fact:'Plains zebras eat mostly grass. Each zebra has its own stripe pattern.' },
    { id:'octopus', name:'Common octopus', habitat:'ocean', hint:'I hide in rocky cracks beneath salty water.', fact:'An octopus has eight arms lined with suckers that help it explore and hold things.' },
    { id:'woodpecker', name:'Great spotted woodpecker', habitat:'forest', hint:'I tap on tree trunks to find food and make nest holes.', fact:'Great spotted woodpeckers use their strong beaks to dig nest holes in trees.' },
    { id:'camel', name:'Dromedary camel', habitat:'desert', hint:'My broad feet help me walk over dry sand.', fact:'A dromedary camel stores fat, not water, in its single hump.' },
    { id:'fox', name:'Arctic fox', habitat:'arctic', hint:'My thick fur keeps me warm on the northern tundra.', fact:'Arctic foxes have furry foot pads that help keep their feet warm.' },
    { id:'giraffe', name:'Giraffe', habitat:'grassland', hint:'I browse tall trees scattered across the African savanna.', fact:'Giraffes use their long tongues to pull leaves from branches.' },
    { id:'seahorse', name:'Seahorse', habitat:'ocean', hint:'I hold on to seagrass beneath salty water.', fact:'Seahorses can curl their tails around seagrass to hold themselves in place.' },
    { id:'orangutan', name:'Orangutan', habitat:'forest', hint:'I swing and climb among tropical trees.', fact:'Orangutans build sleeping nests from branches and leaves in trees.' },
    { id:'turtle', name:'Green sea turtle', habitat:'ocean', hint:'I swim over seagrass beds, but lay eggs on a beach.', fact:'Green sea turtles live in the ocean and come onto beaches to lay their eggs.' },
    { id:'panda', name:'Red panda', habitat:'forest', hint:'I climb trees in cool mountain woods where bamboo grows.', fact:'Red pandas eat mostly bamboo and use their long tails for balance in trees.' },
    { id:'sidewinder', name:'Sidewinder snake', habitat:'desert', hint:'I move sideways over dry, loose sand.', fact:'Sidewinder snakes lift parts of their bodies off the ground as they move across sand.' },
    { id:'muskox', name:'Musk ox', habitat:'arctic', hint:'My thick coat protects me on the cold northern tundra.', fact:'Musk oxen grow a soft, warm undercoat beneath their long outer hair.' },
    { id:'lion', name:'African lion', habitat:'grassland', hint:'My pride often lives on open African savannas.', fact:'African lions often live in groups called prides. Savannas are grasslands with scattered trees.' }
  ];
  const levels = [
    { title:'First footsteps', animals:['dolphin', 'squirrel', 'fennec'] },
    { title:'From ice to trees', animals:['bear', 'zebra', 'octopus', 'woodpecker'] },
    { title:'Look for adaptations', animals:['camel', 'fox', 'giraffe', 'seahorse', 'orangutan'] },
    { title:'The final expedition', animals:['turtle', 'panda', 'sidewinder', 'muskox', 'lion'] }
  ];
  function freeze(value) {
    Object.values(value).forEach(child => { if (child && typeof child === 'object') freeze(child); });
    return Object.freeze(value);
  }
  freeze(habitats); freeze(animals); freeze(levels);
  const animal = id => animals.find(entry => entry.id === id);
  const currentAnimals = state => levels[state.level].animals.map(animal);
  const createGame = () => ({ level:0, selected:null, placed:[], collected:[], attempts:0, complete:false });
  const roundComplete = state => currentAnimals(state).every(entry => state.placed.includes(entry.id));
  function select(state, id) {
    if (state.complete || state.placed.includes(id) || !levels[state.level].animals.includes(id)) return state;
    return { ...state, selected:id };
  }
  function clearSelection(state) { return state.selected === null ? state : { ...state, selected:null }; }
  function place(state, habitat) {
    if (state.complete || !state.selected || !habitats.some(entry => entry.id === habitat)) return { state, kind:'ignored' };
    const entry = animal(state.selected);
    if (!levels[state.level].animals.includes(entry.id) || state.placed.includes(entry.id)) return { state, kind:'ignored' };
    const next = { ...state, attempts:state.attempts + 1 };
    if (entry.habitat !== habitat) return { state:next, kind:'retry', animal:entry };
    return { state:{ ...next, selected:null, placed:[...state.placed, entry.id], collected:[...state.collected, entry.id] }, kind:'correct', animal:entry };
  }
  function advance(state) {
    if (state.complete || !roundComplete(state)) return state;
    if (state.level === levels.length - 1) return { ...state, complete:true, selected:null };
    return { ...state, level:state.level + 1, selected:null, placed:[] };
  }
  const api = Object.freeze({ habitats, animals, levels, animal, currentAnimals, createGame, roundComplete, select, clearSelection, place, advance });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HabitatHunt = api;
})(globalThis);
