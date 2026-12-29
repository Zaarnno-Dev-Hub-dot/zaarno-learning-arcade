/* iPad Game Hub browse view. Usage on a section page:
   <link rel="stylesheet" href="/browse/browse.css">
   <div id="hub-browse" data-section="classic"></div>
   <script src="/browse/browse.js" defer></script>
   Sections and games live in /browse/games.json. Add a game there and it shows up. */
(function () {
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var hue = function (s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; };
  var TABS = [['classic', 'Classic'], ['educational', 'Educational'], ['originals', 'Our own games'], ['drafts', 'Drafts / In progress']];

  function pick(data, key) {
    var G = data.games;
    if (key === 'claude') return G.filter(function (g) { return g.claude; });
    if (key === 'd-orig-other') return G.filter(function (g) { return g.row === 'd-orig' && !g.claude; });
    return G.filter(function (g) { return g.row === key; });
  }
  function tagline(g) { return [g.genre, g.mode, g.players].filter(Boolean).join(' · ') + (g.guess ? ' ~' : ''); }
  function cover(g, base) {
    return g.cover ? '<img src="' + esc(base + g.cover) + '" alt="" loading="lazy">'
      : '<div class="hb-gen" style="--h:' + hue(g.id) + '" data-k="' + esc(g.title.charAt(0)) + '">' + esc(g.title) + '</div>';
  }
  function href(g, o) { return /^https?:/.test(g.href) ? g.href : (o.gameBase || '') + g.href; }
  function tile(g, o) {
    return '<a class="hb-tile" href="' + esc(href(g, o)) + '"><div class="hb-cover">' + cover(g, o.base) +
      (g.draft ? '<span class="hb-badge">Draft</span>' : '') + (g.claude ? '<span class="hb-badge c">Claude\u2019s build</span>' : '') +
      '</div><div class="hb-meta"><b>' + esc(g.title) + '</b><span class="hb-tag">' + esc(tagline(g)) + '</span><span class="hb-desc">' + esc(g.desc) + '</span></div></a>';
  }
  function render(el, data, o) {
    var sec = data.sections[o.section] || data.sections.classic;
    var rows = sec.rows.map(function (r) { return { title: r[1], games: pick(data, r[0]) }; }).filter(function (r) { return r.games.length; });
    var all = [].concat.apply([], rows.map(function (r) { return r.games; }));
    var hero = all.filter(function (g) { return g.cover; })[0] || all[0];
    var nav = '<nav class="hb-nav" aria-label="Sections"><a class="hb-brand" href="' + esc(o.home) + '">iPad Game Hub</a>' + TABS.map(function (t) {
      return '<a class="tab" href="' + esc(o.link(t[0])) + '"' + (t[0] === o.section ? ' aria-current="page"' : '') + '>' + t[1] + '</a>'; }).join('') + '</nav>';
    var heroHtml = hero ? '<section class="hb-hero"><div class="art">' + cover(hero, o.base) + '</div><div class="txt"><p class="sec">' + esc(sec.title) + '</p><h1>' + esc(hero.title) +
      '</h1><p>' + esc(tagline(hero)) + '. ' + esc(hero.desc) + '</p><div class="hb-btns"><a class="hb-btn" href="' + esc(href(hero, o)) + '">&#9654; Play</a>' +
      '<a class="hb-btn ghost" href="' + esc(o.feedback + '?game=' + encodeURIComponent(hero.title)) + '">Leave feedback</a></div></div></section>' : '';
    var rowsHtml = rows.map(function (r, i) {
      return '<section class="hb-row" aria-label="' + esc(r.title) + '"><h2>' + esc(r.title) + ' <small>' + r.games.length + '</small></h2><div class="hb-wrap">' +
        '<button class="hb-arrow l" type="button" aria-label="Scroll left" data-d="-1">&#8249;</button><div class="hb-track" tabindex="0">' + r.games.map(function (g) { return tile(g, o); }).join('') +
        '</div><button class="hb-arrow r" type="button" aria-label="Scroll right" data-d="1">&#8250;</button></div></section>';
    }).join('');
    el.innerHTML = '<div class="hb">' + nav + heroHtml + rowsHtml + '<p class="hb-note">~ means the genre or player count is our guess and hasn\u2019t been checked in the game yet.</p></div>';
    el.querySelectorAll('.hb-arrow').forEach(function (b) { b.addEventListener('click', function () { var t = b.parentNode.querySelector('.hb-track'); t.scrollBy({ left: +b.dataset.d * t.clientWidth * 0.9, behavior: 'smooth' }); }); });
    el.querySelectorAll('.hb-track').forEach(function (t) { t.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); t.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * t.clientWidth * 0.9, behavior: 'smooth' }); } }); });
  }
  window.HubBrowse = { render: render };
  var el = document.getElementById('hub-browse');
  if (!el || el.dataset.manual) return;
  var base = el.dataset.base || '/browse/';
  fetch(base + 'games.json').then(function (r) { return r.json(); }).then(function (data) {
    render(el, data, { section: el.dataset.section, base: base, home: '/', feedback: '/feedback/', link: function (s) { return '/' + s + '/'; } });
  }).catch(function () { el.textContent = 'Games could not load. Pull down to refresh.'; });
})();
