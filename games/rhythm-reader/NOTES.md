# Implementation notes

Author: Codex / GPT-6 family; below team top tier (rule 09 active).

- Scope is exactly one new HTML page and six files in this directory. It uses
  Punctuation Patrol's classic-script, pure-engine and DOM-adapter pattern.
- The page extends the existing arcade game structure with warm paper, dark
  green ink, gold answer emphasis, native buttons and a visible reference guide.
  No image assets or dependency packages are necessary. Musical notation is
  simple CSS geometry with text names, rather than font-dependent music glyphs.
- A quarter note is one beat, explicitly stated on the page. Whole/half/quarter/
  eighth values are 4/2/1/0.5. Arithmetic uses integer half-beat units. The first
  level hides duration strips on the question; the guide remains available.
  Count exercises are short rhythm fragments with varying totals. Fill exercises
  target exactly four beats, including an empty bar completed by a whole note.
- This is scaffolded practice, not a timed assessment: names and reference
  lengths are intentionally visible, and wrong answers cost no lives.
- Four fixed levels and 16 questions are intentional. No randomized content,
  persistence, audio, network, narrator, account, microphone or telemetry.
- `index.html`, existing games, licensing and credits remain unchanged. Later,
  a separately approved catalog change could add a Music / Rhythm Reader link
  to `rhythm-reader.html`, using the catalog's existing card style. This branch
  does not add that link or restyle the catalog. Back to Learning Arcade works.
- No repository-specific AGENTS.md or CLAUDE.md was present. The explicit job
  brief supplies the implementation constraints. Clone baseline is
  `f14784c4a256aad303c7e0fb0d80a3de89664698`. Local `main` is pinned there because
  the source clone exposes only a feature branch, with no cloned origin/main.
- Verification is plain Node tests plus the external burndown integrity gate.
  Browser automation is optional under this job brief and was not run. Native
  focus, keyboard dispatch, screen readers, CSP enforcement and rendered layout
  are not proven by the adapter or static checks. Do not describe these tests
  as a real-browser pass.
- Rollback: preserve this feature branch and switch this independent clone to
  its pinned `main`. No source clone or original Learning Arcade repo is changed.
