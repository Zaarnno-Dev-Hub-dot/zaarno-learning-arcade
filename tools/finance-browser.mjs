// Real-browser acceptance; Node 22+, installed Chrome, no dependencies or server.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

assert.ok(process.argv[2], 'Supply a scratch evidence directory');
const out = resolve(process.argv[2]);
mkdirSync(out, { recursive: true });
const browser = ['C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
assert.ok(browser, 'Installed browser required; no install attempted');
const profile = mkdtempSync(join(out, 'profile-'));
const proc = spawn(browser, ['--headless=new', '--remote-debugging-port=0',
  '--remote-debugging-address=127.0.0.1', `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
  '--disable-component-update', '--disable-sync', '--mute-audio', 'about:blank'],
{ stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
let log = '', launchError, ws, send;
proc.stderr.on('data', chunk => { log += chunk; });
proc.on('error', error => { launchError = error; });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const evidence = [], errors = [], requests = [];
const pass = name => { evidence.push(name); console.log(`PASS ${name}`); };
try {
  let port;
  for (let i = 0; i < 100; i++) {
    if (launchError) throw launchError;
    const portFile = join(profile, 'DevToolsActivePort');
    if (existsSync(portFile)) { port = Number(readFileSync(portFile, 'utf8').split('\n')[0]); break; }
    assert.ok(proc.exitCode === null || proc.exitCode === 0, `Browser startup failed: ${log}`);
    await sleep(100);
  }
  assert.ok(port, `Browser debugger unavailable: ${log}`);
  assert.ok(![4110, 4145, 8791, 4319].includes(port), 'Forbidden debug port');
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(5000) })).json();
  ws = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Browser socket timed out')), 5000);
    ws.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
    ws.addEventListener('error', () => { clearTimeout(timer); reject(Error('Browser socket failed')); }, { once: true });
  });
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', event => {
    const m = JSON.parse(event.data);
    if (pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text);
    if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url);
  });
  send = (method, params = {}) => new Promise((resolve, reject) => {
    const current = ++id;
    const timer = setTimeout(() => { pending.delete(current); reject(Error(`CDP timeout: ${method}`)); }, 5000);
    pending.set(current, m => { clearTimeout(timer); m.error ? reject(Error(JSON.stringify(m.error))) : resolve(m.result); });
    ws.send(JSON.stringify({ id: current, method, params }));
  });
  const run = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    assert.ok(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const click = async (selector, touch = false) => {
    const point = await run(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e || !e.getClientRects().length) throw Error('Missing control'); e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
    if (touch) {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
  };
  const phase = () => run(`document.querySelector('#game').dataset.phase`);
  const title = () => run(`document.querySelector('#screen h2').textContent`);
  const layout = async (width, mobile) => {
    const before = await phase();
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile });
    assert.equal(await phase(), before);
    assert.ok(await run('document.documentElement.scrollWidth <= innerWidth'), `Overflow at ${width}`);
  };
  const shot = async name => {
    const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    writeFileSync(join(out, `${name}.png`), Buffer.from(data, 'base64'));
  };
  const page = pathToFileURL(fileURLToPath(new URL('../pocket-month.html', import.meta.url))).href;
  const open = async () => {
    await send('Page.navigate', { url: page });
    for (let i = 0; i < 100; i++) {
      if (await run(`!!document.querySelector('#screen h2')`)) return;
      await sleep(50);
    }
    throw Error('Game did not render');
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await open(); await layout(1280, false); await shot('desktop-tutorial');
  // Traverse tutorial with native keyboard input.
  for (let step = 0; step < 3; step++) {
    for (let tab = 0; tab < 15 && !await run(`document.activeElement.id === 'tutorial-next'`); tab++) {
      for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    }
    assert.ok(await run(`document.activeElement.id === 'tutorial-next'`));
    for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' ? { text: '\r' } : {}) });
  }
  assert.equal(await phase(), 'plan'); pass('keyboard tutorial');
  await run(`document.querySelector('#save').value='999'; document.querySelector('#save').dispatchEvent(new Event('input',{bubbles:true}))`);
  await click('#plan-form button'); assert.equal(await phase(), 'plan');
  assert.match(await run(`document.querySelector('#error').textContent`), /fit|more than/);
  await run(`document.querySelector('#save').value='30'; document.querySelector('#save').dispatchEvent(new Event('input',{bubbles:true}))`);
  await layout(390, true); await shot('mobile-plan');
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  for (let week = 0; week < 4; week++) {
    await click('#plan-form button', true); assert.equal(await phase(), 'event');
    if (week === 0) { await open(); assert.equal(await phase(), 'event'); }
    await click('#event-form button', true); assert.equal(await phase(), 'review');
    await click('#next-week', true);
  }
  assert.equal(await phase(), 'won');
  assert.equal(await run(`document.querySelector('#savings').textContent`), '$123.03');
  await layout(1280, false); await shot('desktop-win'); pass('touch win, invalid budget, reload, resize');
  await click('#play-again');
  for (let i = 0; i < 3; i++) await click('#tutorial-next');
  await run(`document.querySelector('#save').value='0'; document.querySelector('input[name="activity"][value="2"]').checked=true; document.querySelector('#save').dispatchEvent(new Event('input',{bubbles:true}))`);
  await click('#plan-form button'); await click('input[name="event"][value="2"]'); await click('#event-form button');
  assert.equal(await phase(), 'lost'); assert.equal(await title(), 'This plan ran short.');
  pass('replay and insufficient-funds ending');
  await click('#restart'); await click('#reset-no'); assert.equal(await phase(), 'lost');
  await click('#restart'); await click('#reset-yes'); assert.equal(await phase(), 'tutorial');
  for (let i = 0; i < 3; i++) await click('#tutorial-next');
  for (let week = 0; week < 4; week++) {
    await run(`document.querySelector('#save').value='0'; document.querySelector('input[name="activity"][value="0"]').checked=true; document.querySelector('#save').dispatchEvent(new Event('input',{bubbles:true}))`);
    await click('#plan-form button'); await click('#event-form button'); await click('#next-week');
  }
  assert.equal(await phase(), 'lost'); assert.equal(await title(), 'A month of practice.');
  pass('reset cancel/confirm and missed-goal ending');
  await run(`localStorage.setItem('learning-arcade-pocket-month-v1','{bad')`); await open();
  assert.equal(await phase(), 'tutorial');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(window,'localStorage',{get(){throw Error('Unavailable')}})` });
  await open(); await click('#tutorial-next');
  assert.match(await run(`document.querySelector('#storage').textContent`), /unavailable/);
  assert.deepEqual(errors, []); assert.ok(requests.every(url => url.startsWith('file:')));
  pass('corrupt/unavailable storage; no page errors or network');
  console.log('BROWSER_OK');
} catch (error) {
  console.error(error.message); process.exitCode = 1;
} finally {
  writeFileSync(join(out, 'browser.log'), log);
  writeFileSync(join(out, 'acceptance.json'), JSON.stringify({ evidence, errors, requests, passed: !process.exitCode }, null, 2));
  // Graceful close of our isolated browser only; never kill processes.
  if (send && ws?.readyState === WebSocket.OPEN) await send('Browser.close').catch(() => {});
  ws?.close(); proc.unref(); proc.stderr.destroy();
  if (process.exitCode) console.error(log.slice(-4000));
}
