# Map Mixup

Explore fictional Pebble Island through four untimed levels: compass directions,
map keys, grid coordinates, and short routes. Each level has four challenges.
This is map-reading practice, not real-world geography or GeoQuest content.

Open `../../map-mixup.html` directly in a browser with this folder beside it.
No server, install, account, network connection or build is needed. The page uses
two local classic scripts: `logic.js` (pure rules) and `ui.js` (DOM adapter).

Choose a direction or place in levels 1–2; choose a square on the map in levels
3–4. Choose on map moves keyboard focus to the squares. Tab reaches the native
buttons; Enter or Space activates them. Every solved
challenge earns one discovery. Hints and retries have no penalty. Next challenge
unlocks after a correct answer. Explore again resets all progress after finishing.
Reloading also resets progress; nothing is saved or sent.

From the repository root, verify with plain Node:

```text
node --test games/map-mixup/logic.test.cjs games/map-mixup/acceptance.test.cjs
```

Tests cover the map data, independently calculated route answers, retries,
single-award scoring, locked progression, all four levels, replay, immutable
state, local resource references and baseline file preservation. Acceptance
tests execute both shipped scripts with a minimal DOM adapter. They check
rendered DOM state and event handling, not browser layout or native keyboard
behavior. No browser rendering or assistive-technology pass is claimed.

Optional browser checklist: open at desktop and 320px width; confirm all text
and squares fit; complete levels with Tab/Enter/Space and touch; check visible
focus and spoken feedback; finish and replay; enable reduced motion. Targets
are at least 44px wide and 48px high. The game has no animation or sound.
