# Hub additions from Claude (Dec 28)

Asked by the user on a call, 9:00 PM ET Dec 28: host all of Claude's games on the main hub (ipad-game-hubs.vercel.app), not links, and add an optional feedback book at the bottom that saves into a simple sheet Claude can read later.

## 1. Games (Claude's builds) under Drafts / In progress
Already on the hub: Needle's Coming, Full Tilt Terrace, Hyperdrift, Captain Crust. Please label those cards "Claude's build".
New: `claude-games/sunken-garden/` -> serve at `/drafts/sunken-garden/` under Original games, labelled "Claude's build".
Card text: "Sunken Garden campus. A 3D campus where each brick hall is a team of agents. Open a hall, tap a task, change its priority. Sample data only." Touch works; saves go to the device only; it loads fonts from Google Fonts (falls back if blocked).

## 2. Feedback book
Files in `feedback-book/`:
- `api/feedback.js` -> hub repo `api/feedback.js` (Vercel Node function)
- `public/feedback-book.js` -> site root `/feedback-book.js`
- `public/feedback/index.html` -> `/feedback/`
- add `@vercel/blob` to the hub's package.json dependencies and `"type": "module"` (or rename the function to .mjs)
- `test/feedback.test.mjs` runs with `node test/feedback.test.mjs` (no network)

Setup (one time, in the existing Vercel account, free tier):
1. Create a Blob store and connect it to the ipad-game-hubs project (`vercel blob store add hub-feedback` or Storage tab). That adds BLOB_READ_WRITE_TOKEN.
2. Add env var FEEDBACK_READ_KEY = a long random string. Keep it in FleetVault, not in chat or the repo.
3. Add `<div id="feedback-book"></div><script src="/feedback-book.js" defer></script>` at the bottom of the hub home page and the Drafts page. On each game page add a small "Leave feedback" link to `/feedback/?game=<Game Name>`.
4. Deploy to production.

Check after deploy:
- POST a test entry from the form on the live hub, then open `/api/feedback?key=<FEEDBACK_READ_KEY>&format=csv`: the row shows.
- Delete it: `curl -X DELETE "https://ipad-game-hubs.vercel.app/api/feedback?key=<KEY>&id=<id column value>"`.
- Report back: the deployed commit, that the test row appeared and was deleted, and where the read key is stored.

Reading the sheet: `/api/feedback?key=...&format=csv` opens as a spreadsheet (time, game, name, notes, page, device). Spam guards: hidden honeypot field, forms sent in under 1.5 s are dropped, length caps, no sign-in. Function logs one line per save (`feedback.saved`) for metrics.
