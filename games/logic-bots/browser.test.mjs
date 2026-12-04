// Real-browser acceptance test. Node 22+, installed Chrome/Edge, no packages.
// Usage from repo root: node games/logic-bots/browser.test.mjs <evidence-directory>
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

assert.ok(process.argv[2], 'Provide an evidence directory in your scratch workspace.');
const out = resolve(process.argv[2]);
mkdirSync(out, { recursive: true });
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const browser = [process.argv[3], 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
  .filter(Boolean).find(existsSync);
assert.ok(browser, 'Installed Chrome/Edge required; nothing will be installed.');
const profile = mkdtempSync(join(out, 'browser-profile-'));
const proc = spawn(browser, ['--headless=new', '--remote-debugging-port=0',
  '--remote-debugging-address=127.0.0.1', `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
  '--disable-component-update', '--disable-sync', '--mute-audio', 'about:blank'],
{ stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
let launchError;
let browserLog = '';
proc.stderr.on('data', chunk => { browserLog += chunk.toString(); });
proc.on('error', error => { launchError = error; });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let ws, send;
const errors = [], requests = [], evidence = [];
const check = (name, details) => { evidence.push({ name, details }); console.log(`PASS ${name}: ${JSON.stringify(details)}`); };
try {
  let port;
  for (let i = 0; i < 100; i++) {
    if (launchError) throw launchError;
    const portFile = join(profile, 'DevToolsActivePort');
    if (existsSync(portFile)) { port = Number(readFileSync(portFile, 'utf8').split('\n')[0]); break; }
    // Windows can hand off to a child and exit the initial launcher successfully.
    assert.ok(proc.exitCode === null || proc.exitCode === 0, `Browser startup failed: ${browserLog}`);
    await sleep(100);
  }
  assert.ok(port, 'Browser debugger did not become ready');
  assert.ok(![4110, 4145, 8791, 4319].includes(port), 'Unexpected forbidden debug port');
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  ws = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') errors.push(message.params.entry.text);
    if (message.method === 'Network.requestWillBeSent') requests.push(message.params.request.url);
  });
  send = (method, params = {}) => new Promise((resolve, reject) => {
    const current = ++id;
    const timer = setTimeout(() => { pending.delete(current); reject(new Error(`CDP timeout: ${method}`)); }, 10000);
    pending.set(current, message => { clearTimeout(timer); message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result); });
    ws.send(JSON.stringify({ id: current, method, params }));
  });
  const run = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    assert.ok(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const text = selector => run(`document.querySelector(${JSON.stringify(selector)}).textContent`);
  const click = async (selector, touch = false) => {
    const point = await run(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el || el.disabled || !el.getClientRects().length) throw Error('Control not available: ' + ${JSON.stringify(selector)}); el.scrollIntoView({block:'center'}); const r = el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
    if (touch) {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...point, radiusX: 1, radiusY: 1 }] });
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
    }
  };
  const key = async (key, code, vk) => {
    for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk, ...(type === 'keyDown' && key === 'Enter' ? { text: '\r' } : {}) });
  };
  const shot = async name => {
    const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    writeFileSync(join(out, `${name}.png`), Buffer.from(data, 'base64'));
  };
  const layout = async label => {
    const result = await run(`(() => ({width:innerWidth, scroll:document.documentElement.scrollWidth, small:[...document.querySelectorAll('button,a,summary')].filter(e=>e.getClientRects().length).filter(e=>{const r=e.getBoundingClientRect();return r.width<40||r.height<40}).map(e=>e.textContent), board:!!document.querySelector('#board').getAttribute('aria-label'), live:document.querySelector('#status').getAttribute('aria-live')}))()`);
    assert.ok(result.scroll <= result.width, `${label}: horizontal overflow`);
    assert.deepEqual(result.small, [], `${label}: undersized targets`);
    assert.equal(result.board, true); assert.equal(result.live, 'polite');
    check(label, result);
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  const pageURL = pathToFileURL(join(root, 'logic-bots.html')).href;
  await send('Page.navigate', { url: pageURL });
  for (let i = 0; i < 100 && !await run(`!!document.querySelector('#palette button')`); i++) await sleep(50);
  assert.equal(await run(`document.querySelectorAll('#levels button').length`), 4);
  await layout('desktop arrival'); await shot('desktop');
  await click('#run'); assert.match(await text('#status'), /Add a block/);
  // Reach the palette using native keyboard traversal from the level heading.
  await run(`document.querySelector('#level-title').focus()`);
  for (let i = 0; i < 12 && !await run(`document.activeElement.matches('[data-command="forward"]')`); i++) await key('Tab', 'Tab', 9);
  assert.equal(await run(`document.activeElement.matches('[data-command="forward"]')`), true);
  assert.equal(await run(`getComputedStyle(document.activeElement).outlineStyle`), 'solid');
  for (let i = 0; i < 3; i++) await key('Enter', 'Enter', 13);
  assert.equal(await text('#count'), '3 / 5 blocks');
  // Continue through removal buttons and editing controls to Run, without mouse.
  for (let i = 0; i < 20 && !await run(`document.activeElement.id === 'run'`); i++) await key('Tab', 'Tab', 9);
  assert.equal(await run(`document.activeElement.id`), 'run');
  await key('Enter', 'Enter', 13);
  assert.match(await text('#status'), /Delivery complete/);
  assert.equal(await text('#score'), '3 / 12 stars');
  await click('#run'); assert.equal(await text('#score'), '3 / 12 stars');
  await click('#reset'); assert.equal(await text('#count'), '3 / 5 blocks');
  await click('#step'); assert.match(await text('#position'), /column 2/);
  await click('#step'); await click('#step'); assert.match(await text('#status'), /Delivery complete/);
  await click('#clear');
  await click('[data-command="left"]'); await click('[data-command="forward"]'); await click('#run');
  assert.match(await text('#results'), /Path blocked/);
  assert.equal(await run(`document.querySelector('#next').hidden`), true);
  await click('#program button'); assert.equal(await text('#count'), '1 / 5 blocks');
  assert.equal(await run(`document.activeElement.closest('#program')?.id`), 'program');
  await click('#undo'); assert.equal(await text('#count'), '0 / 5 blocks');
  for (let i = 0; i < 6; i++) await click('[data-command="forward"]');
  assert.equal(await text('#count'), '5 / 5 blocks'); assert.match(await text('#status'), /full/);
  check('keyboard, step, retry, editing and score protection', 'passed');

  const solutions = [ ['forward','forward','forward'], ['forward','forward','forward','left','forward','forward','forward'],
    ['repeat3','forward','right','forward','left','end'], ['repeat3','safe','end','left','repeat3','safe','end'] ];
  for (let i = 1; i < 4; i++) {
    await click(`#levels button:nth-child(${i + 1})`);
    for (const command of solutions[i]) await click(`[data-command="${command}"]`);
    await click('#run'); assert.match(await text('#status'), /Delivery complete/);
    if (i === 3) {
      assert.equal(await run(`document.querySelectorAll('#results p').length`), 2);
      await click('#maps button:nth-child(2)'); assert.match(await text('#position'), /row 2, column 3/);
      await click('#trace-details summary'); assert.match(await text('#trace'), /skipped Forward safely/);
      await shot('conditionals');
    }
  }
  await click('#next'); assert.equal(await run(`document.querySelector('#finish').hidden`), false);
  assert.match(await text('#finish-score'), /12 of 12/);
  assert.equal(await run(`document.activeElement.id`), 'finish-title');
  await click('#replay'); assert.equal(await text('#score'), '0 / 12 stars');
  check('all four levels, two-route conditional, finish and replay', 'passed');

  // Finish in reverse order to exercise completion independent of level order.
  for (const i of [3, 2, 1, 0]) {
    await click(`#levels button:nth-child(${i + 1})`);
    for (const command of solutions[i]) await click(`[data-command="${command}"]`);
    await click('#run');
  }
  assert.equal(await text('#next'), 'Finish adventure');
  await click('#next'); assert.match(await text('#finish-score'), /12 of 12/);
  check('out-of-order completion', 'passed');
  await click('#replay');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  for (const width of [768, 390, 320]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
    for (let i = 0; i < 4; i++) {
      await click(`#levels button:nth-child(${i + 1})`, true);
      for (const command of solutions[i]) await click(`[data-command="${command}"]`, true);
      await layout(`${width}px level ${i + 1}`);
      await click('#run', true); assert.match(await text('#status'), /Delivery complete/);
    }
    if (width === 390) { await run('scrollTo(0,0)'); await shot('mobile'); }
  }
  assert.equal(await run(`matchMedia('(prefers-reduced-motion: reduce)').matches`), true);
  assert.equal(await run(`document.getAnimations().length`), 0);
  check('touch and reduced motion', 'four levels completed at 768, 390 and 320 CSS pixels');
  const before = await text('#position');
  await send('Page.setWebLifecycleState', { state: 'frozen' });
  await sleep(100);
  await send('Page.setWebLifecycleState', { state: 'active' });
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  assert.equal(await text('#position'), before);
  await layout('resize and hide/restore');
  assert.deepEqual(errors, [], 'Browser runtime or CSP errors');
  assert.deepEqual(requests.filter(url => !url.startsWith('file:') && !url.startsWith('data:')), [], 'External page requests');
  assert.equal(await run('localStorage.length'), 0);
  assert.equal(await run('sessionStorage.length'), 0);
  check('offline file launch, no external requests, no storage or browser errors', { requests });
  writeFileSync(join(out, 'results.json'), JSON.stringify({ browser, evidence, errors, requests }, null, 2));
  console.log(`BROWSER OK: ${evidence.length} acceptance groups`);
} catch (error) {
  console.error(browserLog);
  throw error;
} finally {
  // Graceful shutdown of this isolated test browser only. Never kill a process.
  if (send && ws?.readyState === WebSocket.OPEN) {
    try { await send('Browser.close'); } finally { ws.close(); }
  }
}
