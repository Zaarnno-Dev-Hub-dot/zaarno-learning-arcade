# Plate Planner

An offline Learning Arcade game about food groups and variety. Open `../../plate-planner.html` in a browser with this folder alongside it. No installation or server is required. Use the Back to Learning Arcade link to return to the unchanged catalog.

Four untimed rounds:
1. From the garden: sort four fruits and vegetables.
2. Grains & protein: sort four more foods.
3. Mix it up: practice all five groups with five foods.
4. Make your plate: choose one of two foods in each group, swap or remove choices, then check the plate.

The final pantry accepts all 32 combinations. Feedback names missing groups and invites another try. Sorting mistakes never remove progress. There are no scores, timers, purchases, accounts or saved data. Plan another plate resets everything. Closing or refreshing the page also resets the activity.

Use Tab and Shift+Tab to move between native buttons; Enter or Space activates them. Touch targets are at least 48px. Progress, group names and selected foods use text as well as color. Feedback is a polite live region; focus moves to the next action, the next food or the completion heading. The page supports narrow screens and reduced motion.

Run from the repository root with plain Node:

```text
node --test games/food-groups/logic.test.cjs games/food-groups/acceptance.test.cjs
```

The pure immutable engine lives in `logic.js`. `ui.js` is the shipped browser controller. Tests verify independent food classifications, retry/progression, all final combinations, swaps, removals, locked completion, replay, local resources, accessibility hooks and unchanged baseline files. A minimal DOM adapter executes both shipped scripts. Two mutation controls demonstrate that wrong answer data and disconnected buttons are detected. No dependencies, build step, network calls or tracking.

Test limits: the DOM adapter does not render a browser, measure layout, enforce CSP, reproduce native keyboard events, or test a screen reader. A rendered desktop/mobile and assistive-technology pass is useful follow-up; it is optional for this job's done gate.
