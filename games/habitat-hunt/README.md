# Habitat Hunt

An offline nature-sorting game for early readers, with adult reading help when needed. Match 17 animals to ocean, forest, desert, Arctic or grassland across four rounds. Every animal has a hint and a collectible fact. No timer, penalty, account or saved personal data.

Open `../../habitat-hunt.html` directly in a browser; keep the `games/habitat-hunt` folder beside the page at its existing relative location. No install or build step. Return to the existing catalog with the page's back link.

## Play

1. Tap an animal, then a habitat. Or Tab to each button and press Enter or Space.
2. Use **Give me a hint** any time an animal is selected. **Clear selection** or Escape cancels a selection.
3. Dragging is optional: drag an animal button onto a habitat. On touch devices use the two-tap route.
4. A correct match adds the animal to its habitat and saves its fact in **Your field notes**. A mismatch keeps the animal selected and offers its hint.
5. Place every animal to unlock **Next round**. Finish all four rounds, browse the facts, then **Play again**.

The native buttons provide keyboard activation. Correct placement requests focus on the next available animal or the next-round button. New rounds and completion focus their headings. Text labels accompany habitat colors; feedback uses a polite live region. Targets are at least 48px. No timed or animated effects; reduced-motion CSS is included.

## Verification

From the repository root, run:

```text
node --test games/habitat-hunt/logic.test.cjs games/habitat-hunt/acceptance.test.cjs
```

Tests cover all 17 correct matches and all 68 incorrect animal/habitat pairs, immutable transitions, invalid actions, free hints/retries, round gates, duplicate suppression, finish/replay, actual UI event handlers in a minimal DOM adapter, static offline/accessibility hooks and byte preservation of baseline files. No packages required.

The DOM adapter is not a browser. It verifies focus requests and handler behavior, not rendered layout, native touch/drag behavior, screen-reader output or browser enforcement of CSP. Those are manual follow-up checks. Suggested viewports: 320px, 520px, 800px and desktop; also test zoom and a complete keyboard-only expedition.

## Files

`logic.js` is a pure state-transition module shared by Node and the browser. `ui.js` handles the actual page. `logic.test.cjs` and `acceptance.test.cjs` run with plain Node. The HTML contains styles and loads two local classic scripts, following Punctuation Patrol's packaging pattern.
