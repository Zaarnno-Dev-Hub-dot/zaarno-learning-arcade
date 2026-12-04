# Assumptions and delivery notes

Author: Codex (GPT-6; sub-top-tier per team rule 09), 2026-12-02.

- Audience: beginning readers who can follow short English sentences, with an
  adult reading alongside when needed. No age-based skill claim or assessment.
- Exactly four levels, one story each, with 3/4/5/6 steps. Sentences refer to
  earlier actions explicitly so each supplied story has one intended order.
  Other ways to build a boat or card in real life are not being graded.
- All story text and geometric SVG diagrams are original for this game.
  Drawings depict the described states and supplement, rather than replace,
  the sentence. SVG is authored as DOM geometry in ui.js, with no image files,
  external font, stock asset, CDN, telemetry, storage or network request.
- Existing Punctuation Patrol layout conventions are retained: cream paper,
  dark ink, gold actions, teal guidance, native controls and classic scripts.
  Story cards use a vertical reading order that also works on narrow screens.
- Shuffles are Fisher-Yates with a rotation if already solved. A replay may
  repeat a prior arrangement by chance; it always starts unsolved. No promise
  of a different permutation or uniformly distributed unsolved permutations.
- Progress counts completed stories, never speed, mistakes or hint use. There
  is no penalty, timer, sound, narrator change, or persistent personal data.
- Movement buttons work with native keyboard activation. Focus is restored
  after reordering and changes to Next on a correct check, to the story heading
  on advance, and to the completion heading at the end. All tap targets >=48px.
- The catalog and all baseline files remain untouched. A later separately
  authorized catalog change can link `story-sequencer.html` with the title
  "Story Sequencer" and description "Put picture stories in order."
- Delivery is a local feature-branch commit only, with no merge, push or deploy.
- No browser rendering or screen-reader run is claimed. The job explicitly
  permits pure Node tests and static checks; the README supplies the optional
  browser checklist. The minimal DOM adapter tests actual shipped scripts but
  cannot prove visual layout, native focus behavior or browser CSP enforcement.

Implementation scope is seven additions only: the HTML page and this folder's
logic.js, ui.js, logic.test.cjs, acceptance.test.cjs, README.md and NOTES.md.
Baseline checkpoint: f14784c4a256aad303c7e0fb0d80a3de89664698.
Section 9 card: 6xNO; all interfaces and consumers are inside this task.
Undo after delivery: `git revert <Story Sequencer commit>` on its feature branch.
