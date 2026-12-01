# Logic Bots

Help Dot, an original little delivery robot, reach the gold flag by building a program. A four-level coding slice for ages 8–12: sequences, turns, loops, and conditionals. No timer, accounts, downloads, or saved personal data.

## Play locally

Double-click **logic-bots.html** in the repository root. Keep the `games/logic-bots` folder beside it in the repository. No server, build, install, or internet connection is required by the implementation. It targets modern browsers with classic scripts and native controls. Browser acceptance is currently unverified: this build environment's Chrome failed before loading the page (GPU process access denial). The engine tests pass, but this slice is not yet signed off as playable.

1. Select blocks to append instructions. Dot follows them from top to bottom.
2. Choose **Run program** for the result or **Step once** to inspect each action.
3. If the path is blocked or the program ends early, use **What did Dot do?** to find the instruction to change. Click an added block to remove it, or use **Undo last block** or **Clear program**. Reorder by removing and adding again.
4. **Reset robot** keeps the program. A successful delivery unlocks **Next level**; the level buttons also allow free exploration.

The controls use native keyboard behavior: Tab / Shift+Tab moves between controls; Enter or Space activates them. CSS sets a minimum target size of 40px or larger; measured browser layout remains unverified. The board includes a text description, position readout, and action trace; feedback uses a polite live region. No autoplay animation or sound is implemented, and CSS includes a reduced-motion rule. Real keyboard and assistive-technology behavior still needs browser verification.

## Learning path

| Level | Idea | Challenge |
|---|---|---|
| First delivery | Sequence | Three forward steps, in order |
| Around the corner | Direction | Turn without moving, then continue |
| The repeat staircase | Loops | Repeat a four-action pattern three times within six blocks |
| Think before you move | Conditionals | Use one program on two differently sized paths; skip blocked moves safely |

Repeats need an **End repeat** block. **If clear: forward** checks the next tile in Dot's current direction; it advances only when the tile is a path. The last level requires both paths to pass. Select **Path 1 / Path 2** to inspect their results.

Winning earns two stars, or three when the program uses the level's compact block target (3, 7, 6, 7). Repeated runs keep only the best score per level; maximum 12. Reaching a flag ends that route immediately. All four deliveries complete the adventure. **Play again** resets scores, as does closing/reloading the page.

## Verification (maintainers)

From the repository root, with installed Node 22 or newer:

```text
node --test games/logic-bots/logic.test.cjs
node games/logic-bots/browser.test.mjs ../../scratch/edu-slice
```

The first command is the dependency-free test suite for the exact engine used by the page. The second uses an already installed Chrome/Edge and Node's built-in DevTools client; it fails if a browser is unavailable. An optional third argument specifies the browser executable. Evidence and isolated browser profiles stay in the supplied scratch directory. It uses an ephemeral debugging port and closes the test browser gracefully. No existing browser session is touched.

Browser checks cover native keyboard input, real mouse/touch input, all four wins, collision/retry, block limits, step/reset/editing, both conditional paths, score protection, reverse-order completion, replay, mobile targets and overflow at 320/390/768px, reduced motion, resize and suspend/restore, console/CSP errors, and external requests. PNGs and `results.json` are written for visual review. This is Chromium automation, not physical-device or assistive-technology certification.

## Files and rights

- `../../logic-bots.html`: page and styles.
- `logic.js`: immutable levels and pure compiler, simulation, evaluation and score functions; loaded unchanged in the browser and Node tests.
- `ui.js`: DOM controls, rendering and original SVG geometry. It never evaluates program text.
- `logic.test.cjs`, `browser.test.mjs`: engine and browser acceptance tests.

Original code, character, maps and SVG geometry under the repository's [MIT license](../../LICENSE), copyright 2026 Zachary Arnold. System fonts only. No third-party assets, CDNs, narration, tracking, network APIs, or storage. See [NOTES.md](NOTES.md) for scope and assumptions.
