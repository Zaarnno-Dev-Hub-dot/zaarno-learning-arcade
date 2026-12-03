# Bug Census

Author: Codex (GPT-6 family), sub-top-tier under Team rule 09.

Open `../../bug-census.html` in a browser with this folder beside it. No server,
internet, installation, account, or build is needed. Keep the relative folder layout.

Record the named fictional sighting with one of three buttons. Each correct record
adds a tally mark, a total, and one filled square to that bug's bar. A wrong record
adds nothing and gives a hint. After collecting the survey, answer three questions:
most, fewest, and how many more. Correct answers unlock the next question or survey.
Retry freely; each solved question earns one point (12 total). Restart after finishing.

| Survey | Glowbug | Stripebug | Tuftbug | Practice |
| --- | ---: | ---: | ---: | --- |
| Daisy patch | 3 | 1 | 2 | One-to-one recording and comparisons |
| Clover corner | 2 | 5 | 1 | Tally groups of five |
| Quiet pond | 6 | 0 | 3 | Zero sightings and five plus one |
| Moonlit meadow | 4 | 7 | 10 | Two groups of five and larger differences |

The bar scale stays 0-10 throughout. A square is always one sighting. Four vertical
tally strokes crossed by a fifth line represent five. A dash represents zero.
Every level has unique largest and smallest totals, so there are no ambiguous ties.

Use Tab to reach native buttons and Enter or Space to choose. Buttons are at least
48px tall and wide, feedback is a polite live region, and chart values have text
equivalents. Progress is untimed, with no motion, sound, narration, or saved data.
Reloading resets the game. At narrow widths the charts follow the controls.

From the repository root, run the dependency-free checks:

```text
node --test games/bug-census/logic.test.cjs games/bug-census/acceptance.test.cjs
```

`logic.js` is the immutable rules engine (CommonJS and browser global).
`ui.js` renders it using local classic scripts and text-only DOM APIs.
The acceptance adapter executes those actual scripts through a full game and replay;
it checks every tally, bar square, total, retry, progress lock and focus request.
Static checks cover offline restrictions, accessibility hooks, and baseline preservation.

Manual browser checklist for later review: open the page offline; finish a survey
with keyboard only; inspect tallies at 5, 6 and 10 and the empty bar at zero; check
that feedback is announced; finish and restart; inspect 320px and desktop widths,
200% zoom and reduced-motion settings. Node tests do not prove browser layout,
native focus behavior, CSP enforcement or screen-reader announcements.
