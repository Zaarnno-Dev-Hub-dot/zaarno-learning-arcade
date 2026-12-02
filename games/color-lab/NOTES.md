# Color Lab assumptions and handoff

Author: Codex / GPT-6 family; exact model identifier unavailable; sub-top-tier.

- Five rounds, two drops per recipe, unlimited retries and one discovery per
  target. No timer, penalty, leaderboard, saved profile or data collection.
- This intentionally simplified paint model is not physical pigment simulation
  or additive RGB light mixing. The page says so. Primary pairs map to chosen
  CSS secondary swatches; white/black mix by averaging RGB channels. Same-color
  pairs stay that color. All 25 ordered paint pairs have deterministic results.
- A recipe, not screen RGB distance, determines correctness. Text names make
  the activity usable without distinguishing the swatches. White and black are
  introduced in round four and stay available through the shade round.
- Pure logic is in `logic.js`; `ui.js` renders it using textContent and native
  buttons. Classic scripts support opening the page as a local file. No external
  fonts, CDNs, dependencies, network calls, storage or narration were added.
- Existing catalog styling, narrator and all baseline files are untouched.
  A later, separately authorized integration can add an existing-style catalog
  entry pointing to `color-lab.html`, titled Color Lab, with description
  "Mix primary colors, then explore tints and shades." Do not restyle the hub.
- Tests execute the actual UI scripts with an HTML-derived minimal DOM adapter.
  Browser rendering, native keyboard/touch interaction, CSP enforcement and
  screen-reader announcements are not verified by that adapter. Browser QA is
  optional under this job brief and was not performed for this delivery.
- Scope: seven added game files. Undo a committed change with
  `git revert <color-lab-commit>` on `codex/color-lab`. Baseline checkpoint:
  `f14784c4a256aad303c7e0fb0d80a3de89664698`.
