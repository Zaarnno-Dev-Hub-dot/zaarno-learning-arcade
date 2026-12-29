// Feedback book for the iPad Game Hub.
// POST /api/feedback            {game, notes, name?, page?, website?, ms?}  -> saves one entry
// GET  /api/feedback?key=K&format=csv|json                              -> every entry, newest first
// DELETE /api/feedback?key=K&id=<pathname>                                -> removes one entry (for test rows)
// Storage: Vercel Blob, one small JSON file per entry under feedback/.
// Needs env BLOB_READ_WRITE_TOKEN (added when a Blob store is connected) and FEEDBACK_READ_KEY.
import crypto from 'node:crypto';

const LIM = { game: 80, notes: 2000, name: 60, page: 200 };
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, n);
const device = ua => /iPad/.test(ua) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Other';
const csvCell = v => { const s = String(v ?? ''); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; };
export const toCsv = rows => ['time,game,name,notes,page,device,id', ...rows.map(r => [r.time, r.game, r.name, r.notes, r.page, r.device, r.id].map(csvCell).join(','))].join('\r\n') + '\r\n';
const keyOk = (given, want) => { if (!want || !given) return false; const a = Buffer.from(String(given)), b = Buffer.from(String(want)); return a.length === b.length && crypto.timingSafeEqual(a, b); };

export function makeHandler(blob, env = process.env, fetchFn = globalThis.fetch) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    const url = new URL(req.url, 'http://x'); const q = url.searchParams;
    try {
      if (req.method === 'POST') {
        let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } } b = b || {};
        // Spam traps: a hidden field people never see, and forms sent faster than a person can type.
        if (clean(b.website, 200) || (Number(b.ms) > 0 && Number(b.ms) < 1500)) return res.status(200).json({ ok: true });
        const e = { time: new Date().toISOString(), game: clean(b.game, LIM.game), notes: clean(b.notes, LIM.notes), name: clean(b.name, LIM.name), page: clean(b.page, LIM.page), device: device(String(req.headers['user-agent'] || '')) };
        if (!e.game || !e.notes) return res.status(400).json({ ok: false, error: 'Add the game and a note.' });
        const r = await blob.put(`feedback/${e.time.replace(/[:.]/g, '-')}.json`, JSON.stringify(e), { access: 'public', addRandomSuffix: true, contentType: 'application/json' });
        console.log(JSON.stringify({ evt: 'feedback.saved', game: e.game, device: e.device, len: e.notes.length }));
        return res.status(200).json({ ok: true, id: r.pathname });
      }
      if (!keyOk(q.get('key'), env.FEEDBACK_READ_KEY)) return res.status(401).json({ ok: false, error: 'Needs the read key.' });
      if (req.method === 'DELETE') {
        const id = q.get('id') || ''; if (!/^feedback\/[\w.-]+\.json$/.test(id)) return res.status(400).json({ ok: false, error: 'Bad id.' });
        const { blobs } = await blob.list({ prefix: id, limit: 1 }); if (!blobs.length || blobs[0].pathname !== id) return res.status(404).json({ ok: false });
        await blob.del(blobs[0].url); console.log(JSON.stringify({ evt: 'feedback.deleted', id })); return res.status(200).json({ ok: true });
      }
      if (req.method === 'GET') {
        const all = []; let cursor;
        do { const p = await blob.list({ prefix: 'feedback/', limit: 1000, cursor }); all.push(...p.blobs); cursor = p.hasMore ? p.cursor : undefined; } while (cursor);
        const rows = (await Promise.all(all.map(async x => { try { const r = await fetchFn(x.url, { cache: 'no-store' }); return { ...(await r.json()), id: x.pathname }; } catch { return null; } }))).filter(Boolean).sort((a, b) => String(b.time).localeCompare(String(a.time)));
        if ((q.get('format') || 'csv') === 'json') return res.status(200).json({ ok: true, count: rows.length, rows });
        res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', 'inline; filename="feedback.csv"');
        return res.status(200).send(toCsv(rows));
      }
      res.setHeader('Allow', 'GET, POST, DELETE'); return res.status(405).json({ ok: false });
    } catch (err) { console.error(JSON.stringify({ evt: 'feedback.error', msg: String(err && err.message || err) })); return res.status(500).json({ ok: false, error: 'Could not save right now.' }); }
  };
}

export default async function handler(req, res) { const blob = await import('@vercel/blob'); return makeHandler(blob)(req, res); }
