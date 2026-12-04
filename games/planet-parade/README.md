# Planet Parade

Four untimed rounds teach the order of the eight planets from the Sun and four simple planet facts. Open `../../planet-parade.html` in a browser by double-clicking it. Keep this folder beside the page; it uses local classic scripts and no server, dependencies, CDNs, tracking or network calls.

1. Place the inner four: Mercury, Venus, Earth, Mars.
2. Place the outer four: Jupiter, Saturn, Uranus, Neptune.
3. Build the full eight-planet parade.
4. Match biggest (Jupiter), hottest surface (Venus), famous bright rings (Saturn) and Red Planet (Mars).

Choose a planet by tapping/clicking, or Tab then Enter/Space. A correct choice fills a position and unlocks Next. A wrong choice gives a hint and allows another try. Already placed planets cannot be picked again in an ordering round. There is no timer or losing state. Start again resets the whole game, including points. The optional planet guide remains available throughout.

Each discovery earns two points on the first try or one after any number of retries, up to 40 points over 20 discoveries. Points are for practice, not a grade. Reloading starts fresh; nothing is saved.

For maintainers, run from the repository root:

```text
node --test games/planet-parade/logic.test.cjs games/planet-parade/acceptance.test.cjs
```

`logic.js` is the frozen pure state engine (CommonJS for Node, a browser global for the page). `ui.js` connects it to native buttons, the parade row, feedback and focus handoffs. Tests exercise both the pure module and the actual browser scripts through a minimal DOM adapter. Acceptance checks also preserve every baseline tracked file byte-for-byte and inspect offline/accessibility hooks.

Browser rendering, screen-reader announcements, actual browser focus behavior and local-file CSP compatibility were not verified by the DOM adapter. See NOTES.md for assumptions and scope.
