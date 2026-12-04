# Shape Shifter

Open `../../shape-shifter.html` directly in a browser. No server, install, account or internet connection is needed. Classic local scripts keep the page usable from a file URL.

Four levels, eight outlines: sort a triangle and square by sides/corners; turn a rectangle and triangle; mirror a slanted parallelogram and explore square symmetry; assemble square walls and a triangular roof. Unlike the arcade's counting, spelling and map games, this game teaches rigid transformations of actual polygon geometry.

Choose a shape, use **Turn clockwise** or **Flip left to right**, then **Check fit**. Each turn is 90 degrees; a flip mirrors the current shape horizontally on the screen. **Reset position** resets the selected shape's pose. **Show a hint** gives one valid solution. Symmetrically equivalent positions also count. Press **Next shape** after fitting the outline. The final two pieces stay together to form the house.

Tab navigates native buttons; Enter/Space activates them. Controls are at least 48 pixels tall and wide. SVG and visible text describe target and current pose; feedback is a polite live region. There is no drag requirement or timer. First successful check earns 2 points; after any incorrect check on that outline it earns 1. Hints and exploratory turns/flips are free. Maximum 16. Play again resets everything; reloading clears session-only progress.

## Verification

From the repository root, run:

```text
node --test games/shape-shifter/logic.test.cjs games/shape-shifter/acceptance.test.cjs
```

The engine suite checks exact integer geometry, all rotation/reflection combinations, symmetry, invalid input, scoring, immutability and progression. Acceptance executes the shipped scripts in a minimal DOM adapter and checks UI event wiring, polygon points, descriptions, feedback, scoring, house assembly, finish and replay. Static checks cover local resources, accessibility hooks and unchanged baseline files. The burndown gate additionally requires a clean, independent clone and only seven added game files.

Optional browser checklist: open the file offline at 360px and desktop widths; use Tab/Enter/Space through all levels; compare shapes and outlines; verify horizontal flips after a rotation; complete the house; play again; check visible focus, readable live announcements, 200% zoom and reduced-motion settings. Node checks do not establish rendered layout, native focus behavior, browser CSP enforcement or screen-reader compatibility.
