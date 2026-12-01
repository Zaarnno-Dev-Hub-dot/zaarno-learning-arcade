import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const htmlPath = new URL('../pocket-month.html', import.meta.url);
const source = readFileSync(new URL('./finance.js', import.meta.url), 'utf8').trim();
const html = readFileSync(htmlPath, 'utf8');
const pattern = /\/\* FINANCE_LOGIC_START \*\/[\s\S]*?\/\* FINANCE_LOGIC_END \*\//;
assert(pattern.test(html), 'Embedded logic markers missing');
assert(!source.includes('</script'), 'Module cannot contain a closing script tag');
const built = html.replace(pattern, () => `/* FINANCE_LOGIC_START */\n${source}\n/* FINANCE_LOGIC_END */`);
if (process.argv.includes('--check')) {
  assert.equal(html, built, 'Embedded game logic is stale: run node tools/build-finance.mjs');
  console.log('EMBED_OK: shipped HTML matches the tested logic module byte for byte.');
} else {
  writeFileSync(htmlPath, built);
  console.log('Built pocket-month.html with the current logic module.');
}
