# Implementation notes

- One deterministic quiz loop contains four rounds of four sentences. There is
  no randomization: teachers and learners can replay the same sequence.
- English punctuation sometimes admits several readings. Calm/excited voice
  clues explicitly set the intended reading. Commas are limited to list items,
  with the missing mark between the first two items; the printed final comma
  follows the serial-comma convention. This is not a full grammar curriculum.
- No timers, life loss, audio, narrator changes, motion or persisted scores.
  Buttons are at least 48px high, using native keyboard behavior. Layout switches
  from four to two answer columns on narrow screens. Feedback is live text, with
  focus advanced only after a correct answer or explicit Next/Play again action.
- The page uses classic local scripts to remain directly openable from disk;
  the same pure logic is consumed by Node without packages or a build step.
- CSP denies connections, forms and base URLs; scripts are local, dynamic text
  uses textContent, and existing hosting security headers remain untouched.
- No changes to index.html, existing games, README, CREDITS, LICENSE or hosting
  configuration. A later authorized catalog update can add a card linking to
  `punctuation-patrol.html`, described as "Choose punctuation for short sentences",
  with ages 6-9 and keyboard/touch controls. Do not link automatically in this job.
- Verification is Node tests plus static checks, as allowed by the brief.
  No rendered-browser, real screen-reader or physical touch verification is
  claimed. The README supplies the optional browser acceptance checklist.
- Review provenance: Codex, GPT-6 family (exact model ID unavailable), rule 09
  active. New files only on codex/punct-patrol; baseline f14784c4a256aad303c7e0fb0d80a3de89664698.
