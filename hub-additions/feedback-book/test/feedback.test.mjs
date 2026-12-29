import { makeHandler, toCsv } from '../api/feedback.js';
import assert from 'node:assert/strict';
const store = new Map(); let n = 0;
const blob = {
  put: async (p, body) => { const pathname = p.replace('.json', `-${++n}.json`); store.set(pathname, body); return { pathname, url: 'mem://' + pathname }; },
  list: async ({ prefix }) => ({ blobs: [...store.keys()].filter(k => k.startsWith(prefix)).map(k => ({ pathname: k, url: 'mem://' + k })), hasMore: false }),
  del: async url => { store.delete(url.replace('mem://', '')); },
};
const fetchFn = async url => ({ json: async () => JSON.parse(store.get(url.replace('mem://', ''))) });
const h = makeHandler(blob, { FEEDBACK_READ_KEY: 'k123' }, fetchFn);
const call = async (method, url, body, ua = 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)') => {
  const res = { code: 0, headers: {}, out: null, status(c) { this.code = c; return this; }, json(o) { this.out = o; return this; }, send(s) { this.out = s; return this; }, setHeader(k, v) { this.headers[k] = v; } };
  await h({ method, url, body, headers: { 'user-agent': ua } }, res); return res;
};
let r = await call('POST', '/api/feedback', { game: 'Captain Crust', notes: 'Issue on level 2 at the second bridge, "quotes", commas', name: 'Z', ms: 5000 });
assert.equal(r.code, 200); assert.ok(r.out.ok); const id = r.out.id;
r = await call('POST', '/api/feedback', { game: 'Spam', notes: 'buy', website: 'x.com' }); assert.equal(r.code, 200); assert.equal(store.size, 1, 'honeypot drops');
r = await call('POST', '/api/feedback', { game: 'Fast', notes: 'bot', ms: 200 }); assert.equal(store.size, 1, 'too fast drops');
r = await call('POST', '/api/feedback', { game: '', notes: 'x' }); assert.equal(r.code, 400);
r = await call('POST', '/api/feedback', { game: 'Hyperdrift', notes: '=HYPERLINK("x")', ms: 3000 }, 'Windows NT'); assert.equal(r.code, 200);
r = await call('GET', '/api/feedback?format=csv'); assert.equal(r.code, 401, 'no key');
r = await call('GET', '/api/feedback?key=wrong'); assert.equal(r.code, 401);
r = await call('GET', '/api/feedback?key=k123&format=csv'); assert.equal(r.code, 200);
const lines = r.out.trim().split('\r\n'); assert.equal(lines.length, 3); assert.match(r.out, /"'=HYPERLINK/); assert.match(r.out, /iPad/); assert.match(r.out, /""quotes""/);
r = await call('GET', '/api/feedback?key=k123&format=json'); assert.equal(r.out.count, 2);
r = await call('DELETE', `/api/feedback?key=k123&id=${encodeURIComponent(id)}`); assert.equal(r.code, 200); assert.equal(store.size, 1);
r = await call('DELETE', '/api/feedback?key=k123&id=../etc'); assert.equal(r.code, 400);
r = await call('PUT', '/api/feedback?key=k123'); assert.equal(r.code, 405);
assert.equal(toCsv([]), 'time,game,name,notes,page,device,id\r\n');
console.log('all feedback tests passed');
