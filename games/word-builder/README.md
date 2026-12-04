# Word Builder

A self-contained Learning Arcade game about how prefixes and suffixes change meaning. Open `../../word-builder.html` in a browser. No server, install, internet connection, account, audio or timer is needed.

Read each clue, choose a word part, then choose the built word's meaning. A correct word part alone does not finish a question. Five levels have three words each:

1. **un-**: unkind, unfair, unsafe (not).
2. **re-**: reread, repaint, repack (again).
3. **-ful**: helpful, hopeful, joyful (full of).
4. **-less**: cloudless, harmless, fearless (without).
5. **-er**: helper, reader, painter (a person who does).

Each word earns two points if both choices are right the first time, or one point after any number of retries. There is no loss condition. Finish all 15 words, then choose **Build again** to reset. Refreshing or closing the page also clears progress.

Use Tab to move between buttons and Enter or Space to activate them. Feedback is a polite live region; focus moves to the meaning question, next button, next level heading, and completion heading as appropriate. Buttons are at least 48px tall. There is no animation, and reduced-motion preferences are respected.

## Verify

From the repository root, with plain Node:

```text
node --test games/word-builder/logic.test.cjs games/word-builder/acceptance.test.cjs
```

The pure logic tests cover curriculum, state transitions, invalid choices, retries, scoring, completion and reset. Acceptance tests run the actual shipped classic scripts in a minimal DOM adapter, exercise the full interaction flow, and check static offline/accessibility hooks. They do not validate browser layout, native keyboard behavior, screen-reader announcements or actual CSP enforcement. No browser rendering claim is made.

`logic.js` has no DOM dependencies and exposes the same API to Node and the browser. `ui.js` only renders state and handles button actions. All styles are local to the new HTML page. The catalog and every pre-existing game remain unchanged.
