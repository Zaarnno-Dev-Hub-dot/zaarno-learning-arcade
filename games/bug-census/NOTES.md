# Bug Census assumptions and delivery notes

Author: Codex (GPT-6 family), sub-top-tier under Team rule 09.

- Local-only standalone addition at baseline `f14784c4a256aad303c7e0fb0d80a3de89664698`.
  Seven new game files; all existing repository files remain unchanged.
- Audience: early elementary learners practicing recording and comparing data.
  Bug names, descriptions, sightings and locations are fictional, not biological facts.
- Four deterministic surveys make repeat practice and offline verification reproducible.
  No timers, penalties, random data, personal information, saving or external services.
- Distinct learning task: transform successive observations into grouped tallies and
  a fixed-scale bar graph, then read extrema and differences. It is not object-count
  answer picking alone; all three chart questions are required in every level.
- Tally/graph updates are automatic after the learner selects the correct category.
  Constructing a graph manually, tied extrema and scales greater than one are out of scope.
- The existing Punctuation Patrol pattern supplies the buildless page, pure UMD
  engine, separate UI, minimal DOM acceptance adapter and guide. Visual direction:
  a light field notebook, dark green ink, readable system type and gold progression
  button. No external artwork/fonts or new dependencies. Existing catalog style and
  narrators are untouched. No project AGENTS.md, CLAUDE.md, PRODUCT.md or DESIGN.md
  was present in this baseline; the brief and sibling pattern define the scope.
- Later catalog integration: add a normal catalog entry pointing to
  `bug-census.html`, title `Bug Census`, description `Collect pretend sightings,
  read tally charts and compare bar graphs`, in the appropriate math/data category.
  This delivery deliberately makes no edit to `index.html` and is not published.
- Scope: `bug-census.html`, plus `games/bug-census/logic.js`, `ui.js`,
  `logic.test.cjs`, `acceptance.test.cjs`, `README.md`, `NOTES.md`.
- Counter-case: automatic charts could reduce this to counting alone. That case
  wins if comparison is optional; here most/fewest/difference answers gate every level.
- Section 9 card: 6xNO. Reversible isolated addition without external consumers.
  undo: `git revert <bug-census-delivery-commit>` in this clone reverses the additions.
  Before commit, move just these seven new files into CF/scratch/bug-census-archive.
- Known verification limits: Node tests and static checks do not render a browser
  or validate native keyboard/CSP/screen-reader behavior. The job brief explicitly
  permits these checks for DONE; manual browser verification remains unclaimed.
