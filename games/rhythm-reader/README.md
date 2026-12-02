# Rhythm Reader

A visual, untimed music game for early readers. Open `../../rhythm-reader.html`
in a browser with the repository files beside it. No server, install, account,
audio, internet connection, tracking or saved personal data is needed.

Four levels, four challenges each:

1. Match whole, half, quarter and eighth notes to 4, 2, 1 and 0.5 beats.
2. Add the lengths in short rhythms, including a pair of eighth notes.
3. Choose the missing note to complete a four-beat bar.
4. Read mixed rhythms with half-beat totals and finish a final bar.

This game uses a quarter-note beat throughout. It teaches duration reading,
not pitch, listening, tempo, performance, rests, dotted notes or every meter.
Green boxes each represent half a beat. Note names and numbers also provide
the information without requiring color or musical-glyph font support.

Use Tab, then Enter or Space on native buttons, or tap an answer. Wrong answers
stay retryable; Next unlocks only after a correct answer. Score is 2 on a first
try, 1 after practice, up to 32. Finish all challenges to unlock Play again.
Reloading or replay clears the session. No timer or animated distractions.

Run from the repository root with plain Node:

```powershell
node --test games/rhythm-reader/logic.test.cjs games/rhythm-reader/acceptance.test.cjs
```

`logic.js` is the pure CommonJS/browser engine. `ui.js` renders the game using
native DOM APIs. The HTML contains the layout and styles and loads those exact
two scripts. Tests cover duration arithmetic, all answers, retries, scoring,
level progression, invalid input, immutability, finish/replay and actual UI
script execution in a minimal DOM adapter. Static checks cover local resource
references, accessibility hooks and preservation of baseline repository files.

Manual browser acceptance (optional in this burndown): at 360px and 1280px,
check that notes and controls fit without horizontal scrolling; use only Tab,
Enter and Space to retry, finish all four levels and replay; confirm focus
moves to Next and then to the new question; check feedback with a screen reader,
200% zoom and reduced motion. The DOM adapter cannot verify those native behaviors.

See `NOTES.md` for integration and verification limits.
