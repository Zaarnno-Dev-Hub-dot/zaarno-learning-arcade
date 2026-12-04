# Calendar Quest

Four gentle rounds about weekdays, months, story seasons and reading a month grid. Sixteen stops, unlimited retries, no timer, no accounts, no sound and no network requests.

Open `../../calendar-quest.html` directly in a modern browser. Keep the `games/calendar-quest` folder beside the page in its repository layout; the page uses two local classic scripts, so no server or build is needed.

## Play

Read the question and use the field guide or calendar. Click an answer, or use Tab then Enter/Space. A correct answer earns 2 points on the first try or 1 after practice. Wrong answers give a hint and let you retry. Choose **Next stop** to continue; **Finish quest** ends the fourth round. **Play again** resets the lesson and score. Maximum score is 32. Refreshing the page also resets progress.

1. Weekday trail: sequence, before/after, and wrapping from Sunday to Monday.
2. Month bridge: order, month number, and December to January.
3. Season grove: all four seasons in the explicitly fictional setting.
4. Calendar lookout: weekday of the 15th, last day, next month, and finding the third Friday.

## Fixed story calendar

Story Year 1 has 12 familiar month names. Each month has exactly 28 days and starts on Wednesday. The grid displays Monday first. Four complete weeks per month make the transitions consistent; all 12 months total 336 days. This is not a real calendar or a date utility.

Story winter is December-February, spring March-May, summer June-August, and autumn September-November. The page explicitly explains that real seasons vary and real months have differing lengths and starting weekdays.

## Verification

From the repository root, with plain Node and Git available:

```text
node --test games/calendar-quest/logic.test.cjs games/calendar-quest/acceptance.test.cjs
```

Unit tests independently check lesson answers, all dates and season boundaries, invalid input, retries, immutable state, duplicate submissions, completion and replay. Acceptance tests execute the shipped scripts in a minimal DOM adapter, exercise all rounds, inspect generated calendar cells and focus requests, check local-only resources and accessibility markup, and compare every baseline file byte for byte.

The DOM adapter is not a browser. It does not verify layout, native keyboard behavior, CSP enforcement or screen-reader announcements. Browser rendering is optional under this job's brief; no browser verification is claimed by the Node suite.

## Files

- `logic.js`: pure deterministic calendar helpers, lesson data and state transitions; browser global and CommonJS export.
- `ui.js`: DOM rendering and native-button events; no duplicated rules engine.
- `logic.test.cjs`, `acceptance.test.cjs`: dependency-free tests.
- `NOTES.md`: assumptions, scope and future catalog-link instructions.

No dependency installation, compilation or external asset retrieval is needed. Existing repository license applies.
