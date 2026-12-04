# Punctuation Patrol

Choose the missing punctuation in 16 short sentences across four rounds:
Tell or Ask, Show Excitement, Make a List, and Patrol the Picnic.
The game practices periods, question marks, exclamation marks and list commas.
Suggested readers: ages 6-9, with an adult reading clues aloud if helpful.

Open [punctuation-patrol.html](../../punctuation-patrol.html) directly in a modern
browser. Keep its `games/punctuation-patrol` folder alongside the page. Classic
local scripts support opening the file without a server, install or internet.
There are no accounts, storage, analytics, sounds or timers.

Click or tap a named punctuation button, or use Tab and Enter/Space. A wrong
answer gives a hint and allows unlimited retries. A correct answer shows the
completed sentence and explains the mark. Choose Next sentence to continue.
Each first-try answer earns 2 points; a correct answer after a retry earns 1.
All 16 solved sentences complete the patrol, regardless of points. Play again
starts a fresh patrol. Closing or reloading the page clears progress.

## Verification

From the repository root, with plain Node (no installs):

```text
node --test games/punctuation-patrol/logic.test.cjs games/punctuation-patrol/acceptance.test.cjs
```

Tests cover all questions and answer choices, scoring, retry and repeated-click
boundaries, complete patrols, replay, actual UI scripts through a small DOM
adapter, local asset paths, static accessibility/security hooks, and exact byte
preservation of every baseline file. The DOM adapter does not render a browser.

Optional browser acceptance: open at 360px and 1280px widths; check that the
sentence and controls fit; play all rounds with keyboard only; verify hints,
focus on Next after solving, focus on the next sentence, completion and replay.
With a screen reader, confirm clue, missing punctuation and feedback are announced.
Check the browser network panel for no remote requests, and reduced motion mode.

## Implementation and credits

`logic.js` is the pure game module, loaded by the page and required by Node tests.
`ui.js` maps game state into native HTML controls using textContent. Questions,
code and styling are original for this project; no external assets are used.
System fonts follow existing Arcade games. The repository's [MIT license](../../LICENSE)
and [credits](../../CREDITS.md) apply.
