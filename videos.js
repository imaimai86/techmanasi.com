// Loads the video list (browser cache, then the Google Sheet, then the built-in list) and draws it.
(function () {
  var SITE = window.SITE;
  var KEY = 'videos-v1';
  var TRIANGLE = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';

  function saved() {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; }
  }
  function fresh(copy) {
    return copy && copy.at >= Date.parse(SITE.expireCacheBefore) && Date.now() - copy.at < SITE.cacheDays * 864e5;
  }
  function save(rows) {
    try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), rows: rows })); } catch (e) { /* private mode */ }
  }

  function parseCsv(text) {
    var rows = [], row = [], cell = '', quoted = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (quoted) {
        if (c !== '"') cell += c;
        else if (text[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else if (c === '"') quoted = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (c !== '\r') cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function fetchSheet() {
    var url = 'https://docs.google.com/spreadsheets/d/' + SITE.sheetId + '/gviz/tq?tqx=out:csv&headers=1';
    var stop = new AbortController();
    var timer = setTimeout(function () { stop.abort(); }, 8000);
    return fetch(url, { signal: stop.signal, credentials: 'omit' }).then(function (reply) {
      // A sheet that is not shared answers with a sign-in page instead of CSV.
      if (!reply.ok || !/text\/csv/.test(reply.headers.get('content-type'))) throw new Error('sheet not readable');
      return reply.text();
    }).then(function (text) {
      var rows = parseCsv(text);
      var head = rows.shift().map(function (h) { return h.trim().toLowerCase(); });
      var columns = ['type', 'video link', 'title', 'length', 'full video link'].map(function (n) { return head.indexOf(n); });
      if (columns[0] < 0 || columns[1] < 0 || columns[2] < 0) throw new Error('sheet columns missing');
      return rows.map(function (r) { return columns.map(function (i) { return (r[i] || '').trim(); }); });
    }).finally(function () { clearTimeout(timer); });
  }

  // Accepts a watch, Shorts or youtu.be link, or the bare 11-character id.
  function videoId(link) {
    var m = /(?:v=|shorts\/|youtu\.be\/|embed\/|live\/|^)([\w-]{11})(?:$|[?&#\/])/.exec(link);
    return m ? m[1] : '';
  }
  function element(tag, className, text) {
    var e = document.createElement(tag);
    if (className) e.className = className;
    if (text) e.textContent = text;
    return e;
  }
  function picture(v) {
    var img = element('img');
    img.alt = '';
    img.loading = 'lazy';
    if (SITE.localThumbs.indexOf(v.id) >= 0) img.src = '/thumbs/' + v.id + '.jpg';
    else {
      img.src = 'https://i.ytimg.com/vi/' + v.id + (v.short ? '/oar2.jpg' : '/maxresdefault.jpg');
      img.onerror = function () { img.onerror = null; img.src = 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg'; };
    }
    return img;
  }
  function button(className, href, label, text) {
    var a = element('a', 'btn ' + className);
    a.href = href;
    a.setAttribute('aria-label', label);
    a.innerHTML = TRIANGLE;
    a.append(text);
    return a;
  }

  function longCard(v) {
    var li = element('li'), a = element('a', 'thumb'), pic = element('span', 'picture'), badge = element('span', 'badge');
    a.href = '#watch-' + v.id;
    a.dataset.id = v.id;
    a.dataset.title = v.title;
    badge.innerHTML = TRIANGLE;
    pic.append(picture(v), badge);
    a.append(pic, element('span', 'name', v.title), ' ', element('span', 'meta', v.length));
    li.append(a);
    return li;
  }
  function shortCard(v, longs) {
    var li = element('li'), frame = element('div', 'frame'), actions = element('div', 'actions');
    li.dataset.id = v.id;
    actions.append(button('short', 'https://youtube.com/shorts/' + v.id, 'Play the Short: ' + v.title, 'Short'));
    if (longs.some(function (l) { return l.id === v.full; })) {
      var full = button('full', '#watch-' + v.full, 'Play the full video for: ' + v.title, 'Full');
      full.dataset.id = v.full;
      actions.append(full);
    }
    frame.append(picture(v), actions);
    var heading = element('h3'), name = element('a', 'title', v.title);
    name.href = 'https://youtube.com/shorts/' + v.id;
    heading.append(name);
    li.append(frame, heading);
    return li;
  }

  function draw(rows) {
    var all = rows.map(function (r) {
      return { short: r[0].toLowerCase() === 'short', id: videoId(r[1]), title: r[2], length: r[3], full: videoId(r[4] || '') };
    }).filter(function (v) { return v.id && v.title; }).reverse(); // new rows go at the bottom of the sheet
    var longs = all.filter(function (v) { return !v.short; });
    var shorts = all.filter(function (v) { return v.short; });
    document.querySelector('.videos.long').replaceChildren.apply(document.querySelector('.videos.long'), longs.map(longCard));
    document.querySelector('.videos.shorts').replaceChildren.apply(document.querySelector('.videos.shorts'),
      shorts.map(function (v) { return shortCard(v, longs); }));
    document.getElementById('player').hidden = !longs.length;
    document.getElementById('loader').hidden = true;
    document.getElementById('list').hidden = false;
    document.dispatchEvent(new Event('videos'));
  }

  var copy = saved();
  if (fresh(copy)) draw(copy.rows);
  else fetchSheet().then(function (rows) { save(rows); draw(rows); }).catch(function (error) {
    console.warn('Video list:', error.message);
    // An old saved list is better than none, unless it was expired on purpose.
    var usable = copy && copy.at >= Date.parse(SITE.expireCacheBefore);
    draw(usable ? copy.rows : SITE.fallback);
  });
})();
