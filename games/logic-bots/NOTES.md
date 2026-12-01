# Logic Bots — assumptions and scope

Author: Codex, GPT-6; below the team's designated top tier, rule 09 active.

- The Q-13 default was selected: Logic Bots, ages 8–12. Four complete levels are the vertical slice; Geo Quest, a full curriculum and a level editor are outside this delivery.
- The burndown brief overrides the old Cursor output location and toolchain suggestions. This implementation lives only in the assigned Learning-Arcade clone, on `codex/edu-slice`, based on `f14784c4a256aad303c7e0fb0d80a3de89664698`.
- Existing games use original drawn characters, system fonts and native HTML. The new page follows those conventions, using fixed original SVG geometry for Dot and the flag, without changing another game or narrator.
- No build tools or dependencies are necessary. A classic script with a CommonJS export deliberately lets direct `file://` play and plain Node tests use the same pure game engine.
- Programs are closed-set instruction arrays, never JavaScript. The compiler rejects unavailable commands, empty/unclosed repeats, excessive nesting, block-count overflow and more than 64 expanded actions. Levels are deeply frozen. Only fixed SVG literals use `innerHTML`; variable copy uses `textContent`.
- Each route stops upon reaching its flag. The conditional lesson evaluates the same program on both routes and requires both to win. A blocked Forward loses gently; an If clear skips safely. There is no timer or penalty for exploring or retrying.
- Scores are session-only and keep the best result for each level. Refresh or Play again clears them. No accounts, analytics, persistence, external assets or network calls. CSP denies connections and restricts scripts to local files; inline CSS is allowed for layout.
- Instructions are English. Screen-reader-friendly text alternatives and status messages are implemented, but no human screen-reader or physical mobile-device session is claimed. The browser harness is designed to use Chromium touch emulation and native keyboard events, but could not execute page checks in this environment.
- Catalog integration is intentionally deferred: a later authorized change can add a card linking `logic-bots.html` to `index.html`, using the catalog's current style, and optionally capture a screenshot. This job does not edit the catalog or deploy anything. Open the page directly to play now.
- Review evidence and browser profiles are job artifacts outside the repository under the burndown's `scratch/edu-slice`; gate and progress records live at the burndown root. No dependency or browser installation is performed.

## Reversibility and scope

Section 9 card: six NO answers for this self-contained addition. No existing interface consumers, trust-boundary changes, outward actions, precedent, or conflicting implementations. Undo: `git revert <edu-slice commit SHA>` on `codex/edu-slice`. Before commit, move the seven new files to the burndown's `_archive/edu-slice`. The original main ref remains pinned; no merge/push/PR is included.

Counter-case: a text quiz would require less interaction and simpler verification. It would win if block editing overwhelmed learners. A bounded four-level puzzle with hints, a text trace, and freely selectable levels better serves this brief's requested sequence/loop/conditional learning goals. A usability study with children remains outside this slice.

## Verification status — STOPPED

The plain Node engine tests pass. Independent source review also checked 10,000 deterministic generated programs for bounds, path, facing, trace and score invariants. The catalog's original SHA256 remains `2221201C63A28FF16D043B8F005102F3E5D0E18E6B1D8F9DC64524898C8C5CBC`.

Chrome startup reached its ephemeral debugger but failed before loading the game: repeated GPU process exit code `-1073741790`, an `Access is denied (0x80070005)` diagnostic, then `GPU process isn't usable. Goodbye.` The harness consequently reports `CDP timeout: Page.enable`. No browser security setting was weakened, no package was installed, and no process was killed. The initial attempt also exposed a Windows launcher handoff assumption; the harness now waits for the debugger when the launcher exits successfully.

No browser screenshots, successful browser acceptance results, or independent rendered-UI approval are available. Keyboard/touch interaction, responsive rendering, direct-file CSP loading and actual browser behavior still need verification in an environment that can run an isolated browser. The failing browser check remains in the job gate; it must pass before this item is marked DONE.
