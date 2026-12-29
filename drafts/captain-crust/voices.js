// ============================================================================================================
// CUSTOMER VOICES: the ElevenLabs hook
// Every line a sea monster says is in VOICE.lines below. Today each line shows as a speech bubble beside the
// monster (and the game's own grunts play). To give the monsters real voices later:
//   1. Record each line. File name = voices/<monster>-<event>-<number>.mp3, numbers start at 1.
//      Example: the second line of 'mabel.thanks' is voices/mabel-thanks-2.mp3,
//               the first line of 'gus.order.8' is voices/gus-order-8-1.mp3.
//   2. Upload the voices/ folder with the game.
//   3. Set useFiles to true below. A missing file is skipped quietly; the bubble still shows.
// VOICE.where says when each event plays. VOICE-LINES.txt lists every line and its file name, for a script.
// ============================================================================================================
(function () {
'use strict';
const CC = window.CC;
const V = CC.VOICE = {
  useFiles: false,          // <-- turn on once the voices/ files exist
  base: 'voices/', ext: '.mp3',
  cast: {
    mabel: 'Mabel: the first customer. A big, friendly sea monster, warm and bubbly, a little dramatic about food.',
    gus: 'Gus: huge, slow and deep. Talks in short grumbly sentences, often about himself ("Gus is hungry").',
    dot: 'Dot: the smallest. Quick, squeaky and very excited. Only appears in Level 3, Family dinner.'
  },
  where: {
    arrive: 'The monster rises out of the sea at the start of a level.',
    order: 'The plates fly in (one-monster orders): the monster says the amount on its order card.',
    thanks: 'The monster has just eaten an order that was exactly right.',
    sulk: 'The bell was rung with too little pie on the plate.',
    sneeze: 'Too much pie, just before the big sneeze.',
    splat: 'A slice hits the monster instead of the plate.',
    snack: 'A slice flies straight into the mouth. Snacks do not count.',
    miss: 'A slice falls into the sea.',
    cheer: 'The level is finished, just before the level card.'
  },
  lines: {
    'mabel.arrive': ['Is that pie I smell?', 'Ooh, the pie ship! Hello, Captain!'],
    'mabel.order.12': ['One whole pie, please!', 'A whole pie for me, Captain!'],
    'mabel.order.6': ['Just half a pie today, please.', 'Half a pie. Only half!'],
    'mabel.order.9': ['Three quarters of a pie, please!', 'Three quarters. Not a crumb more!'],
    'mabel.thanks': ['Mmm! Exactly right!', 'Perfect! Best captain on the sea.', 'Yum! Just what I asked for.'],
    'mabel.sulk': ['Is that all? I’m still hungry.', 'There’s a gap on my plate!'],
    'mabel.sneeze': ['Too... much... pie...', 'Oh no, that’s too mu... ah... ah...'],
    'mabel.splat': ['Hey! Plate, not face!', 'Oof! Right on the nose!'],
    'mabel.snack': ['Mmf! A snack! That doesn’t count.'],
    'mabel.miss': ['Over here, Captain!', 'The fish got that one.'],
    'mabel.cheer': ['Best dinner ever!', 'Come back tomorrow, Captain!'],

    'gus.arrive': ['Hrrm. Somebody said pie?', 'Gus. Is. Hungry.'],
    'gus.order.12': ['One whole pie. Hrrm.', 'A whole pie. For Gus.'],
    'gus.order.8': ['Two thirds of a pie. Big pieces.', 'Two thirds. Gus likes thirds.'],
    'gus.order.6': ['Half a pie. Just half.', 'Gus wants half. Hrrm.'],
    'gus.order.10': ['Five sixths of a pie, please.', 'Five sixths. Gus counted.'],
    'gus.thanks': ['Hrrm. Delicious.', 'That is exactly enough. Thank you.', 'Gus is happy now.'],
    'gus.sulk': ['Hrrm. Still a gap.', 'Gus wants more.'],
    'gus.sneeze': ['Too much... too... ahh...', 'Gus said that much. Not THAT much. Ahh...'],
    'gus.splat': ['Hrrm! Not on my head!', 'Gus is not a plate.'],
    'gus.snack': ['Crunch. Snack. Does not count.'],
    'gus.miss': ['Hrrm. Missed.', 'Splash. Gus is still hungry.'],
    'gus.cheer': ['Gus is full. Gus is happy.', 'Best pie in the whole sea.'],

    'dot.arrive': ['Hi hi hi! Is it dinner? Is it dinner?', 'Me too! Me too! I want pie!'],
    'dot.thanks': ['Yay! Exactly right!', 'Yummy yummy yummy!'],
    'dot.sulk': ['I’m still hungry!', 'Little bit more, please!'],
    'dot.sneeze': ['Too much! Ah... ah...'],
    'dot.splat': ['Eek! Pie in my eye!', 'Hee hee, that tickles!'],
    'dot.snack': ['Hee! Tiny snack!'],
    'dot.miss': ['Whoops!'],
    'dot.cheer': ['That was the best family dinner ever!', 'Again! Again!']
  },
  n: {}
};
// picks the next line for one monster and one event, and works out the file it would come from
V.pick = (who, ev) => {
  const k = who + '.' + ev, L = V.lines[k]; if (!L) return null;
  const n = V.n[k] = V.n[k] === undefined ? Math.floor(Math.random() * L.length) : (V.n[k] + 1) % L.length;
  return { key: k, n, text: L[n], file: V.base + who + '-' + ev.replace(/\./g, '-') + '-' + (n + 1) + V.ext };
};
// ===== ELEVENLABS HOOK: plays the recorded file for a line, when useFiles is on =====
V.play = line => { if (V.useFiles && line && CC.audio && CC.audio.voice) CC.audio.voice(line.file); };
})();
