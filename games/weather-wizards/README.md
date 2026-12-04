# Weather Wizards

An offline Learning Arcade game with four rounds and 16 untimed challenges:

1. Match rain, snow, sunshine and a cool breeze to clothing.
2. Choose activities for the weather described.
3. Build a visible four-step water-cycle sequence starting at a lake.
4. Read a fixed, fictional forecast for Cloudberry Park.

Open `../../weather-wizards.html` in a browser, keeping the `games/weather-wizards` folder alongside it. No server, internet, installation or account is needed. JavaScript must be enabled.

Choose with a mouse or touch, or use Tab and Enter/Space. Correct answers unlock Next challenge. A first-try answer earns 2 points; an answer after retries earns 1. Incorrect choices never end the game. Finish all challenges for a result out of 32 points, then choose Play again. Reloading clears progress.

## Verification

From the repository root:

```text
node --test games/weather-wizards/logic.test.cjs games/weather-wizards/acceptance.test.cjs
```

The tests cover answer content, the fictional forecast, immutable state, scoring, invalid inputs, retries, all round transitions, the visible water-cycle sequence, finish/replay, actual UI handlers in a minimal DOM adapter, offline static checks and byte-identical preservation of every baseline file.

The adapter does not verify browser layout, native keyboard events, CSP enforcement or assistive technology. Optional browser checklist: open the page offline; play using only Tab/Enter/Space; inspect 320px and desktop widths and text zoom; check live feedback with a screen reader; verify all four rounds and replay. Native buttons have at least 48px height, focus styles and text labels. There is no animation, sound or timer.

## Files

- `logic.js`: fixed content and pure immutable game transitions; browser and CommonJS exports.
- `ui.js`: local classic browser script; renders the data, handles buttons and moves focus.
- `logic.test.cjs`, `acceptance.test.cjs`: dependency-free Node tests.
- `NOTES.md`: assumptions, integration notes and verification limits.
