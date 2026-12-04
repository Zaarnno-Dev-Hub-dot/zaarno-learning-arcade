# Implementation notes

Author: Codex / GPT-6, below-top-tier under Team Rule 09. December 2, 2026.

- Built on the pinned Learning Arcade baseline, `f14784c4a256aad303c7e0fb0d80a3de89664698`, in an independent clone. Existing catalog, narrator and baseline files stay byte-identical.
- Assumed an early elementary audience with optional adult reading help. Four levels each contain two puzzles. Names, properties and transformations are explained in text; no sound or narration was added.
- Inherits Punctuation Patrol's paper/ink/gold/teal colors, local font stack, native buttons, classic scripts and plain Node verification. Geometry is authored SVG, not an external image or CDN asset. No dependencies, network APIs, storage or tracking.
- Pose stores a horizontal reflection of the starting shape followed by clockwise quarter turns. The flip control mirrors the *current* displayed shape, even after a rotation. Coordinate-set matching accepts true symmetries, rather than requiring a particular flag sequence.
- The triangle is isosceles; the non-square rectangle has two mirror lines; the slanted parallelogram has none. A square is explicitly taught as a special rectangle. Shape labels refer to the pieces in this tray. Shape identity stays fixed; no resizing or free translation is needed.
- The final house is assembled sequentially on one work mat. Its square remains when the triangular roof is added; it is a two-piece composition, not a freeform construction editor.
- Text describes a valid target pose, and free hints spell out the steps. These intentionally offer an equivalent way to play without relying on vision. Equivalent symmetric poses also pass. Trying an incorrect shape or pose changes the eventual award from 2 to 1; it never blocks learning.
- Session state resets on reload. No persistence is claimed. Browser rendering and assistive-technology checks are optional and have not been performed; DOM/static checks have narrower scope.
- Independent source review caught SVG visibility incorrectly using the HTML-only reflected `hidden` property. A strengthened adapter reproduced the retained attribute despite valid polygon points; explicit attribute changes fix both the selected piece and house walls. The adapter now distinguishes SVG visibility from HTML property reflection.
- **Later catalog integration:** after separate approval, add an entry linking `shape-shifter.html` labeled **Shape Shifter**, described as “Sort, turn and flip 2D shapes, then build a little house.” Use the catalog's existing layout and styles. This branch does not edit `index.html`, publish, merge or push.

Undo the additive implementation with `git revert <implementation-commit>` on the feature branch. The baseline is the checkpoint; only the seven new game files belong to this change.
