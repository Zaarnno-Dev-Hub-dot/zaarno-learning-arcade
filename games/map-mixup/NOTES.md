# Map Mixup assumptions and delivery notes

Author: Codex / GPT-6, sub-top-tier under the team protocol.

- Pebble Island and its five landmark symbols are original fictional teaching
  material. North stays up. Rows run 1–5 downward; letters A–E run left to right.
  Coordinates use the letter first. This is not latitude/longitude or a world map.
- Four fixed levels provide 16 practice challenges. Replays repeat the same
  questions; the score rewards completion, not speed or a formal assessment.
- All route steps stay on land. Blue corner squares are sea and can be selected
  as incorrect answers during coordinate/route exercises.
- The key explicitly names each shape and place. Labels also expose landmarks
  to screen readers, so accessible play does not depend on recognizing an image.
- The game follows the repository's standalone HTML plus classic local scripts
  pattern. There are no packages, external assets, storage, tracking, narration,
  audio or network calls. SVG namespace strings do not request a resource.
- Native buttons, table row/column headings, textual instructions, status feedback,
  visible focus, large targets and reduced-motion CSS are included. Browser,
  native keyboard, touch and screen-reader behavior still need optional manual
  verification; Node DOM tests cannot establish visual or assistive-tech quality.
- `index.html` and every baseline file remain untouched. A later authorized
  catalog change could link `map-mixup.html` with the title **Map Mixup** and
  description **Explore a fictional island using compass directions, map keys,
  and grid coordinates**. Catalog styling and narrators must stay intact.
- The independent clone was seeded from `arcade-more` with `--no-local`. Its
  local `main` is pinned to `f14784c4a256aad303c7e0fb0d80a3de89664698`;
  it has no `origin/main` ref. Integrity checks therefore verify local `main`
  and this exact baseline, including the baseline's missing-engine control.
- Undo after delivery: `git revert <map-mixup-commit>` on the feature branch.
  No push, merge, deployment or catalog integration is part of this job.
