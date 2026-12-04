# Story Sequencer

Put picture-and-sentence cards in story order: beginning, middle, end.
Four original mini stories grow from 3 to 6 steps: a block tower, a paper
boat, a thank-you card, and a toy train trip. This practices causal and
temporal sequencing rather than spelling, punctuation, math, or shape matching.

Open `../../story-sequencer.html` in a modern browser. Keep the page and its
`games/story-sequencer` folder together. No server, install, account or internet
connection is required. The catalog is intentionally unchanged.

Use Earlier and Later beside each card to move it one position. With a keyboard,
Tab to a button and press Enter or Space. Focus follows the moved card; at the
top or bottom it switches to that card's available direction. Read all steps,
then choose Check my story. A hint and unlimited retries are available, with no
timer or penalty. Each solved story counts once. Next story unlocks only after
the current story is solved. After all four, Play again starts a fresh shuffle.

Each step has its own locally drawn geometric SVG diagram and accessible text
description. No audio or narrator is added or changed. Controls are at least
48px tall. Live feedback, visible focus, semantic lists, mobile layouts and a
reduced-motion rule are included. Progress is memory-only and resets on reload.

From the repository root, run the dependency-free checks:

```text
node --test games/story-sequencer/logic.test.cjs games/story-sequencer/acceptance.test.cjs
```

The pure engine exports via CommonJS for tests and a browser global for the
page. Acceptance tests execute both shipped scripts in a minimal DOM adapter;
they check interactions, pictures, focus requests and baseline preservation.
The adapter is not a browser: it cannot certify actual rendering, native
keyboard activation, screen-reader announcements, or local-file CSP behavior.

Optional real-browser acceptance checklist:

1. Open the page directly from disk at desktop width and at 390px and 320px.
   Confirm all pictures and sentences are readable with no horizontal overflow.
2. Use only Tab and Enter/Space to reorder cards, including both ends. Focus
   must stay on the moved card's enabled button. Repeat with touch/pointer.
3. Check a wrong story, request a hint, then solve it. Retries must not lose
   cards or award completion. A solved story locks movement and unlocks Next.
4. Finish all four stories, then replay. Completion must reset to zero and
   the first board must be unsolved. Reload also resets progress.
5. At 200% zoom and with reduced motion enabled, inspect controls and content.
   With a screen reader, verify picture descriptions and live move feedback.
