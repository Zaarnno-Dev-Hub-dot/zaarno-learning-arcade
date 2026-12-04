# Word Builder assumptions and integration notes

Author: Codex / GPT-6, sub-top-tier under Team Rule 09.

- This is guided early word-meaning practice for children who can read short clues, with adult reading help if needed. It is not an assessment or a spelling drill. Clues and level hints intentionally support the answers.
- Fifteen curated words avoid spelling changes. Arbitrary affix/base combinations are not accepted or displayed as real words. Hyphens label word parts; they disappear when the word is built.
- `un-` is limited to **not**, not undoing an action. `-er` is limited to a **person who does something**, not comparisons such as taller. Other senses and spelling changes are explicitly out of scope and mentioned in the on-page guide.
- `-ful` uses the child-friendly shorthand **full of**. Helpful is glossed as **full of help; giving help**. Harmless means **causing no harm**. These are contextual examples, not universal word-formation rules.
- Five fixed levels contain three questions each. Meanings rotate through all three button positions. The sequence is deterministic for repeatable practice and tests, not randomized or adaptive.
- Two points require first-try success at both stages. Any mistake caps that word at one point, with unlimited retries. No timer, lives, punishment, sound, narrator, persistence, tracking, network API or external asset is added.
- Layout inherits Punctuation Patrol's cream paper, dark ink, gold action color, teal guide, system font stack and native buttons. The built prefix/base/suffix is the main visual teaching aid. Mobile choices stack, targets exceed 40px, and focus has a visible outline.
- Existing project instruction/design files were absent at the pinned baseline. The supplied job brief and existing games are the implementation contract. No catalog redesign or general design-system files are added.
- Future integration: a separately authorized catalog change could add an Education Arcade entry titled **Word Builder**, linking to `word-builder.html`, with a description such as **Add prefixes and suffixes, then explore new meanings.** This job deliberately leaves `index.html` unchanged.
- The clone starts at `f14784c4a256aad303c7e0fb0d80a3de89664698`. Its seed advertises `origin/codex/punct-patrol`, not `origin/main`, so the local `main` branch pins the baseline for the done gate. It does not represent an upstream main branch fetched from a network.
- Verification uses plain Node tests and static checks. The DOM adapter verifies event wiring and focus requests, not visual rendering or assistive technology behavior. Browser automation is optional under the brief and was not used.
- Rollback for local review: after committing, run `git switch --detach f14784c4a256aad303c7e0fb0d80a3de89664698` in this clone; the feature branch preserves the work. Nothing has been pushed, merged or deployed.
