# Pocket Month

Paper simulation. Educational only. Not financial advice.

Open `pocket-month.html` from the repository root by double-clicking it. Everything the game needs is embedded in that page: no server, downloads, login, real money, live prices, or network connection. The existing arcade catalog is unchanged, so open this page directly.

Read the three short tutorial steps, then plan four fictional weeks. Each week adds $100 of play money and takes $60 for pretend essentials. Choose a savings amount and an activity, make a story choice, and read the receipt before continuing. The goal is $120 saved and at least six memories. There are no timers; 5–10 minutes is a first-play target, not a measured completion time.

All arithmetic uses integer cents. A deliberately fictional 1% weekly rate is rounded to the nearest cent, with half cents rounded up, after story costs. Story costs use cash first, then savings. Choosing something above the combined total ends the attempt without making that purchase. Free choices are always available. Completing the month below either goal offers a retry; it is practice, not a judgment about real people.

Progress saves after each completed action in this browser's localStorage. Reload resumes the last completed step. Unsubmitted input is not saved. Start over asks for confirmation and replaces only this game's progress. If storage is blocked or corrupt, the game explains the issue and remains playable in the current tab. Local-file storage behavior can differ by browser; moving the file or changing browser/profile may lose access to that save.

Controls: Tab/Shift+Tab to move, arrows to select radio choices, Enter/Space to activate buttons, or click/tap the labelled choices. The game moves focus to each new heading and announces updated totals. Escape cancels the start-over confirmation.

## Developer verification

No packages or installation are required. From the repository root:

```text
node --test tools/finance.test.mjs
node tools/build-finance.mjs --check
node tools/finance-browser.mjs ../../scratch/finance-browser
```

`tools/finance.js` contains the pure rules. After editing it, run `node tools/build-finance.mjs` to synchronize the embedded copy. The tests reject stale copies. Browser acceptance uses installed Chrome/Edge, an isolated scratch profile and an ephemeral loopback debugging port; it does not serve the game or access external sites. It closes its own browser gracefully and never kills processes.

Verified logic includes tutorial progression, budget conservation, rounding, withdrawals, winning, both loss paths, save validation and standalone source checks. See `NOTES.md` for the current browser blocker and remaining acceptance work; passing Node tests alone is not full acceptance.

Undo the local feature with `git revert <finance-commit-sha>` on its feature branch. No catalog, existing game or narrator file is changed.
