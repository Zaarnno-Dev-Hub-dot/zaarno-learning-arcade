# Color Lab

Open `../../color-lab.html` directly in a browser. No server, downloads, account,
or internet connection is needed. Keep the page and its `games/color-lab` folder
together. This is a separate Learning Arcade game; the catalog is unchanged.

Choose two paint drops, then **Check my mix**. A wrong mix gives a recipe hint;
**Clear bowl** lets you retry without losing discoveries. A correct mix unlocks
**Next color**. Finish all five targets and choose **Play again** to reset.

1. Red + yellow: orange.
2. Yellow + blue: green.
3. Blue + red: purple.
4. Red + white: pink, a tint.
5. Blue + black: dark blue, a shade.

Every paint, target, and result has a text name. Native buttons support Tab,
Enter, and Space, with visible focus and 48px minimum targets. Feedback is a
polite live region. The game is untimed, has no sound or animation, and includes
reduced-motion styling. Progress lasts only while the page is open.

## Verification for maintainers

From the clone root:

`node --test games/color-lab/logic.test.cjs games/color-lab/acceptance.test.cjs`

Tests cover all allowed recipes, invalid paints, immutable state, score guards,
retry, progression, finish/replay, actual classic scripts in a minimal DOM,
offline resource references, accessibility hooks and baseline byte preservation.
They require only Node and Git. No package installation is needed.

Optional browser acceptance: open the file offline at 360px and 1280px widths;
complete one wrong mix and all five targets using keyboard, then replay. Check
that labels and buttons fit, focus stays visible, live feedback is announced,
white/black unlock at round four, and no requests leave the machine. Repeat with
touch and reduced motion. DOM tests do not prove these browser behaviors.
