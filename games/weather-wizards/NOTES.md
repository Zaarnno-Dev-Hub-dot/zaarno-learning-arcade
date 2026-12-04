# Weather Wizards delivery notes

Author: Codex / GPT-6; sub-top-tier under team rule 09. Date: 2026-12-02.

## Scope and assumptions

- Designed for early readers with adult support. No age or curriculum certification is claimed.
- Four fixed rounds, four challenges each. Deterministic choice rotation avoids placing every answer on the same button. Replay repeats the same learning material.
- Clothing and activity questions specify conditions and a purpose so each has one intended answer. The thunder question directs children inside a sturdy building with an adult.
- The water cycle is intentionally simplified: evaporation, condensation, precipitation and collection. Its starting point is the lake for this story, not an absolute beginning of the cycle. Other processes such as infiltration and transpiration are outside this lesson.
- All forecast readings are made up, measured in Celsius and labeled fictional. They are not live weather or actual planning advice. Real outdoor plans should use a local forecast with an adult.
- Hints and retries are always available. The water-cycle hint reveals its order intentionally; this is guided practice, not an exam. No time pressure, penalty screen or locked-out retry.
- No persistence, network, tracking, fonts, audio or third-party dependencies. Local scripts require the folder structure to remain intact. Nothing changes an existing narrator.

## Integration later

No catalog file was edited. A separately authorized integration could add a catalog entry linking to `weather-wizards.html`, titled Weather Wizards, described as “Choose clothes, follow a water drop, and read a pretend forecast.” Preserve the existing catalog design and navigation conventions. This delivery is a local feature-branch commit only; no merge, push or publication.

## Acceptance and limitations

Run the command in README.md. The acceptance tests execute both shipped scripts, exercise perfect play and retries on all 16 questions, assert the forecast table and water-cycle sequence, check focus calls and replay, and compare every original tracked file against the pinned baseline. Static checks cover offline resources, accessibility hooks and reduced motion.

Browser rendering, screen-reader behavior, native keyboard activation and file-URL CSP behavior have not been verified in a real browser. Browser testing is optional under the job brief; the automated adapter is not a browser. No visual or WCAG conformance claim is made.

## Reversibility

Baseline: `f14784c4a256aad303c7e0fb0d80a3de89664698`. Branch: `codex/weather-wizards`. Only seven new game files are added. Revert the Weather Wizards implementation commit on this feature branch to undo it. Section 9 card: six NO answers; no existing contracts, trust boundaries or team conventions change.
