# Assumptions and integration notes

Model: Codex / GPT-6; sub-top-tier under team rule 09.

- Audience: children who can read short English sentences, with an adult available for unfamiliar words. No age or curriculum certification is claimed.
- Picking is the specified pick-or-pair mode. Correct fruit becomes a visible word pair in the basket. Apple-shaped controls signal antonyms; pear-shaped controls signal synonyms. Text names the relation, so color or shape is never the only instruction.
- Synonyms are contextual and may differ in degree: tiny is very small, silent is without sound. Feedback explains those differences. "Light to carry" deliberately avoids treating bright as a weight synonym.
- Fixed question order and varied answer positions keep replay predictable for practice. No shuffle, timer, penalties, persistence, network, external fonts, CDN, tracking or narrator.
- The existing Punctuation Patrol page supplies the local classic-script, pure-engine and DOM-adapter architecture. The new gameplay is vocabulary relations, with explicit Hint and Reveal actions and fruit picking.
- Existing clone was clean at the required baseline. No repository AGENTS.md or CLAUDE.md was present. All original tracked files, including index.html and narrator code, are preserved byte-for-byte.
- Future integration: after separate authorization, add an Opposites Orchard catalog link targeting `opposites-orchard.html` using the catalog's existing component and styling. Ship the page plus `games/opposites-orchard/logic.js` and `ui.js`. No catalog changes are included here.
- Verification: Node tests and static checks are required. Rendered browser, real keyboard and screen-reader QA are optional under this brief and are not claimed by the DOM tests.
- Section 9 card: 6 x NO. Undo: revert the delivery commit on codex/opposites-orchard. Baseline checkpoint f14784c4a256aad303c7e0fb0d80a3de89664698. No publish, merge or push is part of delivery.
