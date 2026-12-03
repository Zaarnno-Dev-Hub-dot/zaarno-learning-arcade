# Opposites Orchard

Pick word fruit from a tree to learn antonyms (opposites) and synonyms (same or nearly the same meaning). Four levels, four pairs each: Opposite apples, Similar pears, Two kinds of fruit, Harvest challenge. The final level uses context to distinguish two meanings of "light".

Open `../../opposites-orchard.html` directly in a modern browser. All files are local; no install, server, account, internet, or saved data is required. Choose a fruit with a click, tap, or Tab then Enter/Space. The page has no timer, sound, narrator, or moving background. Large buttons, visible focus, live feedback and reduced-motion styles support accessible play.

Correct on the first try: 2 points. Correct after retries: 1 point. Hint: free. Reveal pair: explains the answer, awards 0 points and unlocks Next pair. Every pair remains available until answered or revealed. The last pair offers Finish harvest, then Play again resets the game. Maximum score: 32.

## Verification

From the clone root, maintainers can run:

```text
node --test games/opposites-orchard/logic.test.cjs games/opposites-orchard/acceptance.test.cjs
```

Plain Node only. Logic tests exercise transitions, every answer/distractor, scoring and terminal states. Acceptance tests execute the actual classic browser scripts in a minimal DOM adapter and check offline references, accessibility hooks, palette contrast and unchanged baseline files. The adapter does not render CSS or certify browser keyboard, CSP, or screen-reader behavior.

Manual review checklist: at 320px and desktop widths, words and controls remain readable without horizontal overflow; all fruits and actions can be used with Tab/Enter/Space; a retry stays on the same pair; Hint reads a useful clue; Reveal shows the pair without points; Next changes the prompt and clears hints; all four levels end in a replayable harvest; reduced-motion mode removes hover movement.

Files: `logic.js` is a pure immutable engine, shared by Node and the browser. `ui.js` owns display and button events. The HTML page contains local styles and semantic controls. No package dependencies.
