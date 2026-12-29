/* Feedback book: an optional note box for playtesters. Add to any page:
   <div id="feedback-book" data-game="(optional game name)"></div><script src="/feedback-book.js" defer></script>
   With no #feedback-book element it adds itself at the bottom of the page. ?game=Name in the address fills the game. */
(function () {
  if (window.__feedbackBook) return; window.__feedbackBook = 1;
  var host = document.getElementById('feedback-book');
  if (!host) { host = document.createElement('div'); host.id = 'feedback-book'; document.body.appendChild(host); }
  var start = Date.now();
  var preset = host.getAttribute('data-game') || new URLSearchParams(location.search).get('game') || '';
  var names = {}; document.querySelectorAll('a[href]').forEach(function (a) {
    var h = a.querySelector('h2,h3,strong,b'); var t = (h ? h.textContent : '').trim();
    if (t && t.length < 60 && /\/(drafts|classic|educational|originals|claude)\//.test(a.getAttribute('href'))) names[t] = 1;
  });
  var css = '#feedback-book{max-width:720px;margin:40px auto 24px;padding:0 16px;font:16px/1.45 system-ui,-apple-system,sans-serif}' +
    '#feedback-book .fb{background:rgba(127,127,127,.12);border:1px solid rgba(127,127,127,.35);border-radius:16px;padding:18px}' +
    '#feedback-book h2{margin:0 0 4px;font-size:1.25rem}#feedback-book p{margin:0 0 12px;opacity:.8;font-size:.95rem}' +
    '#feedback-book label{display:block;font-weight:600;font-size:.9rem;margin:10px 0 4px}' +
    '#feedback-book input,#feedback-book textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px 12px;border-radius:10px;border:1px solid rgba(127,127,127,.5);background:rgba(255,255,255,.92);color:#111}' +
    '#feedback-book textarea{min-height:96px;resize:vertical}#feedback-book .row{display:flex;gap:10px;flex-wrap:wrap}#feedback-book .row>div{flex:1 1 200px}' +
    '#feedback-book button{margin-top:12px;font:inherit;font-weight:700;padding:10px 20px;border:0;border-radius:999px;background:#ffd54f;color:#2b1a00;min-height:44px}' +
    '#feedback-book .msg{margin-top:10px;font-weight:600}#feedback-book .hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  host.innerHTML = '<form class="fb" novalidate><h2>Feedback book</h2><p>Optional. Tell us what worked or what broke, like "Issue on level 2 at the second bridge."</p>' +
    '<div class="row"><div><label for="fb-game">Game</label><input id="fb-game" name="game" list="fb-games" maxlength="80" autocomplete="off" placeholder="Which game?"></div>' +
    '<div><label for="fb-name">Your name (optional)</label><input id="fb-name" name="name" maxlength="60" autocomplete="nickname"></div></div>' +
    '<label for="fb-notes">Notes</label><textarea id="fb-notes" name="notes" maxlength="2000" placeholder="What happened?"></textarea>' +
    '<div class="hp" aria-hidden="true"><label>Leave empty<input name="website" tabindex="-1" autocomplete="off"></label></div>' +
    '<datalist id="fb-games"></datalist><button type="submit">Save feedback</button><div class="msg" role="status" aria-live="polite"></div></form>';
  var f = host.querySelector('form'), dl = host.querySelector('#fb-games'), msg = host.querySelector('.msg');
  Object.keys(names).sort().forEach(function (n) { var o = document.createElement('option'); o.value = n; dl.appendChild(o); });
  f.game.value = preset; try { f.name.value = localStorage.getItem('fb-name') || ''; } catch (e) {}
  f.addEventListener('submit', function (e) {
    e.preventDefault(); var game = f.game.value.trim(), notes = f.notes.value.trim();
    if (!game) { msg.textContent = 'Add which game it is.'; f.game.focus(); return; }
    if (!notes) { msg.textContent = 'Add a note.'; f.notes.focus(); return; }
    var btn = f.querySelector('button'); btn.disabled = true; msg.textContent = 'Saving...';
    try { localStorage.setItem('fb-name', f.name.value.trim()); } catch (e2) {}
    fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game: game, notes: notes, name: f.name.value.trim(), website: f.website.value, page: location.pathname, ms: Date.now() - start }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.ok) throw new Error(j.error || 'Could not save'); }); })
      .then(function () { msg.textContent = 'Thanks, saved.'; f.notes.value = ''; if (!preset) f.game.value = ''; })
      .catch(function (err) { msg.textContent = err.message + '. Your note is still here, so you can try again.'; })
      .then(function () { btn.disabled = false; });
  });
})();
